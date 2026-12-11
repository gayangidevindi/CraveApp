import { Feather } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MainStackParamList } from '../../../navigation/types';
import { OfflineBanner } from '../../../shared/components/OfflineBanner';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { getAuthStorageId } from '../../auth/types/authTypes';
import {
  deletePlannedMeal,
  loadMealPlan,
  savePlannedMeal,
} from '../state/mealPlannerSlice';
import {
  getLocalDateKey,
  getWeekDates,
  type MealPlanEntry,
  type MealSlot,
} from '../services/mealPlannerStorage';

type Props = NativeStackScreenProps<MainStackParamList, 'MealPlanner'>;

const slots: { id: MealSlot; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { id: 'breakfast', label: 'Breakfast', icon: 'sunrise' },
  { id: 'lunch', label: 'Lunch', icon: 'sun' },
  { id: 'dinner', label: 'Dinner', icon: 'moon' },
];

function parseDateKey(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year!, month! - 1, day!);
  return getLocalDateKey(date) === value ? date : null;
}

function formatWeekday(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: 'short' });
}

function formatMonthDay(date: Date): string {
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function MealPlannerScreen({ navigation, route }: Props) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const networkOffline = useAppSelector((state) => state.network.isOffline);
  const plannerState = useAppSelector((state) => state.mealPlanner);
  const userId = user ? getAuthStorageId(user) : null;
  const [selectedDate, setSelectedDate] = useState(
    () => parseDateKey(route.params?.selectedDate) ?? new Date(),
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const dateKey = getLocalDateKey(selectedDate);
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const entries = userId ? plannerState.entriesByUser[userId] ?? [] : [];
  const todaysEntries = entries.filter((entry) => entry.date === dateKey);
  const isLoaded =
    userId !== null && plannerState.loadedByUser[userId] === true;
  const isLoading =
    userId !== null && plannerState.loadingByUser[userId] === true;
  const isSaving =
    userId !== null && plannerState.savingByUser[userId] === true;
  const error = userId ? plannerState.errorByUser[userId] : null;
  const selectedRecipe = route.params?.meal;

  useEffect(() => {
    if (
      userId !== null &&
      plannerState.loadedByUser[userId] !== true &&
      plannerState.loadingByUser[userId] !== true &&
      plannerState.errorByUser[userId] == null
    ) {
      void dispatch(loadMealPlan(userId));
    }
  }, [
    dispatch,
    plannerState.errorByUser,
    plannerState.loadedByUser,
    plannerState.loadingByUser,
    userId,
  ]);

  const shiftWeek = (offset: number) => {
    setSelectedDate((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + offset * 7);
      return next;
    });
    setFeedback(null);
  };

  const addRecipeToSlot = async (slot: MealSlot) => {
    if (userId === null || !isLoaded || selectedRecipe === undefined) {
      setFeedback('Your meal plan is still loading. Please try again shortly.');
      return;
    }

    try {
      await dispatch(
        savePlannedMeal({
          userId,
          entry: { date: dateKey, slot, meal: selectedRecipe },
        }),
      ).unwrap();
      setFeedback(`${selectedRecipe.strMeal} added to ${slot}.`);
    } catch {
      setFeedback('Unable to save that meal. Please try again.');
    }
  };

  const removeMeal = async (slot: MealSlot) => {
    if (userId === null || !isLoaded) {
      setFeedback('Your meal plan is still loading. Please try again shortly.');
      return;
    }

    try {
      await dispatch(
        deletePlannedMeal({ userId, date: dateKey, slot }),
      ).unwrap();
      setFeedback('Planned meal removed.');
    } catch {
      setFeedback('Unable to remove that meal. Please try again.');
    }
  };

  const openMeal = (entry: MealPlanEntry) => {
    navigation.navigate('RecipeDetails', { recipeId: entry.meal.idMeal });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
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
          <View style={styles.headingCopy}>
            <Text style={styles.title}>Weekly meal plan</Text>
            <Text style={styles.subtitle}>
              Plan your meals and keep them available offline.
            </Text>
          </View>
        </View>

        <View style={styles.weekHeader}>
          <Pressable
            onPress={() => shiftWeek(-1)}
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            style={styles.weekArrow}
          >
            <Feather name="chevron-left" size={20} color={theme.colors.heading} />
          </Pressable>
          <Text style={styles.weekLabel}>
            {weekDates[0]?.toLocaleDateString(undefined, {
              month: 'long',
              year: 'numeric',
            })}
          </Text>
          <Pressable
            onPress={() => shiftWeek(1)}
            accessibilityRole="button"
            accessibilityLabel="Next week"
            style={styles.weekArrow}
          >
            <Feather name="chevron-right" size={20} color={theme.colors.heading} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateList}
        >
          {weekDates.map((date) => {
            const key = getLocalDateKey(date);
            const selected = key === dateKey;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  setSelectedDate(date);
                  setFeedback(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${formatWeekday(date)} ${formatMonthDay(date)}`}
                accessibilityState={{ selected }}
                style={[styles.dateCard, selected && styles.selectedDateCard]}
              >
                <Text
                  style={[
                    styles.dateWeekday,
                    selected && styles.selectedDateText,
                  ]}
                >
                  {formatWeekday(date)}
                </Text>
                <Text
                  style={[
                    styles.dateNumber,
                    selected && styles.selectedDateText,
                  ]}
                >
                  {date.getDate()}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.selectedDayTitle}>
          {selectedDate.toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </Text>

        {isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.colors.deepOrange} />
            <Text style={styles.helperText}>Loading your meal plan...</Text>
          </View>
        ) : null}

        {selectedRecipe ? (
          <View style={styles.recipePrompt}>
            <Feather
              name="plus-circle"
              size={21}
              color={theme.colors.deepOrange}
              accessible={false}
            />
            <Text style={styles.recipePromptText}>
              Add {selectedRecipe.strMeal} to a meal slot:
            </Text>
          </View>
        ) : null}

        <View style={styles.slotList}>
          {slots.map((slot) => {
            const entry = todaysEntries.find((item) => item.slot === slot.id);
            return (
              <View key={slot.id} style={styles.slotCard}>
                <View style={styles.slotHeading}>
                  <Feather
                    name={slot.icon}
                    size={19}
                    color={theme.colors.deepOrange}
                    accessible={false}
                  />
                  <Text style={styles.slotTitle}>{slot.label}</Text>
                </View>
                {entry ? (
                  <>
                    <Pressable
                      onPress={() => openMeal(entry)}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${entry.meal.strMeal}`}
                      style={styles.plannedMeal}
                    >
                      <Text style={styles.plannedMealTitle}>
                        {entry.meal.strMeal}
                      </Text>
                      <Feather
                        name="arrow-up-right"
                        size={17}
                        color={theme.colors.deepOrange}
                        accessible={false}
                      />
                    </Pressable>
                    <View style={styles.slotActions}>
                      {selectedRecipe ? (
                        <Pressable
                          onPress={() => {
                            void addRecipeToSlot(slot.id);
                          }}
                          disabled={isSaving || !isLoaded}
                          accessibilityRole="button"
                          style={styles.slotAction}
                        >
                          <Text style={styles.slotActionText}>
                            Replace with selected
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => {
                          void removeMeal(slot.id);
                        }}
                        disabled={isSaving || !isLoaded}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${slot.label.toLowerCase()} meal`}
                        style={styles.slotAction}
                      >
                        <Text style={styles.removeText}>Remove</Text>
                      </Pressable>
                    </View>
                  </>
                ) : selectedRecipe ? (
                  <Pressable
                    onPress={() => {
                      void addRecipeToSlot(slot.id);
                    }}
                    disabled={isSaving || !isLoaded}
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${selectedRecipe.strMeal} to ${slot.label.toLowerCase()}`}
                    style={styles.addMealButton}
                  >
                    {isSaving ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.deepOrange}
                      />
                    ) : (
                      <Feather
                        name="plus"
                        size={17}
                        color={theme.colors.deepOrange}
                        accessible={false}
                      />
                    )}
                    <Text style={styles.addMealText}>Add selected recipe</Text>
                  </Pressable>
                ) : (
                  <Text style={styles.helperText}>
                    Open a recipe and choose Add to meal plan.
                  </Text>
                )}
              </View>
            );
          })}
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} accessibilityRole="alert">
              {error}
            </Text>
            {userId !== null &&
            plannerState.loadedByUser[userId] !== true ? (
              <Pressable
                onPress={() => {
                  void dispatch(loadMealPlan(userId));
                }}
                accessibilityRole="button"
                style={styles.retryButton}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            ) : null}
          </View>
        ) : feedback ? (
          <Text
            style={styles.feedbackText}
          >
            {feedback}
          </Text>
        ) : null}
      </ScrollView>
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
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
    },
    headingCopy: {
      flex: 1,
      gap: theme.spacing.xs,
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
      color: theme.colors.heading,
      fontSize: theme.typography.heading,
      fontWeight: theme.typography.weight.bold,
    },
    subtitle: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.body,
    },
    weekHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    weekArrow: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.card,
    },
    weekLabel: {
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      fontWeight: theme.typography.weight.semibold,
    },
    dateList: {
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
    },
    dateCard: {
      width: 56,
      minHeight: 72,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.card,
    },
    selectedDateCard: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary,
    },
    dateWeekday: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.medium,
    },
    dateNumber: {
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      fontWeight: theme.typography.weight.bold,
    },
    selectedDateText: {
      color: theme.colors.onPrimary,
    },
    selectedDayTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      fontWeight: theme.typography.weight.semibold,
    },
    loading: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    helperText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.body,
    },
    recipePrompt: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.card,
    },
    recipePromptText: {
      flex: 1,
      color: theme.colors.heading,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.medium,
    },
    slotList: {
      gap: theme.spacing.md,
    },
    slotCard: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.card,
    },
    slotHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    slotTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.semibold,
    },
    plannedMeal: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.background,
    },
    plannedMealTitle: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.body,
    },
    slotActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    slotAction: {
      minHeight: 40,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.sm,
    },
    slotActionText: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.medium,
    },
    removeText: {
      color: theme.colors.error,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.medium,
    },
    addMealButton: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    addMealText: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.semibold,
    },
    errorText: {
      color: theme.colors.error,
      fontSize: theme.typography.caption,
    },
    errorBox: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.card,
    },
    retryButton: {
      minHeight: 40,
      justifyContent: 'center',
      alignSelf: 'flex-start',
    },
    retryText: {
      color: theme.colors.deepOrange,
      fontWeight: theme.typography.weight.semibold,
    },
    feedbackText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
  });
}
