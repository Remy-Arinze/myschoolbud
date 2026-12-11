'use client';

import { useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  Copy,
  Droplet,
  Pencil,
  Phone,
  Pill,
  Send,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import type { StudentWithEnrollment } from '@/lib/store/api/schoolAdminApi';

const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;

export function ageFrom(dob?: string | null): number | null {
  if (!dob) return null;
  const b = new Date(dob);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

const genderLabel = (g?: string | null) => (g === 'FEMALE' ? 'Female' : g === 'MALE' ? 'Male' : null);

const ACCOUNT: Record<string, { dot: string; label: string }> = {
  ACTIVE: { dot: 'bg-emerald-500', label: 'Active account' },
  SHADOW: { dot: 'bg-amber-400', label: 'Not set up yet' },
  SUSPENDED: { dot: 'bg-red-500', label: 'Suspended' },
  ARCHIVED: { dot: 'bg-gray-400', label: 'Archived' },
};

function Photo({ student }: { student: StudentWithEnrollment }) {
  const [broken, setBroken] = useState(false);
  const initials = `${student.firstName?.[0] ?? ''}${student.lastName?.[0] ?? ''}`.toUpperCase() || '?';
  return student.profileImage && !broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={student.profileImage}
      alt={`${student.firstName} ${student.lastName}`}
      onError={() => setBroken(true)}
      className="h-24 w-24 shrink-0 rounded-3xl object-cover sm:h-28 sm:w-28"
    />
  ) : (
    <div className="grid h-24 w-24 shrink-0 place-items-center rounded-3xl bg-[var(--avatar-placeholder-bg)] text-2xl font-semibold text-[var(--avatar-placeholder-text)] sm:h-28 sm:w-28">
      {initials}
    </div>
  );
}

function CopyId({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-light-border px-2.5 py-0.5 font-mono text-xs tabular-nums text-light-text-secondary transition-colors hover:border-black/20 hover:text-light-text-primary dark:border-white/10 dark:text-neutral-300"
      title="Copy student ID"
    >
      {value}
      {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 opacity-60" />}
    </button>
  );
}

interface HeroProps {
  student: StudentWithEnrollment;
  onEdit: () => void;
  onResendSetup?: () => void;
  isResending?: boolean;
}

export function StudentHero({ student, onEdit, onResendSetup, isResending }: HeroProps) {
  const reduce = useReducedMotion();
  const age = ageFrom(student.dateOfBirth);
  const gender = genderLabel(student.gender);
  const cls = student.enrollment
    ? `${student.enrollment.classLevel}${student.enrollment.classArmName ? ` ${student.enrollment.classArmName}` : ''}`
    : null;
  const account = ACCOUNT[student.user?.accountStatus ?? 'ACTIVE'] ?? ACCOUNT.ACTIVE;
  const facts: { label: string; value: ReactNode }[] = [
    { label: 'Class', value: cls ?? 'Not in a class' },
    { label: 'Session', value: student.enrollment?.academicYear ?? '—' },
    { label: 'Admitted', value: fmtDate(student.enrollment?.enrollmentDate) ?? '—' },
    { label: 'Age', value: age != null ? `${age} years` : '—' },
  ];

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden rounded-3xl border border-light-border bg-white dark:border-white/10 dark:bg-dark-surface"
    >
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <Photo student={student} />
        <div className="min-w-0 flex-1">
          <h1
            className="truncate font-semibold tracking-tight text-light-text-primary dark:text-dark-text-primary"
            style={{ fontSize: 'var(--text-page-title)' }}
          >
            {student.firstName} {student.middleName ? `${student.middleName} ` : ''}
            {student.lastName}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-light-text-secondary dark:text-neutral-300">
            {cls && (
              <span className="rounded-full bg-[var(--agora-blue)]/10 px-2.5 py-0.5 text-xs font-medium text-[var(--agora-blue)] dark:text-blue-300">
                {cls}
              </span>
            )}
            <CopyId value={student.uid} />
            <span className="inline-flex items-center gap-1.5 text-xs">
              <span className={cn('h-1.5 w-1.5 rounded-full', account.dot)} />
              {account.label}
            </span>
            {(gender || age != null) && (
              <span className="text-xs text-light-text-muted dark:text-neutral-400">
                {[gender, age != null ? `${age} yrs` : null].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>
        </div>
        <PermissionGate resource={PermissionResource.STUDENTS} type={PermissionType.WRITE}>
          <div className="flex shrink-0 flex-wrap gap-2 sm:self-start">
            {onResendSetup && (
              <Button variant="outline" size="sm" onClick={onResendSetup} disabled={isResending}>
                <Send className="mr-2 h-4 w-4" />
                {isResending ? 'Sending...' : 'Resend setup email'}
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={onEdit}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </div>
        </PermissionGate>
      </div>
      <dl className="grid grid-cols-2 border-t border-light-border dark:border-white/[0.06] sm:grid-cols-4">
        {facts.map((f, i) => (
          <div
            key={f.label}
            className={cn(
              'px-5 py-3.5 sm:px-6',
              i % 2 === 1 && 'border-l border-light-border dark:border-white/[0.06]',
              i >= 2 && 'border-t border-light-border dark:border-white/[0.06] sm:border-t-0',
              i === 2 && 'sm:border-l',
            )}
          >
            <dt className="text-xs text-light-text-muted dark:text-neutral-400">{f.label}</dt>
            <dd className="mt-0.5 truncate text-sm font-medium text-light-text-primary dark:text-dark-text-primary">{f.value}</dd>
          </div>
        ))}
      </dl>
    </motion.section>
  );
}

function Panel({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-3xl border border-light-border bg-white p-5 dark:border-white/10 dark:bg-dark-surface sm:p-6', className)}>
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-light-text-primary dark:text-dark-text-primary">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: { label: string; value?: ReactNode | null }[] }) {
  return (
    <dl className="divide-y divide-light-border dark:divide-white/[0.06]">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[9rem_minmax(0,1fr)] items-baseline gap-4 py-2.5">
          <dt className="text-sm text-light-text-muted dark:text-neutral-400">{r.label}</dt>
          <dd
            className={cn(
              'truncate text-sm',
              r.value ? 'text-light-text-primary dark:text-dark-text-primary' : 'text-light-text-muted dark:text-neutral-500',
            )}
          >
            {r.value || 'Not recorded'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function StudentProfileTab({ student }: { student: StudentWithEnrollment }) {
  const age = ageFrom(student.dateOfBirth);
  const email = student.user?.email || student.email;
  const phone = student.user?.phone || student.phone;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Panel title="About" className="lg:col-span-2">
        <Rows
          rows={[
            { label: 'First name', value: student.firstName },
            { label: 'Middle name', value: student.middleName },
            { label: 'Last name', value: student.lastName },
            {
              label: 'Date of birth',
              value: student.dateOfBirth ? `${fmtDate(student.dateOfBirth)}${age != null ? ` · ${age} years` : ''}` : null,
            },
            { label: 'Gender', value: genderLabel(student.gender) },
            { label: 'Nationality', value: student.nationality },
            { label: 'State', value: student.state },
            { label: 'Email', value: email ? <a className="hover:underline" href={`mailto:${email}`}>{email}</a> : null },
            { label: 'Phone', value: phone ? <a className="tabular-nums hover:underline" href={`tel:${phone}`}>{phone}</a> : null },
          ]}
        />
      </Panel>
      <div className="space-y-4">
        <Panel title="Enrollment">
          <Rows
            rows={[
              { label: 'School', value: student.enrollment?.school?.name },
              { label: 'Class', value: student.enrollment?.classLevel },
              { label: 'Arm', value: student.enrollment?.classArmName },
              { label: 'Session', value: student.enrollment?.academicYear },
              { label: 'Admitted', value: fmtDate(student.enrollment?.enrollmentDate) },
            ]}
          />
        </Panel>
        <p className="px-2 text-xs text-light-text-muted dark:text-neutral-500">
          Record created {fmtDate(student.createdAt)} · updated {fmtDate(student.updatedAt)}
          {student.profileLocked ? ' · profile locked' : ''}
        </p>
      </div>
    </div>
  );
}

function HealthTile({ icon, label, value, warn }: { icon: ReactNode; label: string; value?: string | null; warn?: boolean }) {
  const has = Boolean(value && value.trim());
  return (
    <div
      className={cn(
        'rounded-2xl border p-4',
        has && warn
          ? 'border-amber-200 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/[0.07]'
          : 'border-light-border dark:border-white/10',
      )}
    >
      <div className="flex items-center gap-2 text-xs text-light-text-muted dark:text-neutral-400">
        <span className={cn(has && warn ? 'text-amber-600 dark:text-amber-300' : '')}>{icon}</span>
        {label}
      </div>
      <p
        className={cn(
          'mt-2 text-sm',
          has ? 'font-medium text-light-text-primary dark:text-dark-text-primary' : 'text-light-text-muted dark:text-neutral-500',
        )}
      >
        {has ? value : 'None recorded'}
      </p>
    </div>
  );
}

export function StudentHealthTab({ student, onEdit }: { student: StudentWithEnrollment; onEdit: () => void }) {
  const h = student.healthInfo;
  const anything = h && Object.values(h).some((v) => typeof v === 'string' && v.trim());
  if (!anything) {
    return (
      <section className="rounded-3xl border border-dashed border-light-border px-6 py-14 text-center dark:border-white/15">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
          <Stethoscope className="h-5 w-5" />
        </div>
        <p className="font-medium text-light-text-primary dark:text-dark-text-primary">No health details yet</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-light-text-muted dark:text-neutral-400">
          Blood group, allergies and an emergency contact help staff act quickly if something happens at school.
        </p>
        <PermissionGate resource={PermissionResource.STUDENTS} type={PermissionType.WRITE}>
          <Button variant="outline" size="sm" className="mt-4" onClick={onEdit}>
            Add health details
          </Button>
        </PermissionGate>
      </section>
    );
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <HealthTile icon={<Droplet className="h-3.5 w-3.5" />} label="Blood group" value={h?.bloodGroup} />
        <HealthTile icon={<AlertTriangle className="h-3.5 w-3.5" />} label="Allergies" value={h?.allergies} warn />
        <HealthTile icon={<Pill className="h-3.5 w-3.5" />} label="Medications" value={h?.medications} warn />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Emergency contact">
          {h?.emergencyContact || h?.emergencyContactPhone ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-light-text-primary dark:text-dark-text-primary">{h?.emergencyContact || 'No name'}</p>
                <p className="text-sm tabular-nums text-light-text-muted dark:text-neutral-400">{h?.emergencyContactPhone || 'No phone number'}</p>
              </div>
              {h?.emergencyContactPhone && (
                <a
                  href={`tel:${h.emergencyContactPhone}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call
                </a>
              )}
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              No emergency contact on record
            </p>
          )}
        </Panel>
        <Panel title="Medical notes">
          <p
            className={cn(
              'whitespace-pre-wrap text-sm',
              h?.medicalNotes ? 'text-light-text-primary dark:text-dark-text-primary' : 'text-light-text-muted dark:text-neutral-500',
            )}
          >
            {h?.medicalNotes || 'None recorded'}
          </p>
        </Panel>
      </div>
    </div>
  );
}
