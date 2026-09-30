export type PetSpecies = "lizard" | "cat" | "dog" | "parrot" | "snake" | "rat" | "hamster" | "other";

/** labelKey is a dot path into the translations tree, e.g. "species.lizard" — resolve it with t(). */
export const SPECIES_OPTIONS: { value: PetSpecies; labelKey: string; icon: string }[] = [
  { value: "lizard", labelKey: "species.lizard", icon: "🦎" },
  { value: "cat", labelKey: "species.cat", icon: "🐱" },
  { value: "dog", labelKey: "species.dog", icon: "🐶" },
  { value: "parrot", labelKey: "species.parrot", icon: "🦜" },
  { value: "snake", labelKey: "species.snake", icon: "🐍" },
  { value: "rat", labelKey: "species.rat", icon: "🐀" },
  { value: "hamster", labelKey: "species.hamster", icon: "🐹" },
  { value: "other", labelKey: "species.other", icon: "🐾" }
];

/** Species whose owners commonly weigh them in kilograms rather than grams. */
export const isKgWeighedSpecies = (species?: string): boolean => species === "cat" || species === "dog";

/**
 * DiaryEntry.weight is always persisted in grams — kg-weighed species only
 * change how it's presented, converting at the UI boundary, so stored values
 * (and reports/charts built from them) stay in one canonical unit regardless
 * of which species entered them or when.
 */
export type WeightUnit = "kg" | "g";

export const getWeightUnit = (species?: string): WeightUnit => (isKgWeighedSpecies(species) ? "kg" : "g");

export const gramsToDisplayWeight = (grams: number, unit: WeightUnit): number =>
  unit === "kg" ? grams / 1000 : grams;

export const displayWeightToGrams = (value: number, unit: WeightUnit): number =>
  unit === "kg" ? Math.round(value * 1000) : value;

export interface SpeciesCareCategory {
  key: string;
  labelKey: string;
  icon: string;
  color: string;
}

/**
 * Species-specific care markers that are not common to every pet (unlike e.g.
 * stool and medication, which have columns of their own). Stored by key in
 * DiaryEntry.care_flags, so new species-specific markers can be added without
 * a database migration per field. Lizards and snakes have their own existing
 * columns (isShedding, calciumGiven etc.), so those are not repeated here.
 */
export const SPECIES_CARE_CATEGORIES: Partial<Record<PetSpecies, SpeciesCareCategory[]>> = {
  dog: [
    { key: "vaccinated", labelKey: "careCategories.vaccinated", icon: "💉", color: "bg-sky-500 text-white" },
    { key: "tickTreatment", labelKey: "careCategories.tickTreatment", icon: "🕷️", color: "bg-lime-600 text-white" },
    { key: "dewormed", labelKey: "careCategories.dewormed", icon: "🪱", color: "bg-teal-600 text-white" },
    { key: "teethBrushed", labelKey: "careCategories.teethBrushed", icon: "🦷", color: "bg-cyan-500 text-white" },
    { key: "nailsTrimmed", labelKey: "careCategories.nailsTrimmed", icon: "💅", color: "bg-pink-400 text-white" },
    { key: "pawWaxed", labelKey: "careCategories.pawWaxed", icon: "🐾", color: "bg-amber-600 text-white" },
    { key: "groomed", labelKey: "careCategories.groomed", icon: "🪮", color: "bg-purple-500 text-white" },
    { key: "walked", labelKey: "careCategories.walked", icon: "🚶", color: "bg-green-500 text-white" },
  ],
  cat: [
    { key: "litterBoxCleaned", labelKey: "careCategories.litterBoxCleaned", icon: "🧹", color: "bg-stone-500 text-white" },
    { key: "nailsTrimmed", labelKey: "careCategories.nailsTrimmed", icon: "💅", color: "bg-pink-400 text-white" },
    { key: "hairballPrevention", labelKey: "careCategories.hairballPrevention", icon: "🤮", color: "bg-lime-500 text-white" },
    { key: "vaccinated", labelKey: "careCategories.vaccinated", icon: "💉", color: "bg-sky-500 text-white" },
    { key: "dewormed", labelKey: "careCategories.dewormed", icon: "🪱", color: "bg-teal-600 text-white" },
    { key: "teethChecked", labelKey: "careCategories.teethChecked", icon: "🦷", color: "bg-cyan-500 text-white" },
  ],
  parrot: [
    { key: "molting", labelKey: "careCategories.molting", icon: "🪶", color: "bg-indigo-500 text-white" },
    { key: "beakNailCheck", labelKey: "careCategories.beakNailCheck", icon: "✂️", color: "bg-amber-500 text-white" },
    { key: "freshFood", labelKey: "careCategories.freshFood", icon: "🥦", color: "bg-green-500 text-white" },
    { key: "cuttlebone", labelKey: "careCategories.cuttlebone", icon: "🦴", color: "bg-yellow-400 text-stone-800" },
    { key: "uvLight", labelKey: "careCategories.uvLight", icon: "☀️", color: "bg-orange-400 text-white" },
    { key: "flightTime", labelKey: "careCategories.flightTime", icon: "🕊️", color: "bg-sky-400 text-white" },
    { key: "bathing", labelKey: "careCategories.bathing", icon: "🛁", color: "bg-cyan-400 text-white" },
  ],
  rat: [
    { key: "cageCleaned", labelKey: "careCategories.cageCleaned", icon: "🧹", color: "bg-stone-500 text-white" },
    { key: "enrichmentAdded", labelKey: "careCategories.enrichmentAdded", icon: "🧩", color: "bg-purple-500 text-white" },
    { key: "teethChecked", labelKey: "careCategories.teethChecked", icon: "🦷", color: "bg-cyan-500 text-white" },
    { key: "tumorCheck", labelKey: "careCategories.tumorCheck", icon: "🔍", color: "bg-rose-500 text-white" },
    { key: "breathingCheck", labelKey: "careCategories.breathingCheck", icon: "🫁", color: "bg-sky-500 text-white" },
  ],
  hamster: [
    { key: "cageCleaned", labelKey: "careCategories.cageCleaned", icon: "🧹", color: "bg-stone-500 text-white" },
    { key: "enrichmentAdded", labelKey: "careCategories.enrichmentAdded", icon: "🧩", color: "bg-purple-500 text-white" },
    { key: "teethChecked", labelKey: "careCategories.teethChecked", icon: "🦷", color: "bg-cyan-500 text-white" },
  ],
};

export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  breed?: string | null;
  age?: number | null;
  notes?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type PetMemberRole = "owner" | "editor" | "viewer";

export interface PetMember {
  id: string;
  pet_id: string;
  user_id?: string | null;
  email?: string | null;
  role: PetMemberRole;
  accepted_at?: string | null;
  created_at: string;
}

export interface DiaryEntry {
  id: string;
  user_id?: string;
  pet_id?: string;
  date: string;
  created_at?: string;
  food: string;
  water: number;
  weight: number;
  length: number;
  mood: string;
  notes: string;
  /** Stored image object paths (at most 3 images) */
  image_paths?: string[] | null;
  /** @deprecated use image_paths — legacy rows from before this field existed */
  image_path?: string | null;
  // Newer fields:
  isShedding: boolean;
  hasPooped: boolean;
  calciumGiven: boolean;
  vitaminGiven: boolean;
  calciumD3Given: boolean;
  is_brumating: boolean;
  medicationGiven: boolean;
  medicationName?: string;
  medicationDosage?: string;
  /** Species-specific care markers by key, see SPECIES_CARE_CATEGORIES. */
  care_flags?: Record<string, boolean> | null;
}
