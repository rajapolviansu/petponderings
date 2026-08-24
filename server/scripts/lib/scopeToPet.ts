import type { EntryImageRow } from "./migrateEntryImages.js"
import type { StorageObject } from "./supabaseStorageClient.js"

/**
 * --pet-id is documented as a safe, scoped test run, so it has to actually
 * limit every write the run makes - including orphan quarantine. Without
 * this, a "scoped" run would still download and write every unreferenced
 * object in the whole bucket, for every pet, which defeats the point of
 * scoping down to one pet to try the script out first.
 */
export const filterRowsForPet = (rows: EntryImageRow[], petId: string | undefined): EntryImageRow[] =>
  petId ? rows.filter((row) => row.petId === petId) : rows

export const filterOrphansForPet = (orphans: StorageObject[], petId: string | undefined): StorageObject[] =>
  petId ? orphans.filter((object) => object.path.startsWith(`${petId}/`)) : orphans
