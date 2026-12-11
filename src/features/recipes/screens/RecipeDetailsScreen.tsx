import { Feather } from '@expo/vector-icons';
import type { SerializedError } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  Platform,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { MainStackParamList } from '../../../navigation/types';
import { EmptyState } from '../../../shared/components/EmptyState';
import { ErrorState } from '../../../shared/components/ErrorState';
import { LoadingState } from '../../../shared/components/LoadingState';
import { OfflineBanner } from '../../../shared/components/OfflineBanner';
import { ToastMessage } from '../../../shared/components/ToastMessage';
import { useReducedMotion } from '../../../shared/hooks/useReducedMotion';
import {
  loadUserFavourites,
  toggleUserFavourite,
} from '../state/favouritesSlice';
import {
  loadRecentlyViewed,
  recordRecentlyViewed,
} from '../state/recentlyViewedSlice';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import { userMessages } from '../../../shared/constants/userMessages';
import {
  useGetRecipeDetailsQuery,
  useLazyGetRandomMealQuery,
} from '../services/mealApi';
import {
  readIngredientChecklist,
  saveIngredientChecklist,
} from '../services/ingredientChecklistStorage';
import {
  parseRecipeIngredients,
  parseRecipeInstructions,
} from '../utils/recipeDetails';
import { extractCookingDuration } from '../utils/cookingMode';
import { CookingModeModal } from '../components/CookingModeModal';
import { getAuthStorageId } from '../../auth/types/authTypes';
import type { ChatRecipeContext } from '../../chatbot/types/chatTypes';

type Props = NativeStackScreenProps<MainStackParamList, 'RecipeDetails'>;
type QueryError = FetchBaseQueryError | SerializedError | undefined;
type ActionFeedback = { message: string; tone: 'success' | 'error' | 'info' };

function getErrorMessage(error: QueryError): string {
  if (error && 'status' in error && error.status === 'FETCH_ERROR') {
    return userMessages.connectionTrouble;
  }

  return userMessages.unexpectedError;
}

