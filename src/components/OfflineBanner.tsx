interface Props {
  isOnline: boolean
  pendingSyncCount: number
}

const OfflineBanner = ({ isOnline, pendingSyncCount }: Props) => {
  if (isOnline && pendingSyncCount === 0) return null

  return (
    <div
      className={`no-print mb-4 rounded-2xl px-4 py-2 text-center text-[11px] font-black uppercase tracking-wider ${
        isOnline
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
          : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
      }`}
      role="status"
    >
      {isOnline
        ? `Synkronoidaan... ${pendingSyncCount} muutosta jäljellä`
        : pendingSyncCount > 0
        ? `Offline-tila — ${pendingSyncCount} muutosta odottaa synkronointia`
        : "Offline-tila — muutokset synkronoituvat kun yhteys palautuu"}
    </div>
  )
}

export default OfflineBanner
