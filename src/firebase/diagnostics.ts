type FirebaseDiagnosticContext = Record<string, string | boolean>;

function getErrorCode(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code.replace(/[^A-Za-z0-9_./-]/g, '').slice(0, 100);
  }

  return 'unknown';
}

function getSanitizedMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Unexpected error';

  return message
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted-email]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(
      /\b(password|credential|(?:id|access|refresh|oauth)[_-]?token|token|api[_-]?key|client[_-]?secret|oauth[_-]?code|authorization[_-]?code)\s*[:=]\s*[^,\s;]+/gi,
      '$1=[redacted]',
    )
    .replace(
      /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
      '[redacted-token]',
    )
    .replace(/https?:\/\/[^\s)]+/gi, '[redacted-url]')
    .slice(0, 240);
}

export function logFirebaseDiagnostic(
  stage: string,
  error: unknown,
  context?: FirebaseDiagnosticContext,
): void {
  if (!__DEV__) {
    return;
  }

  console.error(`[firebase] ${stage}`, {
    code: getErrorCode(error),
    message: getSanitizedMessage(error),
    ...context,
  });
}
