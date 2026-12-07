import { Forbidden, ValidationError, type CollectionConfig } from 'payload'

import { denyField, isAnyAdminUser, isAppUser, isCmsAdminUser, isSignedInAppUser, selfOrBelowLeave } from '@/access'
import { mergePortions } from '@/lib/leave/calc'
import { DEFAULT_SETTINGS, PORTION_DAYS, PORTIONS, type Portion } from '@/lib/leave/constants'
import { fromStoredDate, isWeekday, leaveYearOf, normaliseYMD, toStoredDate } from '@/lib/leave/dates'

type ID = number | string
const idOf = (v: unknown): ID | null => {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'object') return ((v as { id?: ID }).id ?? null) as ID | null
  return v as ID
}

/** One document per person per day. No approval, no balance check. */
export const LeaveEntries: CollectionConfig = {
  slug: 'leave-entries',
  labels: { singular: 'Leave entry', plural: 'Leave entries' },
  admin: {
    group: 'Leave',
    useAsTitle: 'date',
    defaultColumns: ['date', 'user', 'portion', 'days', 'bookedBy'],
  },
  access: {
    read: selfOrBelowLeave,
    create: isSignedInAppUser,
    update: selfOrBelowLeave,
    delete: selfOrBelowLeave,
  },
  indexes: [{ fields: ['user', 'date'], unique: true }],
  defaultSort: 'date',
  fields: [
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: { update: denyField },
      admin: { description: 'Whose leave this is. Cannot be changed after creation.' },
    },
    {
      name: 'date',
      type: 'date',
      required: true,
      index: true,
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'EEE d MMM yyyy' } },
    },
    {
      name: 'portion',
      type: 'select',
      required: true,
      options: [
        { label: 'Full day', value: 'full' },
        { label: 'AM', value: 'am' },
        { label: 'PM', value: 'pm' },
      ],
    },
    {
      name: 'days',
      type: 'number',
      access: { create: denyField, update: denyField },
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'leaveYear',
      type: 'number',
      index: true,
      access: { create: denyField, update: denyField },
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'bookedBy',
      type: 'relationship',
      relationTo: 'users',
      access: { create: denyField, update: denyField },
      admin: { readOnly: true, position: 'sidebar', description: 'Who last created or changed this entry.' },
    },
  ],
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, operation, req }) => {
        if (!data) return data
        const { user } = req
        if (!user) throw new Forbidden(req.t)

        // Whose leave this is.
        if (operation === 'create') {
          if (isAppUser(user)) {
            const role = (user as { role?: string }).role
            if (role === 'member') {
              data.user = user.id
            } else {
              const target = idOf(data.user) ?? user.id
              data.user = target
              if (role === 'manager' && String(target) !== String(user.id)) {
                const person = await req.payload.findByID({
                  collection: 'users',
                  id: target,
                  depth: 0,
                  overrideAccess: true,
                  select: { managerChain: true },
                  disableErrors: true,
                  req,
                })
                const chain = ((person?.managerChain ?? []) as unknown[]).map((v) => String(idOf(v)))
                if (!person || !chain.includes(String(user.id))) {
                  throw new Forbidden(req.t)
                }
              }
            }
          } else if (!isCmsAdminUser(user) || !idOf(data.user)) {
            throw new ValidationError({ errors: [{ message: 'Choose a person.', path: 'user' }] })
          }
        }

        // Who booked it.
        if (isAppUser(user)) data.bookedBy = user.id
        else if (!isAnyAdminUser(user)) throw new Forbidden(req.t)

        // Calendar date, stored at midday UTC.
        const ymd = normaliseYMD(data.date ?? originalDoc?.date)
        if (!ymd) throw new ValidationError({ errors: [{ message: 'Enter a valid date.', path: 'date' }] })
        data.date = toStoredDate(ymd)

        const portion = (data.portion ?? originalDoc?.portion) as Portion
        if (!PORTIONS.includes(portion)) {
          throw new ValidationError({ errors: [{ message: 'Choose Full day, AM or PM.', path: 'portion' }] })
        }

        const settings = await req.payload.findGlobal({ slug: 'leave-settings', overrideAccess: true, req })
        const startMonth = Number(settings?.leaveYearStartMonth ?? DEFAULT_SETTINGS.leaveYearStartMonth)
        data.days = PORTION_DAYS[portion]
        data.leaveYear = leaveYearOf(ymd, startMonth)
        return data
      },
    ],
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        const ymd = fromStoredDate(data.date)
        if (!isWeekday(ymd)) {
          throw new ValidationError({ errors: [{ message: 'Leave can only be booked on weekdays.', path: 'date' }] })
        }

        const userId = idOf(data.user ?? originalDoc?.user)
        const existing = await req.payload.find({
          collection: 'leave-entries',
          where: { and: [{ user: { equals: userId } }, { date: { equals: data.date } }] },
          depth: 0,
          limit: 2,
          overrideAccess: true,
          req,
        })
        const others = existing.docs.filter((d) => String(d.id) !== String(originalDoc?.id))
        if (!others.length) return data

        if (operation === 'update') {
          throw new ValidationError({
            errors: [{ message: 'This person already has leave on that day.', path: 'date' }],
          })
        }

        // Create on a day that already has an entry: merge into one (AM + PM = Full).
        const previous = others[0]
        const merged = mergePortions(previous.portion as Portion, data.portion as Portion)
        data.portion = merged
        data.days = PORTION_DAYS[merged]
        await req.payload.delete({ collection: 'leave-entries', id: previous.id, overrideAccess: true, req })
        return data
      },
    ],
  },
  timestamps: true,
}
