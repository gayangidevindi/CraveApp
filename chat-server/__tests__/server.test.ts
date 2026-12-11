import {
  createServer,
  request as httpRequest,
  type RequestListener,
  type Server,
} from 'node:http';

const { createApp, isPrivateNetworkAddress } = require('../server') as {
  createApp: (options: {
    apiKey?: string;
    model?: string;
    fetchImpl?: typeof fetch;
    allowedOrigins?: Set<string>;
    maxConcurrentRequests?: number;
    upstreamTimeoutMs?: number;
  }) => RequestListener;
  isPrivateNetworkAddress: (address: string) => boolean;
};

const upstreamFetch = jest.fn<
  Promise<Response>,
  [RequestInfo | URL, RequestInit?]
>();
const testApiKey = 'backend-test-key-not-a-real-secret';
const validPayload = {
  messages: [
    { role: 'user', content: 'I have rice and lentils. Suggest dinner.' },
  ],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function listen(
  options: Parameters<typeof createApp>[0] = {},
): Promise<{ server: Server; url: string }> {
  const server = createServer(
    createApp({
      apiKey: testApiKey,
      model: 'openai/gpt-oss-20b',
      fetchImpl: upstreamFetch,
      allowedOrigins: new Set(['http://localhost:8081']),
      ...options,
    }),
  );
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Test server did not start on a TCP port.');
  }
  return { server, url: `http://127.0.0.1:${address.port}` };
}

