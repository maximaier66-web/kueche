// Bauplan der Daten, so wie sie in der Datenbank liegen
import type { Ingredient, Source, Store } from './lib/shopping'

export interface Member { user_id: string; display_name: string }

export interface Recipe {
  id: string
  title: string
  source: Source
  source_url: string | null
  minutes: number | null
  portions: number
  emoji: string
  color: string
  ingredients: Ingredient[]
  steps: string[]
  created_by: string | null
  created_at: string
}

export interface ListRecipe { id: string; recipe_id: string; portions: number; added_by: string | null }
export interface Extra { id: string; name: string; amount: number | null; unit: string; added_by: string | null; created_at: string }

export interface KitchenData {
  household: { id: string; name: string; invite_code: string }
  members: Member[]
  recipes: Recipe[]
  list: ListRecipe[]
  extras: Extra[]
  marks: Record<string, 'done' | 'hidden'>
  overrides: Record<string, string>
  orders: Partial<Record<Store, string[]>>
}

export type RecipeDraft = Omit<Recipe, 'id' | 'created_by' | 'created_at'>
