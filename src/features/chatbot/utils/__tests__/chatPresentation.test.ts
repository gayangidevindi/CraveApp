import {
  buildRecentChatContext,
  getChatRequestBlockReason,
  parseChatText,
  suggestedQuestions,
} from '../chatPresentation';
import type { ChatMessage } from '../../types/chatTypes';

describe('chatPresentation', () => {
  it('converts plain markdown headings and lists to safe text blocks', () => {
    expect(
      parseChatText(
        '## Lentil soup\nIngredients:\n- 1 cup lentils\n1. Rinse the lentils.',
      ),
    ).toEqual([
      { type: 'heading', text: 'Lentil soup' },
      { type: 'paragraph', text: 'Ingredients:' },
      { type: 'bullet', text: '1 cup lentils' },
      { type: 'numbered', number: '1', text: 'Rinse the lentils.' },
    ]);
  });

  it('keeps offline history available while blocking generation', () => {
    expect(
      getChatRequestBlockReason({
        offline: true,
        isSending: false,
        isHistoryLoading: false,
      }),
    ).toContain('saved conversation is still available offline');
    expect(
      getChatRequestBlockReason({
        offline: false,
        isSending: true,
        isHistoryLoading: false,
      }),
    ).toContain('current response');
    expect(
      getChatRequestBlockReason({
        offline: false,
        isSending: false,
        isHistoryLoading: true,
      }),
    ).toContain('conversation to load');
    expect(
      getChatRequestBlockReason({
        offline: false,
        isSending: false,
        isHistoryLoading: false,
      }),
    ).toBeNull();
  });

  it('includes only the last conversation turns and the current user question', () => {
    const messages: ChatMessage[] = Array.from({ length: 14 }, (_, index) => ({
      id: String(index),
      role: index % 2 === 0 ? 'user' : 'assistant',
      content: `turn-${index}`,
      createdAt: index,
    }));
    const recent = buildRecentChatContext(messages, 'latest', 5);

    expect(recent).toHaveLength(5);
    expect(recent[0]).toEqual({ role: 'user', content: 'turn-10' });
    expect(recent[4]).toEqual({ role: 'user', content: 'latest' });
  });

  it('offers the supported suggested cooking prompts', () => {
    expect(suggestedQuestions).toContain('Sri Lankan recipes.');
    expect(suggestedQuestions).toContain('Meals under 15 minutes.');
  });
});
