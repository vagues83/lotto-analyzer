// 분석 로직 (화면과 분리: 브라우저와 Node에서 같이 씁니다)
const Lotto = (() => {
  const ALL = Array.from({length: 45}, (_, i) => i + 1);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const zone = n => Math.min(Math.floor((n - 1) / 10), 4);
  const EDGES = [80, 100, 120, 140, 160, 180, 200], SIX = ['0개', '1개', '2개', '3개', '4개', '5개', '6개'];
  // 패턴 정의: f(정렬된 6개) -> 칸 번호
  const PATTERNS = [
    {id: 'odd', name: '홀수 개수', labels: SIX, f: s => s.filter(n => n % 2).length},
    {id: 'high', name: '높은 번호(23~45) 개수', labels: SIX, f: s => s.filter(n => n > 22).length},
    {id: 'sum', name: '번호 합계', labels: ['79 이하', '80~99', '100~119', '120~139', '140~159', '160~179', '180~199', '200 이상'],
      f: s => { const t = sum(s); let i = 0; while (i < EDGES.length && t >= EDGES[i]) i++; return i; }},
    {id: 'run', name: '이웃한 번호 쌍', labels: ['없음', '1쌍', '2쌍', '3쌍 이상'],
      f: s => { let k = 0; for (let i = 1; i < 6; i++) if (s[i] - s[i - 1] === 1) k++; return Math.min(k, 3); }},
    {id: 'zone', name: '번호대 종류', labels: ['1종', '2종', '3종', '4종', '5종'], f: s => new Set(s.map(zone)).size - 1},
    {id: 'ac', name: 'AC값(번호 간격의 다양함)', labels: ['0~4', '5', '6', '7', '8', '9', '10'],
      f: s => { const d = new Set(); for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) d.add(s[i] - s[j]); return Math.max(d.size - 5, 4) - 4; }},
  ];
  const counts = rows => { const c = Array(46).fill(0); for (const r of rows) for (const n of r) c[n]++; return c; };
  // 많이 나온 순 15 / 중간 15 / 적게 나온 15. 횟수가 같으면 최근에 나온 번호가 앞.
  function groups(rows) {
    const c = counts(rows), last = Array(46).fill(-1);
    rows.forEach((r, i) => r.forEach(n => { last[n] = i; }));
    const g = Array(46).fill(0);
    [...ALL].sort((a, b) => c[b] - c[a] || last[b] - last[a] || a - b).forEach((n, i) => { g[n] = Math.floor(i / 15); });
    return {c, g};
  }
  const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
  function draw(mode, g, fixed, banned, rnd) {
    const s = [...fixed], k = [0, 0, 0];
    s.forEach(n => k[g[n]]++);
    while (s.length < 6) {
      let pool = ALL.filter(n => !s.includes(n) && !banned.includes(n)), want = null;
      if (mode === 'mix') {
        const open = [0, 1, 2].filter(i => pool.some(n => g[n] === i)), low = Math.min(...open.map(i => k[i]));
        want = pick(open.filter(i => k[i] === low), rnd);
      }
      if (want !== null && pool.some(n => g[n] === want)) pool = pool.filter(n => g[n] === want);
      if (!pool.length) return null;
      const n = pick(pool, rnd); s.push(n); k[g[n]]++;
    }
    return s.sort((a, b) => a - b);
  }
  const RULES = {
    sum: s => sum(s) >= 100 && sum(s) <= 180,
    odd: s => { const k = s.filter(n => n % 2).length; return k >= 2 && k <= 4; },
    zone: s => new Set(s.map(zone)).size >= 3,
    run: s => PATTERNS[3].f(s) <= 1,
  };
  // 두 조합이 k개 겹칠 때, 814만 가지 중 둘 다 5등 이상이 되는 경우의 수. 작을수록 당첨 기회가 넓게 퍼집니다.
  const BOTH = [400, 3700, 13900, 31470, 60486, 109770, 1e9];
  const common = (a, b) => { let k = 0; for (const n of a) if (b.includes(n)) k++; return k; };
  // 번호를 하나씩 바꿔 보며 조합끼리 겹침을 줄입니다. 고정·제외 번호와 조건은 지킵니다.
  function widen(list, fixed, banned, ok, rnd, others = []) {
    const out = list.map(s => [...s]), free = ALL.filter(n => !banned.includes(n) && !fixed.includes(n));
    if (out.length + others.length < 2 || fixed.length > 5) return out;
    const cost = (s, i) => { let t = 0; for (let j = 0; j < out.length; j++) if (j !== i) t += BOTH[common(s, out[j])]; for (const o of others) t += BOTH[common(s, o)]; return t; };
    for (let t = 0, n = others.length ? 30000 : 12000; t < n; t++) {
      const i = Math.floor(rnd() * out.length), s = out[i], a = pick(s, rnd), b = pick(free, rnd);
      if (fixed.includes(a) || s.includes(b)) continue;
      const x = s.map(n => n === a ? b : n).sort((p, q) => p - q);
      if (cost(x, i) <= cost(s, i) && ok(x)) out[i] = x;
    }
    return out;
  }
  // 5등(3개 일치) 이상이 하나라도 나올 확률. 814만 가지 추첨 결과를 모두 셉니다.
  const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return Math.round(r); }, WAYS = Array.from({length: 46}, (_, n) => [0, 1, 2, 3].map(k => C(n, k)));
  function chance(list) {
    // 조합마다 한 비트씩. 32개가 넘어도 되게 여러 칸에 나눠 담습니다
    const W = Math.ceil(list.length / 32) || 1, m = Array.from({length: 46}, () => new Int32Array(W)); list.forEach((s, i) => s.forEach(n => { m[n][i >> 5] |= 1 << (i & 31); }));
    const A = Array.from({length: 7}, () => new Int32Array(W)), B = Array.from({length: 7}, () => new Int32Array(W));
    // a, b: 지금까지 1개, 2개 맞은 조합들. 3개째가 맞으면 남은 자리는 아무 번호나 됩니다
    const go = (from, left, d) => {
      const a = A[d], b = B[d]; let t = 0;
      if (left === 1) { for (let n = from; n < 46; n++) { const x = m[n]; for (let w = 0; w < W; w++) if (b[w] & x[w]) { t++; break; } } return t; }
      const a2 = A[d + 1], b2 = B[d + 1];
      for (let n = from; n <= 46 - left; n++) { const x = m[n]; let c = 0; for (let w = 0; w < W; w++) { c |= b[w] & x[w]; a2[w] = a[w] | x[w]; b2[w] = b[w] | (a[w] & x[w]); } t += c ? WAYS[45 - n][left - 1] : go(n + 1, left - 1, d + 1); }
      return t;
    };
    return go(1, 6, 0) / 8145060;
  }
  // 같이 당첨되는 사람이 적은 조합: 합계 160 이상이고, 용지(한 줄에 7칸)에서 줄이나 묶음 모양이 되지 않는 번호
  const solo = s => sum(s) >= 160 && ![0, 1].some(k => { const c = {}; return s.some(n => (c[k ? (n - 1) % 7 : Math.floor((n - 1) / 7)] = (c[k ? (n - 1) % 7 : Math.floor((n - 1) / 7)] || 0) + 1) > 3); }) && !s.some((n, i) => i > 1 && n - s[i - 2] === 2);
  function generate({mode, g, fixed = [], banned = [], rules = [], past = new Set(), games = 5, rnd = Math.random, others = []}) {
    // 덜 나누기 방식에서는 합계 조건(100~180) 대신 합계 160 이상을 씁니다
    const out = [], ok = mode === 'solo' ? s => solo(s) && rules.every(r => r === 'sum' || RULES[r](s)) : s => rules.every(r => RULES[r](s));
    // 조합끼리 겹치는 개수 제한을 단계적으로 풀면서 찾습니다
    for (let lap = 1; lap <= 5 && out.length < games; lap++)
      for (let t = 0; t < 4000 && out.length < games; t++) {
        const s = draw(mode, g, fixed, banned, rnd);
        if (!s) return out;
        if (!ok(s) || past.has(s.join())) continue;
        if (out.some(o => o.filter(n => s.includes(n) && !fixed.includes(n)).length > lap || o.join() === s.join()) || others.some(o => o.join() === s.join())) continue;
        out.push(s);
      }
    if (mode === 'wide' || mode === 'solo') return widen(out, fixed, banned, s => ok(s) && !past.has(s.join()), rnd, others);
    return out;
  }
  // 직전 n회 순위로 나눈 세 묶음이 다음 회차 번호를 평균 몇 개 맞혔나 (우연이면 2.00개)
  function backtest(rows, n) {
    const t = [0, 0, 0]; let m = 0;
    for (let i = 52; i < rows.length; i++, m++) { const {g} = groups(rows.slice(i - n, i)); rows[i].forEach(x => t[g[x]]++); }
    return {m, avg: t.map(x => x / m), margin: 1.96 * Math.sqrt(6 / 3 * 2 / 3 * 39 / 44 / m)};
  }
  function rank(s, nums, bonus) {
    const k = s.filter(n => nums.includes(n)).length;
    return k === 6 ? 1 : k === 5 ? (s.includes(bonus) ? 2 : 3) : k === 4 ? 4 : k === 3 ? 5 : 0;
  }
  function pairs(rows) {
    const m = new Map();
    for (const r of rows) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const k = r[i] * 100 + r[j]; m.set(k, (m.get(k) || 0) + 1); }
    return [...m].map(([k, v]) => [Math.floor(k / 100), k % 100, v]).sort((a, b) => b[2] - a[2] || a[0] - b[0] || a[1] - b[1]);
  }
  return {ALL, PATTERNS, RULES, sum, zone, counts, groups, generate, solo, chance, backtest, rank, pairs};
})();
if (typeof module !== 'undefined') module.exports = Lotto;
