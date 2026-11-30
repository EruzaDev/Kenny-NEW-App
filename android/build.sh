#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
if [[ -z "$sdk" ]]; then
    echo "Set ANDROID_HOME to the Android SDK directory." >&2
    exit 1
fi

tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
output="$PWD/build/android"
mkdir -p "$output"
temp=$(mktemp -d "$output/.build.XXXXXX")
trap 'rm -rf -- "$temp"' EXIT
mkdir -p "$temp/classes" "$temp/dex"

npm run build
compiler=(javac --release 8)
if [[ -n "${ANDROID_ECJ_JAR:-}" ]]; then
    compiler=(java -jar "$ANDROID_ECJ_JAR" -8)
fi
"${compiler[@]}" -classpath "$platform" -d "$temp/classes" \
    android/src/com/kennynav/app/MainActivity.java
"$tools/d8" --min-api 26 --lib "$platform" --output "$temp/dex" \
    "$temp"/classes/com/kennynav/app/*.class
"$tools/aapt2" link --debug-mode --manifest android/AndroidManifest.xml -I "$platform" \
    -A dist -o "$temp/unsigned.apk"
zip -q -j "$temp/unsigned.apk" "$temp/dex/classes.dex"
"$tools/zipalign" -f 4 "$temp/unsigned.apk" "$temp/aligned.apk"

keystore="$output/debug.keystore"
if [[ ! -f "$keystore" ]]; then
    keytool -genkeypair -keystore "$keystore" -storepass android -keypass android \
        -alias androiddebugkey -dname 'CN=Android Debug,O=Android,C=US' \
        -keyalg RSA -keysize 2048 -validity 10000
fi

"$tools/apksigner" sign --ks "$keystore" --ks-key-alias androiddebugkey \
    --ks-pass pass:android --key-pass pass:android \
    --out "$temp/kenny-nav-debug.apk" "$temp/aligned.apk"
"$tools/apksigner" verify "$temp/kenny-nav-debug.apk"
mv "$temp/kenny-nav-debug.apk" "$output/kenny-nav-debug.apk"
echo "$output/kenny-nav-debug.apk"
