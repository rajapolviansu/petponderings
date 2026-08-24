/**
 * One-off migration script: moves images that predate the Supabase -> in-house
 * backend migration out of Supabase Storage and into this backend's
 * STORAGE_DIR, rewriting `entries.image_paths` to the current
 * `<petId>/<entryId>/<uuid>.<ext>` shape so they render again.
 *
 * Background: the old frontend wrote flat `<petId>/<file>` paths directly to
 * Supabase Storage. Those don't match the shape the server now expects
 * (server/src/lib/imageStorage.ts#buildImageStoragePath /
 * src/utils/resolveStorageImageUrl.ts#parseStoragePath) and silently resolve
 * to nothing in the UI - see docs/SUPABASE_MIGRATION_PLAN.md, phase 6 risk:
 * "existing images in Supabase Storage need to be moved to the new storage
 * location before shutting down the old project".
 *
 * This is NOT application code - it isn't wired into the server, isn't built
 * into the Docker image (only `src/` is), and is meant to be run by hand,
 * once, per environment that still has pre-migration images. See
 * server/scripts/README.md for full usage notes, credential handling, and
 * the reasoning behind a few of the decisions below (unresolvable-type
 * images, storage objects with no matching entry).
 *
 * Usage (from server/):
 *   npx tsx scripts/migrateSupabaseStorageImages.ts --supabase-url=... --supabase-key=...
 *   npx tsx scripts/migrateSupabaseStorageImages.ts --credentials-file=./old-supabase-creds.json
 *
 * Run without --apply first (the default): this only reads (from Postgres,
 * via the same DATABASE_URL the backend itself uses, and from Supabase
 * Storage) and prints a survey/dry-run report, no writes anywhere. Re-run
 * with --apply once you're confident and DATABASE_URL/STORAGE_DIR point at a
 * *copy*, not production.
 */
import { writeFile } from "node:fs/promises"
import { readFileSync } from "node:fs"
import path from "node:path"
import readline from "node:readline/promises"
import { parseArgs } from "node:util"
import { buildQuarantineFilename, classifyImagePath } from "./lib/pathClassification.js"
import { migrateEntryImagePaths, type EntryImageRow, type MigrateEntryDeps } from "./lib/migrateEntryImages.js"
import { createSupabaseStorageClient, type SupabaseStorageCredentials, type StorageObject } from "./lib/supabaseStorageClient.js"
import { filterOrphansForPet, filterRowsForPet } from "./lib/scopeToPet.js"

// Loaded lazily (after the --help check below) so `--help` doesn't require a
// working DATABASE_URL/JWT_SECRET just to import src/env.ts, which validates
// the environment as a side effect of import.
//
// This opens its own short-lived connection rather than reusing the shared
// pool in src/db/client.ts: that pool is designed to live for the server
// process's entire lifetime and is never explicitly closed, which would
// leave this one-off script hanging past its last await instead of exiting.
const loadServerModules = async () => {
  const [{ entries }, drizzleOrm, { drizzle }, { default: postgres }, imageStorage, { env }] = await Promise.all([
    import("../src/db/schema.js"),
    import("drizzle-orm"),
    import("drizzle-orm/postgres-js"),
    import("postgres"),
    import("../src/lib/imageStorage.js"),
    import("../src/env.js"),
  ])
  const queryClient = postgres(env.DATABASE_URL, { max: 1 })
  const db = drizzle(queryClient)
  return { db, entries, eq: drizzleOrm.eq, closeDb: () => queryClient.end(), ...imageStorage }
}

type ServerModules = Awaited<ReturnType<typeof loadServerModules>>

interface CliOptions {
  supabaseUrl?: string
  supabaseKey?: string
  credentialsFile?: string
  bucket: string
  apply: boolean
  yes: boolean
  petId?: string
  report: string
  help: boolean
}

