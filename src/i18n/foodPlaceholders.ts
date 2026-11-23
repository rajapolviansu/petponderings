import type { PetSpecies } from "../types"

const FOOD_PLACEHOLDER_KEY: Partial<Record<PetSpecies, string>> = {
  lizard: "foodExamples.lizard",
  cat: "foodExamples.cat",
  dog: "foodExamples.dog",
  parrot: "foodExamples.parrot",
  snake: "foodExamples.snake",
  rat: "foodExamples.rat",
  hamster: "foodExamples.hamster",
}

export const getFoodPlaceholderKey = (species?: string | null): string =>
  FOOD_PLACEHOLDER_KEY[species as PetSpecies] ?? "foodExamples.generic"
