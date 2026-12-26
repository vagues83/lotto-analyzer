// node build.js all.json : 당첨번호 자료로 data.js를 다시 만들 때만 사용
const fs = require('fs'), L = require('./core.js');
const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).sort((a, b) => a.draw_no - b.draw_no);
d.forEach((x, i) => {
  const a = [...x.numbers, x.bonus_no];
  if (x.draw_no !== i + 1 || a.length !== 7 || new Set(a).size !== 7 || a.some(n => !Number.isInteger(n) || n < 1 || n > 45)) throw Error('자료 오류 ' + (i + 1));
});
const rows = d.map(x => { const v = x.divisions?.[0] || {}, w = x.winners_combination || {};
  return [...[...x.numbers].sort((a, b) => a - b), x.bonus_no, v.winners ?? -1, v.prize ?? 0, w.auto || 0, w.semi_auto || 0, w.manual || 0, ...[1, 2, 3, 4].flatMap(k => [x.divisions?.[k]?.winners || 0, x.divisions?.[k]?.prize || 0])].map(Number).join(); });
const T = L.PATTERNS.map(p => p.labels.map(() => 0)); let N = 0;
for (let a = 1; a < 41; a++) for (let b = a + 1; b < 42; b++) for (let c = b + 1; c < 43; c++) for (let e = c + 1; e < 44; e++) for (let f = e + 1; f < 45; f++) for (let g = f + 1; g < 46; g++) {
  const s = [a, b, c, e, f, g]; N++; L.PATTERNS.forEach((p, i) => T[i][p.f(s)]++); }
fs.writeFileSync(__dirname + '/data.js', '// 번호 6개, 보너스, 1등 수, 1등 당첨금, 자동, 반자동, 수동, 2~5등의 인원과 1인당 당첨금 (1회부터 한 줄씩)\nconst DRAWS = `\n' + rows.join('\n') + '\n`;\n// 전체 조합에서 각 패턴이 차지하는 비율\nconst THEORY = ' + JSON.stringify(T.map(t => t.map(x => +(x / N).toFixed(6)))) + ';\n');
console.log(N, rows.length, rows.at(-1));
