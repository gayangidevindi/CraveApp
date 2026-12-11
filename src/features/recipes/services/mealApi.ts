import NetInfo from '@react-native-community/netinfo';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { z } from 'zod';

import {
  readRecipeCache,
  writeRecipeCache,
} from './recipeCache';
import { saveLastRecipeSync } from './recipeSyncStorage';
import { recipeSyncUpdated } from '../state/recipeSyncSlice';
import {
  normalizeUniqueAreas,
  normalizeUniqueCategories,
  uniqueRecipesById,
} from '../utils/normalizeRecipeData';

const MEAL_API_BASE_URL = 'https://www.themealdb.com/api/json/v1/1/';
const networkBaseQuery = fetchBaseQuery({ baseUrl: MEAL_API_BASE_URL });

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

const mealDetailsSchema = mealSchema.extend({
  strTags: z.string().nullish(),
  strYoutube: z.string().nullish(),
});

const categorySchema = z
  .object({
    idCategory: z.string(),
    strCategory: z.string(),
    strCategoryThumb: z.string(),
    strCategoryDescription: z.string(),
  })
  .passthrough();

const mealListResponseSchema = z.object({
  meals: z.array(mealSchema).nullable().optional(),
});

const mealDetailsResponseSchema = z.object({
  meals: z.array(mealDetailsSchema).nullable().optional(),
});

const categoriesResponseSchema = z.object({
  categories: z.array(categorySchema).nullable().optional(),
});

const ingredientSchema = z
  .object({
    idIngredient: z.string(),
    strIngredient: z.string(),
    strThumb: z.string().nullish(),
  })
  .passthrough();
const ingredientsResponseSchema = z.object({
  meals: z.array(ingredientSchema).nullable().optional(),
});

const areaSchema = z
  .object({
    strArea: z.string(),
    strCountry: z.string().nullish(),
  })
  .passthrough();
const areasResponseSchema = z.object({
  meals: z.array(areaSchema).nullable().optional(),
});

function getUrlParameter(args: unknown, name: string): string | null {
  const url =
    typeof args === 'string'
      ? args
      : typeof args === 'object' &&
          args !== null &&
          'url' in args &&
          typeof args.url === 'string'
        ? args.url
        : null;

  if (url === null) {
    return null;
  }

  const queryStart = url.indexOf('?');
  if (queryStart < 0) {
    return null;
  }

  const query = url.slice(queryStart + 1).split('#', 1)[0];
  const encodedValue = query
    .split('&')
    .map((parameter) => parameter.split('=', 2))
    .find(([key]) => key === name)?.[1];

  if (encodedValue === undefined) {
    return null;
  }

  try {
    return decodeURIComponent(encodedValue.replace(/\+/g, ' '));
  } catch {
    return null;
  }
}

function getCacheKey(endpoint: string, args: unknown): string | null {
  switch (endpoint) {
    case 'getMealCategories':
      return 'categories';
    case 'getFeaturedMeal':
      return 'featured';
    case 'getRandomMeal':
      return 'random';
    case 'getMealAreas':
      return 'areas';
    case 'getMealIngredients':
      return 'ingredients';
    case 'searchMeals': {
      const searchTerm = getUrlParameter(args, 's');
      return searchTerm === null
        ? null
        : `search.${encodeURIComponent(searchTerm.trim().toLowerCase())}`;
    }
    case 'filterMealsByCategory': {
      const category = getUrlParameter(args, 'c');
      return category === null
        ? null
        : `category.${encodeURIComponent(category.trim().toLowerCase())}`;
    }
    case 'filterMealsByArea': {
      const area = getUrlParameter(args, 'a');
      return area === null
        ? null
        : `area.${encodeURIComponent(area.trim().toLowerCase())}`;
    }
    case 'filterMealsByIngredient': {
      const ingredient = getUrlParameter(args, 'i');
      return ingredient === null
        ? null
        : `ingredient.${encodeURIComponent(ingredient.trim().toLowerCase())}`;
    }
    case 'getRecipeDetails': {
      const recipeId = getUrlParameter(args, 'i');
      return recipeId === null
        ? null
        : `details.${encodeURIComponent(recipeId)}`;
    }
    default:
      return null;
  }
}

function getCacheSchema(endpoint: string): z.ZodType<unknown> | null {
  switch (endpoint) {
    case 'getMealCategories':
      return categoriesResponseSchema;
    case 'getMealAreas':
      return areasResponseSchema;
    case 'getMealIngredients':
      return ingredientsResponseSchema;
    case 'getRandomMeal':
      return mealListResponseSchema;
    case 'getRecipeDetails':
      return mealDetailsResponseSchema;
    case 'searchMeals':
    case 'filterMealsByCategory':
    case 'filterMealsByArea':
    case 'filterMealsByIngredient':
    case 'getFeaturedMeal':
      return mealListResponseSchema;
    default:
      return null;
  }
}

