import { createServer, request as httpRequest } from 'node:http';

import { ChatApiError, requestChatResponse } from '../chatApi';
import type { ChatMessage } from '../../types/chatTypes';
import { createApp } from '../../../../../chat-server/server';
import {
  buildRecentChatContext,
  createChatRequest,
} from '../../utils/chatPresentation';

const request = {
  messages: [
    { role: 'user' as const, content: 'I have lentils and rice.' },
    { role: 'assistant' as const, content: 'Would you like a quick meal?' },
    { role: 'user' as const, content: 'Yes, please.' },
  ],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('chatApi', () => {
  const originalChatApiUrl = process.env.EXPO_PUBLIC_CHAT_API_URL;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_CHAT_API_URL = 'http://localhost:3001/';
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    if (originalChatApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_CHAT_API_URL;
    } else {
      process.env.EXPO_PUBLIC_CHAT_API_URL = originalChatApiUrl;
    }
  });

  it('sends bounded multi-turn conversation data without credentials', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ reply: 'Try a lentil rice bowl.' }));
    const controller = new AbortController();

    await expect(
      requestChatResponse(request, { signal: controller.signal }),
    ).resolves.toBe('Try a lentil rice bowl.');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/chat',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      }),
    );
    const requestOptions = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(requestOptions.headers).not.toHaveProperty('Authorization');
    expect(requestOptions.body).not.toContain('GROQ_API_KEY');
  });

  it('maps Groq rate limits, unavailable models and missing server keys', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ code: 'GROQ_RATE_LIMIT' }, 429),
    );
    await expect(
      requestChatResponse(request, { signal: controller.signal }),
    ).rejects.toMatchObject({
      code: 'GROQ_RATE_LIMIT',
      status: 429,
      message: 'Groq is rate-limiting requests. Please wait a moment and retry.',
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ code: 'MODEL_UNAVAILABLE' }, 503),
    );
    await expect(
      requestChatResponse(request, { signal: controller.signal }),
    ).rejects.toBeInstanceOf(ChatApiError);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ code: 'MISSING_API_KEY' }, 503),
    );
    await expect(
      requestChatResponse(request, { signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'MISSING_API_KEY', status: 503 });
  });

  it('shows sanitized local validation details instead of a generic 400 error', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          code: 'INVALID_REQUEST',
          error: 'Invalid request.',
          details: {
            validationIssues: ['messages.0.role: Invalid role'],
          },
        },
        400,
      ),
    );

    await expect(
      requestChatResponse(request, {
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
      status: 400,
      message: 'messages.0.role: Invalid role',
    });
  });

  it('rejects malformed or empty successful responses', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValueOnce(jsonResponse({ reply: '   ' }));

    await expect(
      requestChatResponse(request, { signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'MALFORMED_RESPONSE' });

    fetchMock.mockResolvedValueOnce(
      new Response('not json', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await expect(
      requestChatResponse(request, { signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'MALFORMED_RESPONSE' });
  });

  it('reports server connectivity failures', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network unavailable'));

    await expect(
      requestChatResponse(request, {
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('supports user cancellation and aborts timed-out requests', async () => {
    let requestSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url, options) => {
      requestSignal = options?.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        requestSignal?.addEventListener(
          'abort',
          () => reject(new Error('Aborted')),
          { once: true },
        );
      });
    });
    const controller = new AbortController();
    const cancelledRequest = requestChatResponse(request, {
      signal: controller.signal,
      timeoutMs: 2000,
    });
    controller.abort();
    await expect(cancelledRequest).rejects.toMatchObject({
      code: 'CANCELLED',
    });

    jest.useFakeTimers();
    const timeoutController = new AbortController();
    const timedOutRequest = requestChatResponse(request, {
      signal: timeoutController.signal,
      timeoutMs: 100,
    });
    const timeoutExpectation = expect(timedOutRequest).rejects.toMatchObject({
      code: 'CLIENT_TIMEOUT',
    });
    await jest.advanceTimersByTimeAsync(100);
    await timeoutExpectation;
    expect(requestSignal?.aborted).toBe(true);
  });

  it('requires a configured backend address', async () => {
    delete process.env.EXPO_PUBLIC_CHAT_API_URL;
    await expect(
      requestChatResponse(request, {
        signal: new AbortController().signal,
      }),
    ).rejects.toMatchObject({ code: 'MISSING_API_URL' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('completes the frontend-to-local-backend request contract', async () => {
    const upstreamFetch = jest.fn().mockResolvedValue(
      jsonResponse({
        choices: [{ message: { content: 'Try a quick lentil soup.' } }],
      }),
    );
    const server = createServer(
      createApp({
        apiKey: 'test-only-server-key',
        fetchImpl: upstreamFetch,
        allowedOrigins: new Set(['http://localhost:8081']),
      }),
    );
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('The test backend did not start.');
    }
    process.env.EXPO_PUBLIC_CHAT_API_URL = `http://127.0.0.1:${address.port}`;

    fetchMock.mockImplementation(
      (url: string | URL, options?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          const parsedUrl = new URL(url);
          const request = httpRequest(
            {
              hostname: parsedUrl.hostname,
              port: parsedUrl.port,
              path: parsedUrl.pathname,
              method: options?.method,
              headers: Object.fromEntries(
                new Headers(options?.headers).entries(),
              ),
            },
            (response) => {
              let body = '';
              response.setEncoding('utf8');
              response.on('data', (chunk: string) => {
                body += chunk;
              });
              response.on('end', () => {
                resolve(
                  new Response(body, {
                    status: response.statusCode,
                    headers: { 'Content-Type': 'application/json' },
                  }),
                );
              });
            },
          );
          request.on('error', reject);
          request.end(options?.body);
        }),
    );

    try {
      await expect(
        requestChatResponse(
          createChatRequest([], 'Suggest a quick lentil soup.'),
          { signal: new AbortController().signal },
        ),
      ).resolves.toBe('Try a quick lentil soup.');
      expect(upstreamFetch).toHaveBeenCalledTimes(1);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it('builds recent context without failed messages or user profile data', async () => {
    const context: ChatMessage[] = [
      {
        id: 'm1',
        role: 'user',
        content: 'What can I cook?',
        createdAt: 1,
      },
      {
        id: 'm2',
        role: 'assistant',
        content: 'A quick soup.',
        createdAt: 2,
      },
      {
        id: 'm3',
        role: 'user',
        content: 'Private failed text',
        status: 'failed',
        createdAt: 3,
      },
    ];
    expect(buildRecentChatContext(context, 'Use chickpeas.')).toEqual([
      { role: 'user', content: 'What can I cook?' },
      { role: 'assistant', content: 'A quick soup.' },
      { role: 'user', content: 'Use chickpeas.' },
    ]);
  });

  it('creates a valid request for first, follow-up and recipe-context messages', () => {
    expect(
      createChatRequest([], 'Suggest a quick breakfast.'),
    ).toEqual({
      messages: [{ role: 'user', content: 'Suggest a quick breakfast.' }],
    });

    expect(
      createChatRequest(
        [
          {
            id: '1',
            role: 'user',
            content: 'What can I cook today?',
            createdAt: 1,
          },
          {
            id: '2',
            role: 'assistant',
            content: 'Try a lentil curry.',
            createdAt: 2,
          },
        ],
        'Make it vegetarian.',
        {
          name: 'Lentil Curry',
          ingredients: ['1 cup lentils', '1 onion'],
        },
      ),
    ).toEqual({
      messages: [
        { role: 'user', content: 'What can I cook today?' },
        { role: 'assistant', content: 'Try a lentil curry.' },
        { role: 'user', content: 'Make it vegetarian.' },
      ],
      recipeContext: {
        name: 'Lentil Curry',
        ingredients: ['1 cup lentils', '1 onion'],
      },
    });
  });

  it('rejects empty or incorrectly ordered chat requests before network use', () => {
    expect(() => createChatRequest([], '   ')).toThrow(
      'chat message could not be validated',
    );
    expect(() =>
      createChatRequest(
        [
          {
            id: '1',
            role: 'assistant',
            content: 'A response.',
            createdAt: 1,
          },
        ],
        ' ',
      ),
    ).toThrow('chat message could not be validated');
  });
});
