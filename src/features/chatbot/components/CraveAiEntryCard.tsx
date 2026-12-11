import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';

interface CraveAiEntryCardProps {
  onPress: () => void;
}

export function CraveAiEntryCard({ onPress }: CraveAiEntryCardProps) {
  const { theme, styles } = useCraveThemeStyles(createStyles);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open Crave AI, your personal cooking assistant"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.iconWrap}>
        <Feather
          name="message-circle"
          size={23}
          color={theme.colors.onPrimary}
          accessible={false}
        />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>Crave AI</Text>
        <Text style={styles.subtitle}>Your Personal Cooking Assistant</Text>
      </View>
      <Feather
        name="arrow-right"
        size={19}
        color={theme.colors.deepOrange}
        accessible={false}
      />
    </Pressable>
  );
}

function createStyles(theme: import('../../../shared/theme/theme').CraveTheme) {
  return StyleSheet.create({
    card: {
      minHeight: 76,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      marginTop: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
      ...theme.shadows.card,
    },
    iconWrap: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.primary,
    },
    copy: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    title: {
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      fontWeight: theme.typography.weight.bold,
    },
    subtitle: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
    },
    pressed: {
      opacity: 0.78,
    },
  });
}
