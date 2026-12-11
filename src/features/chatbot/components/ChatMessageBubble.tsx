import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import type { ChatMessage } from '../types/chatTypes';
import { parseChatText } from '../utils/chatPresentation';

interface ChatMessageBubbleProps {
  message: ChatMessage;
  onCopy?: () => void;
  onRetry?: () => void;
}

export function ChatMessageBubble({
  message,
  onCopy,
  onRetry,
}: ChatMessageBubbleProps) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const isAssistant = message.role === 'assistant';
  const blocks = isAssistant ? parseChatText(message.content) : [];

  return (
    <View
      style={[
        styles.row,
        isAssistant ? styles.assistantRow : styles.userRow,
      ]}
      accessibilityLabel={isAssistant ? 'Crave AI response' : 'Your message'}
    >
      {isAssistant ? (
        <View style={styles.assistantIcon}>
          <Feather
            name="cpu"
            size={16}
            color={theme.colors.deepOrange}
            accessible={false}
          />
        </View>
      ) : null}
      <View
        style={[
          styles.bubble,
          isAssistant ? styles.assistantBubble : styles.userBubble,
        ]}
      >
        {isAssistant ? (
          <Text style={styles.aiLabel}>AI-GENERATED COOKING GUIDANCE</Text>
        ) : null}
        {isAssistant ? (
          <View style={styles.richText}>
            {blocks.map((block, index) => {
              if (block.type === 'heading') {
                return (
                  <Text key={`${message.id}-${index}`} style={styles.responseHeading}>
                    {block.text}
                  </Text>
                );
              }
              if (block.type === 'bullet') {
                return (
                  <View key={`${message.id}-${index}`} style={styles.listItem}>
                    <Text style={styles.bullet}>•</Text>
                    <Text style={styles.responseText}>{block.text}</Text>
                  </View>
                );
              }
              if (block.type === 'numbered') {
                return (
                  <View key={`${message.id}-${index}`} style={styles.listItem}>
                    <Text style={styles.number}>{block.number}.</Text>
                    <Text style={styles.responseText}>{block.text}</Text>
                  </View>
                );
              }
              return (
                <Text key={`${message.id}-${index}`} style={styles.responseText}>
                  {block.text}
                </Text>
              );
            })}
          </View>
        ) : (
          <Text style={styles.userText}>{message.content}</Text>
        )}
        <View style={styles.footer}>
          <Text style={styles.timestamp}>
            {new Date(message.createdAt).toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
            })}
          </Text>
          {message.status === 'sending' ? (
            <Text style={styles.statusText}>Sending…</Text>
          ) : message.status === 'failed' ||
            message.status === 'cancelled' ? (
            <Pressable
              onPress={onRetry}
              disabled={!onRetry}
              accessibilityRole="button"
              accessibilityLabel="Retry this message"
              style={styles.messageAction}
            >
              <Feather name="rotate-ccw" size={14} color={theme.colors.error} />
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          ) : isAssistant && onCopy ? (
            <Pressable
              onPress={onCopy}
              accessibilityRole="button"
              accessibilityLabel="Copy Crave AI response"
              style={styles.messageAction}
            >
              <Feather
                name="copy"
                size={14}
                color={theme.colors.secondaryText}
                accessible={false}
              />
              <Text style={styles.copyText}>Copy</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function createStyles(theme: import('../../../shared/theme/theme').CraveTheme) {
  return StyleSheet.create({
    row: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    assistantRow: {
      justifyContent: 'flex-start',
    },
    userRow: {
      justifyContent: 'flex-end',
    },
    assistantIcon: {
      width: 30,
      height: 30,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.softYellow,
    },
    bubble: {
      maxWidth: '88%',
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radius.lg,
    },
    assistantBubble: {
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderBottomLeftRadius: theme.radius.sm,
    },
    userBubble: {
      backgroundColor: theme.colors.softYellow,
      borderBottomRightRadius: theme.radius.sm,
    },
    aiLabel: {
      marginBottom: theme.spacing.sm,
      color: theme.colors.deepOrange,
      fontSize: theme.typography.overline,
      fontWeight: theme.typography.weight.bold,
      letterSpacing: 0.5,
    },
    richText: {
      gap: theme.spacing.sm,
    },
    responseHeading: {
      marginTop: theme.spacing.xs,
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      fontWeight: theme.typography.weight.bold,
      lineHeight: theme.typography.lineHeight.heading,
    },
    responseText: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
    },
    listItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.xs,
    },
    bullet: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
    },
    number: {
      minWidth: 20,
      color: theme.colors.deepOrange,
      fontSize: theme.typography.body,
      fontWeight: theme.typography.weight.bold,
      lineHeight: theme.typography.lineHeight.body,
    },
    userText: {
      color: theme.colors.darkBrown,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
    },
    footer: {
      minHeight: 30,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: theme.spacing.md,
      marginTop: theme.spacing.xs,
    },
    timestamp: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.overline,
    },
    statusText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.overline,
    },
    messageAction: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },
    retryText: {
      color: theme.colors.error,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.semibold,
    },
    copyText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
  });
}
