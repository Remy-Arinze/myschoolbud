'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { inputCls } from '@/components/bursary/RecordPaymentModal';
import {
  PlanPricingModel,
  SubscriptionPlanDto,
  SubscriptionTier,
  useSetPlanPricesAdminMutation,
  useUpdatePlanAdminMutation,
} from '@/lib/store/api/subscriptionsApi';
import { cleanBands, quoteTerm, quoteYearUpfront } from '@/lib/pricing/termQuote';

/** Countries the product is open to (CountrySelector `west-africa`), with their usual currency. */
const COUNTRIES: { code: string; name: string; currency: string }[] = [
  { code: 'NG', name: 'Nigeria', currency: 'NGN' },
  { code: 'GH', name: 'Ghana', currency: 'GHS' },
  { code: 'SN', name: 'Senegal', currency: 'XOF' },
  { code: 'CI', name: "Côte d'Ivoire", currency: 'XOF' },
  { code: 'SL', name: 'Sierra Leone', currency: 'SLE' },
  { code: 'LR', name: 'Liberia', currency: 'LRD' },
  { code: 'GM', name: 'Gambia', currency: 'GMD' },
  { code: 'BJ', name: 'Benin', currency: 'XOF' },
  { code: 'TG', name: 'Togo', currency: 'XOF' },
  { code: 'BF', name: 'Burkina Faso', currency: 'XOF' },
  { code: 'ML', name: 'Mali', currency: 'XOF' },
  { code: 'NE', name: 'Niger', currency: 'XOF' },
  { code: 'GN', name: 'Guinea', currency: 'GNF' },
  { code: 'GW', name: 'Guinea-Bissau', currency: 'XOF' },
  { code: 'CV', name: 'Cabo Verde', currency: 'CVE' },
  { code: 'MR', name: 'Mauritania', currency: 'MRU' },
];
const countryName = (code: string) => COUNTRIES.find((c) => c.code === code)?.name ?? code;

interface PriceRow {
  country: string;
  currency: string;
  price: string;
  minimum: string;
  fee: string;
  isActive: boolean;
  saved: boolean;
}
interface BandRow {
  from: string;
  discount: string;
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
const money = (n: number, currency: string) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);

const label = 'mb-1 block font-medium text-[length:var(--text-small)]';
const hint = 'text-[length:var(--text-tiny)] text-[var(--light-text-muted)]';

