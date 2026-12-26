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
  const src = [[3.5, 3.5], [N - 3.5, 3.5], [3.5, N - 3.5], [N - 6.5, N - 6.5]], known = []; fixed.forEach((v, i) => { if (v >= 0) known.push([i % N + .5, (i / N | 0) + .5, v]); });
  const fit = q => { const f = homo(src, q); if (!f) return -1; let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (const [x, y, v] of known) { const p = f(x, y), g = -px(p[0], p[1]); n++; a += g; b += v; aa += g * g; bb += v * v; ab += g * v; } return (n * ab - a * b) / Math.sqrt((n * aa - a * a) * (n * bb - b * b) + 1e-9); };
  const c0 = homo([[0, 0], [N, 0], [N, N], [0, N]], [pos.topLeft, pos.topRight, pos.bottomRight, pos.bottomLeft].map(p => [p.x, p.y])); if (!c0) return [];
  let q = src.map(([x, y]) => c0(x, y)), best = fit(q); const unit = Math.hypot(pos.topRight.x - pos.topLeft.x, pos.topRight.y - pos.topLeft.y) / N;
  for (let step = 1.2; step > .08; step /= 1.7) for (let again = 0, moved = true; moved && again < 6; again++) { moved = false; for (let i = 0; i < 4; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = q.map(p => [...p]); t[i][0] += dx * step * unit; t[i][1] += dy * step * unit; const s = fit(t); if (s > best) { best = s; q = t; moved = true; } } }
  if (best < .4) return [];
  // 똑바로 편 그림. 한 칸을 K x K 점으로, 둘레에 P칸 여백
  const f = homo(src, q), K = 5, P = 2, w = 3, S = (N + 2 * P) * K, sz = (2 * w + 1) * K, F = S + 2 * w * K, T = new Float32Array(S * S), Q = N + 2 * P;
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
  const forms = [...Array(32).keys()].map(d => [at.reduce((s, k, i) => s + (C[k] - mid) * (bit(d, i) * 2 - 1), 0), d]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1]);
  const out = [];
  for (const d of forms) for (const sig of [.5, .35, .7]) out.push(() => {
    const fx = fixed.slice(); at.forEach((k, i) => { fx[k] = bit(d, i); });
    const M = new Uint8Array(N * N); let mean = 0; C.forEach(v => { mean += v / (N * N); }); for (let k = 0; k < N * N; k++) M[k] = fx[k] >= 0 ? fx[k] : +(C[k] > mean);
    // 까만 칸 하나가 번진 모양 h(x)h(y)
    const h = new Float32Array(sz); let sum = 0; for (let i = 0; i < sz; i++) for (let j = w * K; j < (w + 1) * K; j++) h[i] += Math.exp(-((i - j) ** 2) / (2 * (sig * K) ** 2)); let g = 0; for (let i = -40; i < 41; i++) g += Math.exp(-(i * i) / (2 * (sig * K) ** 2)); for (let i = 0; i < sz; i++) { h[i] /= g; sum += h[i] * h[i]; }
    const E = sum * sum, D = new Float32Array(F * F), add = (r, c, v) => { for (let y = 0; y < sz; y++) { const o = ((r + P) * K + y) * F + (c + P) * K, a = v * h[y]; for (let x = 0; x < sz; x++) D[o + x] += a * h[x]; } };
    for (let turn = 0; turn < 12; turn++) {
      D.fill(0); for (let k = 0; k < N * N; k++) if (M[k]) add(k / N | 0, k % N, 1);
      let n = S * S, a = 0, b = 0, aa = 0, ab = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = D[(y + w * K) * F + x + w * K], t = T[y * S + x]; a += r; b += t; aa += r * r; ab += r * t; }
      const s = (n * ab - a * b) / (n * aa - a * a || 1), z = (b - s * a) / n; if (!(s > 0)) return null;
      for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const u = y - w * K, v = x - w * K; D[y * F + x] = (u >= 0 && v >= 0 && u < S && v < S ? T[u * S + v] : z) - z - s * D[y * F + x]; }
      let moved = 0;
      for (let k = 0; k < N * N; k++) if (fx[k] < 0) {
        const r = k / N | 0, c = k % N, e = 1 - 2 * M[k]; let g1 = 0; for (let y = 0; y < sz; y++) { const o = ((r + P) * K + y) * F + (c + P) * K; let l = 0; for (let x = 0; x < sz; x++) l += D[o + x] * h[x]; g1 += l * h[y]; }
        if (s * s * E - 2 * s * e * g1 < 0) { M[k] ^= 1; add(r, c, -s * e); moved++; }
      }
      if (!moved) break;
    }
    const U = 4, G = (N + 8) * U, im = new ImageData(G, G); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const r = (y / U | 0) - 4, c = (x / U | 0) - 4, v = r >= 0 && c >= 0 && r < N && c < N && M[r * N + c] ? 0 : 255, i = (y * G + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    return im;
  });
  return out;
}
