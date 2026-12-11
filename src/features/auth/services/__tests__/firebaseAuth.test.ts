import {
  browserSessionPersistence,
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
} from 'firebase/auth';
import { Platform } from 'react-native';

import {
  readFirebaseAccountInfo,
  saveFirebaseAccountInfo,
} from '../../../../firebase/firestoreData';
import { requireFirebaseAuth } from '../../../../firebase/firebase';
import { logFirebaseDiagnostic } from '../../../../firebase/diagnostics';
import {
  firebaseUserToAuthUser,
  getFirebaseError,
  getFirebaseAuthUser,
  loginWithFirebase,
  signOutFirebase,
} from '../firebaseAuth';

jest.mock('firebase/auth', () => ({
  browserSessionPersistence: { name: 'browser-session' },
  inMemoryPersistence: { name: 'memory' },
  setPersistence: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
}));

jest.mock('../../../../firebase/firebase', () => ({
  FirebaseConfigurationError: class FirebaseConfigurationError extends Error {},
  isFirebaseConfigured: true,
  requireFirebaseAuth: jest.fn(),
}));

jest.mock('../../../../firebase/firestoreData', () => ({
  readFirebaseAccountInfo: jest.fn(),
  saveFirebaseAccountInfo: jest.fn(),
}));

jest.mock('../../../../firebase/diagnostics', () => ({
  logFirebaseDiagnostic: jest.fn(),
}));

const auth = {
  currentUser: null as null | { uid: string },
  authStateReady: jest.fn(),
};
const firebaseUser = {
  uid: 'uid-123',
  email: 'alex@example.com',
  displayName: 'Alex Crave',
  photoURL: 'https://example.test/avatar.jpg',
  providerData: [{ providerId: 'password' }],
};
const account = {
  uid: 'uid-123',
  fullName: 'Alex Crave',
  username: 'alexcrave',
  email: 'alex@example.com',
  provider: 'password' as const,
  photoURL: 'https://example.test/avatar.jpg',
};

describe('firebaseAuth', () => {
  const requireAuth = jest.mocked(requireFirebaseAuth);
  const signInEmail = jest.mocked(signInWithEmailAndPassword);
  const persist = jest.mocked(setPersistence);
  const signOutMock = jest.mocked(signOut);
  const saveAccountInfo = jest.mocked(saveFirebaseAccountInfo);
  const readAccountInfo = jest.mocked(readFirebaseAccountInfo);

  beforeEach(() => {
    jest.clearAllMocks();
    auth.currentUser = null;
    requireAuth.mockReturnValue(auth as never);
    persist.mockResolvedValue(undefined);
    signOutMock.mockResolvedValue(undefined);
    saveAccountInfo.mockResolvedValue(account);
    readAccountInfo.mockResolvedValue(account);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('authenticates an existing Firebase email account and stores only basic account data', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    signInEmail.mockResolvedValue({ user: firebaseUser } as never);

    await expect(
      loginWithFirebase(' ALEX@EXAMPLE.COM ', 'secret'),
    ).resolves.toMatchObject({
      id: 'uid-123',
      provider: 'firebase',
    });

    expect(signInEmail).toHaveBeenCalledWith(
      auth,
      'alex@example.com',
      'secret',
    );
    expect(saveAccountInfo).toHaveBeenCalledWith(
      'uid-123',
      expect.objectContaining({
        uid: 'uid-123',
        fullName: 'Alex Crave',
        email: 'alex@example.com',
        provider: 'password',
      }),
    );
    expect(JSON.stringify(saveAccountInfo.mock.calls[0]?.[1])).not.toContain(
      'secret',
    );
    expect(JSON.stringify(saveAccountInfo.mock.calls[0]?.[1])).not.toContain(
      'token',
    );
  });

  it('does not fail Firebase authentication when Firestore is unavailable', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    signInEmail.mockResolvedValue({ user: firebaseUser } as never);
    readAccountInfo.mockRejectedValue(new Error('offline'));
    saveAccountInfo.mockRejectedValue(new Error('offline'));

    await expect(
      loginWithFirebase('alex@example.com', 'secret'),
    ).resolves.toMatchObject({
      id: 'uid-123',
      provider: 'firebase',
      username: 'alex',
    });

    expect(signOutMock).not.toHaveBeenCalled();
    expect(logFirebaseDiagnostic).toHaveBeenCalledWith(
      'firestore-account-sync',
      expect.any(Error),
    );
  });

  it('preserves stored account name and username during email login', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const userWithoutName = { ...firebaseUser, displayName: null };
    readAccountInfo.mockResolvedValue({
      ...account,
      fullName: 'Saved Account Name',
    });
    signInEmail.mockResolvedValue({ user: userWithoutName } as never);

    await loginWithFirebase('alex@example.com', 'secret');

    expect(saveAccountInfo).toHaveBeenCalledWith(
      'uid-123',
      expect.objectContaining({
        fullName: 'Saved Account Name',
        username: 'alexcrave',
      }),
    );
  });

  it('repairs a missing account document when restoring a Firebase session', async () => {
    readAccountInfo.mockResolvedValue(null);

    await getFirebaseAuthUser(firebaseUser as never);

    expect(saveAccountInfo).toHaveBeenCalledWith(
      'uid-123',
      expect.objectContaining({ uid: 'uid-123', provider: 'password' }),
    );
  });

  it('maps invalid Firebase credentials to a clear message', () => {
    expect(getFirebaseError({ code: 'auth/invalid-credential' })).toMatchObject({
      code: 'credentials',
      message: 'Incorrect email or password.',
    });
  });

  it('clears only Firebase auth on logout', async () => {
    await signOutFirebase();
    expect(signOutMock).toHaveBeenCalledWith(auth);
  });

  it('maps a Firebase identity without exposing credentials', () => {
    expect(firebaseUserToAuthUser(firebaseUser as never)).toMatchObject({
      id: 'uid-123',
      username: 'alex',
      email: 'alex@example.com',
    });
    expect(browserSessionPersistence).toEqual({ name: 'browser-session' });
  });
});