export function RecipeDetailsScreen({ navigation, route }: Props) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const dispatch = useAppDispatch();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [heartScale] = useState(() => new Animated.Value(1));
  const [imageFailed, setImageFailed] = useState(false);
  const [tutorialError, setTutorialError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] =
    useState<ActionFeedback | null>(null);
  const [checkedIngredients, setCheckedIngredients] = useState<string[]>([]);
  const [checklistLoadedFor, setChecklistLoadedFor] = useState<string | null>(
    null,
  );
  const [checklistSaving, setChecklistSaving] = useState(false);
  const [checklistError, setChecklistError] = useState<string | null>(null);
  const [cookingMode, setCookingMode] = useState(false);
  const [requestRandomMeal, randomMealQuery] = useLazyGetRandomMealQuery();
  const recipeId = route.params.recipeId.trim();
  const user = useAppSelector((state) => state.auth.user);
  const userId = user ? getAuthStorageId(user) : null;
  const isOffline = useAppSelector((state) => state.network.isOffline);
  const favouritesState = useAppSelector((state) => state.favourites);
  const recentlyViewedState = useAppSelector((state) => state.recentlyViewed);
  const favourites = userId
    ? (favouritesState.byUser[userId] ?? [])
    : [];
  const favouritesLoaded =
    userId !== null && favouritesState.loadedByUser[userId] === true;
  const favouritesSaving =
    userId !== null && favouritesState.savingByUser[userId] === true;
  const isFavorite = favourites.some(
    (favourite) => favourite.idMeal === recipeId,
  );
  const recentlyViewedLoaded =
    userId !== null &&
    recentlyViewedState.loadedByUser[userId] === true;
  const showFeedback = (
    message: string,
    tone: ActionFeedback['tone'] = 'success',
  ) => setActionFeedback({ message, tone });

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

  useEffect(() => {
    if (
      userId !== null &&
      recentlyViewedState.loadedByUser[userId] !== true &&
      recentlyViewedState.loadingByUser[userId] !== true
    ) {
      void dispatch(loadRecentlyViewed(userId));
    }
  }, [
    dispatch,
    recentlyViewedState.loadedByUser,
    recentlyViewedState.loadingByUser,
    userId,
  ]);

  const {
    data: fetchedMeal,
    isError,
    isLoading,
    error,
    refetch,
  } = useGetRecipeDetailsQuery(recipeId, { skip: recipeId.length === 0 });
  const cachedMeal = route.params.offlineFallback
    ? route.params.cachedMeal ?? null
    : null;
  const meal = fetchedMeal ?? cachedMeal;

  useEffect(() => {
    if (userId !== null && recentlyViewedLoaded && meal) {
      void dispatch(recordRecentlyViewed({ userId, meal }));
    }
  }, [dispatch, meal, recentlyViewedLoaded, userId]);

  useEffect(() => {
    if (userId === null || meal === null || meal === undefined) {
      return;
    }

    const checklistKey = `${userId}/${recipeId}`;
    let active = true;
    void readIngredientChecklist(userId, recipeId)
      .then((items) => {
        if (active) {
          setCheckedIngredients(items);
          setChecklistLoadedFor(checklistKey);
          setChecklistError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setChecklistError(
            'Unable to load your saved ingredient progress. Please try again.',
          );
          setChecklistLoadedFor(checklistKey);
        }
      });

    return () => {
      active = false;
    };
  }, [meal, recipeId, userId]);

  const openTutorial = async (url: string) => {
    try {
      const parsedUrl = new URL(url);
      const isYoutubeUrl =
        parsedUrl.protocol === 'https:' &&
        (parsedUrl.hostname === 'youtube.com' ||
          parsedUrl.hostname.endsWith('.youtube.com') ||
          parsedUrl.hostname === 'youtu.be');

      if (!isYoutubeUrl) {
        setTutorialError('That video link does not look right.');
        return;
      }

      await Linking.openURL(parsedUrl.toString());
      setTutorialError(null);
    } catch {
      setTutorialError('We could not open that video. Please try again.');
    }
  };

  const toggleFavourite = async () => {
    if (userId === null || meal === null || meal === undefined) {
      return;
    }

    if (!reducedMotion) {
      Animated.sequence([
        Animated.spring(heartScale, {
          toValue: 1.22,
          useNativeDriver: true,
          speed: 28,
          bounciness: 8,
        }),
        Animated.spring(heartScale, {
          toValue: 1,
          useNativeDriver: true,
          speed: 28,
          bounciness: 3,
        }),
      ]).start();
    }

    try {
      await dispatch(toggleUserFavourite({ userId, meal })).unwrap();
      showFeedback(
        isFavorite
          ? 'Removed from favourites.'
          : 'Added to favourites!',
      );
    } catch {
      showFeedback(userMessages.unableToSaveFavourites, 'error');
    }
  };

  if (isLoading && !cachedMeal) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {isOffline ? <OfflineBanner /> : null}
        <LoadingState label="Loading your recipe..." />
      </SafeAreaView>
    );
  }

  if (isError && !cachedMeal) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {isOffline ? <OfflineBanner /> : null}
        <ErrorState
          title="Unable to load this recipe"
          message={getErrorMessage(error)}
          retryLabel="Try again"
          onRetry={() => {
            void refetch();
          }}
        />
      </SafeAreaView>
    );
  }

  if (!meal) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {isOffline ? <OfflineBanner /> : null}
        <EmptyState
          title="Recipe not found"
          message={
            recipeId
              ? 'This recipe is not available right now.'
              : 'We could not find this recipe.'
          }
          icon="coffee"
          actionLabel="Go back"
          onAction={() => navigation.goBack()}
        />
      </SafeAreaView>
    );
  }

  const ingredients = parseRecipeIngredients(meal);
  const instructions = parseRecipeInstructions(meal.strInstructions);
  const youtubeUrl =
    typeof meal.strYoutube === 'string' ? meal.strYoutube.trim() : '';
  const mealTags = typeof meal.strTags === 'string' ? meal.strTags : '';
  const horizontalGutter =
    width >= 760 ? theme.spacing.xl : theme.spacing.lg;
  const imageWidth = Math.min(width - horizontalGutter * 2, 720);
  const checklistKey = userId === null ? null : `${userId}/${recipeId}`;
  const checklistReady =
    checklistKey !== null && checklistLoadedFor === checklistKey;
  const checkedIngredientCount = ingredients.filter((ingredient, index) =>
    checkedIngredients.includes(`${index}:${ingredient.ingredient}`),
  ).length;

  const updateChecklist = async (nextChecked: string[]) => {
    if (userId === null) {
      setChecklistError('Sign in to save ingredient checklist progress.');
      return;
    }

    setChecklistSaving(true);
    setChecklistError(null);
    try {
      await saveIngredientChecklist(userId, recipeId, nextChecked);
      setCheckedIngredients(nextChecked);
    } catch {
      setChecklistError('Unable to save your ingredients. Please try again.');
    } finally {
      setChecklistSaving(false);
    }
  };

  const shareRecipe = async () => {
    try {
      const sourceUrl =
        typeof meal.strSource === 'string' && meal.strSource.startsWith('https://')
          ? meal.strSource
          : `https://www.themealdb.com/meal/${encodeURIComponent(meal.idMeal)}`;
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && navigator.share) {
          try {
            await navigator.share({
              title: meal.strMeal,
              text: `Recipe details: ${sourceUrl}`,
              url: sourceUrl,
            });
          } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') {
              return;
            }
            throw error;
          }
          showFeedback('Ready to share.');
        } else {
          const copied = await Clipboard.setStringAsync(
            `${meal.strMeal}\nRecipe details: ${sourceUrl}`,
          );
          if (!copied) {
            throw new Error('Clipboard access was not available.');
          }
          showFeedback('Recipe link copied.');
        }
      } else {
        const result = await Share.share(
          {
            title: meal.strMeal,
            message: `${meal.strMeal}\nRecipe details: ${sourceUrl}`,
            url: sourceUrl,
          },
          { dialogTitle: `Share ${meal.strMeal}` },
        );
        if (result.action !== Share.dismissedAction) {
          showFeedback('Ready to share.');
        }
      }
    } catch {
      showFeedback('Unable to share this recipe. Please try again.', 'error');
    }
  };

  const copyIngredients = async () => {
    if (ingredients.length === 0) {
      showFeedback('There are no ingredients available to copy.', 'info');
      return;
    }

    try {
      const ingredientText = [
        `${meal.strMeal} - ingredients`,
        ...ingredients.map(
          ({ ingredient, measure }) =>
            `- ${measure ? `${measure} ` : ''}${ingredient}`,
        ),
      ].join('\n');
      const copied = await Clipboard.setStringAsync(ingredientText);
      if (!copied) {
        throw new Error('Clipboard access was not available.');
      }
      showFeedback('Ingredients copied.');
    } catch {
      showFeedback('Unable to copy the ingredients. Please try again.', 'error');
    }
  };

  const discoverAnotherRecipe = async () => {
    try {
      const nextMeal = await requestRandomMeal().unwrap();
      if (!nextMeal) {
        throw new Error('No recipe was returned.');
      }

      navigation.replace('RecipeDetails', {
        recipeId: nextMeal.idMeal,
        offlineFallback: isOffline,
        cachedMeal: nextMeal,
        surpriseMe: true,
      });
    } catch {
      showFeedback(
        isOffline
          ? 'No random recipe is available in your offline cache yet.'
          : 'Unable to find another recipe. Please try again.',
        'error',
      );
    }
  };

  const openCookingMode = () => {
    if (instructions.length === 0) {
      return;
    }
    setCookingMode(true);
  };

  const askCraveAi = () => {
    const recipeContext: ChatRecipeContext = {
      name: meal.strMeal,
      ...(meal.strCategory ? { category: meal.strCategory } : {}),
      ingredients: ingredients.map(({ ingredient, measure }) =>
        measure ? `${measure} ${ingredient}` : ingredient,
      ),
      ...(instructions.length > 0
        ? {
            instructions: instructions
              .slice(0, 10)
              .map(({ number, text }) => `${number}. ${text}`)
              .join('\n')
              .slice(0, 1400),
          }
        : {}),
    };
    navigation.navigate('Chatbot', { recipeContext });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          width >= 760 && styles.wideScrollContent,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.content, { maxWidth: imageWidth }]}>
          {isOffline ? <OfflineBanner /> : null}
          {route.params.offlineFallback ? (
            <Text style={styles.offlineFallbackNotice}>
              Opened from your cached random recipe. Some details may need an
              internet connection.
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
              style={({ pressed }) => [
                styles.iconButton,
                pressed && styles.pressed,
              ]}
            >
              <Feather
                name="arrow-left"
                size={21}
                color={theme.colors.darkBrown}
                accessible={false}
              />
            </Pressable>
            <Text style={styles.screenEyebrow}>RECIPE DETAILS</Text>
            <View style={styles.actionGroup}>
              <Pressable
                onPress={() => {
                  void shareRecipe();
                }}
                accessibilityRole="button"
                accessibilityLabel={`Share ${meal.strMeal}`}
                style={({ pressed }) => [
                  styles.iconButton,
                  pressed && styles.pressed,
                ]}
              >
                <Feather
                  name="share-2"
                  size={19}
                  color={theme.colors.darkBrown}
                  accessible={false}
                />
              </Pressable>
              <Pressable
                onPress={() => {
                  void toggleFavourite();
                }}
                disabled={
                  userId === null || !favouritesLoaded || favouritesSaving
                }
                accessibilityRole="button"
                accessibilityLabel={
                  isFavorite
                    ? `Remove ${meal.strMeal} from favourites`
                    : `Add ${meal.strMeal} to favourites`
                }
                accessibilityState={{
                  selected: isFavorite,
                  disabled:
                    userId === null || !favouritesLoaded || favouritesSaving,
                }}
                hitSlop={4}
                style={({ pressed }) => [
                  styles.iconButton,
                  pressed && styles.pressed,
                  (userId === null || !favouritesLoaded || favouritesSaving) &&
                    styles.disabled,
                ]}
              >
                <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                  <Feather
                    name="heart"
                    size={21}
                    color={
                      isFavorite
                        ? theme.colors.deepOrange
                        : theme.colors.darkBrown
                    }
                    fill={isFavorite ? theme.colors.deepOrange : 'transparent'}
                    accessible={false}
                  />
                </Animated.View>
              </Pressable>
            </View>
          </View>
          {meal.strMealThumb && !imageFailed ? (
            <Image
              key={meal.idMeal}
              source={{ uri: meal.strMealThumb }}
              resizeMode="cover"
              onError={() => setImageFailed(true)}
              accessibilityLabel={`${meal.strMeal} recipe`}
              style={[styles.heroImage, { height: imageWidth / 1.45 }]}
            />
          ) : (
            <View
              style={[styles.imagePlaceholder, { height: imageWidth / 1.45 }]}
              accessible={false}
            >
              <Feather
                name="coffee"
                size={44}
                color={theme.colors.deepOrange}
                accessible={false}
              />
            </View>
          )}

          <Text style={styles.title}>{meal.strMeal}</Text>

          <View style={styles.metadata}>
            {meal.strCategory ? (
              <View style={styles.metadataChip}>
                <Feather
                  name="tag"
                  size={15}
                  color={theme.colors.deepOrange}
                  accessible={false}
                />
                <Text style={styles.metadataText}>{meal.strCategory}</Text>
              </View>
            ) : null}
            {meal.strArea ? (
              <View style={styles.metadataChip}>
                <Feather
                  name="globe"
                  size={15}
                  color={theme.colors.deepOrange}
                  accessible={false}
                />
                <Text style={styles.metadataText}>{meal.strArea} cuisine</Text>
              </View>
            ) : null}
          </View>

          {mealTags ? (
            <Text style={styles.tags}>
              {mealTags
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean)
                .join('  ·  ')}
            </Text>
          ) : null}

          <View style={styles.recipePlanningActions}>
            <Pressable
              onPress={askCraveAi}
              accessibilityRole="button"
              accessibilityLabel={`Ask Crave AI about ${meal.strMeal}`}
              style={({ pressed }) => [
                styles.recipePlanningButton,
                pressed && styles.pressed,
              ]}
            >
              <Feather
                name="message-circle"
                size={17}
                color={theme.colors.deepOrange}
                accessible={false}
              />
              <Text style={styles.recipePlanningButtonText}>Ask Crave AI</Text>
            </Pressable>
            {route.params.surpriseMe ? (
              <Pressable
                onPress={() => {
                  void discoverAnotherRecipe();
                }}
                disabled={randomMealQuery.isFetching}
                accessibilityRole="button"
                accessibilityLabel="Surprise me with another recipe"
                accessibilityState={{
                  disabled: randomMealQuery.isFetching,
                  busy: randomMealQuery.isFetching,
                }}
                style={({ pressed }) => [
                  styles.recipePlanningButton,
                  pressed && styles.pressed,
                  randomMealQuery.isFetching && styles.disabled,
                ]}
              >
                {randomMealQuery.isFetching ? (
                  <ActivityIndicator color={theme.colors.deepOrange} />
                ) : (
                  <Feather
                    name="shuffle"
                    size={17}
                    color={theme.colors.deepOrange}
                    accessible={false}
                  />
                )}
                <Text style={styles.recipePlanningButtonText}>
                  Surprise me again
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() =>
                navigation.navigate('MealPlanner', { meal })
              }
              accessibilityRole="button"
              accessibilityLabel={`Add ${meal.strMeal} to meal plan`}
              style={({ pressed }) => [
                styles.recipePlanningButton,
                pressed && styles.pressed,
              ]}
            >
              <Feather
                name="calendar"
                size={17}
                color={theme.colors.deepOrange}
                accessible={false}
              />
              <Text style={styles.recipePlanningButtonText}>
                Add to meal plan
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                navigation.navigate('ShoppingList', {
                  recipe: {
                    idMeal: meal.idMeal,
                    strMeal: meal.strMeal,
                    ingredients,
                  },
                })
              }
              disabled={ingredients.length === 0}
              accessibilityRole="button"
              accessibilityLabel={`Add ingredients for ${meal.strMeal} to shopping list`}
              accessibilityState={{ disabled: ingredients.length === 0 }}
              style={({ pressed }) => [
                styles.recipePlanningButton,
                pressed && styles.pressed,
                ingredients.length === 0 && styles.disabled,
              ]}
            >
              <Feather
                name="shopping-cart"
                size={17}
                color={theme.colors.deepOrange}
                accessible={false}
              />
              <Text style={styles.recipePlanningButtonText}>
                Add ingredients
              </Text>
            </Pressable>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <View style={styles.sectionHeadingCopy}>
                <Text style={styles.sectionTitle}>Ingredients</Text>
                <Text style={styles.sectionSubtitle}>
                  Check items as you prepare them.
                </Text>
              </View>
              <Text style={styles.ingredientCount}>
                {checkedIngredientCount}/{ingredients.length}
              </Text>
            </View>
            {ingredients.length > 0 ? (
              <View
                accessibilityRole="progressbar"
                accessibilityLabel="Ingredient checklist progress"
                accessibilityValue={{
                  min: 0,
                  max: ingredients.length,
                  now: checkedIngredientCount,
                }}
                style={styles.ingredientProgressTrack}
              >
                <View
                  style={[
                    styles.ingredientProgressFill,
                    {
                      width: `${(checkedIngredientCount / ingredients.length) * 100}%`,
                    },
                  ]}
                />
              </View>
            ) : null}
            {ingredients.length > 0 ? (
              <View style={styles.ingredientActions}>
                <Pressable
                  onPress={() => {
                    void copyIngredients();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Copy ingredients to clipboard"
                  style={styles.secondaryAction}
                >
                  <Feather
                    name="copy"
                    size={17}
                    color={theme.colors.deepOrange}
                    accessible={false}
                  />
                  <Text style={styles.secondaryActionText}>Copy ingredients</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void updateChecklist([]);
                  }}
                  disabled={!checklistReady || checklistSaving}
                  accessibilityRole="button"
                  accessibilityLabel="Reset ingredient checklist"
                  accessibilityState={{
                    disabled: !checklistReady || checklistSaving,
                  }}
                  style={[
                    styles.secondaryAction,
                    (!checklistReady || checklistSaving) && styles.disabled,
                  ]}
                >
                  <Feather
                    name="rotate-ccw"
                    size={17}
                    color={theme.colors.deepOrange}
                    accessible={false}
                  />
                  <Text style={styles.secondaryActionText}>Reset</Text>
                </Pressable>
              </View>
            ) : null}
            {checklistError ? (
              <Text style={styles.tutorialError} accessibilityRole="alert">
                {checklistError}
              </Text>
            ) : null}
            {ingredients.length > 0 ? (
              <View style={styles.ingredientList}>
                {ingredients.map(({ ingredient, measure }, index) => (
                  <Pressable
                    key={`${meal.idMeal}-${index}`}
                    onPress={() => {
                      const itemKey = `${index}:${ingredient}`;
                      const nextChecked = checkedIngredients.includes(itemKey)
                        ? checkedIngredients.filter((item) => item !== itemKey)
                        : [...checkedIngredients, itemKey];
                      void updateChecklist(nextChecked);
                    }}
                    disabled={!checklistReady || checklistSaving}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${measure ? `${measure} ` : ''}${ingredient}`}
                    accessibilityState={{
                      checked: checkedIngredients.includes(
                        `${index}:${ingredient}`,
                      ),
                      disabled: !checklistReady || checklistSaving,
                    }}
                    style={styles.ingredientRow}
                  >
                    <Feather
                      name={
                        checkedIngredients.includes(`${index}:${ingredient}`)
                          ? 'check-square'
                          : 'square'
                      }
                      size={20}
                      color={theme.colors.deepOrange}
                      accessible={false}
                    />
                    <Text
                      style={[
                        styles.ingredientText,
                        checkedIngredients.includes(`${index}:${ingredient}`) &&
                          styles.checkedIngredientText,
                      ]}
                    >
                      {measure ? `${measure} ` : ''}
                      {ingredient}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyCopy}>
                Ingredient details are not available for this recipe.
              </Text>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.instructionsHeader}>
              <View style={styles.instructionHeadingGroup}>
                <Text
                  style={[
                    styles.sectionTitle,
                    styles.instructionSectionTitle,
                  ]}
                >
                  Cooking instructions
                </Text>
                <Text style={styles.instructionCount}>
                  {instructions.length}{' '}
                  {instructions.length === 1 ? 'step' : 'steps'}
                </Text>
              </View>
              <Pressable
                onPress={openCookingMode}
                disabled={instructions.length === 0}
                accessibilityRole="button"
                accessibilityLabel={
                  instructions.length > 0
                    ? 'Start cooking'
                    : 'Cooking mode is unavailable for this recipe'
                }
                accessibilityState={{ disabled: instructions.length === 0 }}
                style={({ pressed }) => [
                  styles.cookingModeButton,
                  instructions.length === 0 && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                <Feather
                  name={instructions.length > 0 ? 'play' : 'info'}
                  size={17}
                  color={theme.colors.onPrimary}
                  accessible={false}
                />
                <Text style={styles.cookingModeButtonText}>
                  {instructions.length > 0
                    ? 'Start cooking'
                    : 'Unavailable'}
                </Text>
              </Pressable>
            </View>
            {instructions.length > 0 ? (
              <View style={styles.instructionList}>
                {instructions.map((instruction) => {
                  const duration = extractCookingDuration(instruction.text);

                  return (
                    <View
                      key={`${meal.idMeal}-step-${instruction.number}`}
                      style={styles.instructionCard}
                    >
                      <View style={styles.instructionStepHeader}>
                        <View style={styles.stepNumber}>
                          <Text style={styles.stepNumberText}>
                            {instruction.number}
                          </Text>
                        </View>
                        <Text style={styles.instructionStepTitle}>
                          Step {instruction.number}
                        </Text>
                        {duration ? (
                          <View style={styles.instructionDurationChip}>
                            <Feather
                              name="clock"
                              size={14}
                              color={theme.colors.deepOrange}
                              accessible={false}
                            />
                            <Text style={styles.instructionDurationText}>
                              {duration.label}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.instructionText}>
                        {instruction.text}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.emptyCopy}>
                Cooking instructions are not available for this recipe.
              </Text>
            )}
          </View>

          <View style={styles.tutorialSection}>
            {youtubeUrl ? (
              <Pressable
                onPress={() => {
                  void openTutorial(youtubeUrl);
                }}
                accessibilityRole="button"
                accessibilityLabel="Open recipe video on YouTube"
                style={({ pressed }) => [
                  styles.tutorialButton,
                  pressed && styles.pressed,
                ]}
              >
                <Feather
                  name="youtube"
                  size={19}
                  color={theme.colors.onPrimary}
                  accessible={false}
                />
                <Text style={styles.tutorialButtonText}>Watch tutorial</Text>
              </Pressable>
            ) : (
              <Text style={styles.emptyCopy}>
                No video tutorial is available for this recipe.
              </Text>
            )}
            {tutorialError ? (
              <Text style={styles.tutorialError} accessibilityRole="alert">
                {tutorialError}
              </Text>
            ) : null}
          </View>

          <Pressable
            onPress={() => {
              void shareRecipe();
            }}
            accessibilityRole="button"
            accessibilityLabel={`Share ${meal.strMeal}`}
            style={({ pressed }) => [
              styles.shareButton,
              pressed && styles.pressed,
            ]}
          >
            <Feather
              name="share-2"
              size={18}
              color={theme.colors.deepOrange}
              accessible={false}
            />
            <Text style={styles.shareButtonText}>Share recipe</Text>
          </Pressable>

        </View>
      </ScrollView>

      {cookingMode ? (
        <CookingModeModal
          meal={meal}
          instructions={instructions}
          onClose={() => setCookingMode(false)}
        />
      ) : null}
      <View style={styles.toastContainer} pointerEvents="box-none">
        <ToastMessage
          message={actionFeedback?.message ?? null}
          tone={actionFeedback?.tone ?? 'success'}
          onDismiss={() => setActionFeedback(null)}
        />
      </View>
    </SafeAreaView>
  );
}

function createStyles(theme: import('../../../shared/theme/theme').CraveTheme) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  offlineFallbackNotice: {
    marginBottom: theme.spacing.sm,
    color: theme.colors.secondaryText,
    fontSize: theme.typography.caption,
    lineHeight: theme.typography.lineHeight.caption,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  wideScrollContent: {
    paddingHorizontal: theme.spacing.xl,
  },
  content: {
    width: '100%',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
  },
  actionGroup: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  screenEyebrow: {
    flex: 1,
    color: theme.colors.secondaryText,
    fontSize: theme.typography.overline,
    fontWeight: theme.typography.weight.bold,
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  toastContainer: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
  },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.6,
  },
  heroImage: {
    width: '100%',
    marginTop: theme.spacing.sm,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.softYellow,
    ...theme.shadows.card,
  },
  imagePlaceholder: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.sm,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.softYellow,
  },
  title: {
    marginTop: theme.spacing.lg,
    color: theme.colors.heading,
    fontSize: theme.typography.display,
    fontWeight: theme.typography.weight.bold,
    lineHeight: theme.typography.lineHeight.display,
  },
  metadata: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  metadataChip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
  },
  metadataText: {
    color: theme.colors.darkBrown,
    fontSize: theme.typography.caption,
    fontWeight: theme.typography.weight.semibold,
  },
  tags: {
    marginTop: theme.spacing.sm,
    color: theme.colors.chocolateBrown,
    fontSize: theme.typography.caption,
  },
  recipePlanningActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  recipePlanningButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.card,
  },
  recipePlanningButtonText: {
    color: theme.colors.deepOrange,
    fontSize: theme.typography.caption,
    fontWeight: theme.typography.weight.semibold,
  },
  section: {
    marginTop: theme.spacing.xl,
  },
  sectionTitle: {
    color: theme.colors.heading,
    fontSize: theme.typography.heading,
    fontWeight: theme.typography.weight.bold,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  sectionHeadingCopy: {
    flex: 1,
    gap: theme.spacing.xxs,
  },
  sectionSubtitle: {
    color: theme.colors.secondaryText,
    fontSize: theme.typography.caption,
    lineHeight: theme.typography.lineHeight.caption,
  },
  ingredientCount: {
    color: theme.colors.deepOrange,
    fontSize: theme.typography.body,
    fontWeight: theme.typography.weight.bold,
  },
  ingredientProgressTrack: {
    height: 7,
    overflow: 'hidden',
    marginTop: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.border,
  },
  ingredientProgressFill: {
    height: '100%',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
  },
  ingredientList: {
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.card,
    ...theme.shadows.card,
  },
  ingredientActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  secondaryAction: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.elevatedSurface,
  },
  secondaryActionText: {
    color: theme.colors.darkBrown,
    fontSize: theme.typography.caption,
    fontWeight: theme.typography.weight.semibold,
  },
  ingredientRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.border,
  },
  ingredientText: {
    flex: 1,
    color: theme.colors.darkBrown,
    fontSize: theme.typography.body,
    lineHeight: theme.typography.lineHeight.body,
  },
  checkedIngredientText: {
    color: theme.colors.secondaryText,
    textDecorationLine: 'line-through',
  },
  instructionsHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  instructionHeadingGroup: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  instructionSectionTitle: {
    marginBottom: 0,
  },
  instructionCount: {
    color: theme.colors.secondaryText,
    fontSize: theme.typography.caption,
  },
  cookingModeButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
    ...theme.shadows.button,
  },
  cookingModeButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.caption,
    fontWeight: theme.typography.weight.bold,
  },
  instructionList: {
    gap: theme.spacing.md,
  },
  instructionCard: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.card,
    ...theme.shadows.card,
  },
  instructionStepHeader: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexWrap: 'wrap',
  },
  stepNumber: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.primary,
  },
  stepNumberText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.caption,
    fontWeight: theme.typography.weight.bold,
  },
  instructionStepTitle: {
    color: theme.colors.heading,
    fontSize: theme.typography.body,
    fontWeight: theme.typography.weight.bold,
  },
  instructionDurationChip: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.elevatedSurface,
  },
  instructionDurationText: {
    color: theme.colors.deepOrange,
    fontSize: theme.typography.caption,
    fontWeight: theme.typography.weight.semibold,
  },
  instructionText: {
    color: theme.colors.text,
    fontSize: theme.typography.body,
    lineHeight: theme.typography.lineHeight.body,
  },
  emptyCopy: {
    color: theme.colors.secondaryText,
    fontSize: theme.typography.body,
    lineHeight: theme.typography.lineHeight.body,
  },
  tutorialSection: {
    marginTop: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  tutorialButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.primary,
    ...theme.shadows.button,
  },
  tutorialButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.typography.body,
    fontWeight: theme.typography.weight.bold,
  },
  tutorialError: {
    marginTop: theme.spacing.sm,
    color: theme.colors.error,
    fontSize: theme.typography.caption,
    lineHeight: theme.typography.lineHeight.caption,
    textAlign: 'center',
  },
  shareButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.card,
  },
  shareButtonText: {
    color: theme.colors.darkBrown,
    fontSize: theme.typography.body,
    fontWeight: theme.typography.weight.semibold,
  },
  });
}
