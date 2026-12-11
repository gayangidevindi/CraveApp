import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getLocalDateKey,
  readDailyRecipe,
  saveDailyRecipe,
} from '../dailyRecipeStorage';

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

const meal = {
  idMeal: '52772',
  strMeal: 'Teriyaki Chicken Casserole',
  strMealThumb: 'https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg',
  strCategory: 'Chicken',
  strArea: 'Japanese',
};

describe('daily recipe storage', () => {
  afterEach(async () => {
    await AsyncStorage.clear();
  });

  it('uses the local calendar date rather than a UTC date boundary', () => {
    const date = new Date(2026, 11, 11, 23, 45);
    expect(getLocalDateKey(date)).toBe('2026-12-11');
  });

  it('persists and reads one recipe record for its date', async () => {
    await saveDailyRecipe('2026-12-11', meal);

    await expect(readDailyRecipe()).resolves.toEqual({
      date: '2026-12-11',
      meal,
    });
  });

  it('rejects invalid daily recipe dates instead of saving malformed data', async () => {
    await expect(saveDailyRecipe('not-a-date', meal)).rejects.toThrow(
      'A valid date and recipe are required.',
    );
    await expect(readDailyRecipe()).resolves.toBeNull();
  });
});
