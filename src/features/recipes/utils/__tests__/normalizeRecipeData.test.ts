import { cuisineOptions } from '../../../profile/types/profileTypes';
import {
  intersectRecipesById,
  normalizeUniqueAreas,
  normalizeUniqueCategories,
  normalizeUniqueStrings,
  uniqueRecipesById,
} from '../normalizeRecipeData';
import { getCuisineFlag, getPopularCuisines } from '../cuisine';

describe('recipe data normalization', () => {
  it('only recommends popular cuisines present in TheMealDB area data', () => {
    const areas = [
      { strArea: 'Italian', strCountry: 'Italy' },
      { strArea: 'Indian', strCountry: 'India' },
      { strArea: 'Japanese', strCountry: 'Japan' },
    ];

    expect(getPopularCuisines(areas).map(({ strArea }) => strArea)).toEqual([
      'Japanese',
      'Italian',
    ]);
    expect(getCuisineFlag(areas[2])).toBe('🇯🇵');
  });

  it('trims cuisine names and removes case-insensitive duplicates and invalid values', () => {
    expect(
      normalizeUniqueStrings([
        ' Dominican ',
        'dominican',
        '  Italian',
        'ITALIAN ',
        '',
        '   ',
        null,
        42,
      ]),
    ).toEqual(['Dominican', 'Italian']);
  });

  it('deduplicates values merged from API cuisines and default options', () => {
    const apiCuisines = ['Dominican', 'Japanese', 'Indian'];
    const merged = normalizeUniqueStrings([
      ...apiCuisines,
      ...cuisineOptions,
    ]);

    expect(merged.filter((cuisine) => cuisine.toLowerCase() === 'indian'))
      .toHaveLength(1);
    expect(merged).toContain('Dominican');
    expect(merged).toContain('Mediterranean');
  });

  it('normalizes and deduplicates area records while preserving API fields', () => {
    const areas = normalizeUniqueAreas([
      { strArea: ' Dominican ', strCountry: 'Dominica' },
      { strArea: 'dominican', strCountry: 'Dominican Republic' },
      { strArea: '   ', strCountry: 'Invalid' },
    ]);

    expect(areas).toEqual([
      { strArea: 'Dominican', strCountry: 'Dominica' },
    ]);
  });

  it('normalizes categories and removes duplicate IDs or names', () => {
    const category = (
      idCategory: string,
      strCategory: string,
    ) => ({
      idCategory,
      strCategory,
      strCategoryThumb: '',
      strCategoryDescription: '',
    });

    expect(
      normalizeUniqueCategories([
        category('1', ' Chicken '),
        category('2', 'chicken'),
        category('1', 'Seafood'),
        category('3', '   '),
        category(' ', 'Dessert'),
      ]),
    ).toEqual([category('1', 'Chicken')]);
  });

  it('keeps the first recipe for each trimmed recipe ID', () => {
    const recipes = uniqueRecipesById([
      { idMeal: '52772', strMeal: 'First' },
      { idMeal: ' 52772 ', strMeal: 'Duplicate' },
      { idMeal: '52773', strMeal: 'Second' },
      { idMeal: ' ', strMeal: 'Invalid ID' },
    ]);

    expect(recipes).toEqual([
      { idMeal: '52772', strMeal: 'First' },
      { idMeal: '52773', strMeal: 'Second' },
    ]);
  });

  it('intersects recipe filters by normalized ID and preserves the first filter data', () => {
    expect(
      intersectRecipesById(
        [
          { idMeal: ' 52772 ', strMeal: 'Japanese meal' },
          { idMeal: '52773', strMeal: 'Other Japanese meal' },
          { idMeal: '52772', strMeal: 'Duplicate' },
        ],
        [{ idMeal: '52772' }, { idMeal: '52772' }, { idMeal: '99999' }],
      ),
    ).toEqual([{ idMeal: '52772', strMeal: 'Japanese meal' }]);
  });
});
