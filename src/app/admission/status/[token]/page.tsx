'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { AlertCircle, CalendarClock, CheckCircle2, Clock, CreditCard, FileText, GraduationCap, Loader2, Mail, MapPin, Phone, XCircle } from 'lucide-react';
import {
  useGetApplicationStatusQuery,
  useRespondToOfferMutation,
  useStartApplicationFeeMutation,
  useVerifyApplicationFeeMutation,
  type ApplicationStatus,
} from '@/lib/store/api/publicApi';

const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;

/** The application fee: pay online, and on the way back from Paystack, check it went through. */
function FeePanel({ token, fee }: { token: string; fee: NonNullable<ApplicationStatus['fee']> }) {
  const router = useRouter();
  const reference = useSearchParams().get('reference');
  const [start, { isLoading: starting }] = useStartApplicationFeeMutation();
  const [verify, { isLoading: checking, data: checked }] = useVerifyApplicationFeeMutation();
  const [error, setError] = useState('');
  const asked = useRef(false);

  useEffect(() => {
    if (!reference || asked.current || fee.paidAt) return;
    asked.current = true;
    verify({ token, reference })
      .unwrap()
      .then(() => router.replace(`/admission/status/${encodeURIComponent(token)}`, { scroll: false }))
      .catch(() => setError('We could not confirm the payment yet. If money left your account, refresh in a minute.'));
  }, [reference, fee.paidAt, token, verify, router]);

  const pay = async () => {
    setError('');
    try {
      const res = await start(token).unwrap();
      window.location.href = res.data.authorizationUrl;
    } catch (e: any) {
      setError(e?.data?.message || 'Could not start the payment. Please try again.');
    }
  };

  if (fee.paidAt) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-900">
        <CheckCircle2 className="h-5 w-5 shrink-0" /> Application fee of {naira(fee.amount)} paid on {fmt(fee.paidAt)}.
      </div>
    );
  }
  if (!fee.canPay) return null;
  const notYet = checked && !checked.data.paid;
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start gap-3">
        <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
        <div className="text-sm">
          <p className="font-medium text-slate-900">Application fee: {naira(fee.amount)}</p>
          <p className="mt-0.5 text-slate-600">The school asks for this fee with every application. A small processing charge is added when you pay.</p>
        </div>
      </div>
      {checking ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking your payment…
        </p>
      ) : (
        <button type="button" disabled={starting} onClick={pay} className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
          {starting ? 'Opening payment…' : notYet ? 'Try paying again' : `Pay ${naira(fee.amount)}`}
        </button>
      )}
      {notYet && !error && <p className="text-sm text-amber-700">The payment didn&apos;t go through. You can try again.</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}

const fmt = (d: string) => new Date(d).toLocaleDateString(undefined, { dateStyle: 'long' });
const fmtTime = (d: string) => new Date(d).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

