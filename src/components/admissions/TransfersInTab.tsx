'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownToLine, CheckCircle2, ExternalLink, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { TransitionLink } from '@/components/ui/PageTransition';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import {
  useCompleteTransferMutation,
  useGetIncomingTransferQuery,
  useGetIncomingTransfersQuery,
  useGetRecentlyAcceptedTransfersQuery,
  useGetTransferHistoricalGradesQuery,
  useInitiateTransferMutation,
  useRejectTransferMutation,
} from '@/lib/store/api/schoolAdminApi';
import { Drawer } from '@/components/bursary/Drawer';
import { Avatar, EmptyState, Panel, SkeletonRows, formatDate, listVariants, relativeDays, rowVariants } from '@/components/bursary/kit';
import { ClassPicker, Facts, ReasonBox, RecordsView, Section, StatusBadge, fieldCls } from './shared';

type Open = { kind: 'waiting'; transferId: string; preview?: any } | { kind: 'joined'; item: any } | null;

export function TransfersInTab({ schoolId }: { schoolId: string }) {
  const [open, setOpen] = useState<Open>(null);
  const { data: waitingRes, isLoading: loadingWaiting } = useGetIncomingTransfersQuery({ schoolId, status: 'APPROVED', page: 1, limit: 50 });
  const { data: joinedRes, isLoading: loadingJoined } = useGetRecentlyAcceptedTransfersQuery({ schoolId, page: 1, limit: 30 });
  const waiting = waitingRes?.data?.transfers ?? [];
  const joined = joinedRes?.data?.items ?? [];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <Panel title="Waiting to complete" description="Codes you've checked. Choose a class to finish enrolling them." bodyClassName="p-0">
          {loadingWaiting ? (
            <SkeletonRows rows={2} />
          ) : waiting.length === 0 ? (
            <p className="px-4 py-6 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              Nothing waiting. Enter a transfer code to start one.
            </p>
          ) : (
            <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
              {waiting.map((t: any) => (
                <motion.li key={t.id} variants={rowVariants}>
                  <button type="button" onClick={() => setOpen({ kind: 'waiting', transferId: t.id })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                    <Avatar name={`${t.student?.firstName} ${t.student?.lastName}`} image={t.student?.profileImage} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>
                        {t.student?.firstName} {t.student?.lastName}
                      </span>
                      <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                        From {t.fromSchool?.name ?? 'another school'}
                        {t.approvedAt ? ` · checked ${relativeDays(t.approvedAt)}` : ''}
                      </span>
                    </span>
                    <StatusBadge status="RECEIVING" label="Choose a class" />
                  </button>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </Panel>

        <Panel title="Joined by transfer" bodyClassName="p-0">
          {loadingJoined ? (
            <SkeletonRows rows={3} />
          ) : joined.length === 0 ? (
            <EmptyState icon={ArrowDownToLine} title="No transfers in yet" body="Students who join from another school show here, with their previous records." />
          ) : (
            <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
              {joined.map((t: any) => (
                <motion.li key={t.id} variants={rowVariants}>
                  <button type="button" onClick={() => setOpen({ kind: 'joined', item: t })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                    <Avatar name={`${t.student.firstName} ${t.student.lastName}`} image={t.student.profileImage} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>
                        {t.student.firstName} {t.student.lastName}
                      </span>
                      <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                        {[t.targetEnrollment?.classLevel, t.targetEnrollment?.classArmName].filter(Boolean).join(' ') || 'No class'} · from {t.fromSchool?.name}
                      </span>
                    </span>
                    <span className="hidden text-right sm:block" style={{ fontSize: 'var(--text-tiny)' }}>
                      {t.performanceSummary?.averagePercentage != null && (
                        <span className="block font-semibold text-[var(--light-text-primary)]">{t.performanceSummary.averagePercentage}% before</span>
                      )}
                      <span className="text-[var(--light-text-muted)]">{t.completedAt ? formatDate(t.completedAt) : ''}</span>
                    </span>
                  </button>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </Panel>
      </div>

      <PermissionGate resource={PermissionResource.TRANSFERS} type={PermissionType.WRITE}>
        <EnterCode schoolId={schoolId} onVerified={(preview) => setOpen({ kind: 'waiting', transferId: preview.transferId, preview })} />
      </PermissionGate>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.kind === 'joined' ? 'Joined by transfer' : 'Incoming transfer'} width={560}>
        {open?.kind === 'waiting' && <WaitingBody key={open.transferId} schoolId={schoolId} transferId={open.transferId} preview={open.preview} onDone={() => setOpen(null)} />}
        {open?.kind === 'joined' && <JoinedBody schoolId={schoolId} item={open.item} />}
      </Drawer>
    </div>
  );
}

function EnterCode({ schoolId, onVerified }: { schoolId: string; onVerified: (preview: any) => void }) {
  const [tac, setTac] = useState('');
  const [student, setStudent] = useState('');
  const [initiate, { isLoading }] = useInitiateTransferMutation();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await initiate({ schoolId, tac: tac.trim(), studentId: student.trim() }).unwrap();
      setTac('');
      setStudent('');
      if (/completed/i.test(res.data?.message ?? '')) toast.success('Transfer accepted: the student is now enrolled.');
      else onVerified(res.data);
    } catch (err: any) {
      toast.error(err?.data?.message || 'That code did not work');
    }
  };
  return (
    <Panel title="Receive a student" description="The previous school gives the family a transfer code and the student number.">
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
            Transfer code
          </span>
          <input className={`${fieldCls} font-mono uppercase`} placeholder="TAC-XXXXXXXX-XXXX" value={tac} onChange={(e) => setTac(e.target.value.toUpperCase())} />
        </label>
        <label className="block">
          <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
            Student number
          </span>
          <input className={fieldCls} placeholder="As shown with the code" value={student} onChange={(e) => setStudent(e.target.value)} />
        </label>
        <Button type="submit" variant="primary" className="w-full" disabled={!tac.trim() || !student.trim()} isLoading={isLoading}>
          <KeyRound className="mr-1.5 h-4 w-4" /> Check code
        </Button>
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          You&apos;ll see their records before deciding.
        </p>
      </form>
    </Panel>
  );
}

function WaitingBody({ schoolId, transferId, preview, onDone }: { schoolId: string; transferId: string; preview?: any; onDone: () => void }) {
  const { data, isLoading, isError } = useGetIncomingTransferQuery({ schoolId, transferId }, { skip: !!preview });
  const p = preview ?? data?.data;
  const [place, setPlace] = useState({ level: '', armId: '' });
  const [declining, setDeclining] = useState(false);
  const [done, setDone] = useState(false);
  const [complete, { isLoading: completing }] = useCompleteTransferMutation();
  const [reject, { isLoading: rejecting }] = useRejectTransferMutation();

  if (isError) return <p className="p-5 text-[var(--light-text-muted)]">This transfer is no longer waiting.</p>;
  if (isLoading || !p) return <div className="m-5 h-64 animate-pulse rounded-xl bg-slate-100" />;
  const s = p.studentData?.student ?? {};
  const fullName = [s.firstName, s.middleName, s.lastName].filter(Boolean).join(' ');

  const finish = async () => {
    try {
      await complete({ schoolId, transferId, targetClassLevel: place.level, classArmId: place.armId }).unwrap();
      setDone(true);
      toast.success(`${s.firstName} is now enrolled.`);
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not complete the transfer');
    }
  };
  const decline = async (reason: string) => {
    try {
      await reject({ schoolId, transferId, reason }).unwrap();
      toast.success('Declined. The student can still use the code at another school.');
      onDone();
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not decline');
    }
  };

  return (
    <div className="space-y-6 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={fullName || 'Student'} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>
            {fullName}
          </p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            {p.studentData?.enrollment?.classLevel} at {p.studentData?.fromSchool?.name}
          </p>
        </div>
        <StatusBadge status={done ? 'JOINED' : 'RECEIVING'} label={done ? 'Enrolled' : undefined} />
      </div>

      <Section title="Student">
        <Facts
          items={[
            ['Student number', s.uid],
            ['Date of birth', s.dateOfBirth ? formatDate(s.dateOfBirth) : null],
            ['Email', s.email],
            ['Phone', s.phone],
          ]}
        />
      </Section>

      <Section title="Records at the previous school">
        <RecordsView enrollments={p.studentData?.enrollments} />
      </Section>

      {(s.bloodGroup || s.allergies || s.medications || s.emergencyContact || s.medicalNotes) && (
        <Section title="Health">
          <Facts
            items={[
              ['Blood group', s.bloodGroup],
              ['Allergies', Array.isArray(s.allergies) ? s.allergies.join(', ') : s.allergies],
              ['Medication', Array.isArray(s.medications) ? s.medications.join(', ') : s.medications],
              ['Emergency contact', s.emergencyContact ? `${s.emergencyContact}${s.emergencyContactPhone ? ` (${s.emergencyContactPhone})` : ''}` : null],
              ['Notes', s.medicalNotes],
            ]}
          />
        </Section>
      )}

      {done ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="flex items-center gap-2 font-semibold text-emerald-800">
            <CheckCircle2 className="h-5 w-5" /> {s.firstName} has joined your school
          </p>
          <p className="text-emerald-900/80" style={{ fontSize: 'var(--text-small)' }}>
            They keep the same sign-in. Their old school has been told.
          </p>
          {s.id && (
            <TransitionLink href={`/dashboard/school/students/${s.id}`} className="inline-flex items-center gap-1 font-medium text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
              Open student profile <ExternalLink className="h-3.5 w-3.5" />
            </TransitionLink>
          )}
        </motion.div>
      ) : (
        <PermissionGate
          resource={PermissionResource.TRANSFERS}
          type={PermissionType.ADMIN}
          fallback={<p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Someone with Transfers full control completes or declines this.</p>}
        >
          <Section title="Place in a class">
            <ClassPicker schoolId={schoolId} value={place} onChange={setPlace} suggestLevel={p.studentData?.enrollment?.classLevel} />
            {declining ? (
              <ReasonBox
                note="They won't join. The code goes back to the student for another school; the school that issued it sees your reason."
                placeholder="e.g. No space left in JSS 2"
                busy={rejecting}
                onCancel={() => setDeclining(false)}
                onSubmit={decline}
              />
            ) : (
              <div className="flex items-center justify-between gap-2 pt-1">
                <button type="button" onClick={() => setDeclining(true)} className="font-medium text-rose-600 hover:underline" style={{ fontSize: 'var(--text-small)' }}>
                  Decline
                </button>
                <Button variant="primary" size="sm" disabled={!place.armId} isLoading={completing} onClick={finish}>
                  Complete transfer
                </Button>
              </div>
            )}
          </Section>
        </PermissionGate>
      )}
    </div>
  );
}

function JoinedBody({ schoolId, item }: { schoolId: string; item: any }) {
  const { data, isLoading } = useGetTransferHistoricalGradesQuery({ schoolId, transferId: item.id });
  const s = item.student;
  return (
    <div className="space-y-6 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={`${s.firstName} ${s.lastName}`} image={s.profileImage} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>
            {[s.firstName, s.middleName, s.lastName].filter(Boolean).join(' ')}
          </p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            Joined {item.completedAt ? formatDate(item.completedAt) : ''} from {item.fromSchool?.name}
          </p>
        </div>
        <StatusBadge status="JOINED" label="Joined" />
      </div>
      <Section title="Now">
        <Facts
          items={[
            ['Class', [item.targetEnrollment?.classLevel, item.targetEnrollment?.classArmName].filter(Boolean).join(' ')],
            ['Year', item.targetEnrollment?.academicYear],
            ['Before', item.sourceEnrollment ? `${item.sourceEnrollment.classLevel} (${item.sourceEnrollment.academicYear})` : null],
            ['Average before', item.performanceSummary?.averagePercentage != null ? `${item.performanceSummary.averagePercentage}%` : null],
          ]}
        />
        <TransitionLink href={`/dashboard/school/students/${s.id}`} className="inline-flex items-center gap-1 font-medium text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
          Open student profile <ExternalLink className="h-3.5 w-3.5" />
        </TransitionLink>
      </Section>
      <Section title={`Records at ${item.fromSchool?.name ?? 'the previous school'}`}>
        {isLoading ? <div className="h-24 animate-pulse rounded-xl bg-slate-100" /> : <RecordsView enrollments={data?.data?.enrollments} />}
      </Section>
    </div>
  );
}
