import { Feather } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MainStackParamList } from '../../../navigation/types';
import { EmptyState } from '../../../shared/components/EmptyState';
import { OfflineBanner } from '../../../shared/components/OfflineBanner';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { getAuthStorageId } from '../../auth/types/authTypes';
import {
  loadShoppingList,
  updateShoppingList,
  type ShoppingMutation,
} from '../state/shoppingListSlice';

type Props = NativeStackScreenProps<MainStackParamList, 'ShoppingList'>;

export function ShoppingListScreen({ navigation, route }: Props) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const networkOffline = useAppSelector((state) => state.network.isOffline);
  const shoppingState = useAppSelector((state) => state.shoppingList);
  const userId = user ? getAuthStorageId(user) : null;
  const recipe = route.params?.recipe;
  const ingredientSelectionIds = useMemo(
    () => recipe?.ingredients.map((_, index) => String(index)) ?? [],
    [recipe],
  );
  const [ingredientSelection, setIngredientSelection] = useState<{
    recipeId: string | null;
    ids: string[];
  }>({
    recipeId: recipe?.idMeal ?? null,
    ids: ingredientSelectionIds,
  });
  const selectedIngredientIds =
    ingredientSelection.recipeId === (recipe?.idMeal ?? null)
      ? ingredientSelection.ids
      : ingredientSelectionIds;
  const [customName, setCustomName] = useState('');
  const [customMeasure, setCustomMeasure] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const items = userId ? shoppingState.itemsByUser[userId] ?? [] : [];
  const isLoaded =
    userId !== null && shoppingState.loadedByUser[userId] === true;
  const isLoading =
    userId !== null && shoppingState.loadingByUser[userId] === true;
  const isSaving =
    userId !== null && shoppingState.savingByUser[userId] === true;
  const error = userId ? shoppingState.errorByUser[userId] : null;
  const purchasedCount = items.filter((item) => item.purchased).length;

  useEffect(() => {
    if (
      userId !== null &&
      shoppingState.loadedByUser[userId] !== true &&
      shoppingState.loadingByUser[userId] !== true &&
      shoppingState.errorByUser[userId] == null
    ) {
      void dispatch(loadShoppingList(userId));
    }
  }, [
    dispatch,
    shoppingState.errorByUser,
    shoppingState.loadedByUser,
    shoppingState.loadingByUser,
    userId,
  ]);

  const updateList = async (mutation: ShoppingMutation) => {
    if (userId === null) {
      setFeedback('Sign in to save your shopping list.');
      return;
    }
    if (!isLoaded) {
      setFeedback('Your shopping list is still loading. Please try again.');
      return;
    }

    setFeedback(null);
    try {
      await dispatch(updateShoppingList({ userId, mutation })).unwrap();
      return true;
    } catch {
      return false;
    }
  };

  const addRecipeIngredients = async () => {
    if (!recipe) {
      return;
    }
    const additions = recipe.ingredients
      .filter((_, index) => selectedIngredientIds.includes(String(index)))
      .map(({ ingredient, measure }) => ({
        name: ingredient,
        measure,
        recipeId: recipe.idMeal,
        recipeName: recipe.strMeal,
      }));
    if (additions.length === 0) {
      setFeedback('Select at least one ingredient to add.');
      return;
    }

    if (await updateList({ kind: 'add', additions })) {
      setIngredientSelection({ recipeId: recipe.idMeal, ids: [] });
      navigation.setParams({ recipe: undefined });
      setFeedback('Ingredients added to your shopping list.');
    }
  };

  const addCustomItem = async () => {
    const name = customName.trim();
    if (!name) {
      setFeedback('Enter an item name first.');
      return;
    }

    if (
      await updateList({
        kind: 'add',
        additions: [{ name, measure: customMeasure.trim() }],
      })
    ) {
      setCustomName('');
      setCustomMeasure('');
      setFeedback('Shopping item added.');
    }
  };

  const clearPurchased = () => {
    const confirmClear = () => {
      void updateList({ kind: 'clearPurchased' });
    };

    if (Platform.OS === 'web') {
      if (
        typeof globalThis.confirm === 'function' &&
        globalThis.confirm('Clear all purchased items from your shopping list?')
      ) {
        confirmClear();
      }
      return;
    }

    Alert.alert(
      'Clear purchased items?',
      'Purchased items will be removed from your shopping list.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: confirmClear },
      ],
    );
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
            <Text style={styles.title}>Shopping list</Text>
            <Text style={styles.subtitle}>
              Keep your ingredients organized, even offline.
            </Text>
          </View>
        </View>

        {recipe ? (
          <View style={styles.recipeSection}>
            <Text style={styles.sectionTitle}>
              Ingredients for {recipe.strMeal}
            </Text>
            {recipe.ingredients.length > 0 ? (
              recipe.ingredients.map(({ ingredient, measure }, index) => {
                const id = String(index);
                const selected = selectedIngredientIds.includes(id);
                return (
                  <Pressable
                    key={`${recipe.idMeal}-${id}`}
                    onPress={() =>
                      setIngredientSelection({
                        recipeId: recipe.idMeal,
                        ids: selected
                          ? selectedIngredientIds.filter((value) => value !== id)
                          : [...selectedIngredientIds, id],
                      })
                    }
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`Add ${ingredient} to shopping list`}
                    style={styles.ingredientRow}
                  >
                    <Feather
                      name={selected ? 'check-square' : 'square'}
                      size={20}
                      color={
                        selected
                          ? theme.colors.deepOrange
                          : theme.colors.secondaryText
                      }
                      accessible={false}
                    />
                    <Text style={styles.ingredientText}>
                      {measure ? `${measure} ` : ''}
                      {ingredient}
                    </Text>
                  </Pressable>
                );
              })
            ) : (
              <Text style={styles.helperText}>
                No ingredient details are available for this recipe.
              </Text>
            )}
            {recipe.ingredients.length > 0 ? (
              <Pressable
                onPress={() => {
                  void addRecipeIngredients();
                }}
                disabled={
                  isSaving || !isLoaded || selectedIngredientIds.length === 0
                }
                accessibilityRole="button"
                accessibilityState={{
                  disabled:
                    isSaving || !isLoaded || selectedIngredientIds.length === 0,
                  busy: isSaving,
                }}
                style={[
                  styles.primaryButton,
                  (isSaving || !isLoaded || selectedIngredientIds.length === 0) &&
                    styles.disabled,
                ]}
              >
                {isSaving ? (
                  <ActivityIndicator color={theme.colors.onPrimary} />
                ) : (
                  <Feather
                    name="plus"
                    size={18}
                    color={theme.colors.onPrimary}
                    accessible={false}
                  />
                )}
                <Text style={styles.primaryButtonText}>
                  Add selected ingredients
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={styles.customSection}>
          <Text style={styles.sectionTitle}>Add a custom item</Text>
          <TextInput
            value={customName}
            onChangeText={setCustomName}
            placeholder="Item name"
            placeholderTextColor={theme.colors.secondaryText}
            accessibilityLabel="Custom shopping item name"
            returnKeyType="next"
            style={styles.input}
          />
          <View style={styles.customRow}>
            <TextInput
              value={customMeasure}
              onChangeText={setCustomMeasure}
              placeholder="Amount or note (optional)"
              placeholderTextColor={theme.colors.secondaryText}
              accessibilityLabel="Custom shopping item amount"
              returnKeyType="done"
              style={[styles.input, styles.measureInput]}
            />
            <Pressable
              onPress={() => {
                void addCustomItem();
              }}
              disabled={isSaving || !isLoaded}
              accessibilityRole="button"
              accessibilityLabel="Add custom shopping item"
              style={[styles.addButton, isSaving && styles.disabled]}
            >
              <Feather
                name="plus"
                size={20}
                color={theme.colors.onPrimary}
                accessible={false}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.listHeading}>
          <View>
            <Text style={styles.sectionTitle}>Your list</Text>
            <Text style={styles.helperText}>
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </Text>
          </View>
          {purchasedCount > 0 ? (
            <Pressable
              onPress={clearPurchased}
              disabled={isSaving || !isLoaded}
              accessibilityRole="button"
              style={styles.clearButton}
            >
              <Text style={styles.clearButtonText}>Clear purchased</Text>
            </Pressable>
          ) : null}
        </View>

        {isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.colors.deepOrange} />
            <Text style={styles.helperText}>Loading your list...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} accessibilityRole="alert">
              {error}
            </Text>
            <Pressable
              onPress={() => {
                if (userId !== null) {
                  void dispatch(loadShoppingList(userId));
                }
              }}
              accessibilityRole="button"
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            title="Your shopping list is empty"
            message="Add ingredients from a recipe or create a custom item."
            icon="shopping-cart"
          />
        ) : (
          <View style={styles.itemList}>
            {items.map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <Pressable
                  onPress={() => {
                    void updateList({
                      kind: 'purchase',
                      itemId: item.id,
                      purchased: !item.purchased,
                    });
                  }}
                  disabled={isSaving || !isLoaded}
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: item.purchased,
                    disabled: isSaving,
                  }}
                  accessibilityLabel={`Mark ${item.name} as ${
                    item.purchased ? 'not purchased' : 'purchased'
                  }`}
                  style={styles.itemCheck}
                >
                  <Feather
                    name={item.purchased ? 'check-square' : 'square'}
                    size={21}
                    color={
                      item.purchased
                        ? theme.colors.deepOrange
                        : theme.colors.secondaryText
                    }
                    accessible={false}
                  />
                </Pressable>
                <View style={styles.itemCopy}>
                  <Text
                    style={[
                      styles.itemName,
                      item.purchased && styles.purchasedText,
                    ]}
                  >
                    {item.name}
                  </Text>
                  {item.measure ? (
                    <Text style={styles.itemMeasure}>{item.measure}</Text>
                  ) : null}
                  {item.recipeName ? (
                    <Text style={styles.itemRecipe}>{item.recipeName}</Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => {
                    void updateList({ kind: 'delete', itemId: item.id });
                  }}
                  disabled={isSaving || !isLoaded}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${item.name}`}
                  style={styles.deleteButton}
                >
                  <Feather
                    name="trash-2"
                    size={18}
                    color={theme.colors.error}
                    accessible={false}
                  />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {feedback ? (
          <Text style={styles.feedbackText}>{feedback}</Text>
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
      gap: theme.spacing.lg,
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
    recipeSection: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.card,
    },
    sectionTitle: {
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      fontWeight: theme.typography.weight.semibold,
    },
    ingredientRow: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    ingredientText: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.body,
    },
    primaryButton: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary,
    },
    primaryButtonText: {
      color: theme.colors.onPrimary,
      fontSize: theme.typography.label,
      fontWeight: theme.typography.weight.semibold,
    },
    customSection: {
      gap: theme.spacing.sm,
    },
    input: {
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.card,
      color: theme.colors.text,
      fontSize: theme.typography.body,
    },
    customRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    measureInput: {
      flex: 1,
    },
    addButton: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary,
    },
    listHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    helperText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.body,
    },
    clearButton: {
      minHeight: 40,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.sm,
    },
    clearButtonText: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.medium,
    },
    loading: {
      minHeight: 72,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    errorBox: {
      gap: theme.spacing.sm,
      padding: theme.spacing.md,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.card,
    },
    errorText: {
      color: theme.colors.error,
      fontSize: theme.typography.caption,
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
    itemList: {
      gap: theme.spacing.sm,
    },
    itemRow: {
      minHeight: 68,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.card,
    },
    itemCheck: {
      width: 40,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    itemCopy: {
      flex: 1,
      gap: 2,
      paddingVertical: theme.spacing.sm,
    },
    itemName: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.medium,
    },
    purchasedText: {
      color: theme.colors.secondaryText,
      textDecorationLine: 'line-through',
    },
    itemMeasure: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
    itemRecipe: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      fontStyle: 'italic',
    },
    deleteButton: {
      width: 44,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: {
      opacity: 0.55,
    },
    feedbackText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
  });
}
