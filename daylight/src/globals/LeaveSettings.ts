import type { GlobalConfig } from 'payload'

import { isAnyAdmin, isSignedInAppUser } from '@/access'
import { DEFAULT_SETTINGS } from '@/lib/leave/constants'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export const LeaveSettings: GlobalConfig = {
  slug: 'leave-settings',
  label: 'Leave settings',
  admin: { group: 'Leave' },
  access: {
    read: isSignedInAppUser,
    update: isAnyAdmin,
  },
  fields: [
    {
      name: 'coverageThresholdPercent',
      type: 'number',
      required: true,
      min: 0,
      max: 100,
      defaultValue: DEFAULT_SETTINGS.coverageThresholdPercent,
      admin: { description: 'A day is Good when more than this % of the team is available.' },
    },
    {
      name: 'defaultAnnualEntitlement',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: DEFAULT_SETTINGS.defaultAnnualEntitlement,
    },
    {
      name: 'leaveYearStartMonth',
      type: 'select',
      required: true,
      defaultValue: String(DEFAULT_SETTINGS.leaveYearStartMonth),
      options: MONTHS.map((label, i) => ({ label, value: String(i + 1) })),
    },
    {
      name: 'workingDays',
      type: 'select',
      hasMany: true,
      defaultValue: ['1', '2', '3', '4', '5'],
      options: [
        { label: 'Monday', value: '1' },
        { label: 'Tuesday', value: '2' },
        { label: 'Wednesday', value: '3' },
        { label: 'Thursday', value: '4' },
        { label: 'Friday', value: '5' },
      ],
      admin: { readOnly: true, description: 'Fixed to Monday–Friday in v1.' },
    },
  ],
}
