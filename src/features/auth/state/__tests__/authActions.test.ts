import type { UnknownAction } from '@reduxjs/toolkit';

import {
  authenticationFailed,
  authenticationSucceeded,
  registrationFailed,
  registrationSucceeded,
  signOutSucceeded,
} from '../../../../store/authSlice';
import type { AppDispatch, RootState } from '../../../../store/store';
import {
  getAuthStorageId,
  type AuthSession,
  type AuthUser,
} from '../../types/authTypes';
import {
  loginWithDummyJson,
  registerWithDummyJson,
} from '../../services/authApi';
import {
  loginWithLocalCredentials,
  registerLocalUser,
} from '../../services/localAuth';
import {
  loginWithFirebase,
  signOutFirebase,
} from '../../services/firebaseAuth';
import {
  clearAuthTokens,
  saveAuthTokens,
  saveLocalSessionUserId,
} from '../../services/authStorage';
import {
  signOut,
  submitLogin,
  submitRegistration,
} from '../authActions';

jest.mock('../../services/authApi', () => ({
  AuthApiError: class AuthApiError extends Error {
    constructor(message: string, _status?: number, readonly code = 'response') {
      super(message);
    }
  },
  getAuthErrorMessage: jest.fn((error: unknown) =>
    error instanceof Error ? error.message : 'Authentication failed.',
  ),
  loginWithDummyJson: jest.fn(),
  registerWithDummyJson: jest.fn(),
  restoreSavedSession: jest.fn(),
}));

jest.mock('../../../../firebase/diagnostics', () => ({
  logFirebaseDiagnostic: jest.fn(),
}));

jest.mock('../../services/firebaseAuth', () => ({
  FirebaseAuthServiceError: class FirebaseAuthServiceError extends Error {},
  awaitFirebaseAuthReady: jest.fn(),
  getFirebaseAuthUser: jest.fn(),
  getFirebaseCurrentUser: jest.fn(() => null),
  getFirebaseError: jest.fn((error: unknown) =>
    error instanceof Error ? error : new Error('Firebase failed.'),
  ),
  loginWithFirebase: jest.fn(),
  signOutFirebase: jest.fn(),
}));

jest.mock('../../services/localAuth', () => ({
  loginWithLocalCredentials: jest.fn(),
  registerLocalUser: jest.fn(),
  restoreLocalUser: jest.fn(),
}));

jest.mock('../../services/authStorage', () => ({
  clearAuthTokens: jest.fn(),
  readAuthTokens: jest.fn(),
  readLocalSessionUserId: jest.fn(),
  saveAuthTokens: jest.fn(),
  saveLocalSessionUserId: jest.fn(),
}));

const dummyUser: AuthUser = {
  id: 123,
  provider: 'dummyjson',
  username: 'emilys',
  email: 'emily@example.com',
  firstName: 'Emily',
  lastName: 'Johnson',
};
const localUser: AuthUser = {
  ...dummyUser,
  id: -1,
  provider: 'local',
  username: 'alexcrave',
};
const firebaseUser: AuthUser = {
  ...dummyUser,
  id: 'firebase-uid',
  provider: 'firebase',
};
const registration = {
  firstName: 'Alex',
  lastName: 'Crave',
  username: 'alexcrave',
  email: 'alex@example.com',
  password: 'secure-password-1',
};

function createDispatch() {
  const actions: UnknownAction[] = [];
  const dispatch = ((action: UnknownAction) => {
    actions.push(action);
    return action;
  }) as AppDispatch;
  return { actions, dispatch };
}

