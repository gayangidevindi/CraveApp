# CraveApp Submission Checklist

## Documentation

- [x] Review the implemented source code and package manifest.
- [x] Complete the project overview and feature documentation.
- [x] Document the architecture, navigation and API integration.
- [x] Document offline-first behaviour and persistent Dark Mode.
- [x] Add the AI usage declaration and verified test counts.
- [x] Rename and link the 14 genuine screenshots stored in `docs/screenshots/`.
- [x] Add genuine Favourites capture.
- [ ] Add a genuine Registration Success capture.
- [ ] Add a genuine Edit Profile capture.
- [ ] Replace the placeholder for the demonstration video.
- [ ] Add an APK download only after a verified release exists.
- [ ] Rewrite the key technical decisions in personal wording.
- [ ] Confirm the AI correction examples against personal development notes.

## Implementation verification

- [x] Authentication login, registration and session restoration are
  implemented.
- [x] TheMealDB discovery, filtering and recipe details are implemented.
- [x] Ingredient checklists and Cooking Mode are implemented.
- [x] Favourites, search, filtering and sorting are implemented.
- [x] Profile editing and profile photo support are implemented.
- [x] Offline cache, network monitoring and reconnection handling are
  implemented.
- [x] Persistent Light/Dark Mode is implemented.
- [x] Crave AI uses shared Light/Dark theme tokens and user-scoped local chat
  history.
- [x] Local registration/login and DummyJSON assignment login remain
  available; Firebase Email/Password is retained for existing accounts.
- [x] Firestore is limited to basic metadata for Firebase-authenticated
  accounts; local and DummyJSON identities remain local.
- [ ] Complete a physical Android or emulator manual verification.
- [ ] Confirm Web and Android Expo Go authentication behaviour separately.

## Automated validation

- [x] `npx tsc --noEmit`
- [x] `npx expo lint`
- [x] `npx jest --runInBand` — 39 suites, 229 tests.
- [x] `npx expo install --check`
- [x] `npx expo-doctor` — 20/20 checks.
- [x] `npx expo export --platform android`.
- [x] `npx expo export --platform web`.
- [x] `npx expo start --go --lan -c` — Metro `/status` returned HTTP 200.
- [x] Local Crave AI backend health and LAN reachability verified.
- [x] Live Groq cooking response verified for `openai/gpt-oss-20b`.
- [x] Android and Web bundle secret scans passed.
- [x] `git diff --check`.

## Manual Android verification

- [ ] Complete the checklist on an Android emulator or physical device.
- [ ] Sign in with `emilys` / `emilyspass`.
- [ ] Register a local username/password account and verify it can sign in.
- [ ] Sign in with an existing Firebase email/password account, if available.
- [ ] Confirm Firebase session behavior after force-close/reopen.
- [ ] Confirm the `emilys` / `emilyspass` DummyJSON login still works.
- [ ] Save/remove a favourite and confirm persistence after restart.
- [ ] Open a recipe, check ingredients and confirm checklist persistence.
- [ ] Test step navigation, timer controls and Cooking Mode exit.
- [ ] Test profile gallery/camera permissions and sign-out confirmation.
- [ ] Load cached data, enable airplane mode and verify the offline banner.
- [ ] Restore network and verify reconnection refresh.
- [ ] Switch and restart under both theme modes.

## Screenshots

- [x] Login
- [x] Create account
- [x] Home
- [x] Recipe details
- [x] Ingredient checklist
- [x] Cooking Mode
- [x] Cooking instructions and duration indicator
- [x] Favourites
- [x] Profile
- [x] Offline mode
- [x] Dark Mode
- [ ] Registration success
- [ ] Edit Profile
- [ ] Active Cooking timer countdown

## Submission assets

- [ ] Review and personalise [README.md](README.md).
- [ ] Review and personalise [AI_USAGE.md](AI_USAGE.md).
- [ ] Confirm the Part 1 and Part 2 submission requirements are complete.
- [ ] Add the actual narrated demonstration video link.
- [ ] Keep the narrated video under three minutes.
- [ ] Add the APK link if an actual release is available.
- [ ] Confirm the GitHub repository is up to date.
- [ ] Review `git status` and add only intended documentation files.

## Suggested manual Git commands

The files can be reviewed before committing:

```powershell
git diff -- README.md AI_USAGE.md SUBMISSION_CHECKLIST.md
git status --short
git add README.md AI_USAGE.md SUBMISSION_CHECKLIST.md docs/screenshots
git diff --cached --stat
git commit -m "docs: complete assignment documentation"
git push origin main
```
