export type RegistrationDiagnosticOutcome =
  | 'completed'
  | 'failed'
  | 'timed-out'
  | 'unavailable'
  | 'validation-failed';

export function startRegistrationDiagnostic(
  stage: string,
): (outcome: RegistrationDiagnosticOutcome) => void {
  const startedAt = Date.now();

  if (__DEV__ && process.env.NODE_ENV !== 'test') {
    console.info(`[auth.registration] ${stage} started`);
  }

  return (outcome) => {
    if (__DEV__ && process.env.NODE_ENV !== 'test') {
      console.info(
        `[auth.registration] ${stage} ${outcome} in ${Date.now() - startedAt}ms`,
      );
    }
  };
}

export async function measureRegistrationStage<T>(
  stage: string,
  operation: () => Promise<T>,
): Promise<T> {
  const finish = startRegistrationDiagnostic(stage);

  try {
    const result = await operation();
    finish('completed');
    return result;
  } catch (error) {
    const isTimeout =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'timeout';
    finish(isTimeout ? 'timed-out' : 'failed');
    throw error;
  }
}
