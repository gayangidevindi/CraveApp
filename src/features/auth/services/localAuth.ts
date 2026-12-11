import AsyncStorage from '@react-native-async-storage/async-storage';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import * as Crypto from 'expo-crypto';
import { z } from 'zod';

import type { AuthUser, RegistrationRequest } from '../types/authTypes';
import { measureRegistrationStage } from './authDiagnostics';

const LOCAL_USERS_KEY = 'craveapp.auth.local-users.v1';
const PASSWORD_HASH_ITERATIONS = 600_000;
const PASSWORD_HASH_BYTES = 32;
const PASSWORD_SALT_BYTES = 16;

const localUserSchema = z.object({
  id: z.number().int().negative(),
  provider: z.literal('local').default('local'),
  username: z.string().min(3),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  image: z.string().optional(),
});

const passwordRecordSchema = z.object({
  algorithm: z.literal('PBKDF2-SHA256'),
  iterations: z.number().int().min(100_000).max(1_000_000),
  salt: z.string().regex(/^[0-9a-f]{32}$/),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
});

const localAccountSchema = z.object({
  user: localUserSchema,
  password: passwordRecordSchema,
});

const localAccountsSchema = z.array(localAccountSchema);

const localRegistrationSchema = z.object({
  firstName: z.string().trim().min(1, 'Please enter your full name.'),
  lastName: z.string().trim(),
  username: z
    .string()
    .trim()
    .min(3, 'Choose a username with at least 3 characters.')
    .max(30, 'Choose a username with 30 characters or fewer.')
    .regex(
      /^(?:[A-Za-z0-9_.-]+)?$/,
      'Use only letters, numbers, dots, underscores or hyphens in your username.',
    ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(254, 'Use an email address with 254 characters or fewer.'),
  password: z
    .string()
    .min(8, 'Choose a password with at least 8 characters.')
    .max(128, 'Choose a password with 128 characters or fewer.'),
});

export class LocalAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocalAuthError';
  }
}

type LocalAccount = z.infer<typeof localAccountSchema>;

async function readLocalAccounts(): Promise<LocalAccount[]> {
  let storedAccounts: string | null;
  try {
    storedAccounts = await AsyncStorage.getItem(LOCAL_USERS_KEY);
  } catch {
    throw new LocalAuthError(
      'We could not access saved accounts on this device. Please try again.',
    );
  }

  if (storedAccounts === null) {
    return [];
  }

  let parsedAccounts: unknown;

  try {
    parsedAccounts = JSON.parse(storedAccounts);
  } catch {
    throw new LocalAuthError(
      'We could not access your saved account information. Please try again.',
    );
  }

  const result = localAccountsSchema.safeParse(parsedAccounts);

  if (!result.success) {
    throw new LocalAuthError(
      'We could not access your saved account information. Please try again.',
    );
  }

  return result.data;
}

async function derivePasswordHash(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<string> {
  const derivedKey = await pbkdf2Async(
    sha256,
    utf8ToBytes(password),
    salt,
    { c: iterations, dkLen: PASSWORD_HASH_BYTES },
  );

  return bytesToHex(derivedKey);
}

function bytesMatchConstantTime(left: Uint8Array, right: Uint8Array): boolean {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);

  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }

  return difference === 0;
}

function createLocalUserId(accounts: LocalAccount[]): number {
  const existingIds = new Set(accounts.map(({ user }) => user.id));
  let id = -1;

  while (existingIds.has(id)) {
    id -= 1;
  }

  return id;
}

export async function registerLocalUser(
  registration: RegistrationRequest,
): Promise<AuthUser> {
  const parsedRegistration = await measureRegistrationStage(
    'validate-local-account-details',
    async () => {
      const parsed = localRegistrationSchema.safeParse(registration);

      if (!parsed.success) {
        throw new LocalAuthError(
          parsed.error.issues[0]?.message ??
            'Check the registration details and try again.',
        );
      }

      return parsed.data;
    },
  );

  const normalizedRegistration = parsedRegistration;
  const usernameKey = normalizedRegistration.username.toLowerCase();
  const emailKey = normalizedRegistration.email.toLowerCase();
  const accounts = await measureRegistrationStage(
    'read-local-account-storage',
    readLocalAccounts,
  );

  if (
    accounts.some(
      ({ user }) =>
        user.username.toLowerCase() === usernameKey ||
        user.email.toLowerCase() === emailKey,
    )
  ) {
    throw new LocalAuthError(
      'That username or email is already in use.',
    );
  }

  const existingSalts = new Set(
    accounts.map(({ password }) => password.salt),
  );
  const saltHex = await measureRegistrationStage(
    'generate-password-salt',
    async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const candidate = bytesToHex(
          await Crypto.getRandomBytesAsync(PASSWORD_SALT_BYTES),
        );

        if (!existingSalts.has(candidate)) {
          return candidate;
        }
      }

      throw new LocalAuthError(
        'We could not create your account securely. Please try again.',
      );
    },
  );

  const user: z.infer<typeof localUserSchema> = {
    id: createLocalUserId(accounts),
    provider: 'local',
    username: normalizedRegistration.username,
    email: normalizedRegistration.email.toLowerCase(),
    firstName: normalizedRegistration.firstName,
    lastName: normalizedRegistration.lastName,
  };
  const passwordHash = await measureRegistrationStage(
    'derive-password-hash',
    () =>
      derivePasswordHash(
        normalizedRegistration.password,
        hexToBytes(saltHex),
        PASSWORD_HASH_ITERATIONS,
      ),
  );
  const account: LocalAccount = {
    user,
    password: {
      algorithm: 'PBKDF2-SHA256',
      iterations: PASSWORD_HASH_ITERATIONS,
      salt: saltHex,
      hash: passwordHash,
    },
  };

  await measureRegistrationStage('save-local-account', async () => {
    try {
      await AsyncStorage.setItem(
        LOCAL_USERS_KEY,
        JSON.stringify([...accounts, account]),
      );
    } catch {
      throw new LocalAuthError(
        'We could not save your account on this device. Please check available storage and try again.',
      );
    }
  });

  return user;
}

export async function loginWithLocalCredentials(
  credentials: { username: string; password: string },
): Promise<AuthUser | null> {
  const accounts = await readLocalAccounts();
  const identifierKey = credentials.username.trim().toLowerCase();
  const account = accounts.find(
    ({ user }) =>
      user.username.toLowerCase() === identifierKey ||
      user.email.toLowerCase() === identifierKey,
  );

  if (!account) {
    return null;
  }

  const actualHash = await derivePasswordHash(
    credentials.password,
    hexToBytes(account.password.salt),
    account.password.iterations,
  );
  const expectedHash = hexToBytes(account.password.hash);

  if (
    !bytesMatchConstantTime(
    hexToBytes(actualHash),
    expectedHash,
    )
  ) {
    throw new LocalAuthError('Incorrect username or password.');
  }

  return account.user;
}

export async function restoreLocalUser(
  userId: number,
): Promise<AuthUser | null> {
  const accounts = await readLocalAccounts();
  return accounts.find(({ user }) => user.id === userId)?.user ?? null;
}
