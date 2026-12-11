import { forwardRef, type ComponentProps } from 'react';
import { Feather } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type PressableInstance,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useCraveThemeStyles } from '../theme/useCraveTheme';

export type CustomButtonVariant = 'primary' | 'secondary' | 'outline';
type FeatherIconName = ComponentProps<typeof Feather>['name'];

export interface CustomButtonProps
  extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  variant?: CustomButtonVariant;
  loading?: boolean;
  loadingText?: string;
  icon?: FeatherIconName;
  iconPosition?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export const CustomButton = forwardRef<PressableInstance, CustomButtonProps>(
  function CustomButton(
    {
      title,
      variant = 'primary',
      loading = false,
      loadingText,
      icon,
      iconPosition = 'left',
      disabled = false,
      accessibilityState,
      style,
      textStyle,
      ...pressableProps
    },
    ref,
  ) {
    const { theme, styles } = useCraveThemeStyles(createStyles);
    const isDisabled = disabled || loading;
    const textColor =
      variant === 'primary' ? theme.colors.onPrimary : theme.colors.darkBrown;

    const buttonIcon = icon ? (
      <Feather
        name={icon}
        size={18}
        color={textColor}
        accessible={false}
      />
    ) : null;

    return (
      <Pressable
        {...pressableProps}
        ref={ref}
        accessibilityRole="button"
        accessibilityState={{
          ...accessibilityState,
          disabled: isDisabled,
          busy: loading,
        }}
        disabled={isDisabled}
        style={({ pressed }) => [
          styles.button,
          styles[variant],
          isDisabled && styles.disabled,
          pressed && !isDisabled && styles.pressed,
          style,
        ]}
      >
        {loading ? (
          <View style={styles.loadingContent}>
            <ActivityIndicator color={textColor} accessible={false} />
            {loadingText ? (
              <Text
                style={[
                  styles.text,
                  { color: textColor },
                  isDisabled && styles.disabledText,
                  textStyle,
                ]}
              >
                {loadingText}
              </Text>
            ) : null}
          </View>
        ) : (
          <>
            {iconPosition === 'left' ? buttonIcon : null}
            <Text
              style={[
                styles.text,
                { color: textColor },
                isDisabled && styles.disabledText,
                textStyle,
              ]}
            >
              {title}
            </Text>
            {iconPosition === 'right' ? buttonIcon : null}
          </>
        )}
      </Pressable>
    );
  },
);

function createStyles(theme: import('../theme/theme').CraveTheme) {
  return StyleSheet.create({
  button: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderRadius: theme.radius.lg,
  },
  primary: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
    ...theme.shadows.button,
  },
  secondary: {
    backgroundColor: theme.colors.softYellow,
    borderColor: theme.colors.softYellow,
  },
  outline: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.deepOrange,
  },
  disabled: {
    opacity: 0.55,
    shadowOpacity: 0,
    elevation: 0,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  text: {
    fontSize: theme.typography.body,
    fontWeight: theme.typography.weight.semibold,
    lineHeight: theme.typography.lineHeight.body,
    textAlign: 'center',
  },
  loadingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  disabledText: {
    color: theme.colors.chocolateBrown,
  },
});
}
