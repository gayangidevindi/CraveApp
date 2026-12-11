import type { AppDispatch, RootState } from '../../../store/store';
import {
  authenticationFailed,
  authenticationStarted,
  authenticationSucceeded,
  clearAuthError,
  clearRegistrationFeedback,
  clearSignOutError,
  registrationFailed,
  registrationStarted,
  registrationSucceeded,
  sessionRestoreFailed,
  sessionRestoreStarted,
  sessionRestoreSucceeded,
  signOutFailed,
  signOutStarted,
  signOutSucceeded,
} from '../../../store/authSlice';
import { logFirebaseDiagnostic } from '../../../firebase/diagnostics';
import {
  AuthApiError,
  getAuthErrorMessage,
  loginWithDummyJson,
  registerWithDummyJson,
  restoreSavedSession,
} from '../services/authApi';
import { measureRegistrationStage } from '../services/authDiagnostics';
import {
  loginWithLocalCredentials,
  registerLocalUser,
  restoreLocalUser,
} from '../services/localAuth';
import {
  awaitFirebaseAuthReady,
  FirebaseAuthServiceError,
  getFirebaseAuthUser,
  getFirebaseCurrentUser,
  getFirebaseError,
  loginWithFirebase,
  signOutFirebase,
} from '../services/firebaseAuth';
import {
  clearAuthTokens,
  readAuthTokens,
  readLocalSessionUserId,
  saveAuthTokens,
  saveLocalSessionUserId,
} from '../services/authStorage';
import type { LoginFormData } from '../schemas/authSchemas';
import type {
  AuthSession,
  AuthUser,
  RegistrationRequest,
} from '../types/authTypes';

const REGISTRATION_NOTICE =
  'Your account is saved on this device. Use your username to sign in.';

export const restoreAuthSession =
  () =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<void> => {
    if (getState().auth.status !== 'idle') {
      return;
    }

    dispatch(sessionRestoreStarted());
    try {
      await awaitFirebaseAuthReady();
      const firebaseUser = getFirebaseCurrentUser();
      if (firebaseUser !== null) {
        const hasEmailPasswordProvider = firebaseUser.providerData.some(
          ({ providerId }) => providerId === 'password',
        );
        if (hasEmailPasswordProvider) {
          await clearAuthTokens();
          dispatch(
            sessionRestoreSucceeded(await getFirebaseAuthUser(firebaseUser)),
          );
          return;
        }

        await signOutFirebase();
      }

      const localUserId = await readLocalSessionUserId();
      if (localUserId !== null) {
        const localUser = await restoreLocalUser(localUserId);
        if (localUser === null) {
          await clearAuthTokens();
          dispatch(sessionRestoreSucceeded(null));
          return;
        }

        dispatch(sessionRestoreSucceeded(localUser));
        return;
      }

      const tokens = await readAuthTokens();
      if (tokens === null) {
        dispatch(sessionRestoreSucceeded(null));
        return;
      }

      const session = await restoreSavedSession(tokens);
      if (session === null) {
        await clearAuthTokens();
        dispatch(sessionRestoreSucceeded(null));
        return;
      }

      if (
        session.tokens.accessToken !== tokens.accessToken ||
        session.tokens.refreshToken !== tokens.refreshToken
      ) {
        await saveAuthTokens(session.tokens);
      }

      dispatch(sessionRestoreSucceeded(session.user));
    } catch (error) {
      logFirebaseDiagnostic('firebase-session-restore', error);
      dispatch(
        sessionRestoreFailed(
          error instanceof FirebaseAuthServiceError
            ? error.message
            : getAuthErrorMessage(error),
        ),
      );
    }
  };

export const submitLogin =
  (credentials: LoginFormData) =>
  async (
    dispatch: AppDispatch,
    getState?: () => RootState,
  ): Promise<void> => {
    if (getState?.().auth.status === 'authenticating') {
      return;
    }

    dispatch(authenticationStarted());
    const identifier = credentials.username.trim();

    let localUser: AuthUser | null;
    try {
      localUser = await loginWithLocalCredentials(credentials);
    } catch (error) {
      dispatch(authenticationFailed(getAuthErrorMessage(error, 'login')));
      return;
    }

    if (localUser !== null) {
      try {
        if (typeof localUser.id !== 'number') {
          throw new Error('The saved local account ID is invalid.');
        }
        await signOutFirebase();
        await saveLocalSessionUserId(localUser.id);
        dispatch(authenticationSucceeded(localUser));
      } catch (error) {
        dispatch(authenticationFailed(getAuthErrorMessage(error, 'login')));
      }
      return;
    }

    if (identifier.includes('@')) {
      try {
        await clearAuthTokens();
        dispatch(
          authenticationSucceeded(
            await loginWithFirebase(identifier, credentials.password),
          ),
        );
      } catch (error) {
        logFirebaseDiagnostic('firebase-email-login', error);
        dispatch(authenticationFailed(getFirebaseError(error).message));
      }
      return;
    }

    let session: AuthSession;
    try {
      session = await loginWithDummyJson({
        username: identifier,
        password: credentials.password,
      });
    } catch (error) {
      dispatch(authenticationFailed(getAuthErrorMessage(error, 'login')));
      return;
    }

    try {
      await signOutFirebase();
      await saveAuthTokens(session.tokens);
      dispatch(authenticationSucceeded(session.user));
    } catch (error) {
      dispatch(authenticationFailed(getAuthErrorMessage(error, 'login')));
    }
  };

export const submitRegistration =
  (registration: RegistrationRequest) =>
  async (
    dispatch: AppDispatch,
    getState?: () => RootState,
  ): Promise<void> => {
    if (getState?.().auth.registrationStatus === 'loading') {
      return;
    }

    dispatch(registrationStarted());

    try {
      await measureRegistrationStage('create-local-account', () =>
        registerLocalUser(registration),
      );
    } catch (error) {
      dispatch(registrationFailed(getAuthErrorMessage(error)));
      return;
    }

    const dummyJsonRegistration = measureRegistrationStage(
      'dummyjson-simulated-registration',
      () => registerWithDummyJson(registration),
    );
    dispatch(registrationSucceeded(REGISTRATION_NOTICE));
    void dummyJsonRegistration.catch((error: unknown) => {
      if (__DEV__ && process.env.NODE_ENV !== 'test') {
        console.warn(
          '[auth.registration] optional DummyJSON registration failed',
          error instanceof AuthApiError
            ? { code: error.code, status: error.status }
            : { kind: error instanceof TypeError ? 'network' : 'request' },
        );
      }
    });
  };

export const signOut =
  () =>
  async (
    dispatch: AppDispatch,
    getState?: () => RootState,
  ): Promise<void> => {
    dispatch(signOutStarted());

    try {
      if (getState?.().auth.user?.provider === 'firebase') {
        await signOutFirebase();
      } else {
        await clearAuthTokens();
        await signOutFirebase();
      }
      dispatch(signOutSucceeded());
    } catch (error) {
      logFirebaseDiagnostic('firebase-signout', error);
      dispatch(signOutFailed(getAuthErrorMessage(error)));
    }
  };

export {
  clearAuthError,
  clearRegistrationFeedback,
  clearSignOutError,
};
