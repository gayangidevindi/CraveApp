import { logFirebaseDiagnostic } from '../diagnostics';

describe('Firebase diagnostics', () => {
  it('logs error stage and code while redacting sensitive details', () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const error = Object.assign(
      new Error(
        'Sign-in failed for cook@example.com with Bearer secret-token apiKey=AIza-secret id_token=secret-jwt https://example.test/path',
      ),
      { code: 'auth/internal-error' },
    );

    logFirebaseDiagnostic('firebase-email-authentication', error);

    expect(consoleError).toHaveBeenCalledWith(
      '[firebase] firebase-email-authentication',
      {
        code: 'auth/internal-error',
        message:
          'Sign-in failed for [redacted-email] with Bearer [redacted] apiKey=[redacted] id_token=[redacted] [redacted-url]',
      },
    );
    expect(consoleError.mock.calls.flat().join(' ')).not.toContain('secret-token');
    expect(consoleError.mock.calls.flat().join(' ')).not.toContain('AIza-secret');
    expect(consoleError.mock.calls.flat().join(' ')).not.toContain('secret-jwt');
    consoleError.mockRestore();
  });
});
