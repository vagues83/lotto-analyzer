#!/bin/bash
# 필요: apt-get install aapt apksigner zipalign dalvik-exchange libandroid-23-java, python3 Pillow
# 사용: KEY=서명키.jks PASS=비밀번호 bash build.sh  ->  ../lotto-analyzer.apk
set -e
cd "$(dirname "$0")"
J=/usr/lib/android-sdk/platforms/android-23/android.jar
node ../bundle.js; rm -rf out; mkdir -p out/c out/assets; cp ../app.html out/assets/
python3 - <<'P'
from PIL import Image, ImageDraw
im=Image.new('RGBA',(768,768),(0,0,0,0));d=ImageDraw.Draw(im)
d.rounded_rectangle((32,32,736,736),160,fill='#1f4fd8')
for x,y,r,c in((250,270,130,'#fbc400'),(525,300,130,'#ff8080'),(385,520,140,'#b0d840')): d.ellipse((x-r,y-r,x+r,y+r),fill=c); d.ellipse((x-r*.6,y-r*.6,x+r*.6,y+r*.6),fill='#ffffff')
im.resize((192,192),Image.LANCZOS).save('res/mipmap-xxxhdpi/icon.png')
P
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "$J" -d out/c src/kr/lotto/numbers/*.java
dalvik-exchange --dex --min-sdk-version=24 --output=out/classes.dex out/c
aapt package -f -M AndroidManifest.xml -S res -A out/assets -I "$J" -0 arsc -F out/a.apk
(cd out && aapt add a.apk classes.dex)
zipalign -f -p 4 out/a.apk out/b.apk
apksigner sign --ks "$KEY" --ks-pass env:PASS --v4-signing-enabled false --out ../lotto-analyzer.apk out/b.apk
apksigner verify -v --min-sdk-version 24 ../lotto-analyzer.apk; zipalign -c 4 ../lotto-analyzer.apk && echo aligned