const parseCliArgs = (argv: string[]): CliOptions => {
  const { values } = parseArgs({
    args: argv,
    options: {
      "supabase-url": { type: "string" },
      "supabase-key": { type: "string" },
      "credentials-file": { type: "string" },
      bucket: { type: "string", default: "entry_images" },
      apply: { type: "boolean", default: false },
      yes: { type: "boolean", default: false },
      "pet-id": { type: "string" },
      report: { type: "string", default: "storage-migration-report.json" },
      help: { type: "boolean", default: false },
    },
  })
  return {
    supabaseUrl: values["supabase-url"],
    supabaseKey: values["supabase-key"],
    credentialsFile: values["credentials-file"],
    bucket: values.bucket ?? "entry_images",
    apply: values.apply ?? false,
    yes: values.yes ?? false,
    petId: values["pet-id"],
    report: values.report ?? "storage-migration-report.json",
    help: values.help ?? false,
  }
}

const printHelp = (): void => {
  console.log(`Migrate pre-migration Supabase Storage images into STORAGE_DIR.

Options:
  --credentials-file=<path>     JSON file {"url": "...", "serviceRoleKey": "..."} - preferred over the two flags
                                 below, which usually end up in shell history / process listings
  --supabase-url=<url>          Old Supabase project URL (Project Settings -> API)
  --supabase-key=<key>          Old Supabase project's service_role key (same page)
  --bucket=<name>                Storage bucket to read (default: entry_images)
  --pet-id=<uuid>                 Limit the migration - including orphan quarantine - to one pet (for a scoped test run)
  --apply                        Actually write files and update the database (default: dry-run/survey only)
  --yes                          Skip the interactive confirmation prompt before --apply writes anything
  --report=<path>                 Where to write the JSON report (default: ./storage-migration-report.json)
  --help                          Show this help

Credentials are never read from environment variables - pass them explicitly via
the flags above or --credentials-file. See scripts/README.md for the full picture,
including why a --apply run also quarantines storage objects that don't belong to
any entry instead of migrating them.`)
}

const loadCredentials = (options: CliOptions): SupabaseStorageCredentials => {
  if (options.credentialsFile) {
    const raw = JSON.parse(readFileSync(path.resolve(options.credentialsFile), "utf8"))
    const url = raw.url ?? raw.supabaseUrl
    const serviceRoleKey = raw.serviceRoleKey ?? raw.service_role_key ?? raw.key
    if (!url || !serviceRoleKey) {
      throw new Error(`--credentials-file must contain {"url": "...", "serviceRoleKey": "..."}`)
    }
    return { url, serviceRoleKey }
  }
  if (!options.supabaseUrl || !options.supabaseKey) {
    throw new Error("Supabase credentials required: pass --supabase-url and --supabase-key, or --credentials-file (see --help).")
  }
  return { url: options.supabaseUrl, serviceRoleKey: options.supabaseKey }
}

interface SurveyStats {
  totalEntries: number
  totalImagePaths: number
  newShapeCount: number
  oldFlatCount: number
  unknownShapeCount: number
  oldFlatFoundInStorage: number
  oldFlatMissingFromStorage: number
  totalStorageObjects: number
  orphanStorageObjects: number
}

const surveyPaths = (
  rows: EntryImageRow[],
  storageObjects: StorageObject[]
): SurveyStats & { referenced: Set<string>; orphans: StorageObject[]; candidateRows: EntryImageRow[] } => {
  const referenced = new Set<string>()
  let newShapeCount = 0
  let oldFlatCount = 0
  let unknownShapeCount = 0
  let totalImagePaths = 0

  for (const row of rows) {
    for (const storagePath of row.imagePaths) {
      totalImagePaths++
      referenced.add(storagePath)
      const shape = classifyImagePath(storagePath)
      if (shape === "new") newShapeCount++
      else if (shape === "old-flat") oldFlatCount++
      else unknownShapeCount++
    }
  }

  const storagePathSet = new Set(storageObjects.map((object) => object.path))
  const oldFlatFoundInStorage = rows
    .flatMap((row) => row.imagePaths)
    .filter((storagePath) => classifyImagePath(storagePath) === "old-flat" && storagePathSet.has(storagePath)).length

  const orphans = storageObjects.filter((object) => !referenced.has(object.path))
  const candidateRows = rows.filter((row) => row.imagePaths.some((storagePath) => classifyImagePath(storagePath) === "old-flat"))

  return {
    totalEntries: rows.length,
    totalImagePaths,
    newShapeCount,
    oldFlatCount,
    unknownShapeCount,
    oldFlatFoundInStorage,
    oldFlatMissingFromStorage: oldFlatCount - oldFlatFoundInStorage,
    totalStorageObjects: storageObjects.length,
    orphanStorageObjects: orphans.length,
    referenced,
    orphans,
    candidateRows,
  }
}

