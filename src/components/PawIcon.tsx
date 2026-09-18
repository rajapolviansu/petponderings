/**
 * The paw silhouette used in the app's favicon and PWA icons (public/favicon.svg),
 * extracted as a component so the same crisp mark can be reused as the app logo
 * inside the UI instead of a platform emoji (which renders inconsistently across
 * OS/browsers).
 */
export function PawIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-hidden="true" className={className} fill="currentColor">
      <ellipse cx="32" cy="39.5" rx="12" ry="9.5" />
      <circle cx="20" cy="24" r="5" />
      <circle cx="28.25" cy="18.75" r="5.5" />
      <circle cx="36.5" cy="18.75" r="5.5" />
      <circle cx="44.5" cy="24" r="5" />
    </svg>
  )
}
