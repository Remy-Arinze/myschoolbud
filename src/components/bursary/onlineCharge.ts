/**
 * Mirror of backend `src/bursary/online-charge.ts` so the pay screen can show the fee live.
 * The server recomputes it at checkout and its figure is what Paystack charges; keep them in step.
 */
export interface OnlineFeeRule {
  /** Schoolbud's flat fee, naira. */
  platform: number;
  percent: number;
  flat: number;
  flatWaivedBelow: number;
  cap: number;
}

function paystackKobo(totalKobo: number, r: OnlineFeeRule) {
  const flat = totalKobo >= r.flatWaivedBelow * 100 ? r.flat * 100 : 0;
  return Math.min(Math.ceil((totalKobo * r.percent) / 100 + flat), r.cap * 100);
}

/** Naira in → { fee, total } in naira. One fee covers Schoolbud and Paystack; the school gets `amount`. */
export function onlineCharge(amount: number, r: OnlineFeeRule) {
  const amountKobo = Math.round(amount * 100);
  const platformKobo = Math.round(r.platform * 100);
  const base = amountKobo + platformKobo;
  const keep = 1 - r.percent / 100;
  let total = Math.ceil(base / keep);
  if (total >= r.flatWaivedBelow * 100) total = Math.ceil((base + r.flat * 100) / keep);
  if (total - base > r.cap * 100) total = base + r.cap * 100;
  while (total - paystackKobo(total, r) - platformKobo < amountKobo) total += 1;
  return { fee: (total - amountKobo) / 100, total: total / 100 };
}