const printSurvey = (stats: SurveyStats): void => {
  console.log("\n--- Survey ---")
  console.log(`Entries with at least one image: checked ${stats.totalEntries}, ${stats.totalImagePaths} image_paths total`)
  console.log(`  already new shape (petId/entryId/file):  ${stats.newShapeCount}`)
  console.log(`  old-flat shape (petId/file), pre-migration Supabase Storage: ${stats.oldFlatCount}`)
  console.log(`    of which found in Supabase Storage:   ${stats.oldFlatFoundInStorage}`)
  console.log(`    of which missing from storage (dangling, will be cleared): ${stats.oldFlatMissingFromStorage}`)
  console.log(`  unknown/other shape (left untouched):    ${stats.unknownShapeCount}`)
  console.log(`Supabase Storage bucket objects: ${stats.totalStorageObjects} total, ${stats.orphanStorageObjects} not referenced by any entry (orphans)`)
  console.log("--------------\n")
}

const confirmApply = async (candidateCount: number, orphanCount: number, options: CliOptions): Promise<boolean> => {
  if (options.yes) return true
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = await rl.question(
      `About to WRITE: rewrite image_paths on ${candidateCount} entries, save files under STORAGE_DIR, ` +
        `and quarantine ${orphanCount} unreferenced storage objects under STORAGE_DIR/_unmigrated-orphans/.\n` +
        `Make sure DATABASE_URL and STORAGE_DIR point at a COPY, not production. Type "yes" to continue: `
    )
    return answer.trim().toLowerCase() === "yes"
  } finally {
    rl.close()
  }
}

interface ApplyReport {
  migrated: { entryId: string; oldPath: string; newPath: string }[]
  dangling: { entryId: string; path: string }[]
  unsupported: { entryId: string; path: string }[]
  quarantinedOrphans: { originalPath: string; quarantinePath: string }[]
  errors: { entryId?: string; path?: string; error: string }[]
}

const applyMigration = async (
  candidateRows: EntryImageRow[],
  orphans: StorageObject[],
  bucket: string,
  storage: ReturnType<typeof createSupabaseStorageClient>,
  server: ServerModules
): Promise<ApplyReport> => {
  const deps: MigrateEntryDeps = {
    bucket,
    downloadObject: storage.downloadObject,
    sniffImageMimeType: server.sniffImageMimeType,
    isAllowedMimeType: (mimeType) => (server.ALLOWED_IMAGE_MIME_TYPES as string[]).includes(mimeType),
    buildImageStoragePath: server.buildImageStoragePath,
    saveImageFile: server.saveImageFile,
    deleteImageFile: server.deleteImageFile,
  }

  const report: ApplyReport = { migrated: [], dangling: [], unsupported: [], quarantinedOrphans: [], errors: [] }

  for (const row of candidateRows) {
    try {
      const result = await migrateEntryImagePaths(row, deps)
      if (result.changed) {
        await server.db.update(server.entries).set({ imagePaths: result.newImagePaths }).where(server.eq(server.entries.id, row.id))
      }
      report.migrated.push(...result.migrated.map((m) => ({ entryId: row.id, ...m })))
      report.dangling.push(...result.dangling.map((storagePath) => ({ entryId: row.id, path: storagePath })))
      report.unsupported.push(...result.unsupported.map((storagePath) => ({ entryId: row.id, path: storagePath })))
      console.log(
        `entry ${row.id}: ${result.migrated.length} migrated, ${result.dangling.length} dangling cleared, ${result.unsupported.length} left unchanged (unsupported type)`
      )
    } catch (error) {
      console.error(`entry ${row.id} failed:`, error)
      report.errors.push({ entryId: row.id, error: String(error) })
    }
  }

  console.log(`Quarantining ${orphans.length} storage objects that don't belong to any entry...`)
  for (const object of orphans) {
    try {
      const downloaded = await storage.downloadObject(bucket, object.path)
      if (!downloaded) continue // listed a moment ago but gone now; nothing to quarantine
      const quarantinePath = `_unmigrated-orphans/${buildQuarantineFilename(object.path)}`
      await server.saveImageFile(quarantinePath, downloaded.data)
      report.quarantinedOrphans.push({ originalPath: object.path, quarantinePath })
    } catch (error) {
      console.error(`failed to quarantine ${object.path}:`, error)
      report.errors.push({ path: object.path, error: String(error) })
    }
  }

  return report
}

