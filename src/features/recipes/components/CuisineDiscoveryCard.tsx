import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useFilterMealsByAreaQuery, type MealArea } from '../services/mealApi';
import { getCuisineFlag } from '../utils/cuisine';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';

interface CuisineDiscoveryCardProps {
  area: MealArea;
  selected: boolean;
  onPress: () => void;
}

const fallbackImage = require('../../../../assets/auth/login-food.jpg');

export function CuisineDiscoveryCard({
  area,
  selected,
  onPress,
}: CuisineDiscoveryCardProps) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const [imageFailed, setImageFailed] = useState(false);
  const { currentData, isError, isLoading } = useFilterMealsByAreaQuery(
    area.strArea,
  );
  const meal = currentData?.[0];

  if (!isLoading && !isError && !meal) {
    return null;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Explore ${area.strArea} cuisine${
        area.strCountry ? ` from ${area.strCountry}` : ''
      }`}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.card,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.imageContainer}>
        <Image
          source={
            !imageFailed && meal?.strMealThumb
              ? { uri: meal.strMealThumb }
              : fallbackImage
          }
          onError={() => setImageFailed(true)}
          style={styles.image}
          accessible={false}
        />
        {isLoading && !meal ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={theme.colors.deepOrange} />
          </View>
        ) : null}
        {getCuisineFlag(area) ? (
          <View style={styles.flagBadge}>
            <Text style={styles.flag}>{getCuisineFlag(area)}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.name}>
          {area.strArea}
        </Text>
        {area.strCountry ? (
          <Text numberOfLines={1} style={styles.country}>
            {area.strCountry}
          </Text>
        ) : null}
      </View>
      {selected ? (
        <View style={styles.selectedMark}>
          <Feather
            name="check"
            size={14}
            color={theme.colors.onPrimary}
            accessible={false}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

function createStyles(theme: import('../../../shared/theme/theme').CraveTheme) {
  return StyleSheet.create({
    card: {
      width: 184,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.card,
      ...theme.shadows.card,
    },
    selected: {
      borderWidth: 2,
      borderColor: theme.colors.deepOrange,
    },
    pressed: {
      opacity: 0.82,
    },
    imageContainer: {
      height: 116,
      overflow: 'hidden',
      backgroundColor: theme.colors.elevatedSurface,
    },
    image: {
      width: '100%',
      height: '100%',
    },
    loadingOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.overlay,
    },
    flagBadge: {
      position: 'absolute',
      top: theme.spacing.sm,
      right: theme.spacing.sm,
      minWidth: 32,
      minHeight: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.card,
    },
    flag: {
      fontSize: theme.typography.subtitle,
    },
    copy: {
      minHeight: 62,
      justifyContent: 'center',
      gap: theme.spacing.xxs,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },
    name: {
      color: theme.colors.heading,
      fontSize: theme.typography.label,
      fontWeight: theme.typography.weight.semibold,
    },
    country: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
    selectedMark: {
      position: 'absolute',
      top: theme.spacing.sm,
      left: theme.spacing.sm,
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary,
    },
  });
}
