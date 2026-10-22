import { gramsToDisplayWeight, getWeightUnit, PetSpecies, SPECIES_CARE_CATEGORIES } from "../types"

type Translate = (key: string, params?: Record<string, string | number>) => string

/** The document returned by GET /auth/me/export, read defensively since it is typed `unknown` on the client. */
type ExportEntry = {
  date?: string
  food?: string | null
  water?: string | number | null
  weight?: string | number | null
  length?: string | number | null
  notes?: string | null
  hasPooped?: boolean
  isShedding?: boolean
  calciumGiven?: boolean
  vitaminGiven?: boolean
  calciumD3Given?: boolean
  isBrumating?: boolean
  medicationGiven?: boolean
  medicationName?: string | null
  medicationDosage?: string | null
  careFlags?: Record<string, boolean> | null
  images?: unknown[]
}

type ExportFoodItem = { name?: string; info?: string }

type ExportPet = {
  name?: string
  species?: string
  breed?: string | null
  age?: string | number | null
  notes?: string | null
  yourRole?: string
  entries?: ExportEntry[]
  foodGuide?: { content?: string; foodLists?: Record<string, ExportFoodItem[]> | null } | null
}

type ExportDocument = {
  exportedAt?: string
  account?: { email?: string; nickname?: string | null }
  pets?: ExportPet[]
}

// The built-in PDF fonts only cover Latin-1 (enough for Finnish and Swedish letters) plus a few
// punctuation marks, so emoji and other scripts are dropped rather than rendered as garbage.
const toPdfText = (value: unknown): string =>
  String(value ?? "")
    // eslint-disable-next-line no-control-regex
    .replace(/[^\u0009\u000A -~ -ÿ–—‘’“”•…€]/g, "")
    .trim()

const hasValue = (value: unknown) => Number(value) > 0

const formatDate = (value: string | undefined, locale: string) => {
  const [year, month, day] = (value ?? "").split("-")
  if (!year || !month || !day) return value ?? ""
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  })
}

const sortByDateDesc = (entries: ExportEntry[]) =>
  [...entries].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))

