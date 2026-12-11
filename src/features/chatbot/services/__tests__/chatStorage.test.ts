import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  clearChatHistory,
  loadChatHistory,
  saveChatHistory,
} from '../chatStorage';
import type { ChatMessage } from '../../types/chatTypes';

jest.mock('@react-native-async-storage/async-storage', () => {
  const values = new Map<string, string>();

  return {
    __esModule: true,
    default: {
      clear: jest.fn(async () => values.clear()),
      getItem: jest.fn(async (key: string) => values.get(key) ?? null),
      removeItem: jest.fn(async (key: string) => values.delete(key)),
      setItem: jest.fn(async (key: string, value: string) => {
        values.set(key, value);
      }),
    },
  };
});

const alexMessage: ChatMessage = {
  id: 'alex-message',
  role: 'user',
  content: 'What can I cook with rice?',
  createdAt: 10,
};

describe('chatStorage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('isolates chat history by the authenticated storage identity', async () => {
    const samMessage: ChatMessage = {
      ...alexMessage,
      id: 'sam-message',
      content: 'Suggest vegan meals.',
    };
    await saveChatHistory('local:-1', [alexMessage]);
    await saveChatHistory('dummyjson:24', [samMessage]);

    await expect(loadChatHistory('local:-1')).resolves.toEqual([alexMessage]);
    await expect(loadChatHistory('dummyjson:24')).resolves.toEqual([
      samMessage,
    ]);

    await clearChatHistory('local:-1');
    await expect(loadChatHistory('local:-1')).resolves.toEqual([]);
    await expect(loadChatHistory('dummyjson:24')).resolves.toEqual([
      samMessage,
    ]);
  });

  it('marks an interrupted pending message as retryable after restoration', async () => {
    await saveChatHistory('firebase:uid-1', [
      { ...alexMessage, status: 'sending' },
    ]);
    await expect(loadChatHistory('firebase:uid-1')).resolves.toEqual([
      { ...alexMessage, status: 'failed' },
    ]);
  });

  it('rejects invalid storage identities and malformed saved data', async () => {
    await expect(loadChatHistory('')).rejects.toThrow(
      'A valid user storage identity is required',
    );
    await AsyncStorage.setItem(
      'craveapp.chat-history.v1:local:-1',
      JSON.stringify([{ role: 'system', content: 'secret' }]),
    );

    await expect(loadChatHistory('local:-1')).rejects.toThrow(
      'Saved chat history is invalid',
    );
  });
});
