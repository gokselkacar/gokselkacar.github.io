// A standard option formula (Black-Scholes, call). One contract = 100 shares, strike $100, 4% interest, no dividends, no fees.
// Fictional stock. Every amount is a model estimate.
export const PAID = 205, STRIKE = 100, RATE = 0.04, TERM = 57;
export const IV0 = 10.6233, IV1 = 6;          // expected moves in percent a year; 10.6233 is shown as 10.62
export const S0 = 100, S1 = 101;
const E1 = [3.209377589138469472562e3, 3.774852376853020208137e2, 1.138641541510501556495e2, 3.161123743870565596947, 1.857777061846031526730e-1],
  E2 = [2.844236833439170622273e3, 1.282616526077372275645e3, 2.440246379344441733056e2, 2.360129095234412093499e1, 1];
function erf(x) {                              // series near 0, continued fraction outside: both good to more than ten digits here
  const a = Math.abs(x);
  if (a < 0.5) { const z = x * x; let p = E1[4], q = 1; for (let i = 0; i < 4; i++) { p = p * z + E1[3 - i]; q = q * z + E2[3 - i]; } return x * p / q; }
  if (a < 2.6) { let t = x, s = x; for (let n = 1; n < 60; n++) { t *= -x * x / n; s += t / (2 * n + 1); } return s * 1.1283791670955126; }
  let f = 0; for (let n = 40; n > 0; n--) f = n / 2 / (a + f); return Math.sign(x) * (1 - Math.exp(-a * a) / ((a + f) * 1.7724538509055159));
}
const N = x => .5 * (1 + erf(x / Math.SQRT2));
export function call(s, iv, day) {
  const T = (TERM - day) / 365, v = iv / 100, r = v * Math.sqrt(T), d = (Math.log(s / STRIKE) + (RATE + v * v / 2) * T) / r;
  return 100 * (s * N(d) - STRIKE * Math.exp(-RATE * T) * N(d - r));
}
export const gain = (s, iv, day) => call(s, iv, day) - PAID;
export function slopes(s, iv, day) {           // change per dollar of stock, change per point of expected moves
  const T = (TERM - day) / 365, v = iv / 100, r = v * Math.sqrt(T), d = (Math.log(s / STRIKE) + (RATE + v * v / 2) * T) / r;
  return [100 * N(d), s * Math.exp(-d * d / 2) * .3989422804 * Math.sqrt(T)];
}
export function even(iv, day) { let s = 101.5 - .12 * iv; for (let i = 0; i < 8; i++) { const d = gain(s, iv, day) / Math.max(slopes(s, iv, day)[0], 8); s -= Math.max(-4, Math.min(4, d)); if (Math.abs(d) < 1e-6) break; } return s; }
// the film's world: x = stock price, y = expected moves, z = gain or loss
export const X = 2.6, Y = 1.2, K = 1 / 24, RB = .30;
export const px = s => (s - 101) * X, py = v => (v - 6) * Y;
export function spot(s, iv, day) { const [a, b] = slopes(s, iv, day), n = [-a * K / X, -b * K / Y, 1], l = Math.hypot(...n); return { p: [px(s), py(iv), gain(s, iv, day) * K], n: n.map(q => q / l) }; }
/** centre of the ball: it touches the ground at its own point; near the line of light it rolls over the line */
export function rest(s, iv, day) {
  const { p, n } = spot(s, iv, day); let h = RB + .003;
  if (p[2] < 1.2 && p[2] > -1) for (let i = -5; i <= 5; i++) { const w = iv + i * .1, q = [px(even(w, day)) - p[0], py(w) - p[1], .012 - p[2]], m = q[0] * n[0] + q[1] * n[1] + q[2] * n[2], k = (RB + .027) ** 2 - (q[0] ** 2 + q[1] ** 2 + q[2] ** 2) + m * m; if (k > 0) h = Math.max(h, m + Math.sqrt(k)); }
  return p.map((c, i) => c + n[i] * h);
}
export const money = v => '$' + v.toFixed(2);
export const dollars = v => Math.abs(v - Math.round(v)) < .004 ? '$' + Math.round(v) : '$' + v.toFixed(2);
export const signed = v => (v < 0 ? '\u2212' : '+') + '$' + Math.abs(v).toFixed(2);
