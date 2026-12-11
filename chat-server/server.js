const path = require('node:path');
const net = require('node:net');
const dotenv = require('dotenv');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');

const ROOT_DIRECTORY = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(ROOT_DIRECTORY, '.env'), quiet: true });
dotenv.config({
  path: path.join(ROOT_DIRECTORY, '.env.local'),
  quiet: true,
});

const DEFAULT_MODEL = 'openai/gpt-oss-20b';
const MAX_CONTEXT_MESSAGES = 10;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_COMPLETION_TOKENS = 650;
const UPSTREAM_TIMEOUT_MS = 30_000;

const SYSTEM_PROMPT = `You are Crave AI – Your Personal Cooking Assistant. Focus on recipe suggestions, ingredient-based meals, clear cooking instructions, substitutions, meal preparation, vegetarian and vegan cooking, Sri Lankan and international cuisines, budget-friendly and quick meals, leftovers, general food storage and food safety, and general nutrition without medical claims.

For a recipe suggestion, include a recipe name, approximate preparation time, servings, measured ingredients, numbered instructions, and practical tips when useful. Clearly label new recipe ideas as AI-generated and not verified by TheMealDB. Never invent TheMealDB IDs, links, or API results. Only treat facts explicitly provided as recipe context as sourced recipe details. If recipe context is provided, distinguish those supplied details from your own suggestions.

Politely redirect unrelated questions toward food and cooking. Do not guarantee that food is allergen-free or medically suitable. Encourage users to check labels and consult a qualified professional for medical or allergy concerns. Give conservative, practical food-safety advice and avoid unsafe handling guidance.`;

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

const recipeContextSchema = z.object({
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().max(80).optional(),
  ingredients: z.array(z.string().trim().min(1).max(120)).max(24),
  instructions: z.string().trim().max(1400).optional(),
});

const chatRequestSchema = z.object({
  messages: z.array(messageSchema).min(1).max(MAX_CONTEXT_MESSAGES),
  recipeContext: recipeContextSchema.optional(),
}).superRefine((request, context) => {
  if (request.messages[request.messages.length - 1]?.role !== 'user') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'The final conversation message must be from the user.',
      path: ['messages'],
    });
  }
});

