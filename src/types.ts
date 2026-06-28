export interface Pet {
  id: string;
  name: string;
  species: string;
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
  /** Supabase Storage -objektien polut (enintään 3 kuvaa) */
  image_paths?: string[] | null;
  /** @deprecated käytä image_paths — vanhat rivit ennen migraatiota */
  image_path?: string | null;
  // Uudet kentät:
  isShedding: boolean;
  hasPooped: boolean;
  calciumGiven: boolean;
  vitaminGiven: boolean;
  calciumD3Given: boolean;
  is_brumating: boolean;
}