const main = async (): Promise<void> => {
  const options = parseCliArgs(process.argv.slice(2))
  if (options.help) {
    printHelp()
    return
  }

  const credentials = loadCredentials(options)
  const storage = createSupabaseStorageClient(credentials)
  const server = await loadServerModules()

  try {
    console.log("Reading entries from the database...")
    const rows: EntryImageRow[] = await server.db
      .select({ id: server.entries.id, petId: server.entries.petId, imagePaths: server.entries.imagePaths })
      .from(server.entries)

    console.log(`Listing objects in Supabase Storage bucket "${options.bucket}"...`)
    const storageObjects = await storage.listAllObjects(options.bucket)

    const stats = surveyPaths(rows, storageObjects)
    printSurvey(stats)

    // --pet-id is documented as a scoped test run, so every write it can
    // trigger - entry rewrites *and* orphan quarantine - has to be scoped
    // to that pet's own storage prefix, not just the entry rewrites.
    const scopedCandidateRows = filterRowsForPet(stats.candidateRows, options.petId)
    const scopedOrphans = filterOrphansForPet(stats.orphans, options.petId)

    if (!options.apply) {
      console.log(
        `Dry run only - nothing was written. ${scopedCandidateRows.length} entries have old-flat paths to migrate` +
          (options.petId ? ` for pet ${options.petId}` : "") +
          `. Re-run with --apply (against a copy of the database!) to perform the migration.`
      )
      // `survey` below is the unscoped, whole-bucket picture; everything
      // else in this report reflects --pet-id when it's set. Spreading
      // `stats` wholesale here would leak the *global* candidateRows/counts
      // into what's meant to read as a scoped-run preview.
      const { referenced: _referenced, orphans: _orphans, candidateRows: _candidateRows, ...survey } = stats
      await writeFile(
        path.resolve(options.report),
        JSON.stringify(
          {
            mode: "dry-run",
            petId: options.petId ?? null,
            survey,
            scopedCandidateEntryIds: scopedCandidateRows.map((row) => row.id),
            scopedOrphans: scopedOrphans.map((o) => o.path),
          },
          null,
          2
        )
      )
      console.log(`Report written to ${path.resolve(options.report)}`)
      return
    }

    const confirmed = await confirmApply(scopedCandidateRows.length, scopedOrphans.length, options)
    if (!confirmed) {
      console.log("Aborted - nothing was written.")
      return
    }

    const report = await applyMigration(scopedCandidateRows, scopedOrphans, options.bucket, storage, server)
    await writeFile(path.resolve(options.report), JSON.stringify({ mode: "apply", ...report }, null, 2))

    console.log(
      `\nDone. Migrated ${report.migrated.length} images, cleared ${report.dangling.length} dangling references, ` +
        `left ${report.unsupported.length} unchanged (unsupported type), quarantined ${report.quarantinedOrphans.length} orphan objects, ` +
        `${report.errors.length} errors. Full report: ${path.resolve(options.report)}`
    )
    if (report.errors.length > 0) process.exitCode = 1
  } finally {
    await server.closeDb()
  }
}

try {
  await main()
} catch (error) {
  console.error("Migration script failed:", error)
  process.exit(1)
}