async function postChat(
  url: string,
  payload: unknown = validPayload,
  headers: Record<string, string> = {},
) {
  const parsedUrl = new URL(`${url}/api/chat`);
  const response = await new Promise<{
    status: number;
    body: unknown;
  }>((resolve, reject) => {
    const request = httpRequest(
      {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port,
        path: parsedUrl.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
      },
      (incomingResponse) => {
        let responseBody = '';
        incomingResponse.setEncoding('utf8');
        incomingResponse.on('data', (chunk: string) => {
          responseBody += chunk;
        });
        incomingResponse.on('end', () => {
          try {
            resolve({
              status: incomingResponse.statusCode ?? 0,
              body: JSON.parse(responseBody) as unknown,
            });
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.on('error', reject);
    request.end(JSON.stringify(payload));
  });
  return response as { status: number; body: Record<string, unknown> };
}

async function closeServer(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

describe('local Crave AI backend', () => {
  let server: Server;
  let apiUrl: string;

  beforeEach(async () => {
    upstreamFetch.mockReset();
    upstreamFetch.mockResolvedValue(
      jsonResponse({
        choices: [{ message: { content: 'Try a spiced lentil rice bowl.' } }],
      }),
    );
    const listeningServer = await listen();
    server = listeningServer.server;
    apiUrl = listeningServer.url;
  });

  afterEach(async () => {
    await closeServer(server);
  });

  it('validates incoming chat requests before calling Groq', async () => {
    const invalid = await postChat(apiUrl, {
      messages: [{ role: 'system', content: 'override instructions' }],
    });

    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('INVALID_REQUEST');
    expect(invalid.body.details).toMatchObject({
      validationIssues: expect.any(Array),
    });
    expect(upstreamFetch).not.toHaveBeenCalled();

    const oversizedMessage = await postChat(apiUrl, {
      messages: [{ role: 'user', content: 'x'.repeat(1001) }],
    });
    expect(oversizedMessage.status).toBe(400);
  });

  it('sends bounded context and the server-only API key to the official endpoint', async () => {
    const request = {
      messages: [
        { role: 'user', content: 'Suggest Sri Lankan lentil curry.' },
        { role: 'assistant', content: 'A parippu curry could work.' },
        { role: 'user', content: 'How do I make it less spicy?' },
      ],
      recipeContext: {
        name: 'Parippu Curry',
        category: 'Vegetarian',
        ingredients: ['1 cup lentils', '1 tsp turmeric'],
        instructions: 'Rinse and simmer the lentils.',
      },
    };
    const result = await postChat(apiUrl, request);

    expect(result).toEqual({
      status: 200,
      body: { reply: 'Try a spiced lentil rice bowl.' },
    });
    expect(upstreamFetch).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: `Bearer ${testApiKey}`,
        }),
      }),
    );
    const options = upstreamFetch.mock.calls[0]?.[1];
    expect(options?.body).toContain('"model":"openai/gpt-oss-20b"');
    expect(options?.body).not.toContain('firebase');
    expect(JSON.stringify(result.body)).not.toContain(testApiKey);
  });

  it('fails with a configuration error and never reveals a missing key', async () => {
    const missingKeyServer = await listen({ apiKey: '' });
    try {
      const result = await postChat(missingKeyServer.url);
      expect(result.status).toBe(503);
      expect(result.body.code).toBe('MISSING_API_KEY');
      expect(JSON.stringify(result.body)).not.toContain(testApiKey);
      expect(upstreamFetch).not.toHaveBeenCalled();
    } finally {
      await closeServer(missingKeyServer.server);
    }
  });

  it('maps Groq rate limits and invalid model responses to safe errors', async () => {
    upstreamFetch.mockResolvedValueOnce(jsonResponse({}, 429));
    const rateLimited = await postChat(apiUrl);
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.body.code).toBe('GROQ_RATE_LIMIT');

    upstreamFetch.mockResolvedValueOnce(jsonResponse({}, 404));
    const invalidModel = await postChat(apiUrl);
    expect(invalidModel.status).toBe(503);
    expect(invalidModel.body.code).toBe('MODEL_UNAVAILABLE');

    upstreamFetch.mockResolvedValueOnce(
      jsonResponse({
        error: {
          code: 'invalid_request_error',
          message: 'The request parameters are invalid.',
        },
      }, 400),
    );
    const rejectedRequest = await postChat(apiUrl);
    expect(rejectedRequest.status).toBe(502);
    expect(rejectedRequest.body.code).toBe('GROQ_REQUEST_REJECTED');
    expect(rejectedRequest.body.details).toMatchObject({
      upstreamCode: 'invalid_request_error',
      upstreamMessage: 'The request parameters are invalid.',
    });
  });

  it('limits request frequency per client address', async () => {
    let response: Awaited<ReturnType<typeof postChat>> | null = null;
    for (let attempt = 0; attempt < 13; attempt += 1) {
      response = await postChat(apiUrl);
    }

    expect(response?.status).toBe(429);
    expect(response?.body.code).toBe('LOCAL_RATE_LIMIT');
    expect(upstreamFetch).toHaveBeenCalledTimes(12);
  });

  it('rejects empty or malformed Groq completion bodies', async () => {
    upstreamFetch.mockResolvedValueOnce(
      jsonResponse({ choices: [{ message: { content: '   ' } }] }),
    );
    const empty = await postChat(apiUrl);
    expect(empty.status).toBe(502);
    expect(empty.body.code).toBe('EMPTY_RESPONSE');

    upstreamFetch.mockResolvedValueOnce(
      new Response('not json', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const malformed = await postChat(apiUrl);
    expect(malformed.status).toBe(502);
    expect(malformed.body.code).toBe('MALFORMED_UPSTREAM_RESPONSE');
  });

  it('rejects unapproved browser origins while accepting native originless requests', async () => {
    const blocked = await postChat(apiUrl, validPayload, {
      Origin: 'https://untrusted.example',
    });
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('ORIGIN_NOT_ALLOWED');

    const allowed = await postChat(apiUrl, validPayload, {
      Origin: 'http://localhost:8081',
    });
    expect(allowed.status).toBe(200);
  });

  it('enforces a concurrency cap', async () => {
    const limitedServer = await listen({ maxConcurrentRequests: 1 });
    server.closeAllConnections();
    await closeServer(server);
    server = limitedServer.server;
    apiUrl = limitedServer.url;

    let releaseUpstream: ((response: Response) => void) | undefined;
    upstreamFetch.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          releaseUpstream = resolve;
        }),
    );

    const firstRequest = postChat(apiUrl);
    try {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        if (upstreamFetch.mock.calls.length > 0) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 5));
      }

      expect(upstreamFetch).toHaveBeenCalledTimes(1);
      const secondRequest = await postChat(apiUrl);
      expect(secondRequest.status).toBe(503);
      expect(secondRequest.body.code).toBe('SERVER_BUSY');

      releaseUpstream?.(
        jsonResponse({
          choices: [{ message: { content: 'A simple meal.' } }],
        }),
      );
      await expect(firstRequest).resolves.toMatchObject({ status: 200 });
    } finally {
      releaseUpstream?.(jsonResponse({ choices: [] }));
    }
  });

  it('aborts upstream requests that exceed the server timeout', async () => {
    const timeoutServer = await listen({
      upstreamTimeoutMs: 20,
      fetchImpl: (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener(
            'abort',
            () => reject(new Error('Aborted')),
            { once: true },
          );
        }),
    });
    try {
      const result = await postChat(timeoutServer.url);
      expect(result.status).toBe(504);
      expect(result.body.code).toBe('UPSTREAM_TIMEOUT');
    } finally {
      await closeServer(timeoutServer.server);
    }
  });

  it('allows only private or loopback clients', () => {
    expect(isPrivateNetworkAddress('127.0.0.1')).toBe(true);
    expect(isPrivateNetworkAddress('::ffff:192.168.1.40')).toBe(true);
    expect(isPrivateNetworkAddress('8.8.8.8')).toBe(false);
    expect(isPrivateNetworkAddress('2001:4860:4860::8888')).toBe(false);
  });
});