/** Builds a human-readable PDF of the account's data from the JSON export document. */
export const buildExportPdf = async (data: unknown, t: Translate, locale: string): Promise<Blob> => {
  // Loaded on demand: the PDF libraries are large and only needed when the user asks for the export.
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")])

  const doc = (data ?? {}) as ExportDocument
  const pdf = new jsPDF({ unit: "mm", format: "a4" })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 15
  const contentWidth = pageWidth - margin * 2
  let y = margin

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      pdf.addPage()
      y = margin
    }
  }

  const writeLines = (text: string, size: number, style: "normal" | "bold" = "normal", gap = 1.5) => {
    if (!text) return
    pdf.setFont("helvetica", style)
    pdf.setFontSize(size)
    const lineHeight = size * 0.4
    for (const line of pdf.splitTextToSize(text, contentWidth) as string[]) {
      ensureSpace(lineHeight)
      pdf.text(line, margin, y + lineHeight * 0.8)
      y += lineHeight
    }
    y += gap
  }

  const createdAt = doc.exportedAt ? new Date(doc.exportedAt) : new Date()
  writeLines(t("privacy.pdfTitle"), 20, "bold", 3)
  writeLines(`${t("privacy.pdfAccount")}: ${toPdfText(doc.account?.email)}`, 10)
  if (doc.account?.nickname) {
    writeLines(`${t("privacy.pdfNickname")}: ${toPdfText(doc.account.nickname)}`, 10)
  }
  writeLines(`${t("printableReport.created")} ${createdAt.toLocaleString(locale)}`, 10, "normal", 4)

  const pets = doc.pets ?? []
  if (pets.length === 0) {
    writeLines(t("privacy.pdfNoPets"), 11)
  }

  for (const [index, pet] of pets.entries()) {
    const petName = toPdfText(pet.name) || t("foodGuide.defaultPetName")
    const entries = sortByDateDesc(pet.entries ?? [])
    const weightUnit = getWeightUnit(pet.species)
    const isReptile = pet.species === "lizard" || pet.species === "snake"
    const showLength = pet.species !== "cat" && pet.species !== "dog"
    const careCategories = SPECIES_CARE_CATEGORIES[pet.species as PetSpecies] ?? []

    if (index > 0) {
      pdf.addPage()
      y = margin
    }
    writeLines(petName, 16, "bold", 2)

    const species = pet.species ? t(`species.${pet.species}`) : ""
    const details = [
      species && `${t("privacy.pdfSpecies")}: ${species}`,
      pet.breed && `${t("privacy.pdfBreed")}: ${toPdfText(pet.breed)}`,
      hasValue(pet.age) && `${t("privacy.pdfAge")}: ${pet.age}`,
      pet.yourRole && `${t("privacy.pdfRole")}: ${t(`petMembers.role${pet.yourRole.charAt(0).toUpperCase()}${pet.yourRole.slice(1)}`)}`
    ].filter(Boolean)
    writeLines(details.join("  |  "), 10)
    writeLines(toPdfText(pet.notes), 10, "normal", 3)

    writeLines(`${t("printableReport.entriesCount")}: ${entries.length}`, 12, "bold", 2)
    if (entries.length > 0) {
      autoTable(pdf, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [
          [
            t("printableReport.tableDate"),
            t("printableReport.tableFood"),
            ...(isReptile ? [t("printableReport.tableWater")] : []),
            t("printableReport.tableWeight"),
            ...(showLength ? [t("printableReport.tableLength")] : []),
            t("printableReport.tableEvents"),
            t("printableReport.tableNotes")
          ]
        ],
        body: entries.map((entry) => {
          const events = [
            entry.hasPooped && t("tags.poop"),
            isReptile && entry.isShedding && t("tags.shed"),
            isReptile && entry.calciumGiven && t("tags.calcium"),
            isReptile && entry.vitaminGiven && t("tags.vitamin"),
            isReptile && entry.calciumD3Given && t("tags.calciumD3"),
            isReptile && entry.isBrumating && t("tags.brumating"),
            entry.medicationGiven &&
              `${t("tags.medicationSingular")}${entry.medicationName ? `: ${toPdfText(entry.medicationName)}` : ""}${
                entry.medicationDosage ? ` (${toPdfText(entry.medicationDosage)})` : ""
              }`,
            ...careCategories.filter((category) => entry.careFlags?.[category.key]).map((category) => t(category.labelKey)),
            entry.images && entry.images.length > 0 && `${t("privacy.pdfImages")}: ${entry.images.length}`
          ]
            .filter(Boolean)
            .join(", ")

          return [
            formatDate(entry.date, locale),
            toPdfText(entry.food) || "-",
            ...(isReptile ? [hasValue(entry.water) ? `${Number(entry.water)} ml` : "-"] : []),
            hasValue(entry.weight) ? `${gramsToDisplayWeight(Number(entry.weight), weightUnit)} ${weightUnit}` : "-",
            ...(showLength ? [hasValue(entry.length) ? `${Number(entry.length)} cm` : "-"] : []),
            events || "-",
            toPdfText(entry.notes) || "-"
          ]
        }),
        styles: { font: "helvetica", fontSize: 8, cellPadding: 1.5, overflow: "linebreak" },
        headStyles: { fillColor: [234, 88, 12] },
        rowPageBreak: "avoid"
      })
      y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
    }

    const guide = pet.foodGuide
    if (guide) {
      writeLines(t("foodGuide.heading"), 12, "bold", 2)
      writeLines(toPdfText(guide.content), 10, "normal", 3)
      for (const [category, label] of [
        ["safe", t("foodGuide.categorySafe")],
        ["treats", t("foodGuide.categoryTreats")],
        ["danger", t("foodGuide.categoryDanger")]
      ] as const) {
        const items = (guide.foodLists?.[category] ?? []).filter((item) => toPdfText(item.name))
        if (items.length === 0) continue
        writeLines(label, 10, "bold", 1)
        for (const item of items) {
          const info = toPdfText(item.info)
          writeLines(`- ${toPdfText(item.name)}${info ? `: ${info}` : ""}`, 9, "normal", 0.5)
        }
        y += 2
      }
    }
  }

  const pageCount = pdf.getNumberOfPages()
  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page)
    pdf.setFont("helvetica", "normal")
    pdf.setFontSize(8)
    pdf.setTextColor(120)
    pdf.text(`${t("printableReport.footer")}  ${page}/${pageCount}`, margin, pageHeight - 8)
  }

  return pdf.output("blob")
}
