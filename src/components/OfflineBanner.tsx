import { useTranslation } from "../i18n/useTranslation"

interface Props {
  isOnline: boolean
  pendingSyncCount: number
}

const OfflineBanner = ({ isOnline, pendingSyncCount }: Props) => {
  const { t } = useTranslation()

  if (isOnline && pendingSyncCount === 0) return null

  return (
    <div
      className={`no-print mb-4 rounded-2xl px-4 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider ${
        isOnline
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200"
          : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
      }`}
      role="status"
    >
      {isOnline
        ? pendingSyncCount === 1
          ? t("offlineBanner.syncingOne")
          : t("offlineBanner.syncingOther", { count: pendingSyncCount })
        : pendingSyncCount === 1
        ? t("offlineBanner.offlinePendingOne")
        : pendingSyncCount > 0
        ? t("offlineBanner.offlinePendingOther", { count: pendingSyncCount })
        : t("offlineBanner.offlineNoPending")}
    </div>
  )
}

export default OfflineBanner
