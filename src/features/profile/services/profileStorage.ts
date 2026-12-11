import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  userProfileSchema,
  type UserProfile,
} from '../types/profileTypes';
import { getLegacyUserStorageId } from '../../../shared/utils/userStorage';

const PROFILE_KEY_PREFIX = 'craveapp.profile.v1.';

function getStorageKey(userId: string): string {
  return `${PROFILE_KEY_PREFIX}${encodeURIComponent(userId)}`;
}

export async function readUserProfile(
  userId: string,
): Promise<UserProfile | null> {
  let storedProfile = await AsyncStorage.getItem(getStorageKey(userId));
  if (storedProfile === null) {
    const legacyUserId = getLegacyUserStorageId(userId);
    if (legacyUserId !== null) {
      storedProfile = await AsyncStorage.getItem(getStorageKey(legacyUserId));
      if (storedProfile !== null) {
        await AsyncStorage.setItem(getStorageKey(userId), storedProfile);
      }
    }
  }
  return storedProfile === null ? null : parseStoredProfile(storedProfile);
}

export async function saveUserProfile(
  userId: string,
  profile: UserProfile,
): Promise<void> {
  const result = userProfileSchema.safeParse(profile);

  if (!result.success) {
    throw new Error(
      result.error.issues[0]?.message ??
        'Profile data could not be validated.',
    );
  }

  await AsyncStorage.setItem(
    getStorageKey(userId),
    JSON.stringify(result.data),
  );
}

function parseStoredProfile(storedProfile: string): UserProfile {
  let parsedProfile: unknown;
  try {
    parsedProfile = JSON.parse(storedProfile);
  } catch {
    throw new Error(
      'Saved profile data could not be read. You can continue editing and save again.',
    );
  }
  const result = userProfileSchema.safeParse(parsedProfile);
  if (!result.success) {
    throw new Error(
      'Saved profile data is invalid. Update your profile and save it again.',
    );
  }
  return result.data;
}