function sanitizeDiagnosticMessage(message) {
  return String(message ?? '')
    .replace(/(?:gsk_[A-Za-z0-9_-]+|Bearer\s+[A-Za-z0-9._-]+)/gi, '[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

function getValidationDiagnostics(result) {
  return result.error.issues.map((issue) => ({
    code: issue.code,
    path: issue.path.map(String).join('.'),
    message: sanitizeDiagnosticMessage(issue.message),
  }));
}

function getUpstreamErrorDiagnostics(responseBody) {
  const upstreamError =
    responseBody && typeof responseBody === 'object'
      ? responseBody.error
      : null;
  if (!upstreamError || typeof upstreamError !== 'object') {
    return null;
  }

  return {
    code:
      typeof upstreamError.code === 'string'
        ? upstreamError.code.slice(0, 100)
        : 'UNKNOWN',
    message: sanitizeDiagnosticMessage(upstreamError.message),
  };
}

function getAllowedOrigins() {
  const configuredOrigins = process.env.CHAT_ALLOWED_ORIGINS;
  const origins = configuredOrigins
    ? configuredOrigins.split(',').map((origin) => origin.trim()).filter(Boolean)
    : [
        'http://localhost:8081',
        'http://127.0.0.1:8081',
        'http://localhost:19006',
        'http://127.0.0.1:19006',
      ];

  return new Set(origins);
}

function isPrivateNetworkAddress(address = '') {
  const normalizedAddress = address.startsWith('::ffff:')
    ? address.slice('::ffff:'.length)
    : address;

  if (net.isIPv4(normalizedAddress)) {
    const [first, second] = normalizedAddress.split('.').map(Number);
    return (
      first === 10 ||
      first === 127 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168)
    );
  }

  if (net.isIPv6(normalizedAddress)) {
    const value = normalizedAddress.toLowerCase();
    return (
      value === '::1' ||
      value.startsWith('fc') ||
      value.startsWith('fd') ||
      value.startsWith('fe80:')
    );
  }

  return false;
}

function formatRecipeContext(context) {
  if (!context) {
    return null;
  }

  const details = [
    `TheMealDB recipe supplied by the app: ${context.name}`,
    context.category ? `Category: ${context.category}` : null,
    `Ingredients: ${context.ingredients.join(', ')}`,
    context.instructions ? `Instructions: ${context.instructions}` : null,
  ].filter(Boolean);

  return details.join('\n');
}

function mapGroqError(status) {
  if (status === 401 || status === 403) {
    return {
      status: 502,
      code: 'GROQ_INVALID_KEY',
      error: 'The cooking assistant is not configured correctly. Check the server API key.',
    };
  }
  if (status === 404) {
    return {
      status: 503,
      code: 'MODEL_UNAVAILABLE',
      error: 'The configured AI model or generation settings are unavailable. Check GROQ_MODEL on the server.',
    };
  }
  if (status === 400) {
    return {
      status: 502,
      code: 'GROQ_REQUEST_REJECTED',
      error: 'Groq rejected the cooking request parameters. Please retry with a shorter message.',
    };
  }
  if (status === 429) {
    return {
      status: 429,
      code: 'GROQ_RATE_LIMIT',
      error: 'The AI service is busy. Please wait a moment and try again.',
    };
  }

  return {
    status: 502,
    code: 'GROQ_UPSTREAM_ERROR',
    error: 'The AI service could not complete that request. Please try again.',
  };
}

function createApp({
  apiKey = process.env.GROQ_API_KEY,
  model = process.env.GROQ_MODEL || DEFAULT_MODEL,
  fetchImpl = globalThis.fetch,
  allowedOrigins = getAllowedOrigins(),
  maxConcurrentRequests = 2,
  upstreamTimeoutMs = UPSTREAM_TIMEOUT_MS,
} = {}) {
  const app = express();
  let activeRequests = 0;

  app.disable('x-powered-by');
  app.use((request, response, next) => {
    if (!isPrivateNetworkAddress(request.socket.remoteAddress)) {
      response.status(403).json({
        code: 'PRIVATE_NETWORK_ONLY',
        error: 'The local development API accepts requests only from private networks.',
      });
      return;
    }

    response.vary('Origin');
    const origin = request.get('origin');

    if (origin && !allowedOrigins.has(origin)) {
      response.status(403).json({
        code: 'ORIGIN_NOT_ALLOWED',
        error: 'This development server does not allow requests from this origin.',
      });
      return;
    }

    if (origin) {
      response.set('Access-Control-Allow-Origin', origin);
      response.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      response.set('Access-Control-Allow-Headers', 'Content-Type');
      response.set('Access-Control-Max-Age', '600');
    }

    if (request.method === 'OPTIONS') {
      response.sendStatus(204);
      return;
    }

    next();
  });
  app.use(express.json({ limit: '16kb', strict: true }));
  app.use('/api/chat', rateLimit({
    windowMs: 60_000,
    limit: 12,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      code: 'LOCAL_RATE_LIMIT',
      error: 'Too many chat requests. Please wait before sending another.',
    },
  }));

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok', service: 'crave-ai-local-development' });
  });

  app.post('/api/chat', async (request, response) => {
    const parsedRequest = chatRequestSchema.safeParse(request.body);
    if (!parsedRequest.success) {
      const validationIssues = getValidationDiagnostics(parsedRequest);
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[chat-server] request validation failed', {
          messageCount: Array.isArray(request.body?.messages)
            ? request.body.messages.length
            : 0,
          roles: Array.isArray(request.body?.messages)
            ? request.body.messages.map((message) =>
                typeof message?.role === 'string' ? message.role : 'invalid',
              )
            : [],
          validationIssues,
        });
      }
      response.status(400).json({
        code: 'INVALID_REQUEST',
        error: 'Send a non-empty user message and valid recent conversation context.',
        details: {
          validationIssues: validationIssues.map(
            ({ path, message }) => `${path}: ${message}`,
          ),
        },
      });
      return;
    }

    if (process.env.NODE_ENV !== 'test') {
      console.info('[chat-server] request validated', {
        model,
        messageCount: parsedRequest.data.messages.length,
        roles: parsedRequest.data.messages.map(({ role }) => role),
        hasRecipeContext: parsedRequest.data.recipeContext !== undefined,
      });
    }

    if (!apiKey) {
      response.status(503).json({
        code: 'MISSING_API_KEY',
        error: 'The cooking assistant is not configured. Add GROQ_API_KEY to the local server environment.',
      });
      return;
    }

    if (activeRequests >= maxConcurrentRequests) {
      response.status(503).json({
        code: 'SERVER_BUSY',
        error: 'The local cooking assistant is busy. Please try again shortly.',
      });
      return;
    }

    activeRequests += 1;
    const controller = new AbortController();
    let timedOut = false;
    let clientCancelled = false;
    const timeout = setTimeout(
      () => {
        timedOut = true;
        controller.abort();
      },
      upstreamTimeoutMs,
    );
    const cancelForDisconnectedClient = () => {
      if (!response.writableEnded) {
        clientCancelled = true;
        controller.abort();
      }
    };
    request.on('aborted', cancelForDisconnectedClient);
    response.on('close', cancelForDisconnectedClient);

    try {
      const { messages, recipeContext } = parsedRequest.data;
      const upstreamMessages = [{ role: 'system', content: SYSTEM_PROMPT }];
      const formattedContext = formatRecipeContext(recipeContext);
      if (formattedContext) {
        upstreamMessages.push({
          role: 'system',
          content: `Use this app-provided TheMealDB recipe context when relevant. It is the only recipe data verified by TheMealDB in this conversation. Do not invent IDs or links.\n${formattedContext}`,
        });
      }
      upstreamMessages.push(...messages);

      const groqResponse = await fetchImpl(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            messages: upstreamMessages,
            max_completion_tokens: MAX_COMPLETION_TOKENS,
            temperature: 0.6,
          }),
          signal: controller.signal,
        },
      );

      if (!groqResponse.ok) {
        let upstreamBody;
        try {
          upstreamBody = await groqResponse.json();
        } catch {
          upstreamBody = null;
        }
        const upstreamDiagnostics = getUpstreamErrorDiagnostics(upstreamBody);
        const mappedError = mapGroqError(groqResponse.status);
        if (process.env.NODE_ENV !== 'test') {
          console.warn('[chat-server] Groq response', {
            status: groqResponse.status,
            model,
            code: upstreamDiagnostics?.code ?? mappedError.code,
            message: upstreamDiagnostics?.message ?? mappedError.error,
          });
        }
        response.status(mappedError.status).json({
          code: mappedError.code,
          error: mappedError.error,
          ...(upstreamDiagnostics
            ? {
                details: {
                  upstreamCode: upstreamDiagnostics.code,
                  upstreamMessage: upstreamDiagnostics.message,
                },
              }
            : {}),
        });
        return;
      }

      let body;
      try {
        body = await groqResponse.json();
      } catch {
        response.status(502).json({
          code: 'MALFORMED_UPSTREAM_RESPONSE',
          error: 'The AI service returned an invalid response. Please retry.',
        });
        return;
      }

      const reply = body?.choices?.[0]?.message?.content;
      if (typeof reply !== 'string' || reply.trim().length === 0) {
        response.status(502).json({
          code: 'EMPTY_RESPONSE',
          error: 'The AI service returned an empty answer. Please retry.',
        });
        return;
      }

      response.json({ reply: reply.trim() });
    } catch {
      if (clientCancelled) {
        return;
      }

      if (controller.signal.aborted) {
        response.status(504).json({
          code: 'UPSTREAM_TIMEOUT',
          error: timedOut
            ? 'The AI response took too long. Please try again.'
            : 'The AI request was cancelled.',
        });
        return;
      }

      response.status(502).json({
        code: 'GROQ_NETWORK_ERROR',
        error: 'The AI service could not be reached. Check the server connection and retry.',
      });
    } finally {
      clearTimeout(timeout);
      request.off('aborted', cancelForDisconnectedClient);
      response.off('close', cancelForDisconnectedClient);
      activeRequests -= 1;
    }
  });

  app.use((error, _request, response, _next) => {
    if (error?.type === 'entity.too.large') {
      response.status(413).json({
        code: 'REQUEST_TOO_LARGE',
        error: 'That chat request is too large. Shorten it and try again.',
      });
      return;
    }

    response.status(400).json({
      code: 'INVALID_JSON',
      error: 'The chat request could not be read. Please try again.',
    });
  });

  return app;
}

function startServer() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The Crave AI server is for local development only.');
  }

  const port = Number(process.env.CHAT_SERVER_PORT || 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('CHAT_SERVER_PORT must be a valid TCP port.');
  }

  if (!process.env.GROQ_API_KEY) {
    console.warn('[chat-server] GROQ_API_KEY is missing; chat requests will be unavailable.');
  }

  const server = createApp().listen(port, '0.0.0.0', () => {
    console.log(`[chat-server] Local development API listening on port ${port}.`);
    console.log('[chat-server] Keep this server on a trusted private network.');
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = {
  DEFAULT_MODEL,
  MAX_COMPLETION_TOKENS,
  MAX_CONTEXT_MESSAGES,
  SYSTEM_PROMPT,
  chatRequestSchema,
  createApp,
  getValidationDiagnostics,
  sanitizeDiagnosticMessage,
  isPrivateNetworkAddress,
  mapGroqError,
  startServer,
};
