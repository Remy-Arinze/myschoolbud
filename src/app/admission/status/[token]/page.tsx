'use client';

import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Clock, GraduationCap, Loader2, Mail, Phone, XCircle } from 'lucide-react';
import { useGetApplicationStatusQuery } from '@/lib/store/api/publicApi';

const fmt = (d: string) => new Date(d).toLocaleDateString(undefined, { dateStyle: 'long' });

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

  const steps = [
    { label: 'Sent', when: a.submittedAt, done: true },
    { label: 'Reviewed by the school', when: a.decidedAt, done: a.status !== 'PENDING' },
  ];
  const verdict =
    a.status === 'ACCEPTED'
      ? { icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200', title: `${a.applicant} has been admitted`, body: 'Check your email for the Schoolbud ID used to sign in.' }
      : a.status === 'DECLINED'
        ? { icon: XCircle, cls: 'bg-slate-50 text-slate-700 ring-slate-200', title: 'The school could not offer a place this time', body: a.reason ?? '' }
        : { icon: Clock, cls: 'bg-amber-50 text-amber-900 ring-amber-200', title: 'Waiting for the school', body: "The school hasn't decided yet. You'll get an email when they do." };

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
