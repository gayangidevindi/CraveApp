import { Feather } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '../../../shared/components/EmptyState';
import { ErrorState } from '../../../shared/components/ErrorState';
import { SearchField } from '../../../shared/components/SearchField';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import type { MealArea } from '../services/mealApi';
import { getCuisineFlag } from '../utils/cuisine';

interface CuisineExplorerModalProps {
  visible: boolean;
  areas: readonly MealArea[];
  selectedArea: string | null;
  isLoading: boolean;
  isError: boolean;
  onSelect: (area: MealArea) => void;
  onClear: () => void;
  onRetry: () => void;
  onClose: () => void;
}

export function CuisineExplorerModal({
  visible,
  areas,
  selectedArea,
  isLoading,
  isError,
  onSelect,
  onClear,
  onRetry,
  onClose,
}: CuisineExplorerModalProps) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const [searchText, setSearchText] = useState('');

  const filteredAreas = useMemo(() => {
    const query = searchText.trim().toLocaleLowerCase();
    if (!query) {
      return areas;
    }

    return areas.filter(
      (area) =>
        area.strArea.toLocaleLowerCase().includes(query) ||
        area.strCountry?.toLocaleLowerCase().includes(query),
    );
  }, [areas, searchText]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <View style={styles.headingCopy}>
            <Text style={styles.title}>Explore cuisines</Text>
            <Text style={styles.subtitle}>
              Choose a cuisine to discover matching recipes.
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close cuisine explorer"
            hitSlop={8}
            style={styles.closeButton}
          >
            <Feather
              name="x"
              size={22}
              color={theme.colors.heading}
              accessible={false}
            />
          </Pressable>
        </View>

        <SearchField
          accessibilityLabel="Search cuisines"
          placeholder="Search cuisines or countries"
          value={searchText}
          onChangeText={setSearchText}
          onClear={() => setSearchText('')}
          style={styles.search}
        />

        {selectedArea !== null ? (
          <Pressable
            onPress={onClear}
            accessibilityRole="button"
            accessibilityLabel="Clear selected cuisine"
            style={styles.clearButton}
          >
            <Feather
              name="x-circle"
              size={18}
              color={theme.colors.deepOrange}
              accessible={false}
            />
            <Text style={styles.clearButtonText}>Clear selection</Text>
          </Pressable>
        ) : null}

        {isLoading ? (
          <View style={styles.loadingState}>
            <Feather
              name="globe"
              size={24}
              color={theme.colors.deepOrange}
              accessible={false}
            />
            <Text style={styles.subtitle}>Loading available cuisines...</Text>
          </View>
        ) : isError ? (
          <ErrorState
            title="Unable to load cuisines"
            message="Check your connection and try again."
            retryLabel="Retry"
            onRetry={onRetry}
          />
        ) : filteredAreas.length === 0 ? (
          <EmptyState
            title="No cuisines found"
            message="Try another cuisine or country name."
            icon="search"
          />
        ) : (
          <FlatList
            data={filteredAreas}
            keyExtractor={(area) => area.strArea}
            extraData={selectedArea}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const selected = selectedArea === item.strArea;
              const flag = getCuisineFlag(item);

              return (
                <Pressable
                  onPress={() => onSelect(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${item.strArea} cuisine${
                    item.strCountry ? ` from ${item.strCountry}` : ''
                  }`}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.areaCard,
                    selected && styles.areaCardSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  {flag ? (
                    <Text style={styles.areaFlag}>{flag}</Text>
                  ) : (
                    <Feather
                      name="globe"
                      size={20}
                      color={theme.colors.secondaryText}
                      accessible={false}
                    />
                  )}
                  <View style={styles.areaCopy}>
                    <Text style={styles.areaName}>{item.strArea}</Text>
                    {item.strCountry ? (
                      <Text style={styles.areaCountry}>{item.strCountry}</Text>
                    ) : null}
                  </View>
                  {selected ? (
                    <Feather
                      name="check-circle"
                      size={20}
                      color={theme.colors.deepOrange}
                      accessible={false}
                    />
                  ) : null}
                </Pressable>
              );
            }}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

function createStyles(theme: import('../../../shared/theme/theme').CraveTheme) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      paddingHorizontal: theme.spacing.lg,
      backgroundColor: theme.colors.background,
    },
    header: {
      minHeight: 76,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
    headingCopy: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    title: {
      color: theme.colors.heading,
      fontSize: theme.typography.heading,
      fontWeight: theme.typography.weight.bold,
    },
    subtitle: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
    closeButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.card,
    },
    search: {
      marginVertical: theme.spacing.md,
    },
    clearButton: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
    },
    clearButtonText: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.label,
      fontWeight: theme.typography.weight.semibold,
    },
    loadingState: {
      minHeight: 180,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.md,
    },
    listContent: {
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.xl,
    },
    areaCard: {
      minHeight: 68,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.card,
    },
    areaCardSelected: {
      borderColor: theme.colors.deepOrange,
      backgroundColor: theme.colors.elevatedSurface,
    },
    pressed: {
      opacity: 0.75,
    },
    areaFlag: {
      fontSize: 24,
    },
    areaCopy: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    areaName: {
      color: theme.colors.heading,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.semibold,
    },
    areaCountry: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
  });
}
