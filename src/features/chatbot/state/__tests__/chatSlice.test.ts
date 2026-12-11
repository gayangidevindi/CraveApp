import { signOutSucceeded } from '../../../../store/authSlice';
import {
  chatAssistantResponseReceived,
  chatErrorSet,
  chatHistoryLoaded,
  chatRequestFinished,
  chatRequestStarted,
  chatUserActivated,
  chatUserMessageAdded,
  default as chatReducer,
} from '../chatSlice';

const message = {
  id: 'message-1',
  role: 'user' as const,
  content: 'What can I cook today?',
  createdAt: 100,
};

describe('chatSlice', () => {
  it('ignores history loaded for another user', () => {
    const active = chatReducer(undefined, chatUserActivated('local:-1'));
    const state = chatReducer(
      active,
      chatHistoryLoaded({
        userId: 'dummyjson:42',
        messages: [message],
      }),
    );

    expect(state.activeUserId).toBe('local:-1');
    expect(state.messages).toEqual([]);
    expect(state.isHistoryLoading).toBe(true);
  });

  it('clears the active conversation when the authenticated session ends', () => {
    const active = chatReducer(undefined, chatUserActivated('firebase:uid-1'));
    const withMessage = chatReducer(
      active,
      chatUserMessageAdded({ userId: 'firebase:uid-1', message }),
    );

    expect(chatReducer(withMessage, signOutSucceeded())).toMatchObject({
      activeUserId: null,
      messages: [],
      isSending: false,
    });
  });

  it('adds AI responses only to the currently active user conversation', () => {
    const active = chatReducer(undefined, chatUserActivated('firebase:uid-1'));
    const state = chatReducer(
      active,
      chatAssistantResponseReceived({
        userId: 'firebase:uid-2',
        message: { ...message, id: 'response', role: 'assistant' },
      }),
    );

    expect(state.messages).toEqual([]);
  });

  it('finishes loading after a request and exposes an error', () => {
    const active = chatReducer(undefined, chatUserActivated('local:-1'));
    const loading = chatReducer(active, chatRequestStarted());
    expect(loading.isSending).toBe(true);

    const failed = chatReducer(
      loading,
      chatErrorSet('The AI service is unavailable.'),
    );
    expect(failed.error).toBe('The AI service is unavailable.');
    expect(chatReducer(failed, chatRequestFinished()).isSending).toBe(false);
  });
});