describe('auth actions', () => {
  const dummyLogin = jest.mocked(loginWithDummyJson);
  const localLogin = jest.mocked(loginWithLocalCredentials);
  const localRegister = jest.mocked(registerLocalUser);
  const firebaseLogin = jest.mocked(loginWithFirebase);
  const dummyRegister = jest.mocked(registerWithDummyJson);
  const saveTokens = jest.mocked(saveAuthTokens);
  const saveLocalUserId = jest.mocked(saveLocalSessionUserId);
  const clearTokens = jest.mocked(clearAuthTokens);
  const firebaseSignOut = jest.mocked(signOutFirebase);

  beforeEach(() => {
    jest.clearAllMocks();
    dummyLogin.mockRejectedValue(new Error('Incorrect username or password.'));
    localLogin.mockResolvedValue(null);
    localRegister.mockResolvedValue(localUser);
    dummyRegister.mockResolvedValue(undefined);
    saveTokens.mockResolvedValue(undefined);
    saveLocalUserId.mockResolvedValue(undefined);
    clearTokens.mockResolvedValue(undefined);
    firebaseSignOut.mockResolvedValue(undefined);
  });

  it('keeps existing numeric local storage IDs and isolates Firebase IDs', () => {
    expect(getAuthStorageId(localUser)).toBe('-1');
    expect(getAuthStorageId(dummyUser)).toBe('123');
    expect(getAuthStorageId(firebaseUser)).toBe('firebase:firebase-uid');
  });

  it('does not start another login while authentication is in progress', async () => {
    const { actions, dispatch } = createDispatch();
    const getState = () =>
      ({
        auth: { status: 'authenticating' },
      }) as unknown as RootState;

    await submitLogin({
      username: 'emilys',
      password: 'emilyspass',
    })(dispatch, getState);

    expect(actions).toHaveLength(0);
    expect(dummyLogin).not.toHaveBeenCalled();
  });

  it('checks local identity before authenticating a Firebase email account', async () => {
    firebaseLogin.mockResolvedValue(firebaseUser);
    const { actions, dispatch } = createDispatch();

    await submitLogin({
      username: ' ALEX@EXAMPLE.COM ',
      password: registration.password,
    })(dispatch);

    expect(clearTokens).toHaveBeenCalled();
    expect(localLogin).toHaveBeenCalledWith({
      username: ' ALEX@EXAMPLE.COM ',
      password: registration.password,
    });
    expect(firebaseLogin).toHaveBeenCalledWith(
      'ALEX@EXAMPLE.COM',
      registration.password,
    );
    expect(dummyLogin).not.toHaveBeenCalled();
    expect(actions).toContainEqual(authenticationSucceeded(firebaseUser));
  });

  it('authenticates a matching local account before sending credentials to DummyJSON', async () => {
    localLogin.mockResolvedValue(localUser);
    const { actions, dispatch } = createDispatch();

    await submitLogin({
      username: 'alexcrave',
      password: registration.password,
    })(dispatch);

    expect(dummyLogin).not.toHaveBeenCalled();
    expect(localLogin).toHaveBeenCalledWith({
      username: 'alexcrave',
      password: registration.password,
    });
    expect(saveLocalUserId).toHaveBeenCalledWith(-1);
    expect(actions).toContainEqual(authenticationSucceeded(localUser));
  });

  it('does not send a known local account password to DummyJSON when it is incorrect', async () => {
    localLogin.mockRejectedValue(new Error('Incorrect username or password.'));
    const { actions, dispatch } = createDispatch();

    await submitLogin({
      username: 'alexcrave',
      password: 'incorrect-password',
    })(dispatch);

    expect(localLogin).toHaveBeenCalled();
    expect(dummyLogin).not.toHaveBeenCalled();
    expect(actions).toContainEqual(
      authenticationFailed('Incorrect username or password.'),
    );
  });

  it('preserves the DummyJSON assignment login and secure token storage', async () => {
    const session: AuthSession = {
      user: dummyUser,
      tokens: { accessToken: 'access-token', refreshToken: 'refresh-token' },
    };
    dummyLogin.mockResolvedValue(session);
    const { actions, dispatch } = createDispatch();

    await submitLogin({
      username: 'emilys',
      password: 'emilyspass',
    })(dispatch);

    expect(localLogin).toHaveBeenCalledWith({
      username: 'emilys',
      password: 'emilyspass',
    });
    expect(firebaseSignOut).toHaveBeenCalled();
    expect(saveTokens).toHaveBeenCalledWith(session.tokens);
    expect(actions).toContainEqual(authenticationSucceeded(dummyUser));
  });

  it('reports invalid credentials when neither username provider accepts them', async () => {
    const { actions, dispatch } = createDispatch();

    await submitLogin({
      username: 'unknown-user',
      password: 'incorrect',
    })(dispatch);

    expect(localLogin).toHaveBeenCalled();
    expect(actions).toContainEqual(
      authenticationFailed('Incorrect username or password.'),
    );
  });

  it('creates local accounts and keeps the optional DummyJSON registration request', async () => {
    const { actions, dispatch } = createDispatch();

    await submitRegistration(registration)(dispatch);

    expect(localRegister).toHaveBeenCalledWith(registration);
    expect(dummyRegister).toHaveBeenCalledWith(registration);
    expect(actions).toContainEqual(
      registrationSucceeded(
        'Your account is saved on this device. Use your username to sign in.',
      ),
    );
  });

  it('does not delay local registration while the optional DummyJSON request is pending', async () => {
    let resolveDummyRegistration: (() => void) | undefined;
    dummyRegister.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveDummyRegistration = resolve;
      }),
    );
    const { actions, dispatch } = createDispatch();

    await submitRegistration(registration)(dispatch);

    expect(localRegister).toHaveBeenCalledWith(registration);
    expect(dummyRegister).toHaveBeenCalledWith(registration);
    expect(actions).toContainEqual(
      registrationSucceeded(
        'Your account is saved on this device. Use your username to sign in.',
      ),
    );
    resolveDummyRegistration?.();
  });

  it('does not lose a local account if DummyJSON registration is unavailable', async () => {
    dummyRegister.mockRejectedValue(new TypeError('network unavailable'));
    const { actions, dispatch } = createDispatch();

    await submitRegistration(registration)(dispatch);

    expect(localRegister).toHaveBeenCalled();
    await Promise.resolve();
    expect(actions.at(-1)).toMatchObject({
      type: registrationSucceeded.type,
      payload: 'Your account is saved on this device. Use your username to sign in.',
    });
  });

  it('surfaces local registration errors and stops the loading state', async () => {
    localRegister.mockRejectedValue(new Error('That username is already in use.'));
    const { actions, dispatch } = createDispatch();

    await submitRegistration(registration)(dispatch);

    expect(dummyRegister).not.toHaveBeenCalled();
    expect(actions).toContainEqual(
      registrationFailed('That username is already in use.'),
    );
  });

  it('does not submit local registration twice while it is in progress', async () => {
    const { actions, dispatch } = createDispatch();
    const getState = () =>
      ({
        auth: { registrationStatus: 'loading' },
      }) as unknown as RootState;

    await submitRegistration(registration)(dispatch, getState);

    expect(actions).toHaveLength(0);
    expect(localRegister).not.toHaveBeenCalled();
    expect(dummyRegister).not.toHaveBeenCalled();
  });

  it('clears only Firebase auth for a Firebase user on logout', async () => {
    const { actions, dispatch } = createDispatch();
    const getState = () =>
      ({
        auth: { user: firebaseUser },
      }) as unknown as RootState;

    await signOut()(dispatch, getState);

    expect(firebaseSignOut).toHaveBeenCalled();
    expect(clearTokens).not.toHaveBeenCalled();
    expect(actions).toContainEqual(signOutSucceeded());
  });
});
