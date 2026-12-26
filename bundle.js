// node bundle.js : index.html + core.js + data.js -> app.html (앱이 받아 가는 파일 하나)
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
let h = r('index.html');
for (const f of ['core.js', 'data.js']) { const t = `<script src="${f}"></script>`; if (h.split(t).length !== 2) throw Error(f); h = h.replace(t, () => '<script>\n' + r(f) + '</script>'); }
fs.writeFileSync(__dirname + '/app.html', h.trimEnd() + '\n');
