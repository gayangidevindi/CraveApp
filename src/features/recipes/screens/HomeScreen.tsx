import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MainTabScreenProps } from '../../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { CategoryChip } from '../../../shared/components/CategoryChip';
import { EmptyState } from '../../../shared/components/EmptyState';
import { ErrorState } from '../../../shared/components/ErrorState';
import { OfflineBanner } from '../../../shared/components/OfflineBanner';
import { RecipeCard } from '../../../shared/components/RecipeCard';
import { SearchField } from '../../../shared/components/SearchField';
import { RecipeSkeletonCard } from '../../../shared/components/RecipeSkeletonCard';
import { ToastMessage } from '../../../shared/components/ToastMessage';
import { CuisineDiscoveryCard } from '../components/CuisineDiscoveryCard';
import { CuisineExplorerModal } from '../components/CuisineExplorerModal';
import { CraveAiEntryCard } from '../../chatbot/components/CraveAiEntryCard';
import {
  hydrateRecipeSync,
} from '../state/recipeSyncSlice';
import {
  loadUserFavourites,
  toggleUserFavourite,
} from '../state/favouritesSlice';
import {
  loadRecentlyViewed,
} from '../state/recentlyViewedSlice';
import {
  useFilterMealsByAreaQuery,
  useFilterMealsByCategoryQuery,
  useGetMealAreasQuery,
  useGetMealCategoriesQuery,
  useLazyGetRandomMealQuery,
  useLazyGetFeaturedMealQuery,
  useSearchMealsQuery,
  type Meal,
} from '../services/mealApi';
import {
  intersectRecipesById,
  normalizeUniqueCategories,
  uniqueRecipesById,
} from '../utils/normalizeRecipeData';
import { getPopularCuisines } from '../utils/cuisine';
import {
  getLocalDateKey,
  readDailyRecipe,
  saveDailyRecipe,
} from '../services/dailyRecipeStorage';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import { userMessages } from '../../../shared/constants/userMessages';
import { getAuthStorageId } from '../../auth/types/authTypes';

type Props = MainTabScreenProps<'Home'>;

function getErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    error.status === 'FETCH_ERROR'
  ) {
    return userMessages.connectionTrouble;
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    error.status === 'CUSTOM_ERROR'
  ) {
    return 'This is not available right now. Please try again later.';
  }

  return userMessages.unexpectedError;
}

