'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, CheckCircle2, ExternalLink, FileText, Inbox, Mail, Phone } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { TransitionLink } from '@/components/ui/PageTransition';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import {
  useApproveAdmissionApplicationMutation,
  useGetAdmissionApplicationsQuery,
  useRejectAdmissionApplicationMutation,
} from '@/lib/store/api/schoolAdminApi';
import {
  useGetOfferDraftQuery,
  useInviteToScreeningMutation,
  useRecordScreeningMutation,
  useSendOfferMutation,
} from '@/lib/store/api/admissionStagesApi';
import { Drawer } from '@/components/bursary/Drawer';
import { Avatar, EmptyState, FilterChips, Panel, SkeletonRows, formatDate, listVariants, relativeDays, rowVariants } from '@/components/bursary/kit';
import { cn } from '@/lib/utils';
import { ClassPicker, CodeBox, Facts, ReasonBox, Section, StatusBadge, WhatsAppButton, fieldCls, type Badge } from './shared';

type Group = 'NEW' | 'IN_PROGRESS' | 'ADMITTED' | 'CLOSED';
const GROUP_OF: Record<string, Group> = {
  PENDING: 'NEW',
  SCREENING: 'IN_PROGRESS',
  OFFERED: 'IN_PROGRESS',
  OFFER_ACCEPTED: 'IN_PROGRESS',
  ACCEPTED: 'ADMITTED',
  DECLINED: 'CLOSED',
  WITHDRAWN: 'CLOSED',
};
const OPEN = ['PENDING', 'SCREENING', 'OFFERED', 'OFFER_ACCEPTED'];
const name = (a: any) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ');
const small = { fontSize: 'var(--text-small)' } as const;
const muted = 'text-[var(--light-text-muted)]';
const when = (d: string) =>
  new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' });
const offerExpired = (a: any) => a.status === 'OFFERED' && a.offerExpiresAt && new Date(a.offerExpiresAt).getTime() < Date.now();

function badgeOf(a: any): { status: Badge; label?: string } {
  switch (a.status) {
    case 'PENDING':
      return { status: 'NEW' };
    case 'SCREENING':
      return { status: 'SCREENING', label: a.screeningResult === 'PASSED' ? 'Passed' : a.screeningResult === 'FAILED' ? 'Did not pass' : a.screeningType === 'EXAM' ? 'Entrance exam' : 'Interview' };
    case 'OFFERED':
      return offerExpired(a) ? { status: 'EXPIRED', label: 'Offer expired' } : { status: 'OFFERED' };
    case 'OFFER_ACCEPTED':
      return { status: 'OFFER_ACCEPTED' };
    case 'ACCEPTED':
      return { status: 'ADMITTED' };
    case 'WITHDRAWN':
      return { status: 'WITHDRAWN', label: 'Family declined' };
    default:
      return { status: 'DECLINED' };
  }
}

/** One line under the name: what's happening at this step */
function stepLine(a: any) {
  if (a.status === 'SCREENING' && a.screeningAt) {
    const what = a.screeningType === 'EXAM' ? 'Exam' : 'Interview';
    return a.screeningResult ? `${what} done${a.screeningScore ? ` · ${a.screeningScore}` : ''}` : `${what} ${when(a.screeningAt)}`;
  }
  if (a.status === 'OFFERED' && a.offerExpiresAt) return offerExpired(a) ? `Offer expired ${formatDate(a.offerExpiresAt)}` : `Reply by ${formatDate(a.offerExpiresAt)}`;
  if (a.status === 'OFFER_ACCEPTED') return 'Ready to enrol';
  return `Applied ${relativeDays(a.createdAt)}`;
}

