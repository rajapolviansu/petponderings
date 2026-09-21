import { PetSpecies } from "../types"
import { Language } from "./translations"

/**
 * Suggested breed names offered via a <datalist>, not an enforced enum —
 * the breed field always stays free text so any pet fits. Only species with
 * commonly-asked-about subtypes (cat, lizard) get a curated list.
 */
const BREED_SUGGESTIONS: Record<Language, Partial<Record<PetSpecies, string[]>>> = {
  fi: {
    cat: [
      "Sfinx",
      "Maine coon",
      "Persialainen",
      "Brittiläinen lyhytkarva",
      "Siamilainen",
      "Ragdoll",
      "Norjalainen metsäkissa",
      "Burma",
      "Venäjänsininen",
      "Kotikissa / sekarotuinen",
    ],
    lizard: [
      "Parta-agama",
      "Leopardigekko",
      "Kruunugekko",
      "Vihreä leguaani",
      "Sinikielisisilisko",
      "Piikkihäntäagama",
      "Tokeegekko",
      "Panttarililisko",
    ],
  },
  en: {
    cat: [
      "Sphynx",
      "Maine Coon",
      "Persian",
      "British Shorthair",
      "Siamese",
      "Ragdoll",
      "Norwegian Forest Cat",
      "Burmese",
      "Russian Blue",
      "Domestic shorthair / mixed",
    ],
    lizard: [
      "Bearded dragon",
      "Leopard gecko",
      "Crested gecko",
      "Green iguana",
      "Blue-tongued skink",
      "Spiny-tailed agama",
      "Tokay gecko",
      "Monitor lizard",
    ],
  },
}

export const getBreedSuggestions = (species: PetSpecies | undefined, language: Language): string[] =>
  (species && BREED_SUGGESTIONS[language][species]) || []
