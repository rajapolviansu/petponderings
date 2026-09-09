import { useEffect, useState } from "react"
import ImageLightbox from "./ImageLightbox"
import { resolveStorageImageUrl } from "../utils/resolveStorageImageUrl"
import { useTranslation } from "../i18n/useTranslation"

interface Props {
  storagePaths: string[]
  date?: string
  onRemove?: (index: number) => void
}

const EntryImages = ({ storagePaths, date = "", onRemove }: Props) => {
  const { t } = useTranslation()
  const [resolvedUrls, setResolvedUrls] = useState<(string | null)[]>([])
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  useEffect(() => {
    let isMounted = true

    const resolveAll = async () => {
      const urls = await Promise.all(
        storagePaths.map((path) => resolveStorageImageUrl(path))
      )
      if (isMounted) setResolvedUrls(urls)
    }

    void resolveAll()

    return () => {
      isMounted = false
    }
  }, [storagePaths])

  const items = storagePaths
    .map((path, index) => ({ path, url: resolvedUrls[index], sourceIndex: index }))
    .filter((item): item is { path: string; url: string; sourceIndex: number } => Boolean(item.url))

  if (items.length === 0) return null

  const openableUrls = items.map((item) => item.url)
  const gridClass =
    items.length === 1 ? "grid-cols-1" : items.length === 2 ? "grid-cols-2" : "grid-cols-3"

  return (
    <>
      <div className={`mt-4 grid gap-2 ${gridClass}`}>
        {items.map((item, displayIndex) => (
            <div
              key={item.path}
              className="relative overflow-hidden rounded-2xl border border-stone-100 bg-stone-50 dark:border-stone-700 dark:bg-stone-800"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(displayIndex)}
                className="block w-full cursor-zoom-in"
                aria-label={t("entryImages.openImage")}
              >
                <img
                  src={item.url}
                  alt={t("entryImages.entryImageAlt", { date })}
                  className="aspect-square w-full object-cover"
                />
              </button>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(item.sourceIndex)}
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-stone-950/60 text-sm font-bold text-white transition hover:bg-red-600"
                  aria-label={t("entryImages.removeImage")}
                >
                  ×
                </button>
              )}
            </div>
        ))}
      </div>

      {lightboxIndex !== null && (
        <ImageLightbox
          images={openableUrls}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </>
  )
}

export default EntryImages