export function ApplicationsTab({ schoolId }: { schoolId: string }) {
  const [group, setGroup] = useState<Group>('NEW');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  // Every application, so each step's count shows and the drawer follows one through its steps
  const { data, isLoading } = useGetAdmissionApplicationsQuery({ schoolId });
  const all: any[] = useMemo(() => data?.data ?? [], [data]);
  const counts = useMemo(() => {
    const c: Record<Group, number> = { NEW: 0, IN_PROGRESS: 0, ADMITTED: 0, CLOSED: 0 };
    for (const a of all) c[GROUP_OF[a.status] ?? 'CLOSED']++;
    return c;
  }, [all]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const inGroup = all.filter((a) => (GROUP_OF[a.status] ?? 'CLOSED') === group);
    return q ? inGroup.filter((a) => `${name(a)} ${a.email ?? ''} ${a.parentEmail ?? ''} ${a.parentPhone ?? ''}`.toLowerCase().includes(q)) : inGroup;
  }, [all, group, search]);
  const open = openId ? all.find((a) => a.id === openId) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterChips<Group>
          value={group}
          onChange={setGroup}
          options={[
            { value: 'NEW', label: 'New', count: counts.NEW },
            { value: 'IN_PROGRESS', label: 'In progress', count: counts.IN_PROGRESS },
            { value: 'ADMITTED', label: 'Admitted' },
            { value: 'CLOSED', label: 'Closed' },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or phone" containerClassName="sm:w-72" size="md" />
      </div>

      <Panel bodyClassName="p-0">
        {isLoading ? (
          <SkeletonRows />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={
              search
                ? 'No matches'
                : { NEW: 'No new applications', IN_PROGRESS: 'Nobody between steps', ADMITTED: 'Nobody admitted from applications yet', CLOSED: 'Nothing closed yet' }[group]
            }
            body={
              search
                ? 'Try another name or clear the search.'
                : group === 'NEW'
                  ? 'Share your admission link and new applications land here.'
                  : group === 'IN_PROGRESS'
                    ? 'Children invited to an exam or interview, or sent an offer, wait here.'
                    : undefined
            }
          />
        ) : (
          <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
            {rows.map((a) => {
              const b = badgeOf(a);
              return (
                <motion.li key={a.id} variants={rowVariants}>
                  <button type="button" onClick={() => setOpenId(a.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50">
                    <Avatar name={name(a)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-body)' }}>
                        {name(a)}
                      </span>
                      <span className={cn('block truncate', muted)} style={small}>
                        {a.classLevel ? `For ${a.classLevel}` : 'Class not chosen'} · {a.parentName || a.parentEmail || a.email}
                        {a.feeAmount && OPEN.includes(a.status) ? (a.feePaidAt ? ' · Fee paid' : ' · Fee not paid') : ''}
                      </span>
                    </span>
                    <span className={cn('hidden text-right sm:block', muted)} style={{ fontSize: 'var(--text-tiny)' }}>
                      {OPEN.includes(a.status) ? stepLine(a) : a.reviewedAt || a.respondedAt ? formatDate(a.reviewedAt ?? a.respondedAt) : ''}
                    </span>
                    <StatusBadge status={b.status} label={b.label} />
                  </button>
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </Panel>

      <Drawer open={!!open} onClose={() => setOpenId(null)} title="Application">
        {open && <ApplicationBody key={open.id} app={open} schoolId={schoolId} onDone={() => setOpenId(null)} />}
      </Drawer>
    </div>
  );
}

type Mode = null | 'screen' | 'result' | 'offer' | 'enrol' | 'decline';

const STEP_LABEL: Record<string, string> = {
  SCREENING: 'Invited',
  SCREENING_MOVED: 'Moved',
  SCREENING_RESULT: 'Result',
  OFFERED: 'Offer sent',
  OFFER_RESENT: 'Offer sent again',
  OFFER_ACCEPTED: 'Family accepted',
  OFFER_DECLINED: 'Family declined',
  ENROLLED: 'Enrolled',
  DECLINED: 'Declined',
  FEE_PAID: 'Fee paid',
};

function ApplicationBody({ app, schoolId, onDone }: { app: any; schoolId: string; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>(app.status === 'OFFER_ACCEPTED' ? 'enrol' : null);
  const [admitted, setAdmitted] = useState<{ publicId: string; id: string } | null>(null);
  const contact = app.email || app.parentEmail;
  const b = badgeOf(app);
  const isOpen = OPEN.includes(app.status);
  const timeline: Array<{ at: string; stage: string; by?: string; note?: string }> = Array.isArray(app.timeline) ? app.timeline : [];

  return (
    <div className="space-y-6 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={name(app)} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>
            {name(app)}
          </p>
          <p className={muted} style={small}>
            Applied {formatDate(app.createdAt)}
            {app.classLevel ? ` for ${app.classLevel}` : ''}
          </p>
        </div>
        <StatusBadge status={admitted ? 'ADMITTED' : b.status} label={admitted ? undefined : b.label} />
      </div>

      {app.feeAmount && (
        <p
          className={cn('rounded-xl px-3 py-2', app.feePaidAt ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900')}
          style={small}
        >
          {app.feePaidAt
            ? `Application fee of ₦${Number(app.feeAmount).toLocaleString('en-NG')} paid online ${formatDate(app.feePaidAt)}. It settles to your payout account.`
            : `Application fee of ₦${Number(app.feeAmount).toLocaleString('en-NG')} not paid yet. The family can pay from their application page.`}
        </p>
      )}

      {/* Where it stands */}
      {app.screeningAt && (
        <Section title={app.screeningType === 'EXAM' ? 'Entrance exam' : 'Interview'}>
          <Facts
            items={[
              ['When', when(app.screeningAt)],
              ['Where', app.screeningVenue],
              ['Told the family', app.screeningNote],
              ['Result', app.screeningResult ? `${app.screeningResult === 'PASSED' ? 'Passed' : 'Did not pass'}${app.screeningScore ? ` · ${app.screeningScore}` : ''}` : 'Not recorded yet'],
              ['Staff notes', app.screeningRemarks],
            ]}
          />
        </Section>
      )}
      {app.offeredAt && (
        <Section title="Offer">
          <Facts
            items={[
              ['Sent', formatDate(app.offeredAt)],
              ['Reply by', app.offerExpiresAt ? `${formatDate(app.offerExpiresAt)}${offerExpired(app) ? ' (expired)' : ''}` : null],
              ['Family answered', app.respondedAt ? `${formatDate(app.respondedAt)}${app.familyNote ? `: ${app.familyNote}` : ''}` : null],
            ]}
          />
          {app.offerLetter && (
            <details className="rounded-xl border border-[var(--light-border)] p-3" style={small}>
              <summary className="flex cursor-pointer items-center gap-1.5 font-medium">
                <FileText className="h-4 w-4" /> The letter
              </summary>
              <p className="mt-2 whitespace-pre-wrap text-[var(--light-text-secondary)]">{app.offerLetter}</p>
            </details>
          )}
        </Section>
      )}

      <Section title="Child">
        <Facts
          items={[
            ['Date of birth', app.dateOfBirth && !app.dateOfBirth.startsWith('1970') ? formatDate(app.dateOfBirth) : null],
            ['Gender', app.gender && app.gender !== 'UNSPECIFIED' ? app.gender.charAt(0) + app.gender.slice(1).toLowerCase() : null],
            ['Nationality', app.nationality],
            ['State of origin', app.state],
            ['Email', app.email],
            ['Phone', app.phone],
            ['Address', app.address],
          ]}
        />
      </Section>

      <Section title="Parent or guardian">
        <Facts items={[['Name', app.parentName], ['Relationship', app.parentRelationship], ['Phone', app.parentPhone], ['Email', app.parentEmail]]} />
        <div className="flex flex-wrap gap-2">
          {app.parentPhone && (
            <>
              <WhatsAppButton phone={app.parentPhone} label="WhatsApp" text={`Hello ${app.parentName || ''}, this is about ${app.firstName}'s application.`} />
              <a href={`tel:${app.parentPhone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--light-border)] px-3 py-1.5 font-medium hover:bg-slate-50" style={small}>
                <Phone className="h-4 w-4" /> Call
              </a>
            </>
          )}
          {contact && (
            <a href={`mailto:${contact}`} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--light-border)] px-3 py-1.5 font-medium hover:bg-slate-50" style={small}>
              <Mail className="h-4 w-4" /> Email
            </a>
          )}
        </div>
      </Section>

      {(app.bloodGroup || app.allergies || app.medications || app.emergencyContact || app.medicalNotes) && (
        <Section title="Health">
          <Facts
            items={[
              ['Blood group', app.bloodGroup],
              ['Allergies', app.allergies],
              ['Medication', app.medications],
              ['Emergency contact', app.emergencyContact ? `${app.emergencyContact}${app.emergencyContactPhone ? ` (${app.emergencyContactPhone})` : ''}` : null],
              ['Notes', app.medicalNotes],
            ]}
          />
        </Section>
      )}

      {timeline.length > 0 && (
        <Section title="Steps so far">
          <ol className="space-y-1.5" style={small}>
            {timeline.map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className={cn('w-20 shrink-0 tabular-nums', muted)}>{formatDate(t.at)}</span>
                <span>
                  <span className="font-medium">{STEP_LABEL[t.stage] ?? t.stage}</span>
                  {t.note && <span className="text-[var(--light-text-secondary)]"> · {t.note}</span>}
                  {t.by && <span className={muted}> · {t.by}</span>}
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {admitted ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="flex items-center gap-2 font-semibold text-emerald-800">
            <CheckCircle2 className="h-5 w-5" /> {app.firstName} is now a student
          </p>
          {admitted.publicId && <CodeBox label="Schoolbud ID" value={admitted.publicId} />}
          <p className="text-emerald-900/80" style={small}>
            We emailed the family this ID{app.email ? ', and the student a link to set a password' : ''}.
          </p>
          {admitted.id && (
            <TransitionLink href={`/dashboard/school/students/${admitted.id}`} className="inline-flex items-center gap-1 font-medium text-[var(--agora-blue)]" style={small}>
              Open student profile <ExternalLink className="h-3.5 w-3.5" />
            </TransitionLink>
          )}
        </motion.div>
      ) : isOpen ? (
        <PermissionGate
          resource={PermissionResource.STUDENTS}
          type={PermissionType.WRITE}
          fallback={<p className={muted} style={small}>Someone who can add students decides on this application.</p>}
        >
          <Section title="Next step">
            {mode === 'screen' ? (
              <ScreeningForm app={app} schoolId={schoolId} onDone={() => setMode(null)} />
            ) : mode === 'result' ? (
              <ResultForm app={app} schoolId={schoolId} onDone={() => setMode(null)} />
            ) : mode === 'offer' ? (
              <OfferForm app={app} schoolId={schoolId} onDone={() => setMode(null)} />
            ) : mode === 'enrol' ? (
              <EnrolForm app={app} schoolId={schoolId} onCancel={() => setMode(null)} onAdmitted={setAdmitted} />
            ) : mode === 'decline' ? (
              <DeclineForm app={app} schoolId={schoolId} onCancel={() => setMode(null)} onDone={onDone} />
            ) : (
              <NextSteps app={app} onPick={setMode} />
            )}
          </Section>
        </PermissionGate>
      ) : app.status === 'DECLINED' ? (
        <Section title="Decision">
          <p className="rounded-xl bg-slate-50 p-3 text-[var(--light-text-secondary)]" style={small}>
            Declined {app.reviewedAt ? formatDate(app.reviewedAt) : ''}: {app.rejectionReason || 'no reason given'}
          </p>
        </Section>
      ) : app.status === 'WITHDRAWN' ? (
        <Section title="Decision">
          <p className="rounded-xl bg-slate-50 p-3 text-[var(--light-text-secondary)]" style={small}>
            The family turned down the offer {app.respondedAt ? formatDate(app.respondedAt) : ''}
            {app.familyNote ? `: ${app.familyNote}` : '.'}
          </p>
        </Section>
      ) : (
        <Section title="Decision">
          <p className="text-[var(--light-text-secondary)]" style={small}>
            Admitted {app.reviewedAt ? formatDate(app.reviewedAt) : ''}.
          </p>
        </Section>
      )}
    </div>
  );
}

/** The buttons for what can happen next at this step; the usual next one is the main button. */
function NextSteps({ app, onPick }: { app: any; onPick: (m: Mode) => void }) {
  const s = app.status;
  const main: { mode: Mode; label: string } =
    s === 'PENDING'
      ? { mode: 'screen', label: 'Invite to exam or interview' }
      : s === 'SCREENING' && !app.screeningResult
        ? { mode: 'result', label: 'Record the result' }
        : s === 'SCREENING'
          ? { mode: 'offer', label: 'Send an offer' }
          : s === 'OFFERED'
            ? { mode: 'enrol', label: 'Enrol now' }
            : { mode: 'enrol', label: 'Enrol' };
  const others: Array<{ mode: Mode; label: string }> = [
    ...(s === 'PENDING' ? [{ mode: 'offer' as Mode, label: 'Send an offer' }, { mode: 'enrol' as Mode, label: 'Enrol straight away' }] : []),
    ...(s === 'SCREENING' ? [{ mode: 'screen' as Mode, label: 'Change the time' }] : []),
    ...(s === 'SCREENING' && app.screeningResult ? [{ mode: 'result' as Mode, label: 'Change the result' }, { mode: 'enrol' as Mode, label: 'Enrol straight away' }] : []),
    ...(s === 'OFFERED' ? [{ mode: 'offer' as Mode, label: offerExpired(app) ? 'Send a new offer' : 'Change and resend the offer' }] : []),
  ];
  return (
    <div className="space-y-3">
      {s === 'OFFERED' && (
        <p className={muted} style={small}>
          {offerExpired(app)
            ? 'The family did not answer in time. Send a new offer, enrol them if they accepted another way, or decline.'
            : 'Waiting for the family to answer from their application page. If they accept another way, enrol them now.'}
        </p>
      )}
      {s === 'OFFER_ACCEPTED' && <p className="text-teal-800" style={small}>The family accepted the offer. Enrol {app.firstName} to give them their place.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={() => onPick(main.mode)}>
          {main.label}
        </Button>
        {others.map((o) => (
          <Button key={o.label} variant="outline" size="sm" onClick={() => onPick(o.mode)}>
            {o.label}
          </Button>
        ))}
      </div>
      <button type="button" onClick={() => onPick('decline')} className="font-medium text-rose-600 hover:underline" style={small}>
        Decline
      </button>
    </div>
  );
}

function FormActions({ busy, disabled, label, onCancel, onSubmit }: { busy: boolean; disabled?: boolean; label: string; onCancel: () => void; onSubmit: () => void }) {
  return (
    <div className="flex justify-end gap-2 pt-1">
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Cancel
      </Button>
      <Button variant="primary" size="sm" disabled={disabled} isLoading={busy} onClick={onSubmit}>
        {label}
      </Button>
    </div>
  );
}

function ScreeningForm({ app, schoolId, onDone }: { app: any; schoolId: string; onDone: () => void }) {
  const toLocal = (d?: string) => (d ? new Date(new Date(d).getTime() + 3_600_000).toISOString().slice(0, 16) : '');
  const [type, setType] = useState<'EXAM' | 'INTERVIEW'>(app.screeningType ?? 'INTERVIEW');
  const [at, setAt] = useState(toLocal(app.screeningAt));
  const [venue, setVenue] = useState(app.screeningVenue ?? '');
  const [note, setNote] = useState(app.screeningNote ?? '');
  const [invite, { isLoading }] = useInviteToScreeningMutation();
  const submit = async () => {
    try {
      // The picked time is Lagos time
      await invite({ schoolId, id: app.id, type, at: `${at}:00+01:00`, venue: venue.trim() || undefined, note: note.trim() || undefined }).unwrap();
      toast.success('Invitation sent to the family');
      onDone();
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not send the invitation');
    }
  };
  return (
    <div className="space-y-3" style={small}>
      <div className="flex gap-2">
        {(['INTERVIEW', 'EXAM'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={cn('rounded-lg border px-3 py-1.5 font-medium', type === t ? 'border-[var(--agora-blue)] bg-blue-50 text-[var(--agora-blue)]' : 'border-[var(--light-border)]')}
          >
            {t === 'EXAM' ? 'Entrance exam' : 'Interview'}
          </button>
        ))}
      </div>
      <label className="block space-y-1">
        <span className="font-medium">When</span>
        <input type="datetime-local" className={fieldCls} value={at} onChange={(e) => setAt(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Where (optional)</span>
        <input className={fieldCls} value={venue} maxLength={200} placeholder="e.g. Main hall, Block B" onChange={(e) => setVenue(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">For the family (optional)</span>
        <textarea className={cn(fieldCls, 'resize-none')} rows={3} maxLength={1000} value={note} placeholder="e.g. Bring a pencil and the birth certificate" onChange={(e) => setNote(e.target.value)} />
      </label>
      <FormActions busy={isLoading} disabled={!at} label={app.status === 'SCREENING' ? 'Send the new time' : 'Send invitation'} onCancel={onDone} onSubmit={submit} />
    </div>
  );
}

function ResultForm({ app, schoolId, onDone }: { app: any; schoolId: string; onDone: () => void }) {
  const [result, setResult] = useState<'PASSED' | 'FAILED' | null>(app.screeningResult ?? null);
  const [score, setScore] = useState(app.screeningScore ?? '');
  const [remarks, setRemarks] = useState(app.screeningRemarks ?? '');
  const [save, { isLoading }] = useRecordScreeningMutation();
  const submit = async () => {
    if (!result) return;
    try {
      await save({ schoolId, id: app.id, result, score: score.trim() || undefined, remarks: remarks.trim() || undefined }).unwrap();
      toast.success('Result saved. The family is not told until you send an offer or decline.');
      onDone();
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not save the result');
    }
  };
  return (
    <div className="space-y-3" style={small}>
      <div className="flex gap-2">
        {(['PASSED', 'FAILED'] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setResult(r)}
            className={cn(
              'rounded-lg border px-3 py-1.5 font-medium',
              result === r ? (r === 'PASSED' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-rose-500 bg-rose-50 text-rose-700') : 'border-[var(--light-border)]',
            )}
          >
            {r === 'PASSED' ? 'Passed' : 'Did not pass'}
          </button>
        ))}
      </div>
      <label className="block space-y-1">
        <span className="font-medium">Score (optional)</span>
        <input className={fieldCls} value={score} maxLength={50} placeholder="e.g. 68/100" onChange={(e) => setScore(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Notes for staff (optional)</span>
        <textarea className={cn(fieldCls, 'resize-none')} rows={2} maxLength={1000} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
      </label>
      <FormActions busy={isLoading} disabled={!result} label="Save result" onCancel={onDone} onSubmit={submit} />
    </div>
  );
}

function OfferForm({ app, schoolId, onDone }: { app: any; schoolId: string; onDone: () => void }) {
  const [place, setPlace] = useState({ level: '', armId: app.offerClassArmId ?? app.classArmId ?? '' });
  const [expires, setExpires] = useState('');
  const [letter, setLetter] = useState<string | null>(null);
  const [today] = useState(() => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10));
  const { currentData: draft, isFetching } = useGetOfferDraftQuery(
    { schoolId, id: app.id, classArmId: place.armId || undefined, expires: expires || undefined },
    { skip: !place.armId },
  );
  const [send, { isLoading }] = useSendOfferMutation();
  const d = draft?.data;
  const lagosDay = (iso: string) => new Date(new Date(iso).getTime() + 3_600_000).toISOString().slice(0, 10);

  const submit = async () => {
    try {
      await send({ schoolId, id: app.id, classArmId: place.armId, expires: expires || (d ? lagosDay(d.expiresAt) : undefined), letter: letter ?? d?.letter }).unwrap();
      toast.success('Offer sent. The family can accept it from their application page.');
      onDone();
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not send the offer');
    }
  };
  return (
    <div className="space-y-3" style={small}>
      <ClassPicker schoolId={schoolId} value={place} onChange={(v) => { setPlace(v); setLetter(null); }} suggestLevel={app.classLevel} />
      <label className="block space-y-1">
        <span className="flex items-center gap-1.5 font-medium">
          <CalendarClock className="h-4 w-4" /> Reply by
        </span>
        <input
          type="date"
          className={fieldCls}
          value={expires || (d ? lagosDay(d.expiresAt) : '')}
          min={today}
          onChange={(e) => { setExpires(e.target.value); setLetter(null); }}
        />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Letter</span>
        <textarea
          className={cn(fieldCls, 'min-h-[14rem] font-[inherit]')}
          value={letter ?? d?.letter ?? (isFetching ? 'Writing the letter…' : place.armId ? '' : 'Pick the class first.')}
          disabled={!d}
          onChange={(e) => setLetter(e.target.value)}
        />
        <span className={cn('block text-xs', muted)}>Edit it for this family if you like. Change the usual wording under Settings, Admissions.</span>
      </label>
      <FormActions busy={isLoading} disabled={!place.armId || !d} label="Send offer" onCancel={onDone} onSubmit={submit} />
    </div>
  );
}

function EnrolForm({ app, schoolId, onCancel, onAdmitted }: { app: any; schoolId: string; onCancel: () => void; onAdmitted: (v: { publicId: string; id: string }) => void }) {
  const [place, setPlace] = useState({ level: '', armId: app.offerClassArmId ?? app.classArmId ?? '' });
  const [approve, { isLoading }] = useApproveAdmissionApplicationMutation();
  const admit = async () => {
    try {
      const res = await approve({ schoolId, applicationId: app.id, classLevel: place.level, classArmId: place.armId }).unwrap();
      onAdmitted({ publicId: res.data?.publicId, id: res.data?.id });
      toast.success(`${app.firstName} is admitted. The family has been emailed.`);
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not admit');
    }
  };
  return (
    <div className="space-y-3">
      <ClassPicker schoolId={schoolId} value={place} onChange={setPlace} suggestLevel={app.classLevel} />
      <FormActions busy={isLoading} disabled={!place.armId} label={`Admit to ${place.armId ? 'this class' : '…'}`} onCancel={onCancel} onSubmit={admit} />
    </div>
  );
}

function DeclineForm({ app, schoolId, onCancel, onDone }: { app: any; schoolId: string; onCancel: () => void; onDone: () => void }) {
  const [reject, { isLoading }] = useRejectAdmissionApplicationMutation();
  const decline = async (reason: string) => {
    try {
      await reject({ schoolId, applicationId: app.id, reason }).unwrap();
      toast.success('Declined. The family has been emailed your reason.');
      onDone();
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not decline');
    }
  };
  return (
    <ReasonBox
      note={app.status === 'OFFER_ACCEPTED' || app.status === 'OFFERED' ? 'This withdraws the offer. The family gets an email with your reason.' : 'The family gets an email with your reason.'}
      placeholder="e.g. Primary 3 is full for this session"
      busy={isLoading}
      onCancel={onCancel}
      onSubmit={decline}
    />
  );
}