function verdictOf(a: ApplicationStatus) {
  const what = a.screening?.type === 'EXAM' ? 'entrance exam' : 'interview';
  switch (a.status) {
    case 'ACCEPTED':
      return { icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200', title: `${a.applicant} has been admitted`, body: 'Check your email for the Schoolbud ID used to sign in.' };
    case 'DECLINED':
      return { icon: XCircle, cls: 'bg-slate-50 text-slate-700 ring-slate-200', title: 'The school could not offer a place this time', body: a.reason ?? '' };
    case 'WITHDRAWN':
      return { icon: XCircle, cls: 'bg-slate-50 text-slate-700 ring-slate-200', title: 'You turned down the offer', body: 'If this was a mistake, contact the school.' };
    case 'OFFER_ACCEPTED':
      return { icon: CheckCircle2, cls: 'bg-teal-50 text-teal-800 ring-teal-200', title: 'You accepted the offer', body: `The school will now enrol ${a.applicant} and email you their sign-in details.` };
    case 'OFFERED':
      return a.offer?.expired
        ? { icon: AlertCircle, cls: 'bg-rose-50 text-rose-800 ring-rose-200', title: 'This offer has expired', body: 'Contact the school if you still want the place.' }
        : { icon: CheckCircle2, cls: 'bg-violet-50 text-violet-800 ring-violet-200', title: `The school is offering ${a.applicant} a place`, body: a.offer?.expiresAt ? `Please answer by ${fmt(a.offer.expiresAt)}.` : 'Please answer below.' };
    case 'SCREENING':
      return { icon: CalendarClock, cls: 'bg-sky-50 text-sky-900 ring-sky-200', title: `${a.applicant} is invited to an ${what}`, body: a.screening ? fmtTime(a.screening.at) : '' };
    default:
      return { icon: Clock, cls: 'bg-amber-50 text-amber-900 ring-amber-200', title: 'Waiting for the school', body: "The school hasn't decided yet. You'll get an email when they do." };
  }
}

function OfferAnswer({ token, firstName }: { token: string; firstName: string }) {
  const [respond, { isLoading }] = useRespondToOfferMutation();
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const send = async (accept: boolean) => {
    setError('');
    try {
      await respond({ token, accept, note: note.trim() || undefined }).unwrap();
    } catch (e: any) {
      setError(e?.data?.message || 'Something went wrong. Please try again.');
    }
  };
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      {declining ? (
        <>
          <p className="font-medium text-slate-900">Turn down the place?</p>
          <textarea
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional: tell the school why"
            className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeclining(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Back
            </button>
            <button type="button" disabled={isLoading} onClick={() => send(false)} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50">
              {isLoading ? 'Sending…' : 'Decline the offer'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">Your answer goes straight to the school.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={isLoading} onClick={() => send(true)} className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
              {isLoading ? 'Sending…' : `Accept the place for ${firstName}`}
            </button>
            <button type="button" disabled={isLoading} onClick={() => setDeclining(true)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Decline
            </button>
          </div>
        </>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}

/** A family's private view of their application (link from the emails and the success screen). */
export default function ApplicationStatusPage() {
  const token = useParams().token as string;
  const { data: a, isLoading, isError } = useGetApplicationStatusQuery(token);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }
  if (isError || !a) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
        <AlertCircle className="h-12 w-12 text-rose-500" />
        <h1 className="mt-4 text-xl font-semibold">Application not found</h1>
        <p className="mt-2 text-slate-600">Check the link in your email, or contact the school.</p>
      </div>
    );
  }

  // Only the steps this school used, plus the decision still to come
  const steps: Array<{ label: string; when: string | null; done: boolean }> = [{ label: 'Sent', when: a.submittedAt, done: true }];
  if (a.screening) steps.push({ label: a.screening.type === 'EXAM' ? 'Entrance exam' : 'Interview', when: a.screening.at, done: a.status !== 'SCREENING' });
  if (a.offer) {
    steps.push({ label: 'Offer of a place', when: a.offer.offeredAt, done: true });
    steps.push({ label: a.status === 'WITHDRAWN' ? 'You declined' : 'You accepted', when: a.offer.respondedAt, done: !!a.offer.respondedAt });
  }
  if (a.status !== 'WITHDRAWN') {
    steps.push({ label: a.status === 'DECLINED' ? 'Decided by the school' : 'Enrolled', when: a.decidedAt, done: a.status === 'ACCEPTED' || a.status === 'DECLINED' });
  }
  const verdict = verdictOf(a);
  const firstName = a.applicant.split(' ')[0];

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-lg space-y-4">
        <div className="flex items-center gap-3">
          {a.school.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={a.school.logo} alt="" className="h-12 w-12 rounded-xl object-cover ring-1 ring-slate-200" />
          ) : (
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-blue-600">
              <GraduationCap className="h-6 w-6" />
            </span>
          )}
          <div>
            <p className="font-semibold text-slate-900">{a.school.name}</p>
            <p className="text-sm text-slate-500">
              Application for {a.applicant}
              {a.classLevel ? ` · ${a.classLevel}` : ''}
            </p>
          </div>
        </div>

        <div className={`flex gap-3 rounded-2xl p-5 ring-1 ${verdict.cls}`}>
          <verdict.icon className="mt-0.5 h-6 w-6 shrink-0" />
          <div>
            <p className="font-semibold">{verdict.title}</p>
            {verdict.body && <p className="mt-1 text-sm opacity-90">{verdict.body}</p>}
          </div>
        </div>

        {a.fee && (
          // Reads ?reference= from the Paystack return
          <Suspense fallback={null}>
            <FeePanel token={token} fee={a.fee} />
          </Suspense>
        )}

        {a.status === 'SCREENING' && a.screening && (
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <p className="flex items-center gap-2 font-medium text-slate-900">
              <CalendarClock className="h-4 w-4 text-slate-500" /> {fmtTime(a.screening.at)}
            </p>
            {a.screening.venue && (
              <p className="flex items-center gap-2 text-slate-700">
                <MapPin className="h-4 w-4 text-slate-500" /> {a.screening.venue}
              </p>
            )}
            {a.screening.note && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-slate-700">{a.screening.note}</p>}
          </div>
        )}

        {a.offer?.letter && (
          <details open={a.status === 'OFFERED'} className="rounded-2xl border border-slate-200 bg-white p-5">
            <summary className="flex cursor-pointer items-center gap-2 font-medium text-slate-900">
              <FileText className="h-4 w-4 text-slate-500" /> Offer letter{a.offer.className ? ` · ${a.offer.className}` : ''}
            </summary>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{a.offer.letter}</p>
          </details>
        )}

        {a.offer?.canRespond && <OfferAnswer token={token} firstName={firstName} />}

        <ol className="rounded-2xl border border-slate-200 bg-white p-5">
          {steps.map((s, i) => (
            <li key={s.label} className="relative flex gap-3 pb-5 last:pb-0">
              {i < steps.length - 1 && <span className="absolute left-[9px] top-6 h-[calc(100%-18px)] w-px bg-slate-200" />}
              <span className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 ${s.done ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 bg-white'}`} />
              <div>
                <p className={`font-medium ${s.done ? 'text-slate-900' : 'text-slate-400'}`}>{s.label}</p>
                {s.when && <p className="text-sm text-slate-500">{fmt(s.when)}</p>}
              </div>
            </li>
          ))}
        </ol>

        {(a.school.email || a.school.phone) && (
          <div className="flex flex-wrap gap-2">
            {a.school.phone && (
              <a href={`tel:${a.school.phone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50">
                <Phone className="h-4 w-4" /> Call the school
              </a>
            )}
            {a.school.email && (
              <a href={`mailto:${a.school.email}`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50">
                <Mail className="h-4 w-4" /> Email the school
              </a>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}
