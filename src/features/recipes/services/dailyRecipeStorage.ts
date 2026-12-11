import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import type { Meal } from './mealApi';

const DAILY_RECIPE_KEY = 'craveapp.recipes.daily.v1';
const mealSchema = z
  .object({
    idMeal: z.string(),
    strMeal: z.string(),
    strMealThumb: z.string(),
    strCategory: z.string().nullish(),
    strArea: z.string().nullish(),
  })
  .passthrough();
const dailyRecipeSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meal: mealSchema,
});

export interface DailyRecipeRecord {
  date: string;
  meal: Meal;
}

export function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function readDailyRecipe(): Promise<DailyRecipeRecord | null> {
  const storedValue = await AsyncStorage.getItem(DAILY_RECIPE_KEY);
  if (storedValue === null) {
    return null;
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    throw new Error('The saved daily recipe could not be read.');
  }

  const result = dailyRecipeSchema.safeParse(parsedValue);
  if (!result.success) {
    throw new Error('The saved daily recipe has invalid data.');
  }

  return result.data;
}

export async function saveDailyRecipe(
  date: string,
  meal: Meal,
): Promise<void> {
  const result = dailyRecipeSchema.safeParse({ date, meal });
  if (!result.success) {
    throw new Error('A valid date and recipe are required.');
  }

  await AsyncStorage.setItem(DAILY_RECIPE_KEY, JSON.stringify(result.data));
}
