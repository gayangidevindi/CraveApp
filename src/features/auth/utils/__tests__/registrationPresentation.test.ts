import {
  getRegistrationLoginParams,
  registrationSuccessContent,
} from '../registrationPresentation';

describe('registration presentation', () => {
  it('uses the required success dialog copy', () => {
    expect(registrationSuccessContent).toEqual({
      title: 'Account Created Successfully!',
      message:
        'Your account is ready. Sign in to start discovering delicious recipes.',
      continueLabel: 'Continue to Login',
    });
  });

  it('passes only the trimmed username to Login', () => {
    expect(getRegistrationLoginParams('  newcook  ')).toEqual({
      username: 'newcook',
    });
  });
});
