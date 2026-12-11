import { useCallback, useEffect, useMemo, useRef } from 'react';

import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import type { ChatMessage, ChatRecipeContext } from '../types/chatTypes';
import { requestChatResponse, ChatApiError } from '../services/chatApi';
import {
  clearChatHistory,
  loadChatHistory,
  saveChatHistory,
} from '../services/chatStorage';
import {
  chatAssistantResponseReceived,
  chatConversationCleared,
  chatErrorSet,
  chatHistoryLoadStarted,
  chatHistoryLoadFailed,
  chatHistoryLoaded,
  chatMessageStatusChanged,
  chatPersistenceErrorSet,
  chatRequestFinished,
  chatRequestStarted,
  chatUserActivated,
  chatUserMessageAdded,
} from '../state/chatSlice';
import {
  createChatRequest,
  getChatRequestBlockReason,
} from '../utils/chatPresentation';

const MAX_STORED_MESSAGES = 100;

function createMessage(
  role: ChatMessage['role'],
  content: string,
  status?: ChatMessage['status'],
): ChatMessage {
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    role,
    content,
    createdAt: Date.now(),
    ...(status ? { status } : {}),
  };
}

function getHistoryLoadError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Saved chat history could not be loaded.';
}

export function useChatConversation(
  userStorageId: string,
  recipeContext?: ChatRecipeContext,
) {
  const dispatch = useAppDispatch();
  const chatState = useAppSelector((state) => state.chat);
  const isOffline = useAppSelector((state) => state.network.isOffline);
  const messages = useMemo(
    () =>
      chatState.activeUserId === userStorageId ? chatState.messages : [],
    [chatState.activeUserId, chatState.messages, userStorageId],
  );
  const isHistoryLoading =
    chatState.activeUserId !== userStorageId || chatState.isHistoryLoading;
  const isSending =
    chatState.activeUserId === userStorageId && chatState.isSending;
  const error =
    chatState.activeUserId === userStorageId ? chatState.error : null;
  const persistenceError =
    chatState.activeUserId === userStorageId
      ? chatState.persistenceError
      : null;
  const historyLoadFailed =
    chatState.activeUserId === userStorageId && chatState.historyLoadFailed;
  const requestControllerRef = useRef<AbortController | null>(null);
  const requestGenerationRef = useRef(0);
  const isSendingRef = useRef(false);
  const offlineRef = useRef(isOffline);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const activeUserRef = useRef<string | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);

  useEffect(() => {
    let active = true;
    activeUserRef.current = userStorageId;
    dispatch(chatUserActivated(userStorageId));

    void loadChatHistory(userStorageId)
      .then((savedMessages) => {
        if (!active) {
          return;
        }
        dispatch(
          chatHistoryLoaded({
            userId: userStorageId,
            messages: savedMessages,
          }),
        );
      })
      .catch((loadError: unknown) => {
        if (active) {
          dispatch(
            chatHistoryLoadFailed({
              userId: userStorageId,
              message: getHistoryLoadError(loadError),
            }),
          );
        }
      });

    return () => {
      active = false;
      if (activeUserRef.current === userStorageId) {
        const pending = messagesRef.current.find(
          (message) => message.status === 'sending',
        );
        if (pending) {
          dispatch(
            chatMessageStatusChanged({
              userId: userStorageId,
              messageId: pending.id,
              status: 'cancelled',
            }),
          );
          void saveChatHistory(
            userStorageId,
            messagesRef.current.map((message) =>
              message.id === pending.id
                ? { ...message, status: 'cancelled' as const }
                : message,
            ),
          ).catch(() => {
            dispatch(
              chatPersistenceErrorSet(
                'An interrupted message could not be saved to chat history.',
              ),
            );
          });
        }
        activeUserRef.current = null;
        requestGenerationRef.current += 1;
        requestControllerRef.current?.abort();
        requestControllerRef.current = null;
        isSendingRef.current = false;
        dispatch(chatRequestFinished());
      }
    };
  }, [dispatch, userStorageId]);

  useEffect(() => {
    offlineRef.current = isOffline;
  }, [isOffline]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (isOffline) {
      requestControllerRef.current?.abort();
    }
  }, [isOffline]);

  const persistMessages = useCallback(
    (nextMessages: ChatMessage[]) => {
      const boundedMessages = nextMessages.slice(-MAX_STORED_MESSAGES);
      saveQueueRef.current = saveQueueRef.current
        .catch(() => undefined)
        .then(() => saveChatHistory(userStorageId, boundedMessages))
        .then(() => {
          if (activeUserRef.current === userStorageId) {
            dispatch(chatPersistenceErrorSet(null));
          }
        })
        .catch((saveError: unknown) => {
          if (activeUserRef.current === userStorageId) {
            dispatch(
              chatPersistenceErrorSet(
                saveError instanceof Error
                  ? saveError.message
                  : 'Chat history could not be saved on this device.',
              ),
            );
          }
        });
    },
    [dispatch, userStorageId],
  );

  useEffect(() => {
    if (
      chatState.activeUserId === userStorageId &&
      !chatState.isHistoryLoading &&
      chatState.historyLoaded
    ) {
      persistMessages(chatState.messages);
    }
  }, [
    chatState.activeUserId,
    chatState.isHistoryLoading,
    chatState.messages,
    chatState.historyLoaded,
    persistMessages,
    userStorageId,
  ]);

  const runRequest = useCallback(
    async (
      userMessage: ChatMessage,
      precedingMessages: ChatMessage[],
    ): Promise<void> => {
      if (isSendingRef.current) {
        return;
      }
      const requestBlockReason = getChatRequestBlockReason({
        offline: offlineRef.current,
        isSending: isSendingRef.current,
        isHistoryLoading:
          chatState.activeUserId !== userStorageId ||
          chatState.isHistoryLoading,
      });
      if (requestBlockReason) {
        dispatch(chatErrorSet(requestBlockReason));
        return;
      }
      if (activeUserRef.current !== userStorageId) {
        return;
      }

      isSendingRef.current = true;
      const generation = ++requestGenerationRef.current;
      const controller = new AbortController();
      requestControllerRef.current = controller;
      dispatch(chatRequestStarted());

      const chatRequest = createChatRequest(
        precedingMessages,
        userMessage.content,
        recipeContext,
      );

      try {
        const reply = await requestChatResponse(
          chatRequest,
          { signal: controller.signal },
        );

        if (
          generation !== requestGenerationRef.current ||
          activeUserRef.current !== userStorageId
        ) {
          return;
        }

        dispatch(
          chatMessageStatusChanged({
            userId: userStorageId,
            messageId: userMessage.id,
          }),
        );
        const assistantMessage = createMessage('assistant', reply);
        dispatch(
          chatAssistantResponseReceived({
            userId: userStorageId,
            message: assistantMessage,
          }),
        );
      } catch (requestError) {
        if (
          generation !== requestGenerationRef.current ||
          activeUserRef.current !== userStorageId
        ) {
          return;
        }

        const cancelled =
          requestError instanceof ChatApiError &&
          requestError.code === 'CANCELLED';
        const messageStatus = cancelled ? 'cancelled' : 'failed';
        dispatch(
          chatMessageStatusChanged({
            userId: userStorageId,
            messageId: userMessage.id,
            status: messageStatus,
          }),
        );
        dispatch(
          chatErrorSet(
            offlineRef.current
              ? getChatRequestBlockReason({
                  offline: true,
                  isSending: false,
                  isHistoryLoading: false,
                }) ?? 'An internet connection is required to retry.'
              : requestError instanceof Error
                ? requestError.message
                : 'The AI response failed. Please retry.',
          ),
        );
      } finally {
        if (generation === requestGenerationRef.current) {
          requestControllerRef.current = null;
          isSendingRef.current = false;
          dispatch(chatRequestFinished());
        }
      }
    },
    [
      chatState.activeUserId,
      chatState.isHistoryLoading,
      dispatch,
      recipeContext,
      userStorageId,
    ],
  );

  const sendMessage = useCallback(
    async (rawMessage: string) => {
      const content = rawMessage.trim();
      if (!content || content.length > 1000 || isSendingRef.current) {
        return;
      }
      const requestBlockReason = getChatRequestBlockReason({
        offline: isOffline,
        isSending: isSendingRef.current,
        isHistoryLoading,
      });
      if (requestBlockReason) {
        dispatch(chatErrorSet(requestBlockReason));
        return;
      }

      const precedingMessages = messages;
      const userMessage = createMessage('user', content, 'sending');
      const nextMessages = [...precedingMessages, userMessage].slice(
        -MAX_STORED_MESSAGES,
      );
      dispatch(
        chatUserMessageAdded({ userId: userStorageId, message: userMessage }),
      );
      persistMessages(nextMessages);
      await runRequest(userMessage, precedingMessages);
    },
    [
      dispatch,
      isHistoryLoading,
      isOffline,
      messages,
      persistMessages,
      runRequest,
      userStorageId,
    ],
  );

  const retryMessage = useCallback(
    async (messageId: string) => {
      if (isSendingRef.current || isOffline) {
        if (isOffline) {
          dispatch(
            chatErrorSet(
              getChatRequestBlockReason({
                offline: true,
                isSending: false,
                isHistoryLoading: false,
              }),
            ),
          );
        }
        return;
      }
      const failedIndex = messages.findIndex(
        (message) => message.id === messageId,
      );
      const failedMessage = messages[failedIndex];
      if (
        failedIndex < 0 ||
        !failedMessage ||
        failedMessage.role !== 'user' ||
        (failedMessage.status !== 'failed' &&
          failedMessage.status !== 'cancelled')
      ) {
        return;
      }

      const precedingMessages = messages.slice(0, failedIndex);
      const nextMessages = [...messages];
      nextMessages[failedIndex] = { ...failedMessage, status: 'sending' };
      dispatch(
        chatMessageStatusChanged({
          userId: userStorageId,
          messageId,
          status: 'sending',
        }),
      );
      persistMessages(nextMessages);
      await runRequest(
        { ...failedMessage, status: undefined },
        precedingMessages,
      );
    },
    [
      dispatch,
      isOffline,
      messages,
      persistMessages,
      runRequest,
      userStorageId,
    ],
  );

  const cancelRequest = useCallback(() => {
    requestControllerRef.current?.abort();
  }, []);

  const clearConversation = useCallback(async () => {
    requestGenerationRef.current += 1;
    requestControllerRef.current?.abort();
    requestControllerRef.current = null;
    isSendingRef.current = false;
    dispatch(chatConversationCleared(userStorageId));
    try {
      await clearChatHistory(userStorageId);
      dispatch(chatPersistenceErrorSet(null));
    } catch (clearError) {
      dispatch(
        chatPersistenceErrorSet(
          clearError instanceof Error
            ? clearError.message
            : 'Chat history could not be cleared from this device.',
        ),
      );
    }
  }, [dispatch, userStorageId]);

  const retryHistoryLoad = useCallback(() => {
    dispatch(chatHistoryLoadStarted(userStorageId));
    void loadChatHistory(userStorageId)
      .then((savedMessages) => {
        dispatch(chatHistoryLoaded({ userId: userStorageId, messages: savedMessages }));
      })
      .catch((loadError: unknown) => {
        dispatch(
          chatHistoryLoadFailed({
            userId: userStorageId,
            message: getHistoryLoadError(loadError),
          }),
        );
      });
  }, [dispatch, userStorageId]);

  return {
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
    clearError: () => dispatch(chatErrorSet(null)),
  };
}
