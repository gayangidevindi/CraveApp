import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  addShoppingListItems,
  clearPurchasedShoppingItems,
  deleteShoppingListItem,
  readShoppingList,
  setShoppingItemPurchased,
} from '../shoppingListStorage';

jest.mock('@react-native-async-storage/async-storage', () => {
  const values = new Map<string, string>();

  return {
    __esModule: true,
    default: {
      clear: jest.fn(async () => values.clear()),
      getItem: jest.fn(async (key: string) => values.get(key) ?? null),
      setItem: jest.fn(async (key: string, value: string) =>
        values.set(key, value),
      ),
    },
  };
});

describe('shopping list storage', () => {
  afterEach(async () => {
    await AsyncStorage.clear();
  });

  it('adds unique items but preserves distinct measurements', async () => {
    const entries = await addShoppingListItems('firebase:user-a', [
      { name: '  Chicken ', measure: '200 g', recipeName: 'Soup' },
      { name: 'chicken', measure: '200 g' },
      { name: 'Chicken', measure: '1 lb' },
    ]);

    expect(entries).toHaveLength(2);
    expect(entries.map(({ measure }) => measure)).toEqual(['200 g', '1 lb']);
  });

  it('marks items purchased, removes individual items, and clears purchased items', async () => {
    const entries = await addShoppingListItems('firebase:user-a', [
      { name: 'Chicken', measure: '200 g' },
      { name: 'Salt', measure: '1 tsp' },
      { name: 'Rice', measure: '100 g' },
    ]);
    await setShoppingItemPurchased('firebase:user-a', entries[0]!.id, true);
    await deleteShoppingListItem('firebase:user-a', entries[1]!.id);
    await setShoppingItemPurchased('firebase:user-a', entries[0]!.id, false);
    await setShoppingItemPurchased('firebase:user-a', entries[0]!.id, true);
    await clearPurchasedShoppingItems('firebase:user-a');

    await expect(readShoppingList('firebase:user-a')).resolves.toMatchObject([
      { name: 'Rice', purchased: false },
    ]);
  });

  it('isolates shopping items by provider-prefixed user ID', async () => {
    await addShoppingListItems('firebase:user-a', [{ name: 'Rice' }]);
    await addShoppingListItems('dummyjson:user-a', [{ name: 'Pasta' }]);

    await expect(readShoppingList('firebase:user-a')).resolves.toMatchObject([
      { name: 'Rice' },
    ]);
    await expect(readShoppingList('dummyjson:user-a')).resolves.toMatchObject([
      { name: 'Pasta' },
    ]);
  });
});
