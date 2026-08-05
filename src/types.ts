export type PetSpecies = "lizard" | "cat" | "dog" | "parrot" | "snake" | "rat" | "hamster" | "other";

export const SPECIES_OPTIONS: { value: PetSpecies; label: string; icon: string }[] = [
  { value: "lizard", label: "Lisko", icon: "🦎" },
  { value: "cat", label: "Kissa", icon: "🐱" },
  { value: "dog", label: "Koira", icon: "🐶" },
  { value: "parrot", label: "Papukaija", icon: "🦜" },
  { value: "snake", label: "Käärme", icon: "🐍" },
  { value: "rat", label: "Rotta", icon: "🐀" },
  { value: "hamster", label: "Hamsteri", icon: "🐹" },
  { value: "other", label: "Muu", icon: "🐾" }
];

export interface SpeciesCareCategory {
  key: string;
  label: string;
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
    { key: "vaccinated", label: "Rokote", icon: "💉", color: "bg-sky-500 text-white" },
    { key: "tickTreatment", label: "Punkkilääke", icon: "🕷️", color: "bg-lime-600 text-white" },
    { key: "dewormed", label: "Madotus", icon: "🪱", color: "bg-teal-600 text-white" },
    { key: "teethBrushed", label: "Hampaat", icon: "🦷", color: "bg-cyan-500 text-white" },
    { key: "nailsTrimmed", label: "Kynnet", icon: "💅", color: "bg-pink-400 text-white" },
    { key: "pawWaxed", label: "Tassuvaha", icon: "🐾", color: "bg-amber-600 text-white" },
    { key: "groomed", label: "Turkinhoito", icon: "🪮", color: "bg-purple-500 text-white" },
    { key: "walked", label: "Ulkoilu", icon: "🚶", color: "bg-green-500 text-white" },
  ],
  cat: [
    { key: "litterBoxCleaned", label: "Hiekkalaatikko", icon: "🧹", color: "bg-stone-500 text-white" },
    { key: "nailsTrimmed", label: "Kynnet", icon: "💅", color: "bg-pink-400 text-white" },
    { key: "hairballPrevention", label: "Karvapallo", icon: "🧴", color: "bg-lime-500 text-white" },
    { key: "vaccinated", label: "Rokote", icon: "💉", color: "bg-sky-500 text-white" },
    { key: "dewormed", label: "Madotus", icon: "🪱", color: "bg-teal-600 text-white" },
    { key: "teethChecked", label: "Hampaat", icon: "🦷", color: "bg-cyan-500 text-white" },
  ],
  parrot: [
    { key: "molting", label: "Sulkasato", icon: "🪶", color: "bg-indigo-500 text-white" },
    { key: "beakNailCheck", label: "Nokka & kynnet", icon: "✂️", color: "bg-amber-500 text-white" },
    { key: "freshFood", label: "Tuoreruoka", icon: "🥦", color: "bg-green-500 text-white" },
    { key: "cuttlebone", label: "Kalkkikivi", icon: "🦴", color: "bg-yellow-400 text-stone-800" },
    { key: "uvLight", label: "UV-valo", icon: "☀️", color: "bg-orange-400 text-white" },
    { key: "flightTime", label: "Lentoaika", icon: "🕊️", color: "bg-sky-400 text-white" },
    { key: "bathing", label: "Kylpy", icon: "🛁", color: "bg-cyan-400 text-white" },
  ],
  rat: [
    { key: "cageCleaned", label: "Häkin siivous", icon: "🧹", color: "bg-stone-500 text-white" },
    { key: "enrichmentAdded", label: "Virikkeet", icon: "🧩", color: "bg-purple-500 text-white" },
    { key: "teethChecked", label: "Hampaat", icon: "🦷", color: "bg-cyan-500 text-white" },
    { key: "tumorCheck", label: "Kasvaintarkistus", icon: "🔍", color: "bg-rose-500 text-white" },
    { key: "breathingCheck", label: "Hengitys", icon: "🫁", color: "bg-sky-500 text-white" },
  ],
  hamster: [
    { key: "cageCleaned", label: "Häkin siivous", icon: "🧹", color: "bg-stone-500 text-white" },
    { key: "enrichmentAdded", label: "Virikkeet", icon: "🧩", color: "bg-purple-500 text-white" },
    { key: "teethChecked", label: "Hampaat", icon: "🦷", color: "bg-cyan-500 text-white" },
  ],
};

export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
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
  /** Supabase Storage object paths (at most 3 images) */
  image_paths?: string[] | null;
  /** @deprecated use image_paths — legacy rows from before the migration */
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
