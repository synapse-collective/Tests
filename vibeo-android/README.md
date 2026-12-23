# Vibeo for Android

A small Android app that packs the web app from `../vibeo` and connects it to the phone: back button, landscape full screen, picture in picture, the share menu and the video picker. It asks for no permissions and works offline.

Needs JDK 17 or newer, Gradle 8.13 or newer and the Android SDK (platform 35).

    gradle assembleRelease

The APK lands in `app/build/outputs/apk/release/`. To sign it with your own key, add `keystore.properties` here with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. An update only installs over an earlier version signed with the same key. Raise `versionCode` in `app/build.gradle` for each update.