/** Super admin: a plan's per-student pricing — model, prices per country, volume bands, AI per student. */
export function PlanPricingModal({ isOpen, onClose, plan }: { isOpen: boolean; onClose: () => void; plan: SubscriptionPlanDto | null }) {
  const [updatePlan, { isLoading: savingPlan }] = useUpdatePlanAdminMutation();
  const [setPrices, { isLoading: savingPrices }] = useSetPlanPricesAdminMutation();

  const [model, setModel] = useState<PlanPricingModel>('FLAT_PERIOD');
  const [prices, setPricesRows] = useState<PriceRow[]>([]);
  const [bands, setBands] = useState<BandRow[]>([]);
  const [aiPerStudent, setAiPerStudent] = useState('0');
  const [minAi, setMinAi] = useState('0');
  const [preview, setPreview] = useState('300');

  useEffect(() => {
    if (!plan || !isOpen) return;
    setModel(plan.pricingModel ?? 'FLAT_PERIOD');
    setPricesRows(
      (plan.prices ?? []).map((p) => ({
        country: p.country,
        currency: p.currency,
        price: String(Number(p.termPricePerStudent)),
        minimum: String(Number(p.termMinimum)),
        fee: p.processingFee === null ? '' : String(Number(p.processingFee)),
        isActive: p.isActive,
        saved: true,
      })),
    );
    setBands((plan.volumeBands ?? []).map((b) => ({ from: String(b.from), discount: String(b.discountPercent) })));
    setAiPerStudent(String(plan.aiCreditsPerStudent ?? 0));
    setMinAi(String(plan.minAiCredits ?? 0));
  }, [plan, isOpen]);

  const noAi = plan?.tierCode === SubscriptionTier.FREE || plan?.tierCode === SubscriptionTier.CORE;
  const parsedBands = useMemo(
    () => cleanBands(bands.map((b) => ({ from: num(b.from), discountPercent: num(b.discount) }))),
    [bands],
  );
  const badBands = bands.length - parsedBands.length;

  const priceErrors = prices.map((p) => {
    if (!/^[A-Z]{2}$/.test(p.country)) return 'Pick a country';
    if (!/^[A-Z]{3}$/.test(p.currency.toUpperCase())) return 'Currency is a 3-letter code';
    if (!(num(p.price) >= 0)) return 'Price is a number';
    if (p.minimum.trim() !== '' && !(num(p.minimum) >= 0)) return 'Minimum is a number';
    if (p.fee.trim() !== '' && !(num(p.fee) >= 0)) return 'Fee is a number';
    return null;
  });
  const dupCountry = new Set(prices.map((p) => p.country)).size !== prices.length;
  const perStudentReady = model !== 'PER_STUDENT_TERM' || prices.some((p) => p.isActive);
  const valid = !priceErrors.some(Boolean) && !dupCountry && badBands === 0 && perStudentReady;

  // Live preview on the first active price
  const first = prices.find((p) => p.isActive && num(p.price) >= 0);
  const previewStudents = Math.max(0, Math.floor(num(preview) || 0));
  const sample = first
    ? quoteYearUpfront({
        students: previewStudents,
        pricePerStudent: num(first.price),
        termMinimum: num(first.minimum) || 0,
        bands: parsedBands,
        aiCreditsPerStudent: noAi ? 0 : num(aiPerStudent) || 0,
        minAiCredits: noAi ? 0 : num(minAi) || 0,
      })
    : null;
  const sampleBands = first ? quoteTerm({ students: previewStudents, pricePerStudent: num(first.price), bands: parsedBands }).bands : [];

  const addCountry = () => {
    const used = new Set(prices.map((p) => p.country));
    const next = COUNTRIES.find((c) => !used.has(c.code));
    if (!next) return;
    setPricesRows([...prices, { country: next.code, currency: next.currency, price: '', minimum: '0', fee: '', isActive: true, saved: false }]);
  };
  const patchPrice = (i: number, patch: Partial<PriceRow>) => setPricesRows(prices.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const save = async () => {
    if (!plan || !valid) return;
    try {
      await updatePlan({
        id: plan.id,
        data: {
          pricingModel: model,
          volumeBands: parsedBands,
          aiCreditsPerStudent: noAi ? 0 : Math.max(0, Math.floor(num(aiPerStudent) || 0)),
          minAiCredits: noAi ? 0 : Math.max(0, Math.floor(num(minAi) || 0)),
        },
      }).unwrap();
      if (prices.length > 0) {
        await setPrices({
          id: plan.id,
          prices: prices.map((p) => ({
            country: p.country,
            currency: p.currency.toUpperCase(),
            termPricePerStudent: num(p.price),
            termMinimum: num(p.minimum) || 0,
            processingFee: p.fee.trim() === '' ? null : num(p.fee),
            isActive: p.isActive,
          })),
        }).unwrap();
      }
      toast.success(`${plan.name} pricing saved`);
      onClose();
    } catch (e: any) {
      toast.error(e?.data?.message?.toString?.() || 'Could not save pricing');
    }
  };

  if (!plan) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${plan.name}: per-student pricing`} size="2xl">
      <div className="space-y-7">
        <section>
          <span className={label}>How new purchases are billed</span>
          <Segmented<PlanPricingModel>
            value={model}
            onChange={setModel}
            aria-label="Billing"
            options={[
              { value: 'FLAT_PERIOD', label: 'Monthly or yearly price' },
              { value: 'PER_STUDENT_TERM', label: 'Per student, each term' },
            ]}
          />
          <p className={`mt-2 ${hint}`}>
            Schools already on this plan keep how they pay now until term billing moves them. Prices below are kept either way.
          </p>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-[length:var(--text-body)]">Prices by country</span>
            <Button type="button" variant="outline" size="sm" onClick={addCountry} disabled={prices.length >= COUNTRIES.length}>
              <Plus className="mr-1 h-4 w-4" /> Add country
            </Button>
          </div>
          {prices.length === 0 ? (
            <p className={`rounded-xl border border-dashed border-[var(--light-border)] p-4 text-center ${hint}`}>
              No prices yet. A country can only buy this plan once it has a price here.
            </p>
          ) : (
            <div className="space-y-2">
              <div className={`hidden grid-cols-[1.4fr_0.7fr_1fr_1fr_1fr_auto] gap-2 px-1 sm:grid ${hint}`}>
                <span>Country</span>
                <span>Currency</span>
                <span>Per student / term</span>
                <span>Term minimum</span>
                <span>Fee per online payment</span>
                <span />
              </div>
              {prices.map((p, i) => (
                <div key={i} className={`grid grid-cols-2 gap-2 sm:grid-cols-[1.4fr_0.7fr_1fr_1fr_1fr_auto] sm:items-center ${p.isActive ? '' : 'opacity-60'}`}>
                  {p.saved ? (
                    <span className="px-1 font-medium">{countryName(p.country)}</span>
                  ) : (
                    <select
                      className={inputCls}
                      value={p.country}
                      onChange={(e) => {
                        const c = COUNTRIES.find((x) => x.code === e.target.value);
                        patchPrice(i, { country: e.target.value, currency: c?.currency ?? p.currency });
                      }}
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>{c.name}</option>
                      ))}
                    </select>
                  )}
                  <input className={inputCls} value={p.currency} maxLength={3} onChange={(e) => patchPrice(i, { currency: e.target.value.toUpperCase() })} aria-label="Currency" />
                  <input className={inputCls} type="number" min={0} step="0.01" value={p.price} onChange={(e) => patchPrice(i, { price: e.target.value })} aria-label="Price per student per term" placeholder="799" />
                  <input className={inputCls} type="number" min={0} step="0.01" value={p.minimum} onChange={(e) => patchPrice(i, { minimum: e.target.value })} aria-label="Term minimum" />
                  <input className={inputCls} type="number" min={0} step="0.01" value={p.fee} onChange={(e) => patchPrice(i, { fee: e.target.value })} aria-label="Processing fee" placeholder="Default" />
                  {p.saved ? (
                    <Button type="button" variant="ghost" size="sm" onClick={() => patchPrice(i, { isActive: !p.isActive })}>
                      {p.isActive ? 'Turn off' : 'Turn on'}
                    </Button>
                  ) : (
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => setPricesRows(prices.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4 text-[var(--light-text-muted)]" />
                    </Button>
                  )}
                  {priceErrors[i] && <span className="col-span-full px-1 text-[length:var(--text-tiny)] text-red-600">{priceErrors[i]}</span>}
                </div>
              ))}
              {dupCountry && <p className="text-[length:var(--text-tiny)] text-red-600">Each country can be listed once.</p>}
              <p className={hint}>Leave the fee blank to use the platform default. A country that is turned off can't buy this plan.</p>
            </div>
          )}
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-[length:var(--text-body)]">Volume discounts</span>
            <Button type="button" variant="outline" size="sm" onClick={() => setBands([...bands, { from: '', discount: '' }])}>
              <Plus className="mr-1 h-4 w-4" /> Add band
            </Button>
          </div>
          <p className={`mb-2 ${hint}`}>Like tax bands: each discount applies only to the students inside it, so adding a student never makes a bill jump.</p>
          <div className="space-y-2">
            {bands.map((b, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                <label>
                  <span className={hint}>From student number</span>
                  <input className={inputCls} type="number" min={2} value={b.from} onChange={(e) => setBands(bands.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)))} placeholder="501" />
                </label>
                <label>
                  <span className={hint}>% off</span>
                  <input className={inputCls} type="number" min={0} max={99} value={b.discount} onChange={(e) => setBands(bands.map((x, j) => (j === i ? { ...x, discount: e.target.value } : x)))} placeholder="20" />
                </label>
                <Button type="button" variant="ghost" size="icon" aria-label="Remove band" className="mt-4" onClick={() => setBands(bands.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4 text-[var(--light-text-muted)]" />
                </Button>
              </div>
            ))}
            {badBands > 0 && <p className="text-[length:var(--text-tiny)] text-red-600">Each band needs a starting student above 1, a discount between 0 and 100, and its own start.</p>}
          </div>
        </section>

        {!noAi && (
          <section className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className={label}>AI credits per student, each term</span>
              <input className={inputCls} type="number" min={0} value={aiPerStudent} onChange={(e) => setAiPerStudent(e.target.value)} />
            </label>
            <label>
              <span className={label}>At least (per term)</span>
              <input className={inputCls} type="number" min={0} value={minAi} onChange={(e) => setMinAi(e.target.value)} />
            </label>
          </section>
        )}

        {sample && first && (
          <section className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold">Check it</span>
              <span className="w-28">
                <input className={inputCls} type="number" min={0} value={preview} onChange={(e) => setPreview(e.target.value)} aria-label="Students" />
              </span>
              <span className={hint}>students in {countryName(first.country)}</span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <dt className={hint}>Per term</dt>
                <dd className="tabular-money text-lg font-semibold">{money(sample.term.total, first.currency)}</dd>
              </div>
              <div>
                <dt className={hint}>Per student</dt>
                <dd className="tabular-money text-lg font-semibold">{money(sample.term.effectivePerStudent, first.currency)}</dd>
              </div>
              <div>
                <dt className={hint}>Year, paid upfront</dt>
                <dd className="tabular-money text-lg font-semibold">{money(sample.upfront, first.currency)}</dd>
              </div>
              <div>
                <dt className={hint}>AI credits</dt>
                <dd className="tabular-money text-lg font-semibold">{noAi ? '—' : sample.term.aiCredits.toLocaleString()}</dd>
              </div>
            </dl>
            {(sample.term.minimumApplied || sampleBands.length > 1) && (
              <p className={`mt-2 ${hint}`}>
                {sample.term.minimumApplied
                  ? `The term minimum applies (students alone come to ${money(sample.term.subtotal, first.currency)}).`
                  : sampleBands.map((b) => `${b.students} × ${money(b.pricePerStudent, first.currency)}`).join(' + ')}
              </p>
            )}
          </section>
        )}

        <div className="flex justify-end gap-2 border-t border-[var(--light-border)] pt-4">
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button type="button" onClick={save} isLoading={savingPlan || savingPrices} disabled={!valid}>
            Save pricing
          </Button>
        </div>
        {!perStudentReady && <p className="text-right text-[length:var(--text-tiny)] text-red-600">Per-student billing needs at least one country with a price.</p>}
      </div>
    </Modal>
  );
}
