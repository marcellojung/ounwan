// 목소리 높이는 그대로 두고 빠르기만 바꾼다(WSOLA). 짧은 조각을 앞 조각과 가장 잘 이어지는 자리에서 잘라 겹쳐 붙인다.
export function stretch(x, rate, sr) {
  const h = Math.round(sr * 0.015), n = h * 2, seek = Math.round(sr * 0.008), end = x.length - n; if (rate === 1 || end < n) return x;
  const out = new Float32Array(Math.floor(x.length / rate)), win = Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  let at = 0;
  for (let o = 0; o < out.length; o += h) {
    if (o) {
      const ref = Math.min(at + h, end), mid = Math.min(Math.round(o * rate), end); let top = -Infinity;
      for (let a = Math.max(0, mid - seek), last = Math.min(end, mid + seek), pick = mid; ; a += 3) {
        if (a > last) { at = pick; break; }
        let dot = 0, pow = 1e-9; for (let i = 0; i < n; i += 4) { dot += x[ref + i] * x[a + i]; pow += x[a + i] * x[a + i]; }
        const s = dot / Math.sqrt(pow); if (s > top) { top = s; pick = a; }
      }
    }
    for (let i = 0; i < n && o + i < out.length; i++) out[o + i] += win[i] * x[at + i];
  }
  return out;
}
