import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { z } from 'zod';

import { logFirebaseDiagnostic } from './diagnostics';
import { requireFirebaseFirestore } from './firebase';

const firebaseAccountSchema = z.object({
  uid: z.string().min(1).max(128),
  fullName: z.string().trim().min(2).max(80),
  username: z.string().regex(/^[A-Za-z0-9_.-]{3,30}$/).optional(),
  email: z.string().email().max(254),
  provider: z.literal('password'),
  photoURL: z.string().url().max(2048).optional(),
});
const storedFirebaseAccountSchema = firebaseAccountSchema.extend({
  provider: z.enum(['password', 'google']),
});
const legacyFirebaseAccountSchema = storedFirebaseAccountSchema.extend({
  uid: z.string().min(1).max(128).optional(),
});
const existingFirebaseAccountSchema = storedFirebaseAccountSchema.partial();

export type FirebaseAccountProvider = 'password' | 'google';
export type FirebaseAccountInfo = z.infer<typeof storedFirebaseAccountSchema>;
type FirebaseAccountWrite = z.infer<typeof firebaseAccountSchema>;

export async function saveFirebaseAccountInfo(
  uid: string,
  account: FirebaseAccountWrite,
): Promise<FirebaseAccountInfo> {
  const parsed = firebaseAccountSchema.safeParse(account);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message ??
        'The account details could not be validated.',
    );
  }
  if (parsed.data.uid !== uid) {
    throw new Error('The Firebase account ID does not match the document ID.');
  }

  const firestore = requireFirebaseFirestore();
  const accountDocument = doc(firestore, 'users', uid);
  let current;
  try {
    current = await getDoc(accountDocument);
  } catch (error) {
    logFirebaseDiagnostic('firestore-account-read-before-write', error);
    throw error;
  }
  const currentData = current.exists() ? current.data() : null;
  const previous = currentData
    ? existingFirebaseAccountSchema.safeParse(currentData)
    : null;
  const existing = previous?.success ? previous.data : null;
  const accountInfo = {
    ...parsed.data,
    ...(parsed.data.username || !existing?.username
      ? {}
      : { username: existing.username }),
    ...(parsed.data.photoURL || !existing?.photoURL
      ? {}
      : { photoURL: existing.photoURL }),
  };
  const data = {
    ...accountInfo,
    createdAt: currentData?.createdAt ?? serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  };

  try {
    await setDoc(accountDocument, data);
  } catch (error) {
    logFirebaseDiagnostic('firestore-account-write', error);
    throw error;
  }
  return firebaseAccountSchema.parse(accountInfo);
}

export async function readFirebaseAccountInfo(
  uid: string,
): Promise<FirebaseAccountInfo | null> {
  const firestore = requireFirebaseFirestore();
  let snapshot;
  try {
    snapshot = await getDoc(doc(firestore, 'users', uid));
  } catch (error) {
    logFirebaseDiagnostic('firestore-account-read', error);
    throw error;
  }
  if (!snapshot.exists()) {
    return null;
  }

  const result = legacyFirebaseAccountSchema.safeParse(snapshot.data());
  if (!result.success) {
    throw new Error('The saved Firebase account information is invalid.');
  }
  if (result.data.uid && result.data.uid !== uid) {
    throw new Error('The saved Firebase account ID does not match its path.');
  }
  return { ...result.data, uid };
}
