#!/usr/bin/env bash
# "루미" 설치 파일 만들기: ANDROID_BT=빌드도구폴더 ANDROID_JAR=android.jar KEYSTORE=서명키 bash android-lumi/build.sh 결과.apk
# 서명키가 없으면 새로 만든다. 키는 저장소에 넣지 않는다(잃어버리면 기존 앱을 지우고 새로 깔면 된다. 저장된 자료가 없다)
set -euo pipefail; export LC_ALL=C.UTF-8   # 한글 파일 이름
cd "$(dirname "$0")"; OUT=$(realpath -m "${OLDPWD}/${1:-lumi.apk}"); case "${1:-}" in /*) OUT=$1;; esac
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; export KS_PASS=${KS_PASS:-lumi-local}
[ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass:env KS_PASS -alias lumi -keyalg RSA -keysize 2048 -validity 10950 -dname "CN=Lumi"
"$ANDROID_BT/aapt2" compile --dir res -o "$W/res.zip"
"$ANDROID_BT/aapt2" link -I "$ANDROID_JAR" --manifest AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 35 --version-code 2 --version-name 1.1 -o "$W/a.apk" "$W/res.zip"
javac -encoding UTF-8 --release 11 -cp "$ANDROID_JAR" -d "$W/c" $(find src -name '*.java')
"$ANDROID_BT/d8" --release --min-api 26 --lib "$ANDROID_JAR" --output "$W" $(find "$W/c" -name '*.class')
(cd "$W" && zip -q a.apk classes.dex)
"$ANDROID_BT/zipalign" -f 4 "$W/a.apk" "$W/b.apk"
"$ANDROID_BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out "$OUT" "$W/b.apk"; rm -f "$OUT.idsig"
"$ANDROID_BT/apksigner" verify --min-sdk-version 26 "$OUT" && echo "만듦: $OUT"
