import type { ReactNode } from "react"

/**
 * Flat, multi-color pictogram icons for care markers and tags, drawn in-house
 * (not sourced from any icon pack, to keep the app free of external icon
 * licensing) so labels like "nails trimmed" show an actual nail-trim glyph
 * instead of an emoji that renders inconsistently across platforms — or, in a
 * few cases (💅 for nail trimming, 🕷️ for tick treatment), depicts something
 * else entirely. Colors are fixed (not currentColor) so each icon reads the
 * same whether it sits on a light chip or a solid-color active background.
 */

type IconProps = { className?: string }

function Svg({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      {children}
    </svg>
  )
}

export function SyringeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <g transform="rotate(45 12 12)">
        <rect x="9.25" y="1.5" width="5.5" height="4" rx="1" fill="#c97439" />
        <rect x="9.25" y="6" width="5.5" height="10" rx="1.5" fill="#d7dce4" />
        <rect x="10.6" y="8.5" width="2.8" height="6.5" rx="1" fill="#53a8ce" />
        <rect x="10.75" y="16.5" width="2.5" height="3.5" rx="0.5" fill="#929caa" />
        <rect x="7.4" y="8" width="1.5" height="2.4" fill="#475569" />
        <rect x="7.4" y="11.5" width="1.5" height="2.4" fill="#475569" />
      </g>
    </Svg>
  )
}

export function ShieldIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 2.5 19 5.5V11c0 5.2-3.2 9-7 10.5-3.8-1.5-7-5.3-7-10.5V5.5l7-3z" fill="#3f9c61" />
      <path d="M8.5 12l2.3 2.3 4.7-4.8" stroke="#e1f4e6" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

export function WormIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4 8c2 -4 6 -4 6 0s4 4 6 0 4 -4 4 0" fill="none" stroke="#db7e8c" strokeWidth={2.6} strokeLinecap="round" />
      <circle cx="4" cy="8" r="1.3" fill="#9c344e" />
    </Svg>
  )
}

export function ToothIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M12 2c-2.4 0-4 1.1-5.2 1.1C5.3 3.1 4 2.2 3 3c-1.2 1-1 3 0 5 .6 1.4.4 2.6.6 4.4.2 2 .9 8.6 2.9 8.6 1.6 0 1.6-4.4 2.3-6.3.3-.9.9-1.4 1.2-1.4s.9.5 1.2 1.4c.7 1.9.7 6.3 2.3 6.3 2 0 2.7-6.6 2.9-8.6.2-1.8 0-3 .6-4.4 1-2 1.2-4 0-5-1-.8-2.3.1-3.8.1C16 3.1 14.4 2 12 2z"
        fill="#88c2df"
        stroke="#2977a0"
        strokeWidth={0.6}
      />
    </Svg>
  )
}

/** Animal claw with a trim mark — nail *clippers* proved unrecognizable at badge size. */
export function NailClipIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M8 20.5c0-7.3 2-13 8-16.5-1 5.2-.5 10.3 1 14.5-2.5 1.6-5.6 2.4-9 2z" fill="#e2d292" stroke="#af7430" strokeWidth={0.6} />
      <path d="M10.8 10.2l7-3.2" stroke="#c95b5b" strokeWidth={1.8} strokeLinecap="round" fill="none" />
    </Svg>
  )
}

export function CombIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="6" y="2" width="12" height="8" rx="2" fill="#a692df" />
      <rect x="7.2" y="10" width="1.4" height="7" rx="0.7" fill="#7d53c6" />
      <rect x="10" y="10" width="1.4" height="8.5" rx="0.7" fill="#7d53c6" />
      <rect x="12.8" y="10" width="1.4" height="7.5" rx="0.7" fill="#7d53c6" />
      <rect x="15.6" y="10" width="1.4" height="6.5" rx="0.7" fill="#7d53c6" />
    </Svg>
  )
}

export function WalkIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="14" cy="4" r="2" fill="#4aaa9e" />
      <path
        d="M9 22l1.6-6.2-2.1-1.9.6-4.9 2.3-1.6c.7-.5 1.6-.4 2.2.2l1.6 1.6 3.3 1.3-.7 1.9-3.6-1.4-1 3 3.1 3.4L15 22h-2.1l-.4-5.3-1.9-2-1 4.1L9 22z"
        fill="#287972"
      />
    </Svg>
  )
}

export function BroomIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M15.5 2 6 11.5" stroke="#784628" strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <path d="M6 11.5 2.3 20a1 1 0 0 0 1.3 1.3L12 17.8l1.7-5.3z" fill="#cda744" />
    </Svg>
  )
}

/** Puddle with a droplet for the "vomited" care marker. */
export function VomitIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 2c2.2 3 3.5 4.9 3.5 6.6a3.5 3.5 0 1 1-7 0C8.5 6.9 9.8 5 12 2z" fill="#8fa551" />
      <path d="M3 17.5c0-2.2 3.2-3.5 6-3.5 1.2 0 1.8.6 3 .6s1.8-.6 3-.6c2.8 0 6 1.3 6 3.5 0 2.4-3 3.5-9 3.5s-9-1.1-9-3.5z" fill="#798d44" />
      <circle cx="9" cy="17.5" r="1" fill="#c9d99d" />
      <circle cx="14.5" cy="18.3" r="0.8" fill="#c9d99d" />
    </Svg>
  )
}