function normalizeCachedResponse(endpoint: string, response: unknown): unknown {
  if (endpoint === 'getMealCategories') {
    const parsed = categoriesResponseSchema.parse(response);
    return {
      ...parsed,
      categories:
        parsed.categories == null
          ? parsed.categories
          : normalizeUniqueCategories(parsed.categories),
    };
  }

  if (endpoint === 'getMealAreas') {
    const parsed = areasResponseSchema.parse(response);
    return {
      ...parsed,
      meals:
        parsed.meals == null ? parsed.meals : normalizeUniqueAreas(parsed.meals),
    };
  }

  if (endpoint === 'getMealIngredients') {
    const parsed = ingredientsResponseSchema.parse(response);
    return {
      ...parsed,
      meals:
        parsed.meals === null || parsed.meals === undefined
          ? parsed.meals
          : normalizeMealIngredients(parsed.meals),
    };
  }

  const parsed =
    endpoint === 'getRecipeDetails'
      ? mealDetailsResponseSchema.parse(response)
      : mealListResponseSchema.parse(response);

  return {
    ...parsed,
    meals:
      parsed.meals == null ? parsed.meals : uniqueRecipesById(parsed.meals),
  };
}

function hasNonEmptyArray(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0;
}

function normalizeMealIngredients(
  ingredients: readonly MealIngredient[],
): MealIngredient[] {
  const seen = new Set<string>();

  return ingredients.flatMap((ingredient) => {
    const strIngredient = ingredient.strIngredient.trim();
    const key = strIngredient.toLocaleLowerCase();
    if (!strIngredient || seen.has(key)) {
      return [];
    }

    seen.add(key);
    return [
      {
        idIngredient: ingredient.idIngredient,
        strIngredient,
        strThumb: ingredient.strThumb,
      },
    ];
  });
}

function hasCacheableData(endpoint: string, response: unknown): boolean {
  if (typeof response !== 'object' || response === null) {
    return false;
  }

  if (endpoint === 'getMealCategories' && 'categories' in response) {
    return hasNonEmptyArray(response.categories);
  }

  if (endpoint === 'getMealAreas' && 'meals' in response) {
    return hasNonEmptyArray(response.meals);
  }

  if ('meals' in response) {
    return hasNonEmptyArray(response.meals);
  }

  return false;
}

function isOfflineState(state: unknown): boolean {
  if (
    typeof state === 'object' &&
    state !== null &&
    'network' in state &&
    typeof state.network === 'object' &&
    state.network !== null &&
    'isOffline' in state.network
  ) {
    return state.network.isOffline === true;
  }

  return false;
}

async function isDeviceOffline(state: unknown): Promise<boolean> {
  if (isOfflineState(state)) {
    return true;
  }

  try {
    const network = await NetInfo.fetch();
    return (
      network.isConnected === false ||
      network.isInternetReachable === false
    );
  } catch {
    return false;
  }
}

async function getCachedResponse(
  endpoint: string,
  cacheKey: string,
  schema: z.ZodType<unknown>,
): Promise<
  | { data: unknown }
  | {
      error: {
        status: 'CUSTOM_ERROR';
        error: string;
      };
    }
> {
  try {
    const data = await readRecipeCache(cacheKey, schema);

    if (data !== null) {
      return { data: normalizeCachedResponse(endpoint, data) };
    }

    return {
      error: {
        status: 'CUSTOM_ERROR',
        error: 'No cached recipe data is available while offline.',
      },
    };
  } catch {
    return {
      error: {
        status: 'CUSTOM_ERROR',
        error: 'Saved recipe data could not be read.',
      },
    };
  }
}

const baseQueryWithOfflineCache: typeof networkBaseQuery = async (
  args,
  api,
  extraOptions,
) => {
  const cacheKey = getCacheKey(api.endpoint, args);
  const cacheSchema = getCacheSchema(api.endpoint);

  if (cacheKey === null || cacheSchema === null) {
    return networkBaseQuery(args, api, extraOptions);
  }

  if (await isDeviceOffline(api.getState())) {
    return getCachedResponse(api.endpoint, cacheKey, cacheSchema);
  }

  const response = await networkBaseQuery(args, api, extraOptions);

  if ('error' in response && response.error !== undefined) {
    const shouldTryCache =
      response.error.status === 'FETCH_ERROR' ||
      response.error.status === 'TIMEOUT_ERROR' ||
      (typeof response.error.status === 'number' &&
        response.error.status >= 500);

    if (shouldTryCache) {
      const cachedResponse = await getCachedResponse(
        api.endpoint,
        cacheKey,
        cacheSchema,
      );
      if ('data' in cachedResponse) {
        return cachedResponse;
      }

      if (await isDeviceOffline(api.getState())) {
        return cachedResponse;
      }
    }

    return response;
  }

  if (!('data' in response)) {
    return {
      error: {
        status: 'CUSTOM_ERROR',
        error: 'The recipe service returned no response.',
      },
    };
  }

  const validatedResponse = cacheSchema.safeParse(response.data);
  if (!validatedResponse.success) {
    return {
      error: {
        status: 'CUSTOM_ERROR',
        error: 'The recipe service returned invalid data.',
      },
    };
  }

  const normalizedResponse = normalizeCachedResponse(
    api.endpoint,
    validatedResponse.data,
  );

  if (hasCacheableData(api.endpoint, normalizedResponse)) {
    try {
      await writeRecipeCache(
        cacheKey,
        normalizedResponse,
        cacheSchema,
      );
      const syncedAt = Date.now();
      await saveLastRecipeSync(syncedAt);
      api.dispatch(recipeSyncUpdated(syncedAt));
    } catch (error) {
      console.warn('Could not save recipe cache or synchronization metadata.', error);
    }
  }

  return { data: normalizedResponse, meta: response.meta };
};

