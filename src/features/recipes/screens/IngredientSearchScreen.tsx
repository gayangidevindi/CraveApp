import { Feather } from '@expo/vector-icons';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type { SerializedError } from '@reduxjs/toolkit';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MainStackParamList } from '../../../navigation/types';
import { EmptyState } from '../../../shared/components/EmptyState';
import { ErrorState } from '../../../shared/components/ErrorState';
import { OfflineBanner } from '../../../shared/components/OfflineBanner';
import { RecipeCard } from '../../../shared/components/RecipeCard';
import { SearchField } from '../../../shared/components/SearchField';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { getAuthStorageId } from '../../auth/types/authTypes';
import {
  toggleUserFavourite,
  loadUserFavourites,
} from '../state/favouritesSlice';
import {
  useGetMealIngredientsQuery,
  useLazyFilterMealsByIngredientQuery,
  type Meal,
  type MealIngredient,
} from '../services/mealApi';
import { intersectRecipesById, uniqueRecipesById } from '../utils/normalizeRecipeData';

type Props = NativeStackScreenProps<MainStackParamList, 'IngredientSearch'>;
type QueryError = FetchBaseQueryError | SerializedError | undefined;

function getErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    error.status === 'FETCH_ERROR'
  ) {
    return 'Check your connection and try the ingredient search again.';
  }

  return 'We could not load ingredient recipes. Please try again.';
}

function getQueryErrorMessage(error: QueryError): string {
  return getErrorMessage(error);
}