export function FeatherIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M20.5 3.5c-8 .5-14 5-16.8 15.8 1.6-.7 3-1.6 4.2-2.6M8.6 15.4l-2-1 1.4-2.2-2.2-1 1.7-2.3-2.1-.9C7.4 4.6 12.8 3.8 20.5 3.5z"
        fill="#8a92dc"
      />
      <path d="M4 20.5 1.8 22.7" stroke="#5650a5" strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </Svg>
  )
}

export function ScissorsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="6" cy="6" r="2.6" fill="#bd8b36" />
      <circle cx="6" cy="18" r="2.6" fill="#bd8b36" />
      <path d="M8 7.5 20 20h-3L7 9z" fill="#929caa" />
      <path d="M8 16.5 20 4h-3L7 15z" fill="#929caa" />
    </Svg>
  )
}

export function LeafIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3C6 8.5 6 15.5 12 20C18 15.5 18 8.5 12 3Z" fill="#5dbc80" />
      <path d="M12 20v3" stroke="#2a6b42" strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </Svg>
  )
}

export function BoneIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <g fill="#e2d292" stroke="#af7430" strokeWidth={0.7}>
        <rect x="7" y="10.5" width="10" height="3" rx="1.5" />
        <circle cx="5.4" cy="9" r="2.3" />
        <circle cx="5.4" cy="15" r="2.3" />
        <circle cx="18.6" cy="9" r="2.3" />
        <circle cx="18.6" cy="15" r="2.3" />
      </g>
    </Svg>
  )
}

export function SunIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="4.5" fill="#c9ac38" />
      <g stroke="#d28e56" strokeWidth={1.8} strokeLinecap="round">
        <path d="M12 2v2.3" />
        <path d="M12 19.7V22" />
        <path d="M4.2 4.2l1.6 1.6" />
        <path d="M18.2 18.2l1.6 1.6" />
        <path d="M2 12h2.3" />
        <path d="M19.7 12H22" />
        <path d="M4.2 19.8l1.6-1.6" />
        <path d="M18.2 5.8l1.6-1.6" />
      </g>
    </Svg>
  )
}

export function DoveIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M2 13c2.5-4 6-5 9-3-1-3 0-6 3-8-.3 3 .5 5 2.5 6.3C19 9 21 11 22 14c-3-1.4-5.5-1-7.5.6 2 .2 3.7 1.1 5 2.9-3-.7-5.6-.3-7.8 1.4-2.7-.4-5-1.6-6.7-3.5 1.7.2 3-.1 4-1-2.7.2-5-.2-7-1.4z"
        fill="#88c2df"
      />
      <circle cx="19" cy="6" r="1" fill="#d28e56" />
    </Svg>
  )
}

export function BathtubIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.5 11V6.2a1.8 1.8 0 0 1 3.2-1.1" fill="none" stroke="#64748b" strokeWidth={1.7} strokeLinecap="round" />
      <rect x="2" y="11" width="20" height="7" rx="3.5" fill="#a6dfe6" stroke="#2a7c90" strokeWidth={0.7} />
      <path d="M5 13.5c1 1 2 1 3 0s2-1 3 0 2 1 3 0 2-1 3 0 2 1 3 0" stroke="#dff4f7" strokeWidth={1.1} fill="none" strokeLinecap="round" />
      <rect x="3.2" y="18.3" width="2" height="2.2" rx="0.6" fill="#64748b" />
      <rect x="18.8" y="18.3" width="2" height="2.2" rx="0.6" fill="#64748b" />
    </Svg>
  )
}

export function PuzzleIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M4 4h4.5a1.6 1.6 0 1 1 3 0H16a1 1 0 0 1 1 1v4.5a1.6 1.6 0 1 0 0 3.2V17a1 1 0 0 1-1 1h-4.5a1.6 1.6 0 1 0-3.2 0H4a1 1 0 0 1-1-1v-4.5a1.6 1.6 0 1 1 0-3.2V5a1 1 0 0 1 1-1z"
        fill="#a692df"
        stroke="#6f47ad"
        strokeWidth={0.6}
      />
    </Svg>
  )
}

export function MagnifierIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="10.5" cy="10.5" r="6.5" fill="#d3e6f3" stroke="#378db4" strokeWidth={2} />
      <path d="M19.5 19.5 15 15" stroke="#633b24" strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </Svg>
  )
}

export function LungsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M12 2v7M12 9c-1 1-2 1.5-3 1.8M12 9c1 1 2 1.5 3 1.8"
        fill="none"
        stroke="#929caa"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M6.5 11c-2.5 0-4 2.3-4 5.5S3.8 22 6 22s3-1.8 3-4.3v-6.2c-.8-.3-1.6-.5-2.5-.5z" fill="#db7e8c" />
      <path d="M17.5 11c2.5 0 4 2.3 4 5.5S20.2 22 18 22s-3-1.8-3-4.3v-6.2c.8-.3 1.6-.5 2.5-.5z" fill="#db7e8c" />
    </Svg>
  )
}

