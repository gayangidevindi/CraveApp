import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

const STORAGE_PREFIX = 'craveapp.recipes.shopping-list.v1.';
const itemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  measure: z.string(),
  purchased: z.boolean(),
  recipeId: z.string().optional(),
  recipeName: z.string().optional(),
  createdAt: z.number().finite(),
});
const itemsSchema = z.array(itemSchema);

export interface ShoppingListItem {
  id: string;
  name: string;
  measure: string;
  purchased: boolean;
  recipeId?: string;
  recipeName?: string;
  createdAt: number;
}

export interface NewShoppingListItem {
  name: string;
  measure?: string;
  recipeId?: string;
  recipeName?: string;
}

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${encodeURIComponent(userId)}`;
}

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function getItemId(name: string, measure: string): string {
  return `${encodeURIComponent(name.toLocaleLowerCase())}.${encodeURIComponent(
    measure.toLocaleLowerCase(),
  )}`;
}

function uniqueItems(items: ShoppingListItem[]): ShoppingListItem[] {
  const itemsById = new Map<string, ShoppingListItem>();
  for (const item of items) {
    itemsById.set(item.id, item);
  }
  return Array.from(itemsById.values());
}

export async function readShoppingList(
  userId: string,
): Promise<ShoppingListItem[]> {
  const storedValue = await AsyncStorage.getItem(getStorageKey(userId));
  if (storedValue === null) {
    return [];
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    throw new Error('The saved shopping list could not be read.');
  }

  const result = itemsSchema.safeParse(parsedValue);
  if (!result.success) {
    throw new Error('The saved shopping list has invalid data.');
  }

  return uniqueItems(result.data);
}

export async function addShoppingListItems(
  userId: string,
  additions: readonly NewShoppingListItem[],
): Promise<ShoppingListItem[]> {
  const existing = await readShoppingList(userId);
  const itemsById = new Map(existing.map((item) => [item.id, item]));

  for (const addition of additions) {
    const name = normalizeText(addition.name);
    const measure = normalizeText(addition.measure ?? '');
    if (!name) {
      continue;
    }

    const id = getItemId(name, measure);
    if (!itemsById.has(id)) {
      itemsById.set(id, {
        id,
        name,
        measure,
        purchased: false,
        ...(addition.recipeId ? { recipeId: addition.recipeId } : {}),
        ...(addition.recipeName ? { recipeName: addition.recipeName } : {}),
        createdAt: Date.now(),
      });
    }
  }

  const next = Array.from(itemsById.values());
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  return next;
}

export async function setShoppingItemPurchased(
  userId: string,
  itemId: string,
  purchased: boolean,
): Promise<ShoppingListItem[]> {
  const existing = await readShoppingList(userId);
  const next = existing.map((item) =>
    item.id === itemId ? { ...item, purchased } : item,
  );
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  return next;
}

export async function deleteShoppingListItem(
  userId: string,
  itemId: string,
): Promise<ShoppingListItem[]> {
  const existing = await readShoppingList(userId);
  const next = existing.filter((item) => item.id !== itemId);
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  return next;
}

export async function clearPurchasedShoppingItems(
  userId: string,
): Promise<ShoppingListItem[]> {
  const existing = await readShoppingList(userId);
  const next = existing.filter((item) => !item.purchased);
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  return next;
}