export type Meal = z.infer<typeof mealSchema>;
export type MealDetails = z.infer<typeof mealDetailsSchema>;
export type MealCategory = z.infer<typeof categorySchema>;
export type MealArea = z.infer<typeof areaSchema>;
export type MealIngredient = z.infer<typeof ingredientSchema>;

function toIngredientParameter(ingredient: string): string {
  return ingredient.trim().toLocaleLowerCase().replace(/\s+/g, '_');
}

export const mealApi = createApi({
  reducerPath: 'mealApi',
  baseQuery: baseQueryWithOfflineCache,
  tagTypes: ['Meal', 'Category'],
  endpoints: (builder) => ({
    getMealCategories: builder.query<MealCategory[], void>({
      query: () => 'categories.php',
      transformResponse: (response: unknown) =>
        normalizeUniqueCategories(
          categoriesResponseSchema.parse(response).categories ?? [],
        ),
      providesTags: ['Category'],
    }),
    getMealAreas: builder.query<MealArea[], void>({
      query: () => 'list.php?a=list',
      transformResponse: (response: unknown) =>
        normalizeUniqueAreas(areasResponseSchema.parse(response).meals ?? []),
      providesTags: ['Category'],
    }),
    getMealIngredients: builder.query<MealIngredient[], void>({
      query: () => 'list.php?i=list',
      transformResponse: (response: unknown) =>
        normalizeMealIngredients(
          ingredientsResponseSchema.parse(response).meals ?? [],
        ),
    }),
    searchMeals: builder.query<Meal[], string>({
      query: (searchTerm) =>
        `search.php?s=${encodeURIComponent(searchTerm)}`,
      transformResponse: (response: unknown) =>
        uniqueRecipesById(mealListResponseSchema.parse(response).meals ?? []),
      providesTags: ['Meal'],
    }),
    filterMealsByCategory: builder.query<Meal[], string>({
      query: (category) =>
        `filter.php?c=${encodeURIComponent(category)}`,
      transformResponse: (response: unknown) =>
        uniqueRecipesById(mealListResponseSchema.parse(response).meals ?? []),
      providesTags: ['Meal'],
    }),
    filterMealsByArea: builder.query<Meal[], string>({
      query: (area) => `filter.php?a=${encodeURIComponent(area)}`,
      transformResponse: (response: unknown) =>
        uniqueRecipesById(mealListResponseSchema.parse(response).meals ?? []),
      providesTags: ['Meal'],
    }),
    filterMealsByIngredient: builder.query<Meal[], string>({
      query: (ingredient) =>
        `filter.php?i=${encodeURIComponent(toIngredientParameter(ingredient))}`,
      transformResponse: (response: unknown) =>
        uniqueRecipesById(mealListResponseSchema.parse(response).meals ?? []),
      providesTags: ['Meal'],
    }),
    getFeaturedMeal: builder.query<Meal | null, void>({
      query: () => 'random.php',
      transformResponse: (response: unknown) =>
        uniqueRecipesById(
          mealListResponseSchema.parse(response).meals ?? [],
        )[0] ?? null,
      providesTags: ['Meal'],
    }),
    getRandomMeal: builder.query<Meal | null, void>({
      query: () => 'random.php',
      transformResponse: (response: unknown) =>
        uniqueRecipesById(
          mealListResponseSchema.parse(response).meals ?? [],
        )[0] ?? null,
      providesTags: ['Meal'],
    }),
    getRecipeDetails: builder.query<MealDetails | null, string>({
      query: (recipeId) =>
        `lookup.php?i=${encodeURIComponent(recipeId)}`,
      transformResponse: (response: unknown) =>
        uniqueRecipesById(
          mealDetailsResponseSchema.parse(response).meals ?? [],
        )[0] ?? null,
      providesTags: (_result, _error, recipeId) => [
        { type: 'Meal', id: recipeId },
      ],
    }),
  }),
});

export const {
  useGetMealCategoriesQuery,
  useGetMealAreasQuery,
  useGetMealIngredientsQuery,
  useSearchMealsQuery,
  useFilterMealsByCategoryQuery,
  useFilterMealsByAreaQuery,
  useLazyFilterMealsByIngredientQuery,
  useGetFeaturedMealQuery,
  useLazyGetFeaturedMealQuery,
  useLazyGetRandomMealQuery,
  useGetRecipeDetailsQuery,
} = mealApi;
