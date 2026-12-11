import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MainStackParamList } from '../../../navigation/types';
import { ConfirmationDialog } from '../../../shared/components/ConfirmationDialog';
import { OfflineBanner } from '../../../shared/components/OfflineBanner';
import { useCraveThemeStyles } from '../../../shared/theme/useCraveTheme';
import { useAppSelector } from '../../../store/hooks';
import { getAuthStorageId } from '../../auth/types/authTypes';
import { ChatMessageBubble } from '../components/ChatMessageBubble';
import { useChatConversation } from '../hooks/useChatConversation';
import { suggestedQuestions } from '../utils/chatPresentation';

type Props = NativeStackScreenProps<MainStackParamList, 'Chatbot'>;

export function ChatbotScreen({ navigation, route }: Props) {
  const { theme, styles } = useCraveThemeStyles(createStyles);
  const { width } = useWindowDimensions();
  const user = useAppSelector((state) => state.auth.user);
  const userStorageId = user ? getAuthStorageId(user) : null;
  const [draft, setDraft] = useState('');
  const [clearConfirmationVisible, setClearConfirmationVisible] =
    useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const conversation = useChatConversation(
    userStorageId ?? 'no-authenticated-user',
    route.params?.recipeContext,
  );
  const {
    messages,
    isHistoryLoading,
    isSending,
    isOffline,
    error,
    persistenceError,
    historyLoadFailed,
    sendMessage,
    retryMessage,
    cancelRequest,
    clearConversation,
    retryHistoryLoad,
    clearError,
  } = conversation;

  useEffect(() => {
    if (messages.length > 0) {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages.length, isSending]);

  const submit = async (value: string) => {
    const message = value.trim();
    if (!message || isSending) {
      return;
    }
    setDraft('');
    setFeedback(null);
    await sendMessage(message);
  };

  const copyResponse = async (content: string) => {
    try {
      const copied = await Clipboard.setStringAsync(content);
      setFeedback(copied ? 'Response copied.' : 'Unable to copy the response.');
    } catch {
      setFeedback('Unable to copy the response on this device.');
    }
  };

  const confirmClear = async () => {
    setClearConfirmationVisible(false);
    await clearConversation();
    setDraft('');
    setFeedback('Conversation cleared from this device.');
  };

  if (userStorageId === null) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.unavailable}>
          <Text style={styles.unavailableText}>
            Sign in to open your private cooking conversation.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const maxContentWidth = Math.min(width, 900);
  const showWelcome = !isHistoryLoading && messages.length === 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.keyboardLayout}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.content, { maxWidth: maxContentWidth }]}>
          <View style={styles.header}>
            <Pressable
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={({ pressed }) => [
                styles.headerButton,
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
            <View style={styles.headerIcon}>
              <Feather
                name="message-circle"
                size={21}
                color={theme.colors.onPrimary}
                accessible={false}
              />
            </View>
            <View style={styles.headerCopy}>
              <Text style={styles.title} accessibilityRole="header">
                Crave AI
              </Text>
              <Text style={styles.subtitle}>
                Your Personal Cooking Assistant
              </Text>
            </View>
            <Pressable
              onPress={() => {
                clearError();
                if (messages.length > 0 || isSending) {
                  setClearConfirmationVisible(true);
                } else {
                  setDraft('');
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Start a new conversation"
              style={({ pressed }) => [
                styles.headerButton,
                pressed && styles.pressed,
              ]}
            >
              <Feather
                name="plus"
                size={22}
                color={theme.colors.deepOrange}
                accessible={false}
              />
            </Pressable>
          </View>

          {isOffline ? (
            <>
              <OfflineBanner />
              <View style={styles.offlineNote}>
                <Feather
                  name="wifi-off"
                  size={16}
                  color={theme.colors.secondaryText}
                  accessible={false}
                />
                <Text style={styles.offlineNoteText}>
                  Your saved messages are available. Connect to generate new AI
                  responses.
                </Text>
              </View>
            </>
          ) : null}
          {route.params?.recipeContext ? (
            <View style={styles.contextBanner}>
              <Feather
                name="book-open"
                size={16}
                color={theme.colors.deepOrange}
                accessible={false}
              />
              <Text style={styles.contextText} numberOfLines={2}>
                Using TheMealDB recipe details: {route.params.recipeContext.name}
              </Text>
            </View>
          ) : null}

          <ScrollView
            ref={scrollRef}
            style={styles.messageScroll}
            contentContainerStyle={styles.messageContent}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: true })
            }
            showsVerticalScrollIndicator={false}
          >
            {isHistoryLoading ? (
              <View style={styles.centeredState}>
                <ActivityIndicator color={theme.colors.deepOrange} />
                <Text style={styles.stateText}>Loading your conversation…</Text>
              </View>
            ) : null}

            {showWelcome ? (
              <View style={styles.welcomeCard}>
                <View style={styles.welcomeIcon}>
                  <Feather
                    name="coffee"
                    size={24}
                    color={theme.colors.deepOrange}
                    accessible={false}
                  />
                </View>
                <Text style={styles.welcomeTitle}>What are we cooking?</Text>
                <Text style={styles.welcomeText}>
                  Tell me what you have, what you are craving, or how much time
                  you have. I can help with recipes, substitutions and cooking
                  tips.
                </Text>
                <Text style={styles.disclaimer}>
                  AI-generated suggestions are not verified recipes or medical
                  advice. Check allergens and food labels yourself.
                </Text>
                <View style={styles.suggestions}>
                  {suggestedQuestions.map((question) => (
                    <Pressable
                      key={question}
                      onPress={() => {
                        void submit(question);
                      }}
                      disabled={isSending || isOffline}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.suggestionChip,
                        pressed && styles.pressed,
                        (isSending || isOffline) && styles.disabled,
                      ]}
                    >
                      <Text style={styles.suggestionText}>{question}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {messages.map((message) => (
              <ChatMessageBubble
                key={message.id}
                message={message}
                onCopy={
                  message.role === 'assistant'
                    ? () => {
                        void copyResponse(message.content);
                      }
                    : undefined
                }
                onRetry={
                  message.status === 'failed' || message.status === 'cancelled'
                    ? () => {
                        void retryMessage(message.id);
                      }
                    : undefined
                }
              />
            ))}

            {isSending ? (
              <View style={styles.typingIndicator}>
                <ActivityIndicator
                  size="small"
                  color={theme.colors.deepOrange}
                />
                <Text style={styles.typingText}>Crave AI is thinking…</Text>
                <Pressable
                  onPress={cancelRequest}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel AI response"
                  style={styles.cancelButton}
                >
                  <Text style={styles.cancelText}>Stop</Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>

          {error ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorText}>{error}</Text>
              {historyLoadFailed ? (
                <Pressable
                  onPress={retryHistoryLoad}
                  accessibilityRole="button"
                  accessibilityLabel="Reload saved chat history"
                  style={styles.retryHistoryButton}
                >
                  <Text style={styles.retryHistoryText}>Reload</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={clearError}
                accessibilityRole="button"
                accessibilityLabel="Dismiss chat error"
                style={styles.dismissButton}
              >
                <Feather name="x" size={18} color={theme.colors.error} />
              </Pressable>
            </View>
          ) : null}
          {persistenceError ? (
            <View style={styles.persistenceBanner}>
              <Text style={styles.persistenceText}>
                Chat history storage issue: {persistenceError}
              </Text>
            </View>
          ) : null}
          {feedback ? (
            <Text style={styles.feedback} accessibilityLiveRegion="polite">
              {feedback}
            </Text>
          ) : null}

          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={
                isOffline
                  ? 'Connect to the internet to ask Crave AI'
                  : 'Ask about ingredients, recipes or cooking…'
              }
              placeholderTextColor={theme.colors.secondaryText}
              multiline
              maxLength={1000}
              editable={!isSending && !isHistoryLoading}
              accessibilityLabel="Message Crave AI"
              style={styles.input}
              onFocus={() => {
                setTimeout(
                  () => scrollRef.current?.scrollToEnd({ animated: true }),
                  150,
                );
              }}
            />
            <Pressable
              onPress={() => {
                void submit(draft);
              }}
              disabled={
                !draft.trim() || isSending || isHistoryLoading || isOffline
              }
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{
                disabled:
                  !draft.trim() ||
                  isSending ||
                  isHistoryLoading ||
                  isOffline,
              }}
              style={({ pressed }) => [
                styles.sendButton,
                pressed && styles.pressed,
                (!draft.trim() ||
                  isSending ||
                  isHistoryLoading ||
                  isOffline) &&
                  styles.disabled,
              ]}
            >
              <Feather
                name="send"
                size={19}
                color={theme.colors.onPrimary}
                accessible={false}
              />
            </Pressable>
          </View>
          <Text style={styles.safetyNote}>
            Check ingredient labels. Crave AI cannot confirm allergen safety or
            provide medical advice.
          </Text>
        </View>
      </KeyboardAvoidingView>

      <ConfirmationDialog
        visible={clearConfirmationVisible}
        title="Start a new conversation?"
        message="This clears the saved Crave AI conversation for this account on this device. It does not delete any other app data."
        cancelLabel="Keep conversation"
        confirmLabel="Clear chat"
        onCancel={() => setClearConfirmationVisible(false)}
        onConfirm={() => {
          void confirmClear();
        }}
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
    keyboardLayout: {
      flex: 1,
      alignItems: 'center',
    },
    content: {
      flex: 1,
      width: '100%',
      alignSelf: 'center',
      paddingHorizontal: theme.spacing.md,
    },
    header: {
      minHeight: 70,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    headerButton: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    headerIcon: {
      width: 42,
      height: 42,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.primary,
    },
    headerCopy: {
      flex: 1,
      gap: 1,
    },
    title: {
      color: theme.colors.heading,
      fontSize: theme.typography.subtitle,
      fontWeight: theme.typography.weight.bold,
    },
    subtitle: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
    contextBanner: {
      minHeight: 42,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.softYellow,
    },
    contextText: {
      flex: 1,
      color: theme.colors.darkBrown,
      fontSize: theme.typography.caption,
    },
    offlineNote: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
    },
    offlineNoteText: {
      flex: 1,
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
    },
    messageScroll: {
      flex: 1,
      width: '100%',
      marginTop: theme.spacing.sm,
    },
    messageContent: {
      flexGrow: 1,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.md,
    },
    centeredState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.sm,
      minHeight: 180,
    },
    stateText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.body,
    },
    welcomeCard: {
      width: '100%',
      marginBottom: theme.spacing.lg,
      padding: theme.spacing.md,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
    },
    welcomeIcon: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.softYellow,
    },
    welcomeTitle: {
      marginTop: theme.spacing.md,
      color: theme.colors.heading,
      fontSize: theme.typography.heading,
      fontWeight: theme.typography.weight.bold,
    },
    welcomeText: {
      marginTop: theme.spacing.xs,
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
    },
    disclaimer: {
      marginTop: theme.spacing.sm,
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
    },
    suggestions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.md,
    },
    suggestionChip: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.warmCream,
    },
    suggestionText: {
      color: theme.colors.darkBrown,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.medium,
    },
    typingIndicator: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      alignSelf: 'flex-start',
      marginBottom: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    typingText: {
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
    cancelButton: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.sm,
    },
    cancelText: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.bold,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.errorBackground,
    },
    errorText: {
      flex: 1,
      color: theme.colors.error,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
    },
    dismissButton: {
      minWidth: 44,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    persistenceBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.warningBackground,
    },
    persistenceText: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.caption,
    },
    retryHistoryButton: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.sm,
    },
    retryHistoryText: {
      color: theme.colors.deepOrange,
      fontSize: theme.typography.caption,
      fontWeight: theme.typography.weight.bold,
    },
    feedback: {
      paddingVertical: theme.spacing.xs,
      color: theme.colors.secondaryText,
      fontSize: theme.typography.caption,
    },
    composer: {
      minHeight: 56,
      maxHeight: 150,
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
      padding: theme.spacing.xs,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.card,
    },
    input: {
      flex: 1,
      minHeight: 44,
      maxHeight: 132,
      paddingHorizontal: theme.spacing.sm,
      paddingTop: 11,
      paddingBottom: 9,
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
    },
    sendButton: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary,
    },
    safetyNote: {
      marginBottom: theme.spacing.xs,
      color: theme.colors.secondaryText,
      fontSize: theme.typography.overline,
      textAlign: 'center',
    },
    unavailable: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing.lg,
    },
    unavailableText: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      textAlign: 'center',
    },
    pressed: {
      opacity: 0.78,
    },
    disabled: {
      opacity: 0.5,
    },
  });
}
