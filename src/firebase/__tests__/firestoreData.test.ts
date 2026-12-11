import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';

import { requireFirebaseFirestore } from '../firebase';
import { logFirebaseDiagnostic } from '../diagnostics';
import {
  readFirebaseAccountInfo,
  saveFirebaseAccountInfo,
} from '../firestoreData';

jest.mock('firebase/firestore', () => ({
  doc: jest.fn(),
  getDoc: jest.fn(),
  serverTimestamp: jest.fn(),
  setDoc: jest.fn(),
}));

jest.mock('../firebase', () => ({
  requireFirebaseFirestore: jest.fn(),
}));

jest.mock('../diagnostics', () => ({
  logFirebaseDiagnostic: jest.fn(),
}));

describe('Firebase account document storage', () => {
  const firestore = {};
  const document = { path: 'users/firebase-user-id' };
  const getDocument = jest.mocked(getDoc);
  const setDocument = jest.mocked(setDoc);
  const timestamp = { serverTimestamp: true };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(requireFirebaseFirestore).mockReturnValue(firestore as never);
    jest.mocked(doc).mockReturnValue(document as never);
    jest.mocked(serverTimestamp).mockReturnValue(timestamp as never);
    setDocument.mockResolvedValue(undefined);
  });

  it('writes only the allowed basic account fields and keeps its creation time', async () => {
    const createdAt = { seconds: 100 };
    getDocument.mockResolvedValue({
      exists: () => true,
      data: () => ({
        uid: 'firebase-user-id',
        fullName: 'Alex Crave',
        username: 'alexcrave',
        email: 'alex@example.com',
        provider: 'password',
        createdAt,
        lastLoginAt: { seconds: 110 },
        preferredCuisines: ['Italian'],
        dietaryPreferences: ['Vegan'],
      }),
    } as never);

    await saveFirebaseAccountInfo('firebase-user-id', {
      uid: 'firebase-user-id',
      fullName: 'Alex Crave',
      username: 'alexcrave',
      email: 'alex@example.com',
      provider: 'password',
    });

    expect(setDocument).toHaveBeenCalledWith(document, {
      uid: 'firebase-user-id',
      fullName: 'Alex Crave',
      username: 'alexcrave',
      email: 'alex@example.com',
      provider: 'password',
      createdAt,
      lastLoginAt: timestamp,
    });
  });

  it('creates a Firebase email account record with both timestamps', async () => {
    getDocument.mockResolvedValue({
      exists: () => false,
      data: () => undefined,
    } as never);

    await saveFirebaseAccountInfo('firebase-user-id', {
      uid: 'firebase-user-id',
      fullName: 'Alex Crave',
      username: 'alexcrave',
      email: 'alex@example.com',
      provider: 'password',
      photoURL: 'https://example.test/avatar.jpg',
    });

    expect(setDocument).toHaveBeenCalledWith(document, {
      uid: 'firebase-user-id',
      fullName: 'Alex Crave',
      username: 'alexcrave',
      email: 'alex@example.com',
      provider: 'password',
      photoURL: 'https://example.test/avatar.jpg',
      createdAt: timestamp,
      lastLoginAt: timestamp,
    });
  });

  it('keeps the registered profile name and username when refreshing login details', async () => {
    const createdAt = { seconds: 100 };
    getDocument.mockResolvedValue({
      exists: () => true,
      data: () => ({
        uid: 'firebase-user-id',
        fullName: 'Alex Original',
        username: 'alexoriginal',
        email: 'alex@example.com',
        provider: 'password',
        createdAt,
        lastLoginAt: { seconds: 110 },
      }),
    } as never);

    await saveFirebaseAccountInfo('firebase-user-id', {
      uid: 'firebase-user-id',
      fullName: 'Email Prefix',
      email: 'alex@example.com',
      provider: 'password',
    });

    expect(setDocument).toHaveBeenCalledWith(document, {
      uid: 'firebase-user-id',
      fullName: 'Email Prefix',
      username: 'alexoriginal',
      email: 'alex@example.com',
      provider: 'password',
      createdAt,
      lastLoginAt: timestamp,
    });
  });

  it('rejects a document UID that does not match the authenticated path', async () => {
    await expect(
      saveFirebaseAccountInfo('firebase-user-id', {
        uid: 'another-user',
        fullName: 'Alex Crave',
        email: 'alex@example.com',
        provider: 'password',
      }),
    ).rejects.toThrow('does not match the document ID');

    expect(setDocument).not.toHaveBeenCalled();
  });

  it('reads legacy account documents without UID and ignores unrelated fields', async () => {
    getDocument.mockResolvedValue({
      exists: () => true,
      data: () => ({
        fullName: 'Alex Crave',
        username: 'alexcrave',
        email: 'alex@example.com',
        provider: 'password',
        preferredCuisines: ['Italian'],
      }),
    } as never);

    await expect(
      readFirebaseAccountInfo('firebase-user-id'),
    ).resolves.toEqual({
      uid: 'firebase-user-id',
      fullName: 'Alex Crave',
      username: 'alexcrave',
      email: 'alex@example.com',
      provider: 'password',
    });
  });

  it('continues reading existing account documents from a retired provider', async () => {
    getDocument.mockResolvedValue({
      exists: () => true,
      data: () => ({
        uid: 'firebase-user-id',
        fullName: 'Alex Crave',
        email: 'alex@example.com',
        provider: 'google',
      }),
    } as never);

    await expect(
      readFirebaseAccountInfo('firebase-user-id'),
    ).resolves.toMatchObject({
      uid: 'firebase-user-id',
      provider: 'google',
    });
  });

  it('rejects an account document whose UID does not match its path', async () => {
    getDocument.mockResolvedValue({
      exists: () => true,
      data: () => ({
        uid: 'another-user',
        fullName: 'Alex Crave',
        email: 'alex@example.com',
        provider: 'password',
      }),
    } as never);

    await expect(
      readFirebaseAccountInfo('firebase-user-id'),
    ).rejects.toThrow('does not match its path');
  });

  it('logs the Firestore write stage without swallowing the error', async () => {
    getDocument.mockResolvedValue({
      exists: () => false,
      data: () => undefined,
    } as never);
    setDocument.mockRejectedValue({
      code: 'permission-denied',
      message: 'Firestore write denied',
    });

    await expect(
      saveFirebaseAccountInfo('firebase-user-id', {
        uid: 'firebase-user-id',
        fullName: 'Alex Crave',
        email: 'alex@example.com',
        provider: 'password',
      }),
    ).rejects.toMatchObject({ code: 'permission-denied' });

    expect(logFirebaseDiagnostic).toHaveBeenCalledWith(
      'firestore-account-write',
      expect.objectContaining({ code: 'permission-denied' }),
    );
  });
});
