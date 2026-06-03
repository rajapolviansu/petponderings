import { supabase } from "../supabaseClient"

export const IMAGE_BUCKET = import.meta.env.VITE_SUPABASE_IMAGE_BUCKET?.trim() || "entry_images"

const bucketIsPublicFlag = import.meta.env.VITE_SUPABASE_IMAGE_BUCKET_PUBLIC?.trim().toLowerCase()
export const BUCKET_IS_PUBLIC = bucketIsPublicFlag === "true" || bucketIsPublicFlag === "1"

export async function resolveStorageImageUrl(storagePath: string): Promise<string | null> {
  const trimmedPath = storagePath.trim()
  if (!trimmedPath) return null

  const { data: signedData, error: signedError } = await supabase.storage
    .from(IMAGE_BUCKET)
    .createSignedUrl(trimmedPath, 60 * 60)

  if (!signedError && signedData?.signedUrl) {
    return signedData.signedUrl
  }

  if (!BUCKET_IS_PUBLIC) {
    return null
  }

  const { data: publicData } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(trimmedPath)
  return publicData.publicUrl || null
}

export async function removeStorageImagePaths(paths: string[]): Promise<void> {
  const trimmedPaths = paths.map((path) => path.trim()).filter(Boolean)
  if (trimmedPaths.length === 0) return

  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove(trimmedPaths)
  if (error) {
    console.error("Kuvien poisto storagesta epäonnistui:", error.message)
  }
}
