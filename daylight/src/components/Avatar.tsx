import Image from 'next/image'

import type { AvatarTint } from '@/lib/leave/constants'

const TINTS: Record<AvatarTint | 'self', string> = {
  self: 'bg-navy text-white',
  blue: 'bg-[#dfe7ff] text-[#3346b5]',
  violet: 'bg-[#ede4ff] text-[#6b3fc0]',
  peach: 'bg-[#ffe7d6] text-[#b4531a]',
  green: 'bg-[#dcf3e6] text-[#237a50]',
  rose: 'bg-[#ffe2e8] text-[#b4234a]',
  amber: 'bg-[#fff1c9] text-[#946300]',
  slate: 'bg-[#e6e9ef] text-[#3f4a5c]',
}

const SIZES = {
  sm: 'size-8 text-[11px] rounded-lg',
  md: 'size-10 text-[12px] rounded-[10px]',
  lg: 'size-14 text-base rounded-xl',
}

/** Initials tile with a soft tint, or the uploaded photo. `tint="self"` is the dark "You" tile. */
export function Avatar({
  initials,
  tint,
  url,
  size = 'md',
  name,
}: {
  initials: string
  tint?: AvatarTint | 'self' | null
  url?: string | null
  size?: keyof typeof SIZES
  name?: string
}) {
  const cls = `${SIZES[size]} inline-flex shrink-0 items-center justify-center overflow-hidden font-semibold`
  if (url) {
    const px = size === 'lg' ? 56 : size === 'md' ? 40 : 32
    return (
      <span className={cls}>
        <Image src={url} alt={name ? `${name}` : ''} width={px} height={px} className="size-full object-cover" />
      </span>
    )
  }
  return (
    <span className={`${cls} ${TINTS[tint ?? 'slate']}`} aria-hidden={!name} aria-label={name}>
      {initials}
    </span>
  )
}
