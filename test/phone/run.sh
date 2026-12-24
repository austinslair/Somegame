#!/usr/bin/env bash
# Tries the phone's page on an Android emulator: build, run, collect the pictures and what it said
set -uo pipefail
cd "$(dirname "$0")"; O=out; SDK=${ANDROID_HOME:?}; BT=$(ls -d "$SDK"/build-tools/3[3-6]* | sort -V | tail -1); PLAT=$(ls -d "$SDK"/platforms/android-3[2-6] | sort -V | tail -1)/android.jar
if [ "${1:-}" = build ]; then
  set -e; rm -rf $O; mkdir -p $O/c; J=$(ls ../../quest/java/*.java 2>/dev/null | grep -v Main.java || true); javac --release 11 -cp "$PLAT" -d $O/c ./*.java $J
  "$BT/d8" --release --min-api 29 --lib "$PLAT" --output $O $(find $O/c -name '*.class'); "$BT/aapt2" link -o $O/a.apk -I "$PLAT" --manifest AndroidManifest.xml; (cd $O && zip -q a.apk classes.dex); "$BT/zipalign" -f 4 $O/a.apk $O/b.apk
  "$BT/apksigner" sign --ks ../../quest/debug.keystore --ks-pass pass:android --key-pass pass:android --out $O/test.apk $O/b.apk; ls -la $O/test.apk; exit
fi
A=io.github.austinslair.longline.test; mkdir -p pics; adb install -r $O/test.apk; adb logcat -c; adb shell am start -n $A/io.github.austinslair.longline.Test
for i in $(seq 1 100); do adb logcat -d -s longline-test | grep -q " done" && break; sleep 2; done
adb logcat -d -s longline longline-test longline-page AndroidRuntime | tee pics/log.txt; adb pull /sdcard/Android/data/$A/files/. pics/ || true; ls -la pics