export function HomeScreen({ navigation }: Props) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const networkOffline = useAppSelector((state) => state.network.isOffline);
  const favouritesState = useAppSelector((state) => state.favourites);
  const recentlyViewedState = useAppSelector((state) => state.recentlyViewed);
  const { width } = useWindowDimensions();
  const contentMaxWidth = Math.min(width, 1120);
  const listRef = useRef<FlatList<Meal>>(null);
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [cuisineExplorerVisible, setCuisineExplorerVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [favouriteFeedback, setFavouriteFeedback] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);
  const debouncedSearch = useDebouncedValue(searchText.trim(), 350);
  const todayKey = getLocalDateKey(new Date());
  const isDebouncing =
    selectedCategory === null &&
    selectedArea === null &&
    searchText.trim() !== debouncedSearch;
  const numberOfColumns = width >= 720 ? 3 : width < 400 ? 1 : 2;

  const categoriesQuery = useGetMealCategoriesQuery();
  const areasQuery = useGetMealAreasQuery();
  const [requestFeaturedMeal] = useLazyGetFeaturedMealQuery();
  const [requestRandomMeal, randomMealQuery] = useLazyGetRandomMealQuery();
  const searchQuery = useSearchMealsQuery(debouncedSearch, {
    skip: selectedCategory !== null || selectedArea !== null,
  });
  const categoryQuery = useFilterMealsByCategoryQuery(
    selectedCategory ?? '',
    { skip: selectedCategory === null },
  );
  const areaQuery = useFilterMealsByAreaQuery(
    selectedArea ?? '',
    { skip: selectedArea === null },
  );
  const recipes = useMemo(
    () => {
      if (selectedCategory !== null && selectedArea !== null) {
        return intersectRecipesById(
          areaQuery.currentData ?? [],
          categoryQuery.currentData ?? [],
        );
      }

      if (selectedArea !== null) {
        return uniqueRecipesById(areaQuery.currentData ?? []);
      }

      if (selectedCategory !== null) {
        return uniqueRecipesById(categoryQuery.currentData ?? []);
      }

      return uniqueRecipesById(searchQuery.currentData ?? []);
    },
    [
      areaQuery.currentData,
      categoryQuery.currentData,
      searchQuery.currentData,
      selectedArea,
      selectedCategory,
    ],
  );
  const recipeQueryIsLoading =
    (selectedArea !== null && areaQuery.isLoading) ||
    (selectedCategory !== null && categoryQuery.isLoading) ||
    (selectedArea === null &&
      selectedCategory === null &&
      searchQuery.isLoading);
  const recipeQueryIsError =
    (selectedArea !== null && areaQuery.isError) ||
    (selectedCategory !== null && categoryQuery.isError) ||
    (selectedArea === null &&
      selectedCategory === null &&
      searchQuery.isError);
  const recipeQueryError =
    (selectedArea !== null ? areaQuery.error : undefined) ??
    (selectedCategory !== null ? categoryQuery.error : undefined) ??
    (selectedArea === null && selectedCategory === null
      ? searchQuery.error
      : undefined);
  const refetchRecipes = async () => {
    const requests: Promise<unknown>[] = [];
    if (selectedArea !== null) {
      requests.push(areaQuery.refetch());
    }
    if (selectedCategory !== null) {
      requests.push(categoryQuery.refetch());
    }
    if (selectedArea === null && selectedCategory === null) {
      requests.push(searchQuery.refetch());
    }
    await Promise.all(requests);
  };
  const categories = useMemo(
    () => normalizeUniqueCategories(categoriesQuery.data ?? []),
    [categoriesQuery.data],
  );
  const cuisineOptions = useMemo(
    () => areasQuery.data ?? [],
    [areasQuery.data],
  );
  const popularCuisines = useMemo(
    () => getPopularCuisines(cuisineOptions),
    [cuisineOptions],
  );
  const [dailyMeal, setDailyMeal] = useState<Meal | null>(null);
  const [dailyRecipeLoading, setDailyRecipeLoading] = useState(true);
  const [dailyRecipeError, setDailyRecipeError] = useState<string | null>(null);
  const [dailyRecipeNote, setDailyRecipeNote] = useState<string | null>(null);
  const dailyRequestId = useRef(0);
  const meals = isDebouncing ? [] : recipes;
  const hasActiveFilters =
    selectedArea !== null ||
    selectedCategory !== null ||
    searchText.trim().length > 0;
  const clearFilters = () => {
    setSearchText('');
    setSelectedArea(null);
    setSelectedCategory(null);
  };
  const userName = user?.firstName || user?.username || 'there';
  const userId = user ? getAuthStorageId(user) : null;
  const recentlyViewed = useMemo(
    () =>
      userId
        ? uniqueRecipesById(recentlyViewedState.byUser[userId] ?? [])
        : [],
    [recentlyViewedState.byUser, userId],
  );
  const historyLoaded =
    userId !== null && recentlyViewedState.loadedByUser[userId] === true;
  const historyLoading =
    userId !== null && recentlyViewedState.loadingByUser[userId] === true;
  const historyError =
    userId !== null ? recentlyViewedState.errorByUser[userId] : null;
  const greeting = getTimeGreeting(new Date().getHours());
  const favouriteMeals = useMemo(
    () =>
      userId
        ? uniqueRecipesById(favouritesState.byUser[userId] ?? [])
        : [],
    [favouritesState.byUser, userId],
  );
  const favouritesLoaded =
    userId !== null && favouritesState.loadedByUser[userId] === true;
  const favouritesSaving =
    userId !== null && favouritesState.savingByUser[userId] === true;
  const favouritesError =
    userId !== null ? favouritesState.errorByUser[userId] : null;

  const loadDailyRecipe = useCallback(async () => {
    const requestId = ++dailyRequestId.current;

    try {
      const saved = await readDailyRecipe();
      if (requestId !== dailyRequestId.current) {
        return;
      }
      setDailyRecipeError(null);
      setDailyRecipeNote(null);

      if (saved?.date === todayKey) {
        setDailyMeal(saved.meal);
        return;
      }

      if (networkOffline && saved) {
        setDailyMeal(saved.meal);
        setDailyRecipeNote(
          'Offline: showing your most recently saved recipe of the day.',
        );
        return;
      }

      const fetchedMeal = await requestFeaturedMeal().unwrap();
      if (requestId !== dailyRequestId.current) {
        return;
      }
      if (!fetchedMeal) {
        throw new Error('No recipe was returned.');
      }

      await saveDailyRecipe(todayKey, fetchedMeal);
      if (requestId === dailyRequestId.current) {
        setDailyMeal(fetchedMeal);
      }
    } catch (error) {
      if (requestId === dailyRequestId.current) {
        setDailyRecipeError(
          networkOffline
              ? "There is no saved recipe available offline. Connect to find today's pick."
            : getErrorMessage(error),
        );
      }
    } finally {
      if (requestId === dailyRequestId.current) {
        setDailyRecipeLoading(false);
      }
    }
  }, [networkOffline, requestFeaturedMeal, todayKey]);

  useEffect(() => {
    if (userId !== null && !historyLoaded && !historyLoading) {
      void dispatch(loadRecentlyViewed(userId));
    }
  }, [dispatch, historyLoaded, historyLoading, userId]);

  useEffect(() => {
    void dispatch(hydrateRecipeSync());
  }, [dispatch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDailyRecipe();
    }, 0);

    return () => {
      clearTimeout(timer);
      dailyRequestId.current += 1;
    };
  }, [loadDailyRecipe]);

  const toggleFavourite = async (meal: Meal) => {
    if (userId === null) {
      return;
    }

    const isSaved = favouriteMeals.some(
      (favourite) => favourite.idMeal === meal.idMeal,
    );

    try {
      await dispatch(toggleUserFavourite({ userId, meal })).unwrap();
      setFavouriteFeedback({
        message: isSaved
          ? 'Removed from favourites.'
          : 'Added to favourites!',
        tone: 'success',
      });
    } catch {
      setFavouriteFeedback({
        message: userMessages.unableToSaveFavourites,
        tone: 'error',
      });
    }
  };

  const refreshContent = async () => {
    setRefreshing(true);

    try {
      await Promise.all([
        categoriesQuery.refetch(),
        areasQuery.refetch(),
        loadDailyRecipe(),
        refetchRecipes(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const openRecipe = (
    meal: Meal,
    offlineFallback = false,
    surpriseMe = false,
  ) => {
    navigation.navigate('RecipeDetails', {
      recipeId: meal.idMeal,
      ...(offlineFallback ? { offlineFallback: true, cachedMeal: meal } : {}),
      ...(surpriseMe ? { surpriseMe: true } : {}),
    });
  };

  const renderRecipe = ({ item }: { item: Meal }) => (
    <RecipeCard
      title={item.strMeal}
      imageSource={item.strMealThumb ? { uri: item.strMealThumb } : undefined}
      category={item.strCategory || selectedCategory || undefined}
      isFavorite={favouriteMeals.some(
        (favourite) => favourite.idMeal === item.idMeal,
      )}
      favoriteDisabled={!favouritesLoaded || favouritesSaving}
      onFavoritePress={() => toggleFavourite(item)}
      onPress={() => openRecipe(item)}
      style={[
        styles.recipeCard,
        numberOfColumns > 1 && styles.gridRecipeCard,
      ]}
    />
  );

  const renderListEmpty = () => {
    if (isDebouncing || recipeQueryIsLoading) {
      return (
        <View style={styles.skeletonGrid}>
          {Array.from({ length: Math.min(numberOfColumns * 2, 4) }, (_, index) => (
            <RecipeSkeletonCard
              key={`recipe-skeleton-${index}`}
              style={[
                styles.skeletonCard,
                numberOfColumns > 1 && styles.gridRecipeCard,
              ]}
            />
          ))}
        </View>
      );
    }

    if (recipeQueryIsError) {
      return (
        <ErrorState
          title="Unable to load recipes"
          message={getErrorMessage(recipeQueryError)}
          retryLabel="Try again"
          onRetry={() => {
            void refetchRecipes();
          }}
        />
      );
    }

    return (
      <EmptyState
        title={
          searchText.trim() || selectedArea || selectedCategory
            ? selectedArea !== null
              ? `No recipes found for ${selectedArea}`
              : selectedCategory !== null
                ? `No ${selectedCategory.toLowerCase()} recipes found`
                : 'No recipes found'
            : 'No recipes available'
        }
        message={
          hasActiveFilters
            ? 'Try adjusting your filters or clear them to explore all recipes.'
            : 'Try a different search or explore another cuisine.'
        }
        icon="search"
      />
    );
  };

  const featuredSection = (
    <View style={styles.featuredSection}>
      <Text style={styles.sectionTitle}>Recipe of the day</Text>
      {dailyRecipeLoading ? (
        <View style={styles.featuredLoading}>
          <ActivityIndicator size="small" color={theme.colors.deepOrange} />
          <Text style={styles.supportingText}>
            Finding today&apos;s pick...
          </Text>
        </View>
      ) : dailyRecipeError ? (
        <ErrorState
          title="Unable to load today&apos;s pick"
          message={dailyRecipeError}
          retryLabel="Retry"
          onRetry={() => {
            setDailyRecipeLoading(true);
            setDailyRecipeError(null);
            void loadDailyRecipe();
          }}
        />
      ) : dailyMeal ? (
        <>
          {dailyRecipeNote ? (
            <Text style={styles.dailyRecipeNote}>{dailyRecipeNote}</Text>
          ) : null}
          <RecipeCard
            featured
            title={dailyMeal.strMeal}
            imageSource={
              dailyMeal.strMealThumb
                ? { uri: dailyMeal.strMealThumb }
                : undefined
            }
            category={dailyMeal.strCategory ?? undefined}
            description={
              dailyMeal.strArea ? `${dailyMeal.strArea} cuisine` : undefined
            }
            isFavorite={favouriteMeals.some(
              (favourite) => favourite.idMeal === dailyMeal.idMeal,
            )}
            favoriteDisabled={!favouritesLoaded || favouritesSaving}
            onFavoritePress={() => toggleFavourite(dailyMeal)}
            onPress={() => openRecipe(dailyMeal)}
            style={styles.featuredCard}
          />
          <Pressable
            onPress={() => openRecipe(dailyMeal)}
            accessibilityRole="button"
            accessibilityLabel={`View ${dailyMeal.strMeal}`}
            style={styles.dailyRecipeButton}
          >
            <Text style={styles.dailyRecipeButtonText}>View recipe</Text>
            <Feather
              name="arrow-right"
              size={17}
              color={theme.colors.onPrimary}
              accessible={false}
            />
          </Pressable>
        </>
      ) : (
        <EmptyState
          title="No pick available right now"
          message="Try refreshing to find something delicious."
          icon="coffee"
        />
      )}
    </View>
  );

  const surpriseMe = () => {
    void requestRandomMeal().then((result) => {
      if (result.data) {
        openRecipe(result.data, networkOffline, true);
      }
    });
  };

  const quickActionsSection = (
    <View style={styles.quickActionsSection}>
      <Text style={styles.sectionTitle}>Quick actions</Text>
      <View style={styles.quickActionList}>
        <Pressable
          onPress={() => navigation.navigate('IngredientSearch')}
          accessibilityRole="button"
          accessibilityLabel="Cook with what you have"
          style={({ pressed }) => [
            styles.quickAction,
            pressed && styles.pressed,
          ]}
        >
          <Feather
            name="shopping-bag"
            size={20}
            color={theme.colors.deepOrange}
            accessible={false}
          />
          <Text style={styles.quickActionText}>Cook with ingredients</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate('MealPlanner')}
          accessibilityRole="button"
          accessibilityLabel="Open weekly meal planner"
          style={({ pressed }) => [
            styles.quickAction,
            pressed && styles.pressed,
          ]}
        >
          <Feather
            name="calendar"
            size={20}
            color={theme.colors.deepOrange}
            accessible={false}
          />
          <Text style={styles.quickActionText}>Meal planner</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate('ShoppingList')}
          accessibilityRole="button"
          accessibilityLabel="Open shopping list"
          style={({ pressed }) => [
            styles.quickAction,
            pressed && styles.pressed,
          ]}
        >
          <Feather
            name="shopping-cart"
            size={20}
            color={theme.colors.deepOrange}
            accessible={false}
          />
          <Text style={styles.quickActionText}>Shopping list</Text>
        </Pressable>
        <Pressable
          onPress={surpriseMe}
          disabled={randomMealQuery.isFetching}
          accessibilityRole="button"
          accessibilityLabel="Surprise me with a random recipe"
          accessibilityState={{ disabled: randomMealQuery.isFetching }}
          style={({ pressed }) => [
            styles.quickAction,
            pressed && styles.pressed,
            randomMealQuery.isFetching && styles.disabled,
          ]}
        >
          {randomMealQuery.isFetching ? (
            <ActivityIndicator color={theme.colors.deepOrange} />
          ) : (
            <Feather
              name="shuffle"
              size={20}
              color={theme.colors.deepOrange}
              accessible={false}
            />
          )}
          <Text style={styles.quickActionText}>Surprise me</Text>
        </Pressable>
      </View>
      {randomMealQuery.isError ? (
        <ErrorState
          title="Unable to find a recipe right now"
          message={
            networkOffline
              ? 'No random recipe is available in your offline cache yet. Connect and try again.'
              : getErrorMessage(randomMealQuery.error)
          }
          retryLabel="Try again"
          onRetry={surpriseMe}
        />
      ) : null}
    </View>
  );

  const filterSummarySection = hasActiveFilters ? (
    <View style={styles.filterSummary}>
      <View style={styles.filterSummaryCopy}>
        <Text style={styles.filterSummaryTitle}>
          {selectedArea !== null && selectedCategory !== null
            ? `${selectedArea} / ${selectedCategory}`
            : selectedArea !== null
              ? `${selectedArea} cuisine`
              : selectedCategory !== null
                ? `${selectedCategory} recipes`
                : `Results for "${debouncedSearch || searchText.trim()}"`}
        </Text>
        <Text style={styles.filterSummaryCount}>
          {isDebouncing || recipeQueryIsLoading
            ? 'Finding recipes...'
            : `${recipes.length} ${
                recipes.length === 1 ? 'recipe' : 'recipes'
              }`}
        </Text>
      </View>
      <Pressable
        onPress={clearFilters}
        accessibilityRole="button"
        accessibilityLabel="Clear recipe filters"
        hitSlop={8}
        style={styles.clearFiltersButton}
      >
        <Feather
          name="x"
          size={16}
          color={theme.colors.deepOrange}
          accessible={false}
        />
        <Text style={styles.clearFiltersText}>Clear</Text>
      </Pressable>
    </View>
  ) : null;

  const renderHeader = () => (
    <View>
      {networkOffline ? <OfflineBanner /> : null}
      <View style={styles.topBar}>
        <View style={styles.greeting}>
          <Text style={styles.greetingLabel}>
            {greeting}, {userName}!
          </Text>
          <Text style={styles.supportingText}>
            What would you like to cook today?
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Profile')}
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
          hitSlop={4}
          style={styles.avatar}
        >
          {user?.image ? (
            <Image source={{ uri: user.image }} style={styles.avatarImage} />
          ) : (
            <Feather
              name="user"
              size={22}
              color={theme.colors.darkBrown}
              accessible={false}
            />
          )}
        </Pressable>
      </View>

      <View style={styles.search}>
        <SearchField
          accessibilityLabel="Search recipes"
          placeholder="Search recipes by name"
          value={searchText}
          onChangeText={(value) => {
            setSearchText(value);
            if (value.length > 0) {
              setSelectedCategory(null);
              setSelectedArea(null);
            }
          }}
          onClear={() => setSearchText('')}
        />
      </View>

      {filterSummarySection}
      {!hasActiveFilters ? featuredSection : null}
      {!hasActiveFilters ? (
        <CraveAiEntryCard
          onPress={() => navigation.navigate('Chatbot', undefined)}
        />
      ) : null}
      {!hasActiveFilters ? quickActionsSection : null}

      <View
        style={[
          styles.categoriesSection,
          hasActiveFilters && styles.compactFilterSection,
        ]}
      >
        <Text style={styles.sectionTitle}>Recipe categories</Text>
        {categoriesQuery.isLoading ? (
          <View style={styles.categoriesLoading}>
            <ActivityIndicator size="small" color={theme.colors.deepOrange} />
            <Text style={styles.supportingText}>Loading categories...</Text>
          </View>
        ) : categoriesQuery.isError ? (
          <ErrorState
            title="Unable to load categories"
            message={getErrorMessage(categoriesQuery.error)}
            retryLabel="Retry"
            onRetry={() => {
              void categoriesQuery.refetch();
            }}
          />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryList}
          >
            <CategoryChip
              label="All"
              selected={selectedCategory === null}
              onPress={() => setSelectedCategory(null)}
            />
            {categories.map((category) => (
              <CategoryChip
                key={category.idCategory}
                label={category.strCategory}
                selected={selectedCategory === category.strCategory}
                onPress={() => {
                  setSearchText('');
                  setSelectedCategory((current) =>
                    current === category.strCategory
                      ? null
                      : category.strCategory,
                  );
                }}
              />
            ))}
          </ScrollView>
        )}
      </View>

      <View
        style={[
          styles.categoriesSection,
          hasActiveFilters && styles.compactFilterSection,
        ]}
      >
        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionTitle}>
            {hasActiveFilters ? 'Cuisine filter' : 'Explore cuisines'}
          </Text>
          <Pressable
            onPress={() => setCuisineExplorerVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="View all cuisines"
            style={styles.viewAllButton}
          >
            <Text style={styles.viewAllText}>
              {hasActiveFilters ? 'Change' : 'View all'}
            </Text>
            <Feather
              name="arrow-right"
              size={16}
              color={theme.colors.deepOrange}
              accessible={false}
            />
          </Pressable>
        </View>
        {hasActiveFilters ? (
          <Pressable
            onPress={() => setCuisineExplorerVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={
              selectedArea
                ? `Change cuisine filter from ${selectedArea}`
                : 'Add cuisine filter'
            }
            style={styles.activeCuisineControl}
          >
            <Feather
              name="globe"
              size={17}
              color={theme.colors.deepOrange}
              accessible={false}
            />
            <Text style={styles.activeCuisineText}>
              {selectedArea ?? 'Add a cuisine filter'}
            </Text>
            <Feather
              name="chevron-right"
              size={17}
              color={theme.colors.deepOrange}
              accessible={false}
            />
          </Pressable>
        ) : areasQuery.isLoading ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cuisineCardList}
          >
            {Array.from({ length: 3 }, (_, index) => (
              <View
                key={`cuisine-skeleton-${index}`}
                style={styles.cuisineCardSkeleton}
              />
            ))}
          </ScrollView>
        ) : areasQuery.isError ? (
          <ErrorState
            title="Unable to load cuisines"
            message={getErrorMessage(areasQuery.error)}
            retryLabel="Retry"
            onRetry={() => {
              void areasQuery.refetch();
            }}
          />
        ) : popularCuisines.length === 0 ? (
          <EmptyState
            title="No cuisines available"
            message="Try again when the recipe service is available."
            icon="globe"
          />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cuisineCardList}
          >
            {popularCuisines.map((area) => (
              <CuisineDiscoveryCard
                key={area.strArea}
                area={area}
                selected={selectedArea === area.strArea}
                onPress={() => {
                  setSearchText('');
                  setSelectedArea((current) =>
                    current === area.strArea ? null : area.strArea,
                  );
                }}
              />
            ))}
          </ScrollView>
        )}
      </View>

        {hasActiveFilters && recipeQueryIsError && recipes.length > 0 ? (
          <ErrorState
            title="Unable to refresh recipes"
            message={getErrorMessage(recipeQueryError)}
            retryLabel="Retry"
            onRetry={() => {
              void refetchRecipes();
            }}
          />
        ) : null}

        {!hasActiveFilters && historyLoaded && recentlyViewed.length > 0 ? (
        <View style={styles.recentSection}>
          <Text style={styles.sectionTitle}>Recently viewed</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentList}
          >
            {recentlyViewed.map((meal) => (
              <RecipeCard
                key={`recent-${meal.idMeal}`}
                title={meal.strMeal}
                imageSource={
                  meal.strMealThumb ? { uri: meal.strMealThumb } : undefined
                }
                category={meal.strCategory ?? undefined}
                isFavorite={favouriteMeals.some(
                  (favourite) => favourite.idMeal === meal.idMeal,
                )}
                favoriteDisabled={!favouritesLoaded || favouritesSaving}
                onFavoritePress={() => toggleFavourite(meal)}
                onPress={() => openRecipe(meal)}
                style={styles.recentCard}
              />
            ))}
          </ScrollView>
        </View>
      ) : !hasActiveFilters && historyError ? (
        <ErrorState
          title="Unable to load recently viewed recipes"
          message={historyError}
          retryLabel="Retry"
          onRetry={() => {
            if (userId !== null) {
              void dispatch(loadRecentlyViewed(userId));
            }
          }}
        />
      ) : null}

      {!hasActiveFilters ? (
      <View style={styles.recipesHeading}>
        <Text style={styles.sectionTitle}>
          {selectedCategory
            ? `${selectedCategory} recipes`
            : selectedArea
              ? `${selectedArea} cuisine`
            : debouncedSearch
              ? 'Search results'
              : 'Discover something delicious'}
        </Text>
        {recipeQueryIsError && recipes.length > 0 ? (
          <ErrorState
            title="Unable to refresh recipes"
            message={getErrorMessage(recipeQueryError)}
            retryLabel="Retry"
            onRetry={() => {
              void refetchRecipes();
            }}
          />
        ) : null}
      </View>
      ) : null}
      {favouritesError && !favouritesLoaded ? (
        <ErrorState
          title="Unable to load favourites"
          message="Please try again."
          retryLabel="Try again"
          onRetry={() => {
            if (userId !== null) {
              void dispatch(loadUserFavourites(userId));
            }
          }}
        />
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <FlatList
        ref={listRef}
        key={numberOfColumns}
        data={meals}
        extraData={`${selectedCategory ?? ''}|${selectedArea ?? ''}`}
        keyExtractor={(item) => item.idMeal}
        renderItem={renderRecipe}
        numColumns={numberOfColumns}
        columnWrapperStyle={
          numberOfColumns > 1 ? styles.recipeRow : undefined
        }
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderListEmpty}
        contentContainerStyle={[
          styles.listContent,
          { maxWidth: contentMaxWidth },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void refreshContent();
            }}
            tintColor={theme.colors.deepOrange}
            colors={[theme.colors.deepOrange]}
          />
        }
        onScroll={(event) => {
          setShowBackToTop(event.nativeEvent.contentOffset.y > 480);
        }}
        scrollEventThrottle={100}
        showsVerticalScrollIndicator={false}
      />
      <CuisineExplorerModal
        visible={cuisineExplorerVisible}
        areas={cuisineOptions}
        selectedArea={selectedArea}
        isLoading={areasQuery.isLoading}
        isError={areasQuery.isError}
        onSelect={(area) => {
          setSearchText('');
          setSelectedArea(area.strArea);
          setCuisineExplorerVisible(false);
        }}
        onClear={() => setSelectedArea(null)}
        onRetry={() => {
          void areasQuery.refetch();
        }}
        onClose={() => setCuisineExplorerVisible(false)}
      />
      {showBackToTop ? (
        <Pressable
          onPress={() => {
            listRef.current?.scrollToOffset({ offset: 0, animated: true });
          }}
          accessibilityRole="button"
          accessibilityLabel="Back to top"
          style={({ pressed }) => [
            styles.backToTop,
            pressed && styles.pressed,
          ]}
        >
          <Feather
            name="arrow-up"
            size={20}
            color={theme.colors.onPrimary}
            accessible={false}
          />
        </Pressable>
      ) : null}
      <View style={styles.toastContainer} pointerEvents="box-none">
        <ToastMessage
          message={favouriteFeedback?.message ?? null}
          tone={favouriteFeedback?.tone ?? 'success'}
          onDismiss={() => setFavouriteFeedback(null)}
        />
      </View>
    </SafeAreaView>
  );
}

