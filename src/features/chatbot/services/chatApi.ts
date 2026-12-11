import { z } from 'zod';

import type { ChatApiErrorBody, ChatRequest } from '../types/chatTypes';

const responseSchema = z.object({
  reply: z.string().trim().min(1).max(12_000),
});

const errorSchema = z.object({
  code: z.string().optional(),
  error: z.string().optional(),
  details: z.object({
    validationIssues: z.array(z.string()).optional(),
    upstreamCode: z.string().optional(),
    upstreamMessage: z.string().optional(),
  }).optional(),
});

export class ChatApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status?: number,
    readonly details?: ChatApiErrorBody['details'],
  ) {
    super(message);
    this.name = 'ChatApiError';
  }
}

function getApiUrl(): string {
  const configuredUrl = process.env.EXPO_PUBLIC_CHAT_API_URL?.trim();
  if (!configuredUrl) {
    throw new ChatApiError(
      'The cooking assistant server is not configured. Set EXPO_PUBLIC_CHAT_API_URL and restart Expo.',
      'MISSING_API_URL',
    );
  }

  try {
    const parsedUrl = new URL(configuredUrl);
    if (
      parsedUrl.protocol !== 'http:' &&
      parsedUrl.protocol !== 'https:'
    ) {
      throw new Error('Unsupported protocol.');
    }
    return parsedUrl.toString().replace(/\/+$/, '');
  } catch {
    throw new ChatApiError(
      'The cooking assistant server address is invalid. Check EXPO_PUBLIC_CHAT_API_URL.',
      'INVALID_API_URL',
    );
  }
}

function getNetworkErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'AbortError') {
    return 'The request was cancelled or took too long. You can retry it.';
  }
  return 'The cooking assistant server could not be reached. Check the connection and server address.';
}

function mapServerError(
  status: number,
  body: ChatApiErrorBody,
): ChatApiError {
  const messages: Record<string, string> = {
    MISSING_API_KEY:
      'The server is missing GROQ_API_KEY. Add it to the server environment and restart the backend.',
    GROQ_INVALID_KEY:
      'The server could not authenticate with Groq. Check GROQ_API_KEY on the server.',
    MODEL_UNAVAILABLE:
      'The configured Groq model is unavailable. Check GROQ_MODEL on the server.',
    GROQ_RATE_LIMIT:
      'Groq is rate-limiting requests. Please wait a moment and retry.',
    GROQ_REQUEST_REJECTED:
      'Groq rejected the request parameters. Please shorten the message and retry.',
    LOCAL_RATE_LIMIT:
      'You have sent several requests. Please wait briefly before trying again.',
    SERVER_BUSY:
      'The cooking assistant is handling other requests. Please retry shortly.',
    UPSTREAM_TIMEOUT:
      'The AI response timed out. Check your connection and retry.',
    EMPTY_RESPONSE:
      'The AI returned an empty answer. Your message is safe to retry.',
    INVALID_REQUEST:
      body.details?.validationIssues?.[0] ??
      'The message could not be sent. Please shorten it and try again.',
    REQUEST_TOO_LARGE:
      'That conversation context is too large. Start a new conversation and retry.',
  };
  const code = body.code ?? 'CHAT_REQUEST_FAILED';
  const message =
    messages[code] ??
    body.error ??
    'The cooking assistant could not complete that request.';
  return new ChatApiError(message, code, status, body.details);
}

export async function requestChatResponse(
  payload: ChatRequest,
  options: { signal: AbortSignal; timeoutMs?: number },
): Promise<string> {
  const baseUrl = getApiUrl();
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 40_000;
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const abortFromCaller = () => controller.abort();

  if (options.signal.aborted) {
    clearTimeout(timeoutId);
    throw new ChatApiError('Request cancelled.', 'CANCELLED');
  }

  options.signal.addEventListener('abort', abortFromCaller, { once: true });

  try {
    if (__DEV__) {
      console.info('[crave-ai] request', {
        messageCount: payload.messages.length,
        roles: payload.messages.map(({ role }) => role),
        hasRecipeContext: payload.recipeContext !== undefined,
      });
    }

    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch {
      throw new ChatApiError(
        'The cooking assistant server returned an invalid response. Please retry.',
        'MALFORMED_RESPONSE',
        response.status,
      );
    }

    if (!response.ok) {
      const parsedError = errorSchema.safeParse(responseBody);
      const mappedError = mapServerError(
        response.status,
        parsedError.success ? parsedError.data : {},
      );
      if (__DEV__) {
        console.warn('[crave-ai] backend response', {
          status: response.status,
          code: mappedError.code,
          validationIssues: mappedError.details?.validationIssues,
        });
      }
      throw mappedError;
    }

    const parsedResponse = responseSchema.safeParse(responseBody);
    if (!parsedResponse.success) {
      throw new ChatApiError(
        'The cooking assistant returned an empty or invalid answer. Please retry.',
        'MALFORMED_RESPONSE',
        response.status,
      );
    }

    return parsedResponse.data.reply;
  } catch (error) {
    if (error instanceof ChatApiError) {
      throw error;
    }
    if (timedOut) {
      throw new ChatApiError(
        'The AI response timed out. Check your connection and retry.',
        'CLIENT_TIMEOUT',
      );
    }
    if (options.signal.aborted) {
      throw new ChatApiError('Request cancelled.', 'CANCELLED');
    }
    throw new ChatApiError(
      getNetworkErrorMessage(error),
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeoutId);
    options.signal.removeEventListener('abort', abortFromCaller);
  }
}
