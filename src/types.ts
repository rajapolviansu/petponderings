export interface DiaryEntry {
  id: string;
  date: string;
  food: string;
  water: number;
  weight: number;
  length: number;
  mood: string;
  notes: string;
  image_url?: string | null;
  // Uudet kentät:
  isShedding: boolean;
  hasPooped: boolean;
  calciumGiven: boolean;
  is_brumating: boolean;
}
