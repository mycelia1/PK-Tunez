# PK-Tunez 1.2.0-beta.13

## Phone

- Restored the full phone UI: Get, Phone, Library, and Mix.
- Restored phone theme switching for Forsyth, EarthBound, and Donkey Kong Country. Desktop stays EarthBound / DK64.
- Sync all debug reports now record start, upload, app-state, end, failure, and foreground events when Save debug reports is on.
- Auto-sync resumes when the phone app returns to the foreground.
- Android holds the download foreground service during Sync all and Auto-sync so uploads can continue after the user leaves the app.

## iPhone parity

The unsigned iPhone IPA now includes the shared phone JavaScript that Android already had:

- Randomizer labels `RANDOMIZER`, `RANDOMIZE FROM THIS FOLDER`, and `RANDOMIZE FROM RESULTS`
- Phone tab `RANDOMIZER`
- Pull-down refresh on each tab
- Download history and Auto-sync on Get
- Tailscale dual-path, tab swipe, and Mix drag
- Sync all debug logging
- Auto-sync resume on foreground
- Phone theme switching

## iPhone background hold

iPhone background hold is weaker than the Android `dataSync` service.

- Sync all and Auto-sync call `beginBackgroundTask` so the JS loop can keep running for a short time after the user leaves the app.
- iOS can stop the JS loop when that background task time ends.
- File transfers use a background `URLSession`. That session can finish a transfer that already started.
- Auto-sync resume on foreground continues queued uploads after the app opens again.
- The iPhone app does not use the `audio` or `remote-notification` background modes.

## Shared and Android-only features

Shared on Android and iPhone:

- Full Get / Phone / Library / Mix UI
- Randomizer labels, pull refresh, download history, Auto-sync on Get
- Tailscale, tab swipe, Mix drag
- Sync all debug, Auto-sync resume, phone theme switching

Android only:

- On-device yt-dlp
- MediaStore library watch
- `dataSync` foreground-service hold

## Install

- Android: GitHub Actions Mobile build artifact `PK-Tunez-Android-test`, or the APK on the GitHub Release after tag `v1.2.0-beta.13`.
- iPhone: GitHub Actions Mobile build artifact `PK-Tunez-iOS-unsigned`. Sign with Sideloadly. See `mobile/docs/install-on-iphone.md`.
- Desktop: Windows installer and macOS dmgs from the Release workflow after tag `v1.2.0-beta.13`.

The GitHub Release workflow publishes Windows, macOS, and Android assets. It does not publish the iPhone IPA. The IPA stays a Mobile build artifact.
