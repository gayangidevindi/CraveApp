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
- [ ] Complete a physical Android or emulator manual verification.
- [ ] Confirm browser and native authentication behaviour separately.

## Automated validation

- [x] `npx tsc --noEmit` passed.
- [x] `npx expo lint` passed.
- [x] `npx jest --runInBand` passed: 25 suites, 134 tests.
- [ ] Resolve or explicitly handle `npx expo install --check` mismatches:
  - `@expo/metro-runtime`: expected `~58.0.18`, found `58.0.17`.
  - `expo`: expected `~58.1.1`, found `58.1.0`.
- [ ] Resolve or document the matching Expo Doctor package mismatch.

## Manual Android verification

- [ ] Complete the checklist on an Android emulator or physical device.
- [ ] Sign in with `emilys` / `emilyspass`.
- [ ] Register a local account and confirm duplicate/invalid data handling.
- [ ] Force-close and reopen the app to confirm session restoration.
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
