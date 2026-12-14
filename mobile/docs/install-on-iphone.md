# Install PK-Tunez on an iPhone

Use this guide for a test install on one iPhone. The file from GitHub has no signature. Sideloadly on the Mac signs it with a free Apple ID. The paid Apple Developer Program is not required.

The signature lasts 7 days. After 7 days the icon can remain, but the app does not open. Install the same file again before the 7 days end. Leave PK-Tunez on the phone. A new install of the same app keeps the songs and the home-server pair. If you delete PK-Tunez, the phone removes the songs and the pair.

You need:

- A Mac
- An iPhone with iOS 15.1 or later
- A USB cable
- A free Apple ID
- The iPhone passcode

The Apple ID stays on the Mac. PK-Tunez does not receive it.

## 1. Install Sideloadly

1. On the Mac, open [https://sideloadly.io](https://sideloadly.io).
2. Download Sideloadly for macOS.
3. Open the disk image.
4. Drag Sideloadly to Applications.
5. Open Sideloadly.
6. If macOS blocks the app, Control-click Sideloadly, then choose Open.

## 2. Prepare the iPhone

1. Connect the iPhone to the Mac with the USB cable.
2. Unlock the iPhone.
3. Tap Trust, then enter the passcode.
4. On iOS 16 or later, open Settings, then Privacy & Security, then Developer Mode.
5. Turn Developer Mode on.
6. Restart the iPhone when it asks, then confirm Developer Mode.
7. If Developer Mode is not in the list yet, continue with Sideloadly. Return to this step when the iPhone asks for it.

Keep the iPhone unlocked until Sideloadly finishes.

## 3. Download the app file

1. Open the Mobile build workflow: [https://github.com/mycelia1/PK-Tunez/actions/workflows/mobile-build.yml](https://github.com/mycelia1/PK-Tunez/actions/workflows/mobile-build.yml).
2. Open a successful run on the branch `mobile/forsyth-shell`.
3. Download the artifact `PK-Tunez-iOS-unsigned`.
4. GitHub saves that artifact as a zip. Unzip it.
5. Use the file `PK-Tunez-iOS-unsigned.ipa`. Do not give the outer zip to Sideloadly.

## 4. Sign and install

1. Open Sideloadly.
2. Confirm the iPhone name appears in Sideloadly.
3. Drag `PK-Tunez-iOS-unsigned.ipa` into Sideloadly.
4. Enter the Apple ID.
5. Click Start.
6. Enter the Apple ID password.
7. If Apple sends a six-digit code, enter that code in Sideloadly. This code is not the iPhone passcode.
8. Wait until Sideloadly says the install is done.
9. Leave the Share extension in the app. Do not remove it.

If Sideloadly rejects the normal password, create an app-specific password:

1. Open [https://appleid.apple.com](https://appleid.apple.com).
2. Open Sign-In and Security, then App-Specific Passwords.
3. Create a password named Sideloadly.
4. Paste that password into Sideloadly, then click Start again.

## 5. Trust the app

1. On the iPhone, open Settings.
2. Open General.
3. Open VPN & Device Management. If that name is absent, open Device Management or Profiles.
4. Tap the Apple ID under Developer App.
5. Tap Trust, then confirm.
6. Open PK-Tunez.

The Mac can disconnect after this step. The app runs until the 7-day signature ends.

## 6. Refresh before the 7 days end

A free Apple ID signature lasts 7 days from the install. On day 8 the app does not open. iOS can say the app is no longer available, or that the developer is not trusted.

Refresh the same install:

1. Connect the iPhone to the Mac.
2. Unlock the iPhone.
3. Open Sideloadly.
4. Select the same `PK-Tunez-iOS-unsigned.ipa`. A newer file from GitHub is also valid.
5. Click Start.
6. Use the same Apple ID.

This starts a new 7 days. Leave PK-Tunez installed. The songs and the pair stay on the phone.

You can refresh on day 6. You do not need to wait for the app to stop.

## 7. If the refresh fails

Use this path only when Sideloadly cannot refresh the installed app.

1. Delete PK-Tunez from the iPhone.
2. Run Sideloadly again with `PK-Tunez-iOS-unsigned.ipa`.
3. Trust the Apple ID again if Settings asks.
4. Pair the phone with the home server again.
5. Download the songs again.

Delete removes the songs and the pair. They are stored inside the app.

A free Apple ID can sign only a few apps at one time. PK-Tunez uses the main app and the Share extension. If Apple reports a limit, remove another sideloaded app, then click Start again.
