import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
} from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';

import { logFirebaseDiagnostic } from './diagnostics';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const requiredConfigValues = [
  firebaseConfig.apiKey,
  firebaseConfig.authDomain,
  firebaseConfig.projectId,
  firebaseConfig.messagingSenderId,
  firebaseConfig.appId,
];

export const isFirebaseConfigured = requiredConfigValues.every(
  (value) => typeof value === 'string' && value.trim().length > 0,
);

export class FirebaseConfigurationError extends Error {
  constructor() {
    super(
      'Firebase is not configured. Add the EXPO_PUBLIC_FIREBASE values to the project root .env.local file.',
    );
    this.name = 'FirebaseConfigurationError';
  }
}

let firebaseAuth: Auth | null = null;
let firebaseFirestore: Firestore | null = null;

if (isFirebaseConfigured) {
  try {
    const app =
      getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    if (app.options.projectId !== firebaseConfig.projectId) {
      throw new Error(
        'The existing Firebase app project ID does not match the environment configuration.',
      );
    }

    try {
      firebaseAuth = initializeAuth(app, {
        persistence:
          Platform.OS === 'web'
            ? browserSessionPersistence
            : inMemoryPersistence,
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'auth/already-initialized'
      ) {
        firebaseAuth = getAuth(app);
      } else {
        throw error;
      }
    }

    firebaseFirestore = getFirestore(app);

    if (__DEV__) {
      console.info('[firebase] initialized', {
        platform: Platform.OS,
        projectId: app.options.projectId,
        authDomainConfigured: Boolean(firebaseConfig.authDomain),
      });
    }
  } catch (error) {
    logFirebaseDiagnostic('firebase-initialization', error, {
      platform: Platform.OS,
      projectId: firebaseConfig.projectId ?? 'missing',
    });
    throw error;
  }
}

export function requireFirebaseAuth(): Auth {
  if (firebaseAuth === null) {
    throw new FirebaseConfigurationError();
  }

  return firebaseAuth;
}

export function requireFirebaseFirestore(): Firestore {
  if (firebaseFirestore === null) {
    throw new FirebaseConfigurationError();
  }

  return firebaseFirestore;
}
