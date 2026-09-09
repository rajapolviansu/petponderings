import { useEffect, useState } from "react"
import { useTranslation } from "../i18n/useTranslation"

interface Props {
  images: string[]
  initialIndex?: number
  onClose: () => void
}

const ImageLightbox = ({ images, initialIndex = 0, onClose }: Props) => {
  const { t } = useTranslation()
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(initialIndex, 0), Math.max(images.length - 1, 0))
  )

  const currentImage = images[index]
  const hasMultiple = images.length > 1
  const hasPrevious = index > 0
  const hasNext = index < images.length - 1

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
      if (event.key === "ArrowLeft" && hasPrevious) setIndex((current) => current - 1)
      if (event.key === "ArrowRight" && hasNext) setIndex((current) => current + 1)
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onClose, hasPrevious, hasNext])

  if (!currentImage) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-4"
      onClick={onClose}
      role="presentation"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 z-10 rounded-full bg-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white transition hover:bg-white/20"
        aria-label={t("imageLightbox.close")}
      >
        {t("imageLightbox.close")}
      </button>

      {hasMultiple && (
        <p className="absolute left-4 top-4 text-[10px] font-black uppercase tracking-widest text-white/70">
          {index + 1} / {images.length}
        </p>
      )}

      {hasPrevious && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            setIndex((current) => current - 1)
          }}
          className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 px-3 py-2 text-lg text-white transition hover:bg-white/20"
          aria-label={t("imageLightbox.previousImage")}
        >
          ‹
        </button>
      )}

      {hasNext && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            setIndex((current) => current + 1)
          }}
          className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 px-3 py-2 text-lg text-white transition hover:bg-white/20"
          aria-label={t("imageLightbox.nextImage")}
        >
          ›
        </button>
      )}

      <img
        src={currentImage}
        alt={t("imageLightbox.enlargedImageAlt")}
        className="max-h-[90dvh] max-w-full object-contain"
        onClick={(event) => event.stopPropagation()}
      />
    </div>
  )
}

export default ImageLightbox
