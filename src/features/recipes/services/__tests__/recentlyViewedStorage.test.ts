import AsyncStorage from '@react-native-async-storage/async-storage';

import { readRecentlyViewed } from '../recentlyViewedStorage';
import type { Meal } from '../mealApi';

jest.mock('@react-native-async-storage/async-storage', () => {
  const values = new Map<string, string>();

  return {
    __esModule: true,
    default: {
      clear: jest.fn(async () => values.clear()),
      getItem: jest.fn(async (key: string) => values.get(key) ?? null),
      setItem: jest.fn(async (key: string, value: string) => {
        values.set(key, value);
      }),
    },
  };
});

describe('recently viewed storage identity migration', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('copies legacy recipe history to the provider key without deleting it', async () => {
    const meal = {
      idMeal: '52772',
      strMeal: 'Teriyaki Chicken',
      strMealThumb: 'https://example.test/teriyaki.jpg',
    } as Meal;
    const legacyKey = 'craveapp.recipes.recently-viewed.v1.42';
    const migratedKey =
      'craveapp.recipes.recently-viewed.v1.dummyjson%3A42';
    const savedValue = JSON.stringify([meal]);
    await AsyncStorage.setItem(legacyKey, savedValue);

    await expect(readRecentlyViewed('dummyjson:42')).resolves.toEqual([meal]);

    await expect(AsyncStorage.getItem(migratedKey)).resolves.toBe(savedValue);
    await expect(AsyncStorage.getItem(legacyKey)).resolves.toBe(savedValue);
  });
});
