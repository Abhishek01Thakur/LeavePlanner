export const AVATAR_TINTS = ['blue', 'violet', 'peach', 'green', 'rose', 'amber', 'slate'] as const
export type AvatarTint = (typeof AVATAR_TINTS)[number]

export const PORTIONS = ['full', 'am', 'pm'] as const
export type Portion = (typeof PORTIONS)[number]

export const ROLES = ['member', 'manager', 'admin'] as const
export type Role = (typeof ROLES)[number]

export const DEFAULT_SETTINGS = {
  coverageThresholdPercent: 40,
  defaultAnnualEntitlement: 20,
  leaveYearStartMonth: 1,
} as const

export const PORTION_DAYS: Record<Portion, number> = { full: 1, am: 0.5, pm: 0.5 }
export const PORTION_LABEL: Record<Portion, string> = { full: 'Full', am: 'AM', pm: 'PM' }
export const PORTION_LONG: Record<Portion, string> = { full: 'Full day', am: 'Morning (AM)', pm: 'Afternoon (PM)' }