export function SparkleIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 2c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6z" fill="#cda744" />
      <path d="M19 15c.3 1.6 1.1 2.4 2.7 2.7-1.6.3-2.4 1.1-2.7 2.7-.3-1.6-1.1-2.4-2.7-2.7 1.6-.3 2.4-1.1 2.7-2.7z" fill="#d67eac" />
    </Svg>
  )
}

export function PoopIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M12 21c-4 0-8-1.3-8-3.8 0-1 .6-1.8 1.6-2.3-.4-.5-.6-1-.6-1.6 0-1.2.9-2.1 2.1-2.4-.2-.4-.3-.8-.3-1.3 0-1.5 1.3-2.6 2.9-2.6.3 0 .6 0 .9.1C11 5.7 12.2 4.6 13.7 4.6c1.7 0 3.1 1.3 3.2 2.9 1.4.2 2.5 1.3 2.5 2.7 0 .5-.1.9-.4 1.3 1.1.4 1.9 1.3 1.9 2.4 0 .6-.2 1.1-.6 1.6 1 .5 1.6 1.3 1.6 2.3 0 2.5-4 3.8-9.9 3.8z"
        fill="#825c26"
      />
      <path d="M9 8.5c1-1.3 2.4-2 4-2" stroke="#cda744" strokeWidth={1.3} strokeLinecap="round" fill="none" />
    </Svg>
  )
}

export function PillIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <g transform="rotate(-30 12 12)">
        <rect x="2.5" y="9.5" width="9.5" height="5" rx="2.5" fill="#c95b5b" />
        <rect x="12" y="9.5" width="9.5" height="5" rx="2.5" fill="#e9edf2" />
        <rect x="2.5" y="9.5" width="19" height="5" rx="2.5" fill="none" stroke="#9a3b3b" strokeWidth={0.5} />
      </g>
    </Svg>
  )
}

export function SnowflakeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <g stroke="#53a8ce" strokeWidth={1.8} strokeLinecap="round">
        <path d="M12 2v20" />
        <path d="M4 7l16 10" />
        <path d="M20 7 4 17" />
        <path d="M8 3l4 4 4-4" />
        <path d="M8 21l4-4 4 4" />
        <path d="M2 9l5 3-5 3" />
        <path d="M22 9l-5 3 5 3" />
      </g>
    </Svg>
  )
}

export function DropletIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 2c4 5.5 7 9.5 7 13a7 7 0 1 1-14 0c0-3.5 3-7.5 7-13z" fill="#53a8ce" />
      <path d="M9 15.5a3 3 0 0 0 2.6 3" stroke="#b6d9eb" strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </Svg>
  )
}

/** Colored paw for the "paw waxed" care marker — distinct from the white
 *  PawIcon used as the app's logo mark, which must stay a flat single tone. */
function PawColorIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <g fill="#92582b">
        <ellipse cx="12" cy="16" rx="5" ry="4" />
        <circle cx="5.5" cy="9" r="2.3" />
        <circle cx="9.4" cy="5.7" r="2.5" />
        <circle cx="14.6" cy="5.7" r="2.5" />
        <circle cx="18.5" cy="9" r="2.3" />
      </g>
    </Svg>
  )
}

/** Maps the emoji already stored in app data (SPECIES_CARE_CATEGORIES / tag lists)
 *  to a crisp custom icon. Species emoji (🐶🐱🦎…) aren't in this map on purpose —
 *  they already depict the right animal and don't need replacing. */
export const EMOJI_ICON_MAP: Record<string, (p: IconProps) => JSX.Element> = {
  "💉": SyringeIcon,
  "🕷️": ShieldIcon,
  "🪱": WormIcon,
  "🦷": ToothIcon,
  "💅": NailClipIcon,
  "🪮": CombIcon,
  "🚶": WalkIcon,
  "🧹": BroomIcon,
  "🤮": VomitIcon,
  "🪶": FeatherIcon,
  "✂️": ScissorsIcon,
  "🥦": LeafIcon,
  "🦴": BoneIcon,
  "☀️": SunIcon,
  "🕊️": DoveIcon,
  "🛁": BathtubIcon,
  "🧩": PuzzleIcon,
  "🔍": MagnifierIcon,
  "🫁": LungsIcon,
  "✨": SparkleIcon,
  "💩": PoopIcon,
  "💊": PillIcon,
  "❄️": SnowflakeIcon,
  "💧": DropletIcon,
  "🐾": PawColorIcon,
}

/** Renders the custom icon for a known emoji, or falls back to the emoji text itself. */
export function Glyph({ icon, className }: { icon: string; className?: string }) {
  const Icon = EMOJI_ICON_MAP[icon]
  if (Icon) return <Icon className={className} />
  return <span className={className}>{icon}</span>
}
