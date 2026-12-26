// node bundle.js : index.html + core.js + data.js + font.woff2 -> app.html (앱이 받아 가는 파일 하나)
const fs = require('fs'), r = (f, e = 'utf8') => fs.readFileSync(__dirname + '/' + f, e);
let h = r('index.html');
const have = new Set(r('font-chars.txt')), miss = [...new Set(h + r('core.js'))].filter(c => c >= ' ' && !have.has(c));
if (miss.length) throw Error('font.sh를 먼저 실행하세요. 글꼴에 없는 글자: ' + miss.join(''));
const put = (t, v) => { if (h.split(t).length !== 2) throw Error(t); h = h.replace(t, () => v); };
put('/*FONT*/', `@font-face{font-family:App;font-weight:45 920;src:url(data:font/woff2;base64,${r('font.woff2', 'base64')}) format("woff2")}`);
for (const f of ['core.js', 'data.js', 'jsqr.min.js', 'zxing.js', 'rescue.js']) put(`<script src="${f}"></script>`, '<script>\n' + r(f) + '</script>');
// 새 버전 안내용 작은 파일. apk: 설치 파일 버전, need: 꼭 새로 설치해야 하는 최소 버전
const ver = +h.match(/name="app-version" content="(\d+)"/)[1], apk = +r('android/AndroidManifest.xml').match(/versionCode="(\d+)"/)[1];
fs.writeFileSync(__dirname + '/version.json', JSON.stringify({version: ver, apk, need: 7}) + '\n');
fs.writeFileSync(__dirname + '/app.html', h.trimEnd() + '\n');
