import {
  browserSessionPersistence,
  inMemoryPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { Platform } from 'react-native';

import {
  readFirebaseAccountInfo,
  saveFirebaseAccountInfo,
} from '../../../firebase/firestoreData';
import { logFirebaseDiagnostic } from '../../../firebase/diagnostics';
import {
  FirebaseConfigurationError,
  isFirebaseConfigured,
  requireFirebaseAuth,
} from '../../../firebase/firebase';
import type { AuthUser } from '../types/authTypes';

export class FirebaseAuthServiceError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'configuration'
      | 'credentials'
      | 'network'
      | 'permission'
      | 'unknown',
  ) {
    super(message);
    this.name = 'FirebaseAuthServiceError';
  }
}

function isFirebaseCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code
  );
}

export function getFirebaseError(error: unknown): FirebaseAuthServiceError {
  if (error instanceof FirebaseAuthServiceError) {
    return error;
  }
  if (error instanceof FirebaseConfigurationError) {
    return new FirebaseAuthServiceError(
      'Firebase is not configured. Check the project .env.local settings.',
      'configuration',
    );
  }
  if (
    isFirebaseCode(error, 'auth/invalid-credential') ||
    isFirebaseCode(error, 'auth/user-not-found') ||
    isFirebaseCode(error, 'auth/wrong-password')
  ) {
    return new FirebaseAuthServiceError(
      'Incorrect email or password.',
      'credentials',
    );
  }
  if (
    isFirebaseCode(error, 'auth/network-request-failed') ||
    isFirebaseCode(error, 'unavailable') ||
    error instanceof TypeError
  ) {
    return new FirebaseAuthServiceError(
      'We could not reach the service. Check your internet connection and try again.',
      'network',
    );
  }
  if (isFirebaseCode(error, 'auth/operation-not-allowed')) {
    return new FirebaseAuthServiceError(
      'Email and password sign-in is not enabled for the Firebase project.',
      'configuration',
    );
  }
  if (
    isFirebaseCode(error, 'permission-denied') ||
    isFirebaseCode(error, 'firestore/permission-denied')
  ) {
    return new FirebaseAuthServiceError(
      'Cloud access was denied. Check the published Firestore security rules.',
      'permission',
    );
  }

  return new FirebaseAuthServiceError(
    'We could not complete that request. Please try again.',
    'unknown',
  );
}

function getDesiredPersistence() {
  return Platform.OS === 'web'
    ? browserSessionPersistence
    : inMemoryPersistence;
}

function getFallbackUsername(user: User): string {
  const candidate =
    user.email
      ?.split('@')[0]
      ?.replace(/[^A-Za-z0-9_.-]/g, '')
      .slice(0, 30) ?? '';
  return candidate.length >= 3 ? candidate : `cook-${user.uid.slice(0, 8)}`;
}

export function firebaseUserToAuthUser(
  user: User,
  details: { fullName?: string; username?: string } = {},
): AuthUser {
  const fullName = details.fullName ?? user.displayName ?? 'Firebase User';
  const [firstName = '', ...lastNameParts] = fullName.trim().split(/\s+/);

  return {
    id: user.uid,
    provider: 'firebase',
    username: details.username ?? getFallbackUsername(user),
    email: user.email ?? '',
    firstName,
    lastName: lastNameParts.join(' '),
    ...(user.photoURL ? { image: user.photoURL } : {}),
  };
}

async function updateLoginAccount(
  user: User,
): Promise<AuthUser> {
  let existing: Awaited<ReturnType<typeof readFirebaseAccountInfo>> = null;
  try {
    existing = await readFirebaseAccountInfo(user.uid);
  } catch (error) {
    logFirebaseDiagnostic('firestore-account-read', error);
  }

  const fullName =
    user.displayName?.trim() ||
    existing?.fullName ||
    getFallbackUsername(user);
  const accountDetails = {
    fullName,
    ...(existing?.username ? { username: existing.username } : {}),
  };

  try {
    const account = await saveFirebaseAccountInfo(user.uid, {
      uid: user.uid,
      fullName,
      ...(existing?.username ? { username: existing.username } : {}),
      email: user.email?.trim().toLowerCase() ?? '',
      provider: 'password',
      ...(user.photoURL || existing?.photoURL
        ? { photoURL: user.photoURL ?? existing?.photoURL }
        : {}),
    });
    return firebaseUserToAuthUser(user, account);
  } catch (error) {
    logFirebaseDiagnostic('firestore-account-sync', error);
    return firebaseUserToAuthUser(user, accountDetails);
  }
}

export async function awaitFirebaseAuthReady(): Promise<void> {
  if (isFirebaseConfigured) {
    await requireFirebaseAuth().authStateReady();
  }
}

export function getFirebaseCurrentUser(): User | null {
  return isFirebaseConfigured ? requireFirebaseAuth().currentUser : null;
}

export async function getFirebaseAuthUser(user: User): Promise<AuthUser> {
  try {
    const account = await readFirebaseAccountInfo(user.uid);
    if (account) {
      return firebaseUserToAuthUser(user, account);
    }
  } catch (error) {
    logFirebaseDiagnostic('firebase-account-restore-read', error);
  }

  return updateLoginAccount(user);
}

export async function loginWithFirebase(
  email: string,
  password: string,
): Promise<AuthUser> {
  const auth = requireFirebaseAuth();
  await setPersistence(auth, getDesiredPersistence());
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password,
  );
  return updateLoginAccount(credential.user);
}

export async function signOutFirebase(): Promise<void> {
  if (!isFirebaseConfigured) {
    return;
  }

  await signOut(requireFirebaseAuth());
}
