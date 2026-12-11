import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import type { Meal } from './mealApi';
import { getLocalDateKey } from './dailyRecipeStorage';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner';

export interface MealPlanEntry {
  date: string;
  slot: MealSlot;
  meal: Meal;
}

const STORAGE_PREFIX = 'craveapp.recipes.meal-plan.v1.';
const slotSchema = z.enum(['breakfast', 'lunch', 'dinner']);
const mealSchema = z
  .object({
    idMeal: z.string(),
    strMeal: z.string(),
    strMealThumb: z.string(),
    strCategory: z.string().nullish(),
    strArea: z.string().nullish(),
    strInstructions: z.string().nullish(),
  })
  .passthrough();
const entrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot: slotSchema,
  meal: mealSchema,
});
const entriesSchema = z.array(entrySchema);
const slotOrder: Record<MealSlot, number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
};

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${encodeURIComponent(userId)}`;
}

function sortEntries(entries: MealPlanEntry[]): MealPlanEntry[] {
  return [...entries].sort(
    (left, right) =>
      left.date.localeCompare(right.date) ||
      slotOrder[left.slot] - slotOrder[right.slot],
  );
}

export function getWeekDates(date: Date): Date[] {
  const monday = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));

  return Array.from({ length: 7 }, (_, index) => {
    const weekDate = new Date(monday);
    weekDate.setDate(monday.getDate() + index);
    return weekDate;
  });
}

export { getLocalDateKey };

export async function readMealPlan(userId: string): Promise<MealPlanEntry[]> {
  const storedValue = await AsyncStorage.getItem(getStorageKey(userId));
  if (storedValue === null) {
    return [];
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    throw new Error('The saved meal plan could not be read.');
  }

  const result = entriesSchema.safeParse(parsedValue);
  if (!result.success) {
    throw new Error('The saved meal plan has invalid data.');
  }

  return sortEntries(result.data);
}

export async function upsertMealPlanEntry(
  userId: string,
  entry: MealPlanEntry,
): Promise<MealPlanEntry[]> {
  const parsedEntry = entrySchema.safeParse(entry);
  if (!parsedEntry.success) {
    throw new Error('A valid date, meal slot, and recipe are required.');
  }

  const existing = await readMealPlan(userId);
  const next = sortEntries([
    ...existing.filter(
      (item) => item.date !== entry.date || item.slot !== entry.slot,
    ),
    parsedEntry.data,
  ]);
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  return next;
}

export async function removeMealPlanEntry(
  userId: string,
  date: string,
  slot: MealSlot,
): Promise<MealPlanEntry[]> {
  const existing = await readMealPlan(userId);
  const next = existing.filter(
    (entry) => entry.date !== date || entry.slot !== slot,
  );
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  return next;
}
