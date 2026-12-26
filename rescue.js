// 번진 QR 되살리기. 카메라가 점을 뭉개면 일반 QR 엔진은 자리만 찾고 내용은 못 읽습니다.
// 칸 위치를 맞춘 뒤 "어떤 점들이 번지면 이 그림이 되는가"를 거꾸로 풀어 깨끗한 QR을 만듭니다.
// 결과는 QR 자체의 오류 검사(리드-솔로몬)를 통과해야만 쓰이므로 틀린 번호가 나오지 않습니다.
function rescueQR(img, pos, N) {
  if (N < 25 || N > 41 || N % 4 !== 1) return [];
  const {width: W, height: H, data} = img, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const px = (x, y) => { // 밝기, 이중선형 보간
    x = clamp(x - .5, 0, W - 1.001); y = clamp(y - .5, 0, H - 1.001); const i = x | 0, j = y | 0, a = x - i, b = y - j, g = (u, v) => { const k = (v * W + u) * 4; return data[k] * .3 + data[k + 1] * .59 + data[k + 2] * .11; };
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
  };
  // 언제나 모양이 같은 칸 (-1은 내용 칸)
  const fixed = new Int8Array(N * N).fill(-1), put = (r, c, v) => { if (r >= 0 && c >= 0 && r < N && c < N) fixed[r * N + c] = v; };
  for (let i = 8; i < N - 8; i++) { put(6, i, (i + 1) % 2); put(i, 6, (i + 1) % 2); }
  for (const [r, c] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const d = Math.max(Math.abs(x - 3), Math.abs(y - 3)); put(r + y, c + x, +(d === 3 || d < 2)); }
  for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) put(N - 7 + y, N - 7 + x, +(Math.max(Math.abs(x), Math.abs(y)) !== 1));
  put(N - 8, 8, 1);
  // 네 점으로 원근 변환
  const homo = (s, d) => {
    const A = []; s.forEach(([x, y], i) => { const [u, v] = d[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
    for (let i = 0; i < 8; i++) { let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-9) return null;
      for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c]; } }
    const h = A.map((r, i) => r[8] / r[i]); return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
  };
  const src = [[3.5, 3.5], [N - 3.5, 3.5], [3.5, N - 3.5], [N - 6.5, N - 6.5]], known = [], val = (r, c) => r < 0 || c < 0 || r >= N || c >= N ? 0 : fixed[r * N + c];
  for (let r = -1; r <= N; r++) for (let c = -1; c <= N; c++) { let v = 0, all = true; for (let y = -1; y < 2 && all; y++) for (let x = -1; x < 2; x++) { const t = val(r + y, c + x); if (t < 0) { all = false; break; } v += t * (y ? .22 : .56) * (x ? .22 : .56); } if (all) known.push([c + .5, r + .5, v]); }
  const fit = q => { const f = homo(src, q); if (!f) return -1; let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (const [x, y, v] of known) { const p = f(x, y), g = -px(p[0], p[1]); n++; a += g; b += v; aa += g * g; bb += v * v; ab += g * v; } return (n * ab - a * b) / Math.sqrt((n * aa - a * a) * (n * bb - b * b) + 1e-9); };
  const c0 = homo([[0, 0], [N, 0], [N, N], [0, N]], [pos.topLeft, pos.topRight, pos.bottomRight, pos.bottomLeft].map(p => [p.x, p.y])); if (!c0) return [];
  let q = src.map(([x, y]) => c0(x, y)), best = fit(q); const unit = Math.hypot(pos.topRight.x - pos.topLeft.x, pos.topRight.y - pos.topLeft.y) / N;
  for (let step = 1.2; step > .08; step /= 1.7) for (let again = 0, moved = true; moved && again < 6; again++) { moved = false; for (let i = 0; i < 4; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = q.map(p => [...p]); t[i][0] += dx * step * unit; t[i][1] += dy * step * unit; const s = fit(t); if (s > best) { best = s; q = t; moved = true; } } }
  if (best < .45) return [];
  // 똑바로 편 그림. 한 칸을 K x K 점으로, 둘레에 P칸 여백
  const f = homo(src, q), K = 5, P = 2, S = (N + 2 * P) * K, T = new Float32Array(S * S), Q = N + 2 * P;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const p = f((x + .5) / K - P, (y + .5) / K - P); T[y * S + x] = px(p[0], p[1]); }
  // 그림자를 없애려고 둘레의 가장 밝은 값으로 나눕니다
  const top = new Float32Array(Q * Q), lit = new Float32Array(Q * Q), near = (r, fn) => { for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) fn(y * Q + x, y, x, Math.max(0, y - r), Math.min(Q - 1, y + r), Math.max(0, x - r), Math.min(Q - 1, x + r)); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y / K | 0) * Q + (x / K | 0); top[k] = Math.max(top[k], T[y * S + x]); }
  const wide = new Float32Array(Q * Q); near(2, (k, y, x, a, b, c, d) => { let m = 1; for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) m = Math.max(m, top[i * Q + j]); wide[k] = m; });
  near(3, (k, y, x, a, b, c, d) => { let m = 0; for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) m += wide[i * Q + j]; lit[k] = m / ((b - a + 1) * (d - c + 1)); });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) T[y * S + x] = 1 - T[y * S + x] / lit[(y / K | 0) * Q + (x / K | 0)];
  const C = new Float32Array(N * N); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let m = 0; for (let y = 1; y < K - 1; y++) for (let x = 1; x < K - 1; x++) m += T[((r + P) * K + y) * S + (c + P) * K + x]; C[r * N + c] = m / (K - 2) ** 2; }
  // 형식 정보(오류 정정 등급과 무늬)를 32가지 중에서 가장 잘 맞는 것으로
  const A = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]], B = []; for (let i = 0; i < 7; i++) B.push([N - 1 - i, 8]); for (let i = 0; i < 8; i++) B.push([8, N - 8 + i]);
  const at = [...A, ...B].map(([r, c]) => r * N + c), mid = at.map(k => C[k]).sort((a, b) => a - b)[15];
  const code = d => { let r = d << 10; for (let i = 14; i > 9; i--) if (r >> i & 1) r ^= 0x537 << (i - 10); return (d << 10 | r) ^ 0x5412; }, bit = (d, i) => code(d) >> (14 - i % 15) & 1;
  const forms = [...Array(32).keys()].map(d => [at.reduce((s, k, i) => s + (C[k] - mid) * (bit(d, i) * 2 - 1), 0), d]).sort((a, b) => b[0] - a[0]).slice(0, 1).map(x => x[1]);
  const out = [];
  for (const d of forms) for (const sig of [.5, .7, .35, .9, 1.1]) out.push(() => {
    const fx = fixed.slice(); at.forEach((k, i) => { fx[k] = bit(d, i); });
    // 까만 칸이 번진 모양은 가로 x 세로로 나뉘므로 그림 = z + s * H M H' 입니다. 모든 계산을 N x N 크기로 줄여 풉니다
    const Hm = new Float64Array(S * N), sg = sig * K; let g = 0; for (let i = -40; i < 41; i++) g += Math.exp(-(i * i) / (2 * sg * sg));
    for (let n = 0; n < N; n++) for (let i = 0; i < S; i++) { let v = 0; for (let j = (n + P) * K; j < (n + P + 1) * K; j++) if (Math.abs(i - j) < 40) v += Math.exp(-((i - j) ** 2) / (2 * sg * sg)); Hm[i * N + n] = v / g; }
    const G = new Float64Array(N * N), one = new Float64Array(N), TH = new Float64Array(S * N), Y = new Float64Array(N * N);
    for (let a = 0; a < N; a++) { for (let i = 0; i < S; i++) one[a] += Hm[i * N + a]; for (let b = a; b < N; b++) { let v = 0; if (b - a < 9) for (let i = 0; i < S; i++) v += Hm[i * N + a] * Hm[i * N + b]; G[a * N + b] = G[b * N + a] = v; } }
    for (let y = 0; y < S; y++) for (let n = 0; n < N; n++) { let v = 0; const lo = Math.max(0, (n + P - 5) * K), hi = Math.min(S, (n + P + 6) * K); for (let x = lo; x < hi; x++) v += T[y * S + x] * Hm[x * N + n]; TH[y * N + n] = v; }
    for (let r = 0; r < N; r++) for (let n = 0; n < N; n++) { let v = 0; const lo = Math.max(0, (r + P - 5) * K), hi = Math.min(S, (r + P + 6) * K); for (let y = lo; y < hi; y++) v += Hm[y * N + r] * TH[y * N + n]; Y[r * N + n] = v; }
    let sumT = 0; for (const v of T) sumT += v;
    const tmp = new Float64Array(N * N), GMG = X => { const o = new Float64Array(N * N); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let v = 0; for (let k = Math.max(0, c - 5); k < Math.min(N, c + 6); k++) v += X[r * N + k] * G[k * N + c]; tmp[r * N + c] = v; } for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let v = 0; for (let k = Math.max(0, r - 5); k < Math.min(N, r + 6); k++) v += G[r * N + k] * tmp[k * N + c]; o[r * N + c] = v; } return o; };
    let s = 1, z = 0; const gain = (X, A) => { let a = 0, aa = 0, ab = 0; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const k = r * N + c; a += X[k] * one[r] * one[c]; aa += X[k] * A[k]; ab += X[k] * Y[k]; } const n = S * S; s = (n * ab - a * sumT) / (n * aa - a * a || 1); z = (sumT - s * a) / n; };
    let X = new Float64Array(N * N), V, mean = 0; C.forEach(v => { mean += v / (N * N); }); for (let k = 0; k < N * N; k++) X[k] = fx[k] >= 0 ? fx[k] : +(C[k] > mean); V = X.slice();
    let top1 = 0; for (let a = 0; a < N; a++) { let v = 0; for (let b = 0; b < N; b++) v += Math.abs(G[a * N + b]); top1 = Math.max(top1, v); } const L2 = top1 * top1; let t = 1;
    for (let it = 0; it < 160; it++) { // 0과 1 사이의 값으로 먼저 풀고
      const A = GMG(V); if (it % 20 === 0) { gain(V, A); if (!(s > 0)) return null; }
      const W = new Float64Array(N * N), t2 = (1 + Math.sqrt(1 + 4 * t * t)) / 2; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const k = r * N + c; W[k] = fx[k] >= 0 ? fx[k] : clamp(V[k] - (s * A[k] - Y[k] + z * one[r] * one[c]) / (s * L2), 0, 1); }
      for (let k = 0; k < N * N; k++) V[k] = W[k] + (t - 1) / t2 * (W[k] - X[k]); X = W; t = t2;
    }
    const M = new Uint8Array(N * N); for (let k = 0; k < N * N; k++) M[k] = +(X[k] > .5);
    let A = GMG(M); gain(M, A); // 0 또는 1로 정한 뒤, 하나씩 또는 이웃한 둘씩 뒤집어 더 맞는 쪽으로
    const D = new Float64Array(N * N); for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const k = r * N + c; D[k] = s * s * A[k] - s * (Y[k] - z * one[r] * one[c]); }
    const flip = k => { const e = 1 - 2 * M[k], r = k / N | 0, c = k % N; M[k] ^= 1; for (let y = Math.max(0, r - 5); y < Math.min(N, r + 6); y++) for (let x = Math.max(0, c - 5); x < Math.min(N, c + 6); x++) D[y * N + x] += s * s * e * G[y * N + r] * G[x * N + c]; };
    const cost = k => s * s * G[(k / N | 0) * (N + 1)] * G[(k % N) * (N + 1)] + 2 * (1 - 2 * M[k]) * D[k];
    for (let turn = 0, moved = 1; moved && turn < 15; turn++) { moved = 0;
      for (let k = 0; k < N * N; k++) if (fx[k] < 0) { const a = cost(k); if (a < -1e-9) { flip(k); moved++; continue; } const r = k / N | 0, c = k % N;
        for (const [y, x] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const j = (r + y) * N + c + x; if (r + y >= N || c + x < 0 || c + x >= N || fx[j] >= 0) continue; if (a + cost(j) + 2 * s * s * (1 - 2 * M[k]) * (1 - 2 * M[j]) * G[r * N + r + y] * G[c * N + c + x] < -1e-9) { flip(k); flip(j); moved++; break; } } } }
    const U = 4, R = (N + 8) * U, im = new ImageData(R, R); for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) { const r = (y / U | 0) - 4, c = (x / U | 0) - 4, v = r >= 0 && c >= 0 && r < N && c < N && M[r * N + c] ? 0 : 255, i = (y * R + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    return im;
  });
  return out;
}
// 흐린 QR의 자리 찾기. 용지의 QR은 언제나 37칸이므로, 모서리 큰 네모 셋이 직각을 이루는 곳을 찾습니다.
function findQR(img, N = 37) {
  const full = document.createElement('canvas'); full.width = img.width; full.height = img.height; full.getContext('2d').putImageData(img, 0, 0);
  const tpl = []; for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); tpl.push([x, y, d === 3 || d < 2 ? 1 : 0]); }
  const tm = tpl.reduce((s, t) => s + t[2], 0) / 81, tv = Math.sqrt(tpl.reduce((s, t) => s + (t[2] - tm) ** 2, 0)), found = [];
  const c = document.createElement('canvas'), x2 = c.getContext('2d', {willReadFrequently: true});
  for (let size = .95; size > .24; size /= 1.14) { // QR이 화면에서 차지하는 비율
    const side = Math.round(2 * N / size), m = 2, k = img.width / side; c.width = c.height = side; x2.imageSmoothingQuality = 'high'; x2.drawImage(full, 0, 0, side, side);
    const d = x2.getImageData(0, 0, side, side).data, g = new Float32Array(side * side), b = new Float32Array(side * side); for (let i = 0; i < g.length; i++) g[i] = -(d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11);
    for (let y = 0; y < side - 1; y++) for (let x = 0; x < side - 1; x++) { const i = y * side + x; b[i] = (g[i] + g[i + 1] + g[i + side] + g[i + side + 1]) / 4; } // 한 칸 평균
    const off = tpl.map(t => (t[1] * side + t[0]) * m), s = new Float32Array(side * side), r = 4 * m;
    for (let y = r; y < side - r - 1; y++) for (let x = r; x < side - r - 1; x++) { const i = y * side + x; let a = 0, q = 0, e = 0; for (let j = 0; j < 81; j++) { const v = b[i + off[j]]; a += v; q += v * v; e += v * tpl[j][2]; } const sd = Math.sqrt(Math.max(0, q - a * a / 81)); s[i] = sd > 40 ? (e - a * tm) / (sd * tv) : 0; }
    const top = []; for (let y = r; y < side - r - 1; y++) for (let x = r; x < side - r - 1; x++) { const i = y * side + x, v = s[i]; if (v < .42) continue; let peak = true; for (let u = -3; u < 4 && peak; u++) for (let w = -3; w < 4; w++) if (s[i + u * side + w] > v) { peak = false; break; } if (peak) top.push([v, x + 1, y + 1]); }
    top.sort((p, q) => q[0] - p[0]); const T = top.slice(0, 14), arm = (N - 7) * m;
    for (const A of T) for (const B of T) { const ux = B[1] - A[1], uy = B[2] - A[2], l = Math.hypot(ux, uy); if (l < arm * .82 || l > arm * 1.2) continue;
      for (const C of T) { const vx = C[1] - A[1], vy = C[2] - A[2], n = Math.hypot(vx, vy); if (n < arm * .82 || n > arm * 1.2 || Math.abs(l / n - 1) > .2) continue; if ((ux * vy - uy * vx) / (l * n) < .96) continue;
        const px = (a, e) => ({x: (A[1] + ux * (a - 3.5) / (N - 7) + vx * (e - 3.5) / (N - 7)) * k, y: (A[2] + uy * (a - 3.5) / (N - 7) + vy * (e - 3.5) / (N - 7)) * k});
        found.push({score: A[0] + B[0] + C[0], topLeft: px(0, 0), topRight: px(N, 0), bottomRight: px(N, N), bottomLeft: px(0, N)}); } }
  }
  found.sort((a, b) => b.score - a.score); const out = [], gap = (a, b) => Math.hypot(a.topLeft.x - b.topLeft.x, a.topLeft.y - b.topLeft.y) + Math.hypot(a.bottomRight.x - b.bottomRight.x, a.bottomRight.y - b.bottomRight.y);
  for (const f of found) if (!out.some(o => gap(o, f) < img.width * .03)) { out.push(f); if (out.length === 3) break; }
  return out;
}
