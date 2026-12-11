jest.mock('firebase/app', () => ({
  getApp: jest.fn(() => ({
    options: { projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID },
  })),
  getApps: jest.fn(() => []),
  initializeApp: jest.fn((options: Record<string, unknown>) => ({ options })),
}));

jest.mock('firebase/auth', () => ({
  browserSessionPersistence: { name: 'browser-session' },
  getAuth: jest.fn(() => ({ name: 'fallback-auth' })),
  inMemoryPersistence: { name: 'memory' },
  initializeAuth: jest.fn(
    (_app: unknown, dependencies: Record<string, unknown>) => ({
      dependencies,
    }),
  ),
}));

jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({ name: 'firestore' })),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

jest.mock('../diagnostics', () => ({
  logFirebaseDiagnostic: jest.fn(),
}));

describe('Firebase Web initialization', () => {
  const firebaseEnvKeys = [
    'EXPO_PUBLIC_FIREBASE_API_KEY',
    'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
    'EXPO_PUBLIC_FIREBASE_APP_ID',
  ] as const;
  const previousEnv = firebaseEnvKeys.map((key) => process.env[key]);

  beforeEach(() => {
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY = 'test-api-key';
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN =
      'craveapp-9d11d.firebaseapp.com';
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID = 'craveapp-9d11d';
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = 'test-sender';
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID = 'test-app-id';
  });

  afterEach(() => {
    firebaseEnvKeys.forEach((key, index) => {
      const value = previousEnv[index];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    });
    jest.restoreAllMocks();
  });

  it('initializes Web Auth with browser session persistence', () => {
    const consoleInfo = jest
      .spyOn(console, 'info')
      .mockImplementation(() => {});
    let firebaseModule: typeof import('../firebase') | undefined;
    let authMocks:
      | {
          browserSessionPersistence: { name: string };
          getAuth: jest.Mock;
          initializeAuth: jest.Mock;
        }
      | undefined;
    let appMocks: { initializeApp: jest.Mock } | undefined;

    jest.isolateModules(() => {
      firebaseModule = jest.requireActual<typeof import('../firebase')>(
        '../firebase',
      );
      authMocks = jest.requireMock('firebase/auth') as typeof authMocks;
      appMocks = jest.requireMock('firebase/app') as typeof appMocks;
    });

    if (!firebaseModule || !authMocks || !appMocks) {
      throw new Error('Firebase initialization test setup did not run.');
    }

    expect(appMocks.initializeApp).toHaveBeenCalledTimes(1);
    expect(appMocks.initializeApp).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'craveapp-9d11d' }),
    );
    expect(authMocks.initializeAuth).toHaveBeenCalledTimes(1);
    expect(authMocks.initializeAuth.mock.calls[0]?.[1]).toEqual({
      persistence: authMocks.browserSessionPersistence,
    });
    expect(authMocks.getAuth).not.toHaveBeenCalled();
    expect(firebaseModule?.requireFirebaseAuth()).toMatchObject({
      dependencies: {
        persistence: authMocks.browserSessionPersistence,
      },
    });
    expect(consoleInfo).toHaveBeenCalledWith(
      '[firebase] initialized',
      expect.objectContaining({
        platform: 'web',
        projectId: 'craveapp-9d11d',
      }),
    );
  });
});
