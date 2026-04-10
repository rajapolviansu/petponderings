export interface DiaryEntry {
  id: string;
  user_id?: string;
  date: string;
  food: string;
  water: number;
  weight: number;
  length: number;
  mood: string;
  notes: string;
  /** Supabase Storage -objektin polku (vain tiedostolataus) */
  image_path?: string | null;
  // Uudet kentät:
  isShedding: boolean;
  hasPooped: boolean;
  calciumGiven: boolean;
  vitaminGiven: boolean;
  calciumD3Given: boolean;
  is_brumating: boolean;
}
