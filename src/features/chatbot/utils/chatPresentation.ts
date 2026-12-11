import type {
  ChatMessage,
  ChatRecipeContext,
  ChatRequest,
} from '../types/chatTypes';
import { z } from 'zod';

export type ChatTextBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'numbered'; text: string; number: string };

export function parseChatText(content: string): ChatTextBlock[] {
  const blocks: ChatTextBlock[] = [];

  content.split(/\r?\n/).forEach((rawLine) => {
    const line = rawLine.trim();
    if (line.length === 0) {
      return;
    }

    const heading = /^#{1,3}\s+(.+)$/.exec(line);
    if (heading?.[1]) {
      blocks.push({ type: 'heading', text: heading[1] });
      return;
    }

    const bullet = /^[-*]\s+(.+)$/.exec(line);
    if (bullet?.[1]) {
      blocks.push({ type: 'bullet', text: bullet[1] });
      return;
    }

    const numbered = /^(\d+)[.)]\s+(.+)$/.exec(line);
    if (numbered?.[1] && numbered[2]) {
      blocks.push({
        type: 'numbered',
        number: numbered[1],
        text: numbered[2],
      });
      return;
    }

    blocks.push({
      type: 'paragraph',
      text: line.replace(/\*\*(.+?)\*\*/g, '$1'),
    });
  });

  return blocks;
}

export const suggestedQuestions = [
  'What can I cook today?',
  'Suggest a quick breakfast.',
  'Recipes with my ingredients.',
  'Healthy dinner ideas.',
  'Sri Lankan recipes.',
  'Budget-friendly meals.',
  'Vegetarian recipes.',
  'Meals under 15 minutes.',
] as const;

export function getChatRequestBlockReason(input: {
  offline: boolean;
  isSending: boolean;
  isHistoryLoading: boolean;
}): string | null {
  if (input.offline) {
    return 'An internet connection is required to generate a new AI response. Your saved conversation is still available offline.';
  }
  if (input.isSending) {
    return 'Please wait for the current response to finish.';
  }
  if (input.isHistoryLoading) {
    return 'Please wait for your saved conversation to load.';
  }
  return null;
}

export function buildRecentChatContext(
  priorMessages: ChatMessage[],
  latestMessage: string,
  limit = 10,
): Pick<ChatMessage, 'role' | 'content'>[] {
  return [
    ...priorMessages
      .filter((message) => message.status === undefined)
      .map(({ role, content }) => ({ role, content })),
    { role: 'user' as const, content: latestMessage },
  ].slice(-limit);
}

const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(1000),
      }),
    )
    .min(1)
    .max(10),
  recipeContext: z
    .object({
      name: z.string().trim().min(1).max(160),
      category: z.string().trim().max(80).optional(),
      ingredients: z
        .array(z.string().trim().min(1).max(120))
        .max(24),
      instructions: z.string().trim().max(1400).optional(),
    })
    .optional(),
}).superRefine((request, context) => {
  if (request.messages.at(-1)?.role !== 'user') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'The final message must be from the user.',
      path: ['messages'],
    });
  }
});

export function createChatRequest(
  priorMessages: ChatMessage[],
  latestMessage: string,
  recipeContext?: ChatRecipeContext,
): ChatRequest {
  const candidate: ChatRequest = {
    messages: buildRecentChatContext(priorMessages, latestMessage),
    ...(recipeContext ? { recipeContext } : {}),
  };
  const result = chatRequestSchema.safeParse(candidate);
  if (!result.success) {
    throw new Error('The chat message could not be validated. Please shorten it and try again.');
  }
  return result.data;
}
