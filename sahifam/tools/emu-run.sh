#!/bin/bash
# Emulyatorda Sahifam: o'rnatish, ochish, kitoblarni sinash, ekran rasmlari
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n uz.sahifam.app/.MainActivity
S=""
for i in $(seq 1 40); do
  sleep 5
  S=$(adb shell cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | head -1)
  [ -n "$S" ] && break
done
sleep 6
adb forward tcp:9222 localabstract:$S
mkdir -p ekran
node tools/emu-test.cjs 2>&1 | tee emu.log
