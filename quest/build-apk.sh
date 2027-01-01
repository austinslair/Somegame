#!/usr/bin/env bash
# Builds longline.apk with nothing but the Android SDK and NDK: no Gradle. The game is C++; the little Java in java/ runs the phone's web page. Runs on GitHub; see .github/workflows/quest.yml
set -euo pipefail
cd "$(dirname "$0")"; O=build; rm -rf $O; mkdir -p $O/apk/lib/arm64-v8a $O/res/drawable
SDK=${ANDROID_HOME:?}; NDK=${ANDROID_NDK_LATEST_HOME:-$(ls -d "$SDK"/ndk/* | sort -V | tail -1)}; BT=$(ls -d "$SDK"/build-tools/3[3-6]* | sort -V | tail -1); PLAT=$(ls -d "$SDK"/platforms/android-3[2-6] | sort -V | tail -1)/android.jar
VER=${OPENXR_VERSION:-1.1.49}
curl -fsSL -o $O/loader.aar "https://repo1.maven.org/maven2/org/khronos/openxr/openxr_loader_for_android/$VER/openxr_loader_for_android-$VER.aar"
unzip -q $O/loader.aar -d $O/loader; LIB=$(find $O/loader -path '*arm64-v8a*' -name libopenxr_loader.so | head -1); INC=$(dirname "$(dirname "$(find $O/loader -name openxr.h | head -1)")")
CXX=$(ls "$NDK"/toolchains/llvm/prebuilt/linux-x86_64/bin/aarch64-linux-android29-clang++); GLUE="$NDK/sources/android/native_app_glue"
"${CXX%++}" -O2 -c "$GLUE/android_native_app_glue.c" -o $O/glue.o
# every file by itself, as many at once as there are cores; with ccache only what changed since the last build. The build's number goes only into the files that show it, or nothing would ever be the same twice
CC1=$(command -v ccache || true); mkdir -p $O/o; export CXX GLUE INC O CC1 BUILD_NUMBER="${BUILD_NUMBER:-1}"
one() { local n=""; grep -qw BUILD "$1" && n="-DBUILD=$BUILD_NUMBER"; $CC1 "$CXX" $n -std=c++20 -O3 -ffast-math -fno-exceptions -fno-rtti -fvisibility=hidden -fPIC -Wall -Wno-unused-function -march=armv8.2-a+fp16 -I"$GLUE" -I"$INC" -c "$1" -o "$O/o/$(basename "$1" .cpp).o"; }; export -f one
ls -S src/*.cpp | xargs -P "$(nproc)" -I{} bash -c 'one {}'
"$CXX" -shared -static-libstdc++ -march=armv8.2-a+fp16 $O/o/*.o $O/glue.o "$LIB" -u ANativeActivity_onCreate -Wl,--no-undefined -landroid -llog -lEGL -lGLESv3 -laaudio -o $O/apk/lib/arm64-v8a/liblongline.so
[ -z "$CC1" ] || ccache -s || true
"$NDK"/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-strip $O/apk/lib/arm64-v8a/liblongline.so
cp "$LIB" $O/apk/lib/arm64-v8a/; cp icon.png $O/res/drawable/icon.png; mkdir -p $O/apk/assets; [ -d data ] && cp -r data/. $O/apk/assets/; cp model/gannet.bin model/stars.bin model/walls.bin model/things.bin model/city.bin model/queens.bin model/ads.bin model/shops.bin model/rooms.bin model/home.bin model/homelight.bin model/cars.bin model/carskin.bin model/park.bin $O/apk/assets/
"$BT/aapt2" compile --dir $O/res -o $O/res.zip
"$BT/aapt2" link -o $O/base.apk -I "$PLAT" --manifest AndroidManifest.xml --version-code "${BUILD_NUMBER:-1}" --version-name "0.${BUILD_NUMBER:-1}" $O/res.zip
mkdir -p $O/classes; javac --release 11 -cp "$PLAT" -d $O/classes java/*.java; "$BT/d8" --release --min-api 29 --lib "$PLAT" --output $O/apk $(find $O/classes -name '*.class')
(cd $O/apk && zip -q -r ../base.apk classes.dex lib assets)
"$BT/zipalign" -f 4 $O/base.apk $O/aligned.apk
"$BT/apksigner" sign --ks debug.keystore --ks-pass pass:android --key-pass pass:android --out $O/longline.apk $O/aligned.apk
"$BT/apksigner" verify --print-certs $O/longline.apk | head -2; ls -la $O/longline.apk
