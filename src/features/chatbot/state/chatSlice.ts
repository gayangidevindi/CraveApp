import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { signOutSucceeded } from '../../../store/authSlice';
import type { ChatMessage } from '../types/chatTypes';

export interface ChatState {
  activeUserId: string | null;
  messages: ChatMessage[];
  isHistoryLoading: boolean;
  historyLoadFailed: boolean;
  historyLoaded: boolean;
  isSending: boolean;
  error: string | null;
  persistenceError: string | null;
}

const initialState: ChatState = {
  activeUserId: null,
  messages: [],
  isHistoryLoading: false,
  historyLoadFailed: false,
  historyLoaded: false,
  isSending: false,
  error: null,
  persistenceError: null,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    chatUserActivated(state, action: PayloadAction<string>) {
      if (state.activeUserId === action.payload) {
        return;
      }
      state.activeUserId = action.payload;
      state.messages = [];
      state.isHistoryLoading = true;
      state.historyLoadFailed = false;
      state.historyLoaded = false;
      state.isSending = false;
      state.error = null;
      state.persistenceError = null;
    },
    chatHistoryLoaded(
      state,
      action: PayloadAction<{ userId: string; messages: ChatMessage[] }>,
    ) {
      if (state.activeUserId !== action.payload.userId) {
        return;
      }
      state.messages = action.payload.messages;
      state.isHistoryLoading = false;
      state.historyLoadFailed = false;
      state.historyLoaded = true;
      state.error = null;
      state.persistenceError = null;
    },
    chatHistoryLoadFailed(
      state,
      action: PayloadAction<{ userId: string; message: string }>,
    ) {
      if (state.activeUserId !== action.payload.userId) {
        return;
      }
      state.isHistoryLoading = false;
      state.historyLoadFailed = true;
      state.historyLoaded = false;
      state.error = action.payload.message;
    },
    chatHistoryLoadStarted(state, action: PayloadAction<string>) {
      if (state.activeUserId !== action.payload) {
        return;
      }
      state.isHistoryLoading = true;
      state.historyLoadFailed = false;
      state.historyLoaded = false;
      state.error = null;
    },
    chatUserMessageAdded(
      state,
      action: PayloadAction<{ userId: string; message: ChatMessage }>,
    ) {
      if (state.activeUserId !== action.payload.userId) {
        return;
      }
      state.messages.push(action.payload.message);
      if (state.messages.length > 100) {
        state.messages.splice(0, state.messages.length - 100);
      }
      state.error = null;
      state.persistenceError = null;
    },
    chatMessageStatusChanged(
      state,
      action: PayloadAction<{
        userId: string;
        messageId: string;
        status?: ChatMessage['status'];
      }>,
    ) {
      if (state.activeUserId !== action.payload.userId) {
        return;
      }
      const message = state.messages.find(
        ({ id }) => id === action.payload.messageId,
      );
      if (!message) {
        return;
      }
      if (action.payload.status) {
        message.status = action.payload.status;
      } else {
        delete message.status;
      }
    },
    chatAssistantResponseReceived(
      state,
      action: PayloadAction<{ userId: string; message: ChatMessage }>,
    ) {
      if (state.activeUserId !== action.payload.userId) {
        return;
      }
      state.messages.push(action.payload.message);
      if (state.messages.length > 100) {
        state.messages.splice(0, state.messages.length - 100);
      }
      state.isSending = false;
      state.error = null;
      state.persistenceError = null;
    },
    chatRequestStarted(state) {
      state.isSending = true;
      state.error = null;
    },
    chatRequestFinished(state) {
      state.isSending = false;
    },
    chatErrorSet(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
    chatPersistenceErrorSet(state, action: PayloadAction<string | null>) {
      state.persistenceError = action.payload;
    },
    chatConversationCleared(state, action: PayloadAction<string>) {
      if (state.activeUserId !== action.payload) {
        return;
      }
      state.messages = [];
      state.isHistoryLoading = false;
      state.historyLoadFailed = false;
      state.historyLoaded = true;
      state.isSending = false;
      state.error = null;
      state.persistenceError = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(signOutSucceeded, () => initialState);
  },
});

export const {
  chatUserActivated,
  chatHistoryLoaded,
  chatHistoryLoadFailed,
  chatHistoryLoadStarted,
  chatUserMessageAdded,
  chatMessageStatusChanged,
  chatAssistantResponseReceived,
  chatRequestStarted,
  chatRequestFinished,
  chatErrorSet,
  chatPersistenceErrorSet,
  chatConversationCleared,
} = chatSlice.actions;

export default chatSlice.reducer;
