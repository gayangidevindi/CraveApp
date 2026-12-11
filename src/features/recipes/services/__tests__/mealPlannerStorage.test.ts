import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getLocalDateKey,
  getWeekDates,
  readMealPlan,
  removeMealPlanEntry,
  upsertMealPlanEntry,
  type MealPlanEntry,
} from '../mealPlannerStorage';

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

const breakfast: MealPlanEntry = {
  date: '2026-12-14',
  slot: 'breakfast',
  meal: {
    idMeal: '52772',
    strMeal: 'Teriyaki Chicken Casserole',
    strMealThumb:
      'https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg',
  },
};

describe('meal planner storage', () => {
  afterEach(async () => {
    await AsyncStorage.clear();
  });

  it('returns a Monday-first week for any selected date', () => {
    const week = getWeekDates(new Date(2026, 11, 16));
    expect(week.map(getLocalDateKey)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
  });

  it('adds and replaces a meal in the same date and slot', async () => {
    await upsertMealPlanEntry('firebase:user-a', breakfast);
    const replacement: MealPlanEntry = {
      ...breakfast,
      meal: { ...breakfast.meal, idMeal: '52773', strMeal: 'Salmon' },
    };
    await upsertMealPlanEntry('firebase:user-a', replacement);

    await expect(readMealPlan('firebase:user-a')).resolves.toEqual([
      replacement,
    ]);
  });

  it('removes a planned meal and isolates data by account', async () => {
    await upsertMealPlanEntry('firebase:user-a', breakfast);
    await upsertMealPlanEntry('dummyjson:user-b', breakfast);
    await removeMealPlanEntry(
      'firebase:user-a',
      breakfast.date,
      breakfast.slot,
    );

    await expect(readMealPlan('firebase:user-a')).resolves.toEqual([]);
    await expect(readMealPlan('dummyjson:user-b')).resolves.toEqual([
      breakfast,
    ]);
  });
});