export function IngredientSearchScreen({ navigation }: Props) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const networkOffline = useAppSelector((state) => state.network.isOffline);
  const favouritesState = useAppSelector((state) => state.favourites);
  const userId = user ? getAuthStorageId(user) : null;
  const favourites = useMemo(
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
  const ingredientsQuery = useGetMealIngredientsQuery();
  const [requestIngredientMeals] = useLazyFilterMealsByIngredientQuery();
  const [searchText, setSearchText] = useState('');
  const [selectedIngredients, setSelectedIngredients] = useState<
    MealIngredient[]
  >([]);
  const [foundMeals, setFoundMeals] = useState<Meal[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isFinding, setIsFinding] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (
      userId !== null &&
      favouritesState.loadedByUser[userId] !== true &&
      favouritesState.loadingByUser[userId] !== true
    ) {
      void dispatch(loadUserFavourites(userId));
    }
  }, [
    dispatch,
    favouritesState.loadedByUser,
    favouritesState.loadingByUser,
    userId,
  ]);

  const ingredientOptions = useMemo(() => {
    const query = searchText.trim().toLocaleLowerCase();
    const selectedNames = new Set(
      selectedIngredients.map(({ strIngredient }) =>
        strIngredient.toLocaleLowerCase(),
      ),
    );

    return (ingredientsQuery.currentData ?? [])
      .filter(
        ({ strIngredient }) =>
          strIngredient.toLocaleLowerCase().includes(query) &&
          !selectedNames.has(strIngredient.toLocaleLowerCase()),
      )
      .slice(0, 8);
  }, [ingredientsQuery.currentData, searchText, selectedIngredients]);

  const addIngredient = (ingredient: MealIngredient) => {
    setSelectedIngredients((current) =>
      current.some(
        ({ strIngredient }) =>
          strIngredient.toLocaleLowerCase() ===
          ingredient.strIngredient.toLocaleLowerCase(),
      )
        ? current
        : [...current, ingredient],
    );
    setSearchText('');
    setHasSearched(false);
    setSearchError(null);
  };

  const removeIngredient = (name: string) => {
    setSelectedIngredients((current) =>
      current.filter(
        ({ strIngredient }) =>
          strIngredient.toLocaleLowerCase() !== name.toLocaleLowerCase(),
      ),
    );
    setHasSearched(false);
    setSearchError(null);
  };

  const findRecipes = async () => {
    if (selectedIngredients.length === 0 || isFinding) {
      return;
    }

    setIsFinding(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      let matchingMeals: Meal[] | null = null;
      for (const ingredient of selectedIngredients) {
        const meals = await requestIngredientMeals(
          ingredient.strIngredient,
        ).unwrap();
        matchingMeals =
          matchingMeals === null
            ? meals
            : intersectRecipesById(matchingMeals, meals);
        if (matchingMeals.length === 0) {
          break;
        }
      }

      setFoundMeals(matchingMeals ?? []);
    } catch (error) {
      setSearchError(getErrorMessage(error));
    } finally {
      setIsFinding(false);
    }
  };

  const toggleFavourite = async (meal: Meal) => {
    if (userId === null) {
      return;
    }

    try {
      await dispatch(toggleUserFavourite({ userId, meal })).unwrap();
    } catch {
      setSearchError('Unable to update favourites. Please try again.');
    }
  };

  const header = (
    <View>
      {networkOffline ? <OfflineBanner /> : null}
      <View style={styles.heading}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backButton}
        >
          <Feather
            name="arrow-left"
            size={20}
            color={theme.colors.heading}
            accessible={false}
          />
        </Pressable>
        <Text style={styles.title}>Cook with what you have</Text>
      </View>
      <Text style={styles.subtitle}>
        Choose ingredients and find recipes that use all of them.
      </Text>

      <SearchField
        accessibilityLabel="Search ingredients"
        placeholder="Search ingredients"
        value={searchText}
        onChangeText={setSearchText}
        onClear={() => setSearchText('')}
        style={styles.search}
      />

      {ingredientsQuery.isLoading ? (
        <View style={styles.loadingInline}>
          <ActivityIndicator color={theme.colors.deepOrange} />
          <Text style={styles.helperText}>Loading ingredients...</Text>
        </View>
      ) : ingredientsQuery.isError ? (
        <ErrorState
          title="Unable to load ingredients"
          message={getQueryErrorMessage(ingredientsQuery.error)}
          retryLabel="Retry"
          onRetry={() => {
            void ingredientsQuery.refetch();
          }}
        />
      ) : searchText.trim().length > 0 ? (
        ingredientOptions.length > 0 ? (
          <View style={styles.suggestions}>
            {ingredientOptions.map((ingredient) => (
              <Pressable
                key={ingredient.idIngredient}
                onPress={() => addIngredient(ingredient)}
                accessibilityRole="button"
                accessibilityLabel={`Add ${ingredient.strIngredient}`}
                style={({ pressed }) => [
                  styles.suggestion,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.suggestionText}>
                  {ingredient.strIngredient}
                </Text>
                <Feather
                  name="plus"
                  size={18}
                  color={theme.colors.deepOrange}
                  accessible={false}
                />
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={styles.helperText}>No matching ingredients found.</Text>
        )
      ) : null}

      <View style={styles.selectedSection}>
        <Text style={styles.sectionTitle}>Your ingredients</Text>
        {selectedIngredients.length > 0 ? (
          <View style={styles.selectedList}>
            {selectedIngredients.map((ingredient) => (
              <Pressable
                key={ingredient.idIngredient}
                onPress={() => removeIngredient(ingredient.strIngredient)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${ingredient.strIngredient}`}
                style={styles.selectedChip}
              >
                <Text style={styles.selectedText}>
                  {ingredient.strIngredient}
                </Text>
                <Feather
                  name="x"
                  size={15}
                  color={theme.colors.onPrimary}
                  accessible={false}
                />
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={styles.helperText}>
            Search above and tap ingredients to add them.
          </Text>
        )}
      </View>

      <Pressable
        onPress={() => {
          void findRecipes();
        }}
        disabled={selectedIngredients.length === 0 || isFinding}
        accessibilityRole="button"
        accessibilityLabel="Find matching recipes"
        accessibilityState={{
          disabled: selectedIngredients.length === 0 || isFinding,
          busy: isFinding,
        }}
        style={({ pressed }) => [
          styles.findButton,
          (selectedIngredients.length === 0 || isFinding) && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        {isFinding ? (
          <ActivityIndicator color={theme.colors.onPrimary} />
        ) : (
          <Feather
            name="search"
            size={18}
            color={theme.colors.onPrimary}
            accessible={false}
          />
        )}
        <Text style={styles.findButtonText}>
          {isFinding ? 'Finding recipes...' : 'Find recipes'}
        </Text>
      </Pressable>

      {searchError ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {searchError}
        </Text>
      ) : null}
      {hasSearched && !isFinding && foundMeals.length > 0 ? (
        <Text style={styles.resultsCount}>
          {foundMeals.length} matching{' '}
          {foundMeals.length === 1 ? 'recipe' : 'recipes'}
        </Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <FlatList
        data={hasSearched ? foundMeals : []}
        keyExtractor={(item) => item.idMeal}
        ListHeaderComponent={header}
        ListEmptyComponent={
          isFinding ? (
            <View style={styles.loadingResults}>
              <ActivityIndicator size="large" color={theme.colors.deepOrange} />
              <Text style={styles.helperText}>Matching ingredients...</Text>
            </View>
          ) : hasSearched && searchError === null ? (
            <EmptyState
              title="No recipes match yet"
              message="Remove an ingredient or try a different combination."
              icon="search"
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <RecipeCard
            title={item.strMeal}
            imageSource={item.strMealThumb ? { uri: item.strMealThumb } : undefined}
            category={item.strCategory ?? undefined}
            isFavorite={favourites.some(
              (favourite) => favourite.idMeal === item.idMeal,
            )}
            favoriteDisabled={!favouritesLoaded || favouritesSaving}
            onFavoritePress={() => {
              void toggleFavourite(item);
            }}
            onPress={() =>
              navigation.navigate('RecipeDetails', { recipeId: item.idMeal })
            }
            style={styles.recipeCard}
          />
        )}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function createStyles(theme: import('../../../shared/theme/theme').CraveTheme) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      width: '100%',
      maxWidth: 760,
      alignSelf: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.xl,
    },
    heading: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
    },
    backButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.card,
    },
    title: {
      flex: 1,
      color: theme.colors.heading,
      fontSize: theme.typography.heading,
      fontWeight: theme.typography.weight.bold,
    },
    subtitle: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
    },
    search: {
      marginTop: theme.spacing.sm,
    },
    helperText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
    loadingInline: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    suggestions: {
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.card,
    },
    suggestion: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    suggestionText: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
    },
    selectedSection: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
    },
    sectionTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      fontWeight: theme.typography.weight.semibold,
    },
    selectedList: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    selectedChip: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.deepOrange,
    },
    selectedText: {
      color: theme.colors.onPrimary,
      fontSize: theme.typography.label,
      fontWeight: theme.typography.weight.medium,
    },
    findButton: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary,
      ...theme.shadows.button,
    },
    findButtonText: {
      color: theme.colors.onPrimary,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.semibold,
    },
    disabled: {
      opacity: 0.55,
      shadowOpacity: 0,
      elevation: 0,
    },
    pressed: {
      opacity: 0.75,
    },
    errorText: {
      color: theme.colors.error,
      fontSize: theme.typography.caption,
    },
    resultsCount: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.label,
      fontWeight: theme.typography.weight.medium,
    },
    loadingResults: {
      minHeight: 150,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.md,
    },
    recipeCard: {
      marginBottom: theme.spacing.md,
    },
  });
}
