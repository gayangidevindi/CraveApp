import type { AuthStackParamList } from '../../../navigation/types';

export const registrationSuccessContent = {
  title: 'Account Created Successfully!',
  message: 'Your account is ready. Sign in to start discovering delicious recipes.',
  continueLabel: 'Continue to Login',
} as const;

export function getRegistrationLoginParams(
  username: string,
): NonNullable<AuthStackParamList['Login']> {
  return { username: username.trim() };
}
