interface ConfirmDialogProps {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

const ConfirmDialog = ({ title, message, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) => {
  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-4"
      onClick={onCancel}
      role="presentation"
    >
      <section
        className="w-full max-w-sm rounded-[2rem] border border-surface bg-surface p-6 text-center shadow-2xl shadow-stone-900/35 dark:border-stone-700 dark:bg-stone-900"
        onClick={(event) => event.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
      >
        <h2 className="text-lg font-semibold tracking-tight text-stone-900 dark:text-white">{title}</h2>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">{message}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl bg-stone-100 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-stone-700 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-red-700"
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}

export default ConfirmDialog
