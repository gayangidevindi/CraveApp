import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import type { ChatMessage } from '../types/chatTypes';

const HISTORY_LIMIT = 100;
const HISTORY_KEY_PREFIX = 'craveapp.chat-history.v1:';

const messageSchema = z.object({
  id: z.string().min(1).max(100),
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(12_000),
  createdAt: z.number().finite().nonnegative(),
  status: z.enum(['sending', 'failed', 'cancelled']).optional(),
});

const historySchema = z.array(messageSchema).max(HISTORY_LIMIT);

function getHistoryKey(userStorageId: string): string {
  const normalizedId = userStorageId.trim();
  if (
    normalizedId.length === 0 ||
    normalizedId.length > 200 ||
    /[\u0000-\u001f]/.test(normalizedId)
  ) {
    throw new Error('A valid user storage identity is required for chat history.');
  }
  return `${HISTORY_KEY_PREFIX}${normalizedId}`;
}

export async function loadChatHistory(
  userStorageId: string,
): Promise<ChatMessage[]> {
  const serializedHistory = await AsyncStorage.getItem(
    getHistoryKey(userStorageId),
  );
  if (serializedHistory === null) {
    return [];
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(serializedHistory);
  } catch {
    throw new Error('Saved chat history is invalid and could not be loaded.');
  }

  const parsedHistory = historySchema.safeParse(parsedJson);
  if (!parsedHistory.success) {
    throw new Error('Saved chat history is invalid and could not be loaded.');
  }

  return parsedHistory.data.map((message) =>
    message.status === 'sending'
      ? { ...message, status: 'failed' as const }
      : message,
  );
}

export async function saveChatHistory(
  userStorageId: string,
  messages: ChatMessage[],
): Promise<void> {
  const history = messages.slice(-HISTORY_LIMIT);
  const parsedHistory = historySchema.safeParse(history);
  if (!parsedHistory.success) {
    throw new Error('Chat history could not be validated for saving.');
  }

  await AsyncStorage.setItem(
    getHistoryKey(userStorageId),
    JSON.stringify(parsedHistory.data),
  );
}

export async function clearChatHistory(
  userStorageId: string,
): Promise<void> {
  await AsyncStorage.removeItem(getHistoryKey(userStorageId));
}

export const chatHistoryLimits = { HISTORY_LIMIT };
