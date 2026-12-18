'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Copy, GraduationCap, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGetAdmissionConfigQuery, useGetPublicSchoolQuery, useSubmitAdmissionApplicationMutation } from '@/lib/store/api/publicApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { PhoneInput } from '@/components/ui/PhoneInput';

type FieldCfg = { key: string; label: string; required: boolean; visible: boolean };
const EMPTY = {
  firstName: '', lastName: '', middleName: '', email: '', phone: '', dateOfBirth: '', gender: '', address: '', nationality: '', state: '',
  classLevel: '', parentName: '', parentPhone: '', parentEmail: '', parentRelationship: '',
  bloodGroup: '', allergies: '', medications: '', emergencyContact: '', emergencyContactPhone: '', medicalNotes: '',
};

/** Public admission form. Families have no account: the success screen and emails give them a private status link. */
export default function PublicAdmissionPage() {
  const schoolId = useParams().schoolId as string;
  const { data: school, isLoading, isError } = useGetPublicSchoolQuery(schoolId);
  const { data: config } = useGetAdmissionConfigQuery(schoolId);
  const [submit, { isLoading: sending }] = useSubmitAdmissionApplicationMutation();
  const [form, setForm] = useState(EMPTY);
  const [statusToken, setStatusToken] = useState<string | null>(null);
  const set = (k: keyof typeof EMPTY) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const fields = (config?.formFields as FieldCfg[] | undefined) ?? [];
  const byKey = Object.fromEntries(fields.map((f) => [f.key, f]));
  const show = (k: string) => !byKey[k] || byKey[k].visible !== false;
  const req = (k: string, fallback = false) => byKey[k]?.required ?? fallback;
  // Inputs add their own red * when required; only the plain dropdowns below add one themselves
  const label = (k: string, fallback: string) => {
    const saved = byKey[k]?.label;
    // The old default "Email" reads like the parent's next to it
    if (k === 'email' && (!saved || saved === 'Email')) return "Child's email";
    return saved ?? fallback;
  };
  const star = (k: string) => (required(k) ? <span className="ml-1 text-red-500">*</span> : null);
  // A required child email is met by the parent's email (the server applies the same rule)
  const required = (k: string) => (k === 'email' && !!form.parentEmail.trim() ? false : reqDefault(k));
  const reqDefault = (k: string) => req(k, ['firstName', 'lastName', 'dateOfBirth', 'gender', 'parentName', 'parentPhone', 'parentRelationship'].includes(k));
  const accent = school?.accentColor || '#2563eb';
  const closed = config?.applicationsOpen === false || (!!config?.applicationDeadline && new Date() > new Date(config.applicationDeadline));
  const classLevels = config?.classLevels ?? [];
  const sections = [...new Set(classLevels.map((c) => c.type))];

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email.trim() && !form.parentEmail.trim()) {
      toast.error("Add the child's email or a parent's email, so the school can reply.");
      return;
    }
    try {
      // Send only what was filled in
      const application = Object.fromEntries(Object.entries(form).filter(([, v]) => v.trim() !== ''));
      const res = await submit({ schoolId, application }).unwrap();
      setStatusToken(res.data.statusToken);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      toast.error(err?.data?.message || 'Could not send the application');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }
  if (isError || !school) {
    return (
      <Centered icon={<AlertCircle className="h-12 w-12 text-rose-500" />} title="School not found" body="The admission link you followed is not valid. Ask the school for its current link." />
    );
  }

  const Header = (
    <div className="relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${accent}, color-mix(in srgb, ${accent} 70%, #0f172a))` }}>
      <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-8 text-white sm:px-6">
        {school.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={school.logo} alt="" className="h-16 w-16 rounded-2xl bg-white object-cover p-1 shadow" />
        ) : (
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white/15">
            <GraduationCap className="h-8 w-8" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
            {school.name}
          </h1>
          <p className="text-white/80">{[school.city, school.state].filter(Boolean).join(', ') || 'Admission form'}</p>
        </div>
      </div>
    </div>
  );

  if (statusToken) {
    const statusUrl = `${window.location.origin}/admission/status/${statusToken}`;
    return (
      <div className="min-h-screen bg-slate-50">
        {Header}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative z-10 mx-auto -mt-6 max-w-xl px-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-emerald-50">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </span>
            <h2 className="text-xl font-semibold text-slate-900">Application sent</h2>
            <p className="mt-2 text-slate-600">
              {school.name} will review {form.firstName}&apos;s application. We&apos;ve emailed you a confirmation, and you&apos;ll get another email when they decide.
            </p>
            <div className="mt-6 rounded-xl bg-slate-50 p-4 text-left">
              <p className="text-sm font-medium text-slate-700">Your private link to check on it</p>
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200">{statusUrl}</code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(statusUrl);
                    toast.success('Link copied');
                  }}
                  className="rounded-lg p-2 text-slate-500 hover:bg-white"
                  aria-label="Copy link"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
            <Link href={`/admission/status/${statusToken}`} className="mt-6 inline-block font-medium" style={{ color: accent }}>
              See where it stands →
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  if (closed) {
    return (
      <div className="min-h-screen bg-slate-50">
        {Header}
        <Centered
          icon={<AlertCircle className="h-12 w-12 text-amber-500" />}
          title="Applications are closed"
          body={config?.applicationsOpen === false ? `${school.name} is not taking applications right now.` : `The deadline for ${school.name} has passed.`}
        />
      </div>
    );
  }

  const selectCls = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm';

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {Header}
      <form onSubmit={onSubmit} className="relative z-10 mx-auto -mt-6 max-w-3xl space-y-4 px-4 sm:px-6">
        {config?.applicationDeadline && (
          <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
            Applications close on {new Date(config.applicationDeadline).toLocaleDateString(undefined, { dateStyle: 'long' })}.
          </p>
        )}

        <Card title="The child">
          {show('firstName') && <Input label={label('firstName', 'First name')} required={required('firstName')} value={form.firstName} onChange={(e) => set('firstName')(e.target.value)} />}
          {show('lastName') && <Input label={label('lastName', 'Last name')} required={required('lastName')} value={form.lastName} onChange={(e) => set('lastName')(e.target.value)} />}
          {show('middleName') && <Input label={label('middleName', 'Middle name')} required={required('middleName')} value={form.middleName} onChange={(e) => set('middleName')(e.target.value)} />}
          {show('gender') && (
            <label className="space-y-1.5">
              <span className="block text-sm font-medium">{label('gender', 'Gender')}{star('gender')}</span>
              <select className={selectCls} required={required('gender')} value={form.gender} onChange={(e) => set('gender')(e.target.value)}>
                <option value="">Choose</option>
                <option value="MALE">Boy</option>
                <option value="FEMALE">Girl</option>
              </select>
            </label>
          )}
          {show('dateOfBirth') && <DatePicker label={label('dateOfBirth', 'Date of birth')} required={required('dateOfBirth')} value={form.dateOfBirth} onChange={set('dateOfBirth')} />}
          {classLevels.length > 0 && (
            <label className="space-y-1.5">
              <span className="block text-sm font-medium">Class applying for</span>
              <select className={selectCls} value={form.classLevel} onChange={(e) => set('classLevel')(e.target.value)}>
                <option value="">Not sure yet</option>
                {sections.map((sec) => (
                  <optgroup key={sec} label={sec.charAt(0) + sec.slice(1).toLowerCase()}>
                    {classLevels
                      .filter((c) => c.type === sec)
                      .map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
          {show('nationality') && <Input label={label('nationality', 'Nationality')} required={required('nationality')} placeholder="e.g. Nigerian" value={form.nationality} onChange={(e) => set('nationality')(e.target.value)} />}
          {show('state') && <Input label={label('state', 'State of origin')} required={required('state')} placeholder="e.g. Lagos" value={form.state} onChange={(e) => set('state')(e.target.value)} />}
          {show('email') && (
            <Input
              label={label('email', "Child's email")}
              type="email"
              required={required('email')}
              value={form.email}
              helperText="Leave empty if they don't have one: the parent's email below is enough."
              onChange={(e) => set('email')(e.target.value)}
            />
          )}
          {show('phone') && <PhoneInput label={label('phone', "Child's phone")} required={required('phone')} value={form.phone} onChange={set('phone')} />}
          {show('address') && (
            <div className="sm:col-span-2">
              <Input label={label('address', 'Home address')} required={required('address')} value={form.address} onChange={(e) => set('address')(e.target.value)} />
            </div>
          )}
        </Card>

        {(show('parentName') || show('parentPhone') || show('parentEmail') || show('parentRelationship')) && (
          <Card title="Parent or guardian" hint="The school contacts you here, and we email you about the application.">
            {show('parentName') && <Input label={label('parentName', 'Full name')} required={required('parentName')} value={form.parentName} onChange={(e) => set('parentName')(e.target.value)} />}
            {show('parentRelationship') && (
              <label className="space-y-1.5">
                <span className="block text-sm font-medium">{label('parentRelationship', 'Relationship')}{star('parentRelationship')}</span>
                <select className={selectCls} required={required('parentRelationship')} value={form.parentRelationship} onChange={(e) => set('parentRelationship')(e.target.value)}>
                  <option value="">Choose</option>
                  {['Mother', 'Father', 'Guardian', 'Grandparent', 'Sibling', 'Other'].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
            )}
            {show('parentPhone') && <PhoneInput label={label('parentPhone', 'Phone (WhatsApp if possible)')} required={required('parentPhone')} value={form.parentPhone} onChange={set('parentPhone')} />}
            {show('parentEmail') && (
              <Input
                label={label('parentEmail', 'Email')}
                type="email"
                required={required('parentEmail') || !form.email.trim()}
                value={form.parentEmail}
                onChange={(e) => set('parentEmail')(e.target.value)}
              />
            )}
          </Card>
        )}

        {(['bloodGroup', 'allergies', 'medications', 'emergencyContact', 'emergencyContactPhone', 'medicalNotes'] as const).some(show) && (
          <Card title="Health" hint="Optional, but helps the school look after your child.">
            {show('bloodGroup') && <Input label={label('bloodGroup', 'Blood group')} required={required('bloodGroup')} value={form.bloodGroup} onChange={(e) => set('bloodGroup')(e.target.value)} />}
            {show('allergies') && <Input label={label('allergies', 'Allergies')} required={required('allergies')} value={form.allergies} onChange={(e) => set('allergies')(e.target.value)} />}
            {show('medications') && <Input label={label('medications', 'Regular medication')} required={required('medications')} value={form.medications} onChange={(e) => set('medications')(e.target.value)} />}
            {show('emergencyContact') && <Input label={label('emergencyContact', 'Emergency contact')} required={required('emergencyContact')} value={form.emergencyContact} onChange={(e) => set('emergencyContact')(e.target.value)} />}
            {show('emergencyContactPhone') && <PhoneInput label={label('emergencyContactPhone', 'Emergency phone')} required={required('emergencyContactPhone')} value={form.emergencyContactPhone} onChange={set('emergencyContactPhone')} />}
            {show('medicalNotes') && (
              <div className="sm:col-span-2">
                <Input label={label('medicalNotes', 'Anything else')} required={required('medicalNotes')} value={form.medicalNotes} onChange={(e) => set('medicalNotes')(e.target.value)} />
              </div>
            )}
          </Card>
        )}

        <div className="space-y-3 pt-2">
          <Button type="submit" variant="primary" className="h-12 w-full text-base" isLoading={sending} style={{ background: accent, borderColor: accent }}>
            Send application
          </Button>
          <p className="text-center text-xs text-slate-500">
            By sending this you agree to the school&apos;s admission terms and Schoolbud&apos;s{' '}
            <Link href="/terms" className="underline">
              Terms
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </form>
    </div>
  );
}

/** Outside the page component: defined inside, it would remount every keystroke and drop input focus. */
function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-slate-500">{hint}</p>}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Centered({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center">
      {icon}
      <h1 className="mt-4 text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-slate-600">{body}</p>
    </div>
  );
}
