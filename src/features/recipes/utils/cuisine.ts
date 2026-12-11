import type { MealArea } from '../services/mealApi';

export const popularCuisineAreas = [
  'Japanese',
  'Italian',
  'Mexican',
  'Chinese',
  'British',
  'Thai',
] as const;

const countryCodes: Readonly<Record<string, string>> = {
  China: 'CN',
  Italy: 'IT',
  Japan: 'JP',
  Mexico: 'MX',
  Thailand: 'TH',
  'United Kingdom': 'GB',
  'United States': 'US',
};

export function getCuisineFlag(area: MealArea): string | null {
  const country = area.strCountry?.trim();
  const countryCode = country ? countryCodes[country] : undefined;
  if (!countryCode) {
    return null;
  }

  return Array.from(countryCode, (character) =>
    String.fromCodePoint(127397 + character.charCodeAt(0)),
  ).join('');
}

export function getPopularCuisines(areas: readonly MealArea[]): MealArea[] {
  const areaByName = new Map(
    areas.map((area) => [area.strArea.toLocaleLowerCase(), area]),
  );

  return popularCuisineAreas.flatMap((name) => {
    const area = areaByName.get(name.toLocaleLowerCase());
    return area ? [area] : [];
  });
}
