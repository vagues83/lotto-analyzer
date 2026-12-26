#!/bin/bash
# 화면에 새 글자가 생겼을 때만 실행: 앱에 쓰인 글자만 골라 font.woff2를 만듭니다.
# 필요: pip install fonttools brotli, npm pack pretendard@1.3.9 로 받은 PretendardVariable.ttf
# 사용: bash font.sh /경로/PretendardVariable.ttf
set -e; cd "$(dirname "$0")"
python3 -c "
s=set(open('index.html',encoding='utf8').read()+open('core.js',encoding='utf8').read())|set(map(chr,range(32,127)))
open('font-chars.txt','w',encoding='utf8').write(''.join(sorted(c for c in s if c>=' ')))"
pyftsubset "$1" --text-file=font-chars.txt --flavor=woff2 --layout-features='kern,tnum,ccmp' --output-file=font.woff2
