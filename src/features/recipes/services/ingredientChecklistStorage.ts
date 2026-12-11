import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { getLegacyUserStorageId } from '../../../shared/utils/userStorage';

const CHECKLIST_PREFIX = 'craveapp.recipes.checklist.v1.';
const checkedItemsSchema = z.array(z.string());

function getStorageKey(userId: string, recipeId: string): string {
  return `${CHECKLIST_PREFIX}${encodeURIComponent(userId)}.${encodeURIComponent(recipeId)}`;
}

export async function readIngredientChecklist(
  userId: string,
  recipeId: string,
): Promise<string[]> {
  let storedValue = await AsyncStorage.getItem(getStorageKey(userId, recipeId));
  if (storedValue === null) {
    const legacyUserId = getLegacyUserStorageId(userId);
    if (legacyUserId !== null) {
      storedValue = await AsyncStorage.getItem(
        getStorageKey(legacyUserId, recipeId),
      );
      if (storedValue !== null) {
        await AsyncStorage.setItem(
          getStorageKey(userId, recipeId),
          storedValue,
        );
      }
    }
  }
  if (storedValue === null) {
    return [];
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    throw new Error('Saved ingredient checklist could not be read.');
  }

  const result = checkedItemsSchema.safeParse(parsedValue);
  if (!result.success) {
    throw new Error('Saved ingredient checklist has invalid data.');
  }

  return result.data;
}

export async function saveIngredientChecklist(
  userId: string,
  recipeId: string,
  checkedItems: string[],
): Promise<void> {
  await AsyncStorage.setItem(
    getStorageKey(userId, recipeId),
    JSON.stringify(Array.from(new Set(checkedItems))),
  );
}
