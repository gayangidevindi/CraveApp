# AI Usage Declaration

## 1. AI tools used

- **GitHub Copilot** was used as an AI coding assistant in the VS Code
  development environment.

## 2. How AI assisted development

AI assistance was used to support:

- Project planning and feature review.
- Application architecture discussions.
- Feature-based source-folder organisation.
- UI design suggestions and reusable component ideas.
- React Native and TypeScript implementation.
- Authentication and local registration implementation.
- TheMealDB API integration.
- Redux Toolkit and RTK Query state.
- Offline recipe caching and reconnection behaviour.
- Persistent Light/Dark Mode.
- Debugging runtime and build errors.
- Writing and reviewing Jest tests.
- Preparing README and assignment documentation.

AI-generated suggestions were treated as drafts. They were compared with the
repository and changed where implementation details or runtime behaviour
required correction.

## 3. Developer responsibilities

The student developer remained responsible for:

- Reviewing generated suggestions and code.
- Understanding the implemented features.
- Making final architecture and implementation decisions.
- Running and interpreting tests.
- Investigating runtime errors.
- Requesting corrections and modifying AI output.
- Manually testing application behaviour where practical.
- Managing Git commits and repository changes.
- Reviewing the final documentation before submission.

The student should not describe all application code as personally written
without AI assistance. Final academic responsibility remains with the
developer.

## 4. Genuine correction examples

The items below are candidate examples from the assignment description and
source. They require the author's confirmation because repository state alone
does not prove that a specific AI response originally suggested the faulty
implementation.

### Example 1: Duplicate Dominican cuisine key

**Candidate problem:** TheMealDB results could contain duplicate area/cuisine
values, including Dominican, resulting in React duplicate keys.

**Correction:** The area normalisation utility deduplicates values before they
are used as React list options and cached. The implementation is in
[`normalizeRecipeData.ts`](src/features/recipes/utils/normalizeRecipeData.ts).
The API area and cache paths in
[`mealApi.ts`](src/features/recipes/services/mealApi.ts) also apply
normalisation.

**Reason:** Duplicate keys are unreliable in React lists and can produce
rendering warnings.

**Validation:** `normalizeRecipeData.test.ts` and `mealApi.test.ts` include
normalisation/cache coverage. The exact AI suggestion, discovery method and
Git commit have not been confirmed and should be added only if accurate.

### Example 2: Android accessibility role

**Candidate problem:** An unsupported `accessibilityRole="status"` can cause an
Android runtime error.

**Candidate correction:** Use supported accessibility roles and platform-aware
live-region behaviour instead.

**Reason:** The UI should announce status changes without relying on a role
that is not supported by the target platform.

**Verification required:** Locate all status-like accessibility declarations
before finalising this claim. The repository currently contains platform UI
code, but this example should not be presented as verified until the original
change and correction are confirmed.

### Example 3: Cooking instruction standalone numbers

**Candidate problem:** Recipe text containing standalone numeric step markers
could be interpreted as cooking instructions. This may have affected recipes
such as Kabse.

**Correction:** Instruction parsing was improved to remove standalone step
markers while retaining meaningful quantities, temperatures and durations. The
implementation is in
[`recipeDetails.ts`](src/features/recipes/utils/recipeDetails.ts), with tests
in [`recipeDetails.test.ts`](src/features/recipes/utils/recipeDetails.test.ts).
Cooking duration extraction is implemented separately in
[`cookingMode.ts`](src/features/recipes/utils/cookingMode.ts).

**Reason:** A standalone number is not a useful cooking step.

**Validation:** 127 Jest tests passed in the latest full suite. The exact
AI-generated suggestion and personal correction process still require
confirmation.

### Example 4: Registration loading state

**Candidate problem:** Registration could remain visibly loading for too long
on Android if the network request did not complete promptly.

**Correction:** The registration request is wrapped by a five-second
`AbortController` timeout in
[`authApi.ts`](src/features/auth/services/authApi.ts). The auth action and
screen handle completion/error states.

**Reason:** A bounded request prevents an indefinite loading state and allows
appropriate feedback.

**Validation:** `authApi.test.ts` and `authActions.test.ts` cover API and auth
action behaviour. `npx jest --runInBand` passed 24 suites and 127 tests.

## 5. Responsible AI usage

- AI-generated code was reviewed and tested rather than accepted blindly.
- Application security and correctness were considered during implementation.
- Runtime errors were investigated and corrected.
- External TheMealDB, DummyJSON and Unsplash assets are acknowledged.
- Native and browser storage limitations are described honestly.
- AI assistance does not remove the developer's responsibility for submitted
  work.

## 6. Reflection

> **Personal review required:** the following reflection is suitable as a
> starting draft, but the developer should edit it in their own words before
> submission.

AI assistance helped speed up project planning, identify implementation issues,
test edge cases and organise technical documentation. It was useful for
debugging TypeScript, Redux Toolkit, authentication and offline caching work.
However, final code still required review because AI output can miss platform
behaviour or make assumptions that are not present in the repository.

Working with AI also showed the importance of reading source code, running
tests and personally understanding the result. The tools improved productivity,
but the main learning came from verifying failures, changing the
implementation and testing the corrected behaviour.
