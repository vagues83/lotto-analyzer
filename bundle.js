// node bundle.js : index.html + core.js + data.js + font.woff2 -> app.html (앱이 받아 가는 파일 하나)
const fs = require('fs'), r = (f, e = 'utf8') => fs.readFileSync(__dirname + '/' + f, e);
let h = r('index.html');
const have = new Set(r('font-chars.txt')), miss = [...new Set(h + r('core.js'))].filter(c => c >= ' ' && !have.has(c));
if (miss.length) throw Error('font.sh를 먼저 실행하세요. 글꼴에 없는 글자: ' + miss.join(''));
const put = (t, v) => { if (h.split(t).length !== 2) throw Error(t); h = h.replace(t, () => v); };
put('/*FONT*/', `@font-face{font-family:App;font-weight:45 920;src:url(data:font/woff2;base64,${r('font.woff2', 'base64')}) format("woff2")}`);
for (const f of ['core.js', 'data.js']) put(`<script src="${f}"></script>`, '<script>\n' + r(f) + '</script>');
fs.writeFileSync(__dirname + '/app.html', h.trimEnd() + '\n');