function getTimeGreeting(hour: number): string {
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

function createStyles(theme: import('../../../shared/theme/theme').CraveTheme) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  listContent: {
    flexGrow: 1,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingTop: theme.spacing.sm,
  },
  greeting: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  greetingLabel: {
    color: theme.colors.heading,
    fontSize: theme.typography.title,
    fontWeight: theme.typography.weight.bold,
    lineHeight: theme.typography.lineHeight.title,
  },
  avatar: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: theme.colors.primary,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.softYellow,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  search: {
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.heading,
    fontSize: theme.typography.heading,
    fontWeight: theme.typography.weight.bold,
  },
  categoriesSection: {
    marginTop: theme.spacing.xl,
  },
  compactFilterSection: {
    marginTop: theme.spacing.sm,
  },
  sectionHeadingRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  viewAllButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xxs,
    paddingHorizontal: theme.spacing.xs,
  },
  viewAllText: {
    color: theme.colors.deepOrange,
    fontSize: theme.typography.label,
    fontWeight: theme.typography.weight.semibold,
  },
  categoryList: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
  },
  cuisineCardList: {
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  activeCuisineControl: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.card,
  },
  activeCuisineText: {
    flex: 1,
    color: theme.colors.heading,
    fontSize: theme.typography.label,
    fontWeight: theme.typography.weight.medium,
  },
  cuisineCardSkeleton: {
    width: 184,
    height: 178,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.elevatedSurface,
  },
  categoriesLoading: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  filterSummary: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.card,
  },
  filterSummaryCopy: {
    flex: 1,
    gap: theme.spacing.xxs,
  },
  filterSummaryTitle: {
    color: theme.colors.heading,
    fontSize: theme.typography.label,
    fontWeight: theme.typography.weight.semibold,
  },
  filterSummaryCount: {
    color: theme.colors.secondaryText,
    fontSize: theme.typography.caption,
  },
  clearFiltersButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xxs,
    paddingHorizontal: theme.spacing.xs,
  },
  clearFiltersText: {
    color: theme.colors.deepOrange,
    fontSize: theme.typography.label,
    fontWeight: theme.typography.weight.semibold,
  },
  recentSection: {
    marginTop: theme.spacing.xl,
  },
  recentList: {
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
  },
  recentCard: {
    width: 210,
  },
  featuredSection: {
    marginTop: theme.spacing.md,
  },
  quickActionsSection: {
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  quickActionList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  quickAction: {
    minWidth: 140,
    minHeight: 72,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.card,
    ...theme.shadows.card,
  },
  quickActionText: {
    flex: 1,
    color: theme.colors.heading,
    fontSize: theme.typography.label,
    fontWeight: theme.typography.weight.semibold,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.75,
  },
  featuredLoading: {
    minHeight: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  dailyRecipeNote: {
    color: theme.colors.secondaryText,
    fontSize: theme.typography.caption,
  },
  featuredCard: {
    marginTop: theme.spacing.md,
  },
  dailyRecipeButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
  },
  dailyRecipeButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.label,
    fontWeight: theme.typography.weight.semibold,
  },
  recipesHeading: {
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.md,
  },
  recipeRow: {
    gap: theme.spacing.md,
  },
  recipeCard: {
    marginBottom: theme.spacing.md,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    paddingTop: theme.spacing.sm,
  },
  skeletonCard: {
    width: '100%',
    marginBottom: theme.spacing.md,
  },
  gridRecipeCard: {
    width: 'auto',
    flex: 1,
  },
  supportingText: {
    color: theme.colors.secondaryText,
    fontSize: theme.typography.caption,
  },
  toastContainer: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
  },
  backToTop: {
    position: 'absolute',
    right: theme.spacing.lg,
    bottom: theme.spacing.lg,
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.deepOrange,
    ...theme.shadows.floating,
  },
  });
}
