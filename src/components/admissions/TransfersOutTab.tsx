'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpFromLine, KeyRound, Mail, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import {
  useGenerateTacMutation,
  useGetOutgoingTransfersQuery,
  useGetStudentsQuery,
  useGetTransferHistoricalGradesQuery,
  useRevokeTacMutation,
} from '@/lib/store/api/schoolAdminApi';
import { Drawer } from '@/components/bursary/Drawer';
import { Avatar, EmptyState, FilterChips, Panel, SkeletonRows, formatDate, listVariants, rowVariants } from '@/components/bursary/kit';
import { FinanceGate, FinanceGateModal, financeGateFrom } from '@/components/bursary/FinanceGateModal';
import { Badge, CodeBox, Facts, RecordsView, Section, StatusBadge, WhatsAppButton, fieldCls } from './shared';

type Filter = 'ACTIVE' | 'COMPLETED' | 'CLOSED';
type Issued = {
  transferId: string;
  tac: string;
  studentId: string;
  studentName: string;
  expiresAt: string | null;
  leaving?: boolean;
  guardians?: Array<{ name: string; relationship: string | null; phone: string | null; email: string | null }>;
};

function badgeOf(t: any): { status: Badge; label?: string } {
  if (t.status === 'COMPLETED') return { status: 'JOINED', label: 'Moved' };
  if (t.status === 'CANCELLED' || t.status === 'REJECTED') return { status: 'WITHDRAWN' };
  if (t.tacExpiresAt && new Date(t.tacExpiresAt) < new Date()) return { status: 'EXPIRED' };
  if (t.status === 'APPROVED') return { status: 'RECEIVING' };
  return { status: 'ISSUED' };
}

export function shareText(x: { studentName: string; tac: string; studentId: string; expiresAt: string | null }, schoolName?: string) {
  return (
    `Transfer code for ${x.studentName}${schoolName ? ` from ${schoolName}` : ''}: ${x.tac}\n` +
    `Student number: ${x.studentId}\n` +
    `Give both to the new school.${x.expiresAt ? ` Valid until ${formatDate(x.expiresAt)}.` : ''}`
  );
}

export function TransfersOutTab({ schoolId, schoolName }: { schoolId: string; schoolName?: string }) {
  const [filter, setFilter] = useState<Filter>('ACTIVE');
  const [search, setSearch] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [open, setOpen] = useState<any | null>(null);
  const { data, isLoading } = useGetOutgoingTransfersQuery({ schoolId, page: 1, limit: 100 });
  const all = data?.data?.transfers ?? [];
  const counts = useMemo(() => ({ ACTIVE: all.filter((t: any) => ['PENDING', 'APPROVED'].includes(t.status)).length }), [all]);
  const rows = useMemo(() => {
    const want = filter === 'ACTIVE' ? ['PENDING', 'APPROVED'] : filter === 'COMPLETED' ? ['COMPLETED'] : ['CANCELLED', 'REJECTED'];
    const q = search.trim().toLowerCase();
    return all
      .filter((t: any) => want.includes(t.status))
      .filter((t: any) => !q || `${t.student?.firstName} ${t.student?.lastName} ${t.student?.uid} ${t.tac ?? ''} ${t.toSchool?.name ?? ''}`.toLowerCase().includes(q));
  }, [all, filter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterChips<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'ACTIVE', label: 'Open codes', count: counts.ACTIVE },
            { value: 'COMPLETED', label: 'Moved' },
            { value: 'CLOSED', label: 'Withdrawn' },
          ]}
        />
        <div className="flex gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search student, code or school" containerClassName="sm:w-64" size="md" />
          <PermissionGate resource={PermissionResource.TRANSFERS} type={PermissionType.WRITE}>
            <Button variant="primary" size="sm" className="h-9 whitespace-nowrap" onClick={() => setIssuing(true)}>
              <KeyRound className="mr-1.5 h-4 w-4" /> Issue a code
            </Button>
          </PermissionGate>
        </div>
      </div>

      <Panel bodyClassName="p-0">
        {isLoading ? (
          <SkeletonRows />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ArrowUpFromLine}
            title={search ? 'No matches' : filter === 'ACTIVE' ? 'No open transfer codes' : filter === 'COMPLETED' ? 'Nobody has moved yet' : 'Nothing withdrawn'}
            body={!search && filter === 'ACTIVE' ? 'When a student is leaving, issue a code. They give it to their new school, which takes them over with their records.' : undefined}
          />
        ) : (
          <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
            {rows.map((t: any) => {
              const b = badgeOf(t);
              const cls = t.student?.enrollments?.[0];
              return (
                <motion.li key={t.id} variants={rowVariants}>
                  <button type="button" onClick={() => setOpen(t)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                    <Avatar name={`${t.student?.firstName} ${t.student?.lastName}`} image={t.student?.profileImage} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" style={{ fontSize: 'var(--text-body)' }}>
                        {t.student?.firstName} {t.student?.lastName}
                      </span>
                      <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                        {[cls?.classLevel, cls?.classArm?.name].filter(Boolean).join(' ') || t.student?.uid}
                        {t.toSchool?.name ? ` → ${t.toSchool.name}` : ''}
                        {t.status === 'PENDING' && t.rejectionReason ? ` · a school declined: ${t.rejectionReason}` : ''}
                      </span>
                    </span>
                    {t.tac && t.status !== 'COMPLETED' && (
                      <code className="hidden rounded bg-slate-100 px-2 py-0.5 font-mono text-[var(--light-text-secondary)] md:block" style={{ fontSize: 'var(--text-tiny)' }}>
                        {t.tac}
                      </code>
                    )}
                    <StatusBadge {...b} />
                  </button>
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </Panel>

      <Drawer open={issuing} onClose={() => setIssuing(false)} title="Issue a transfer code">
        {issuing && <IssueBody schoolId={schoolId} schoolName={schoolName} />}
      </Drawer>
      <Drawer open={!!open} onClose={() => setOpen(null)} title="Transfer out">
        {open && <OutBody key={open.id} schoolId={schoolId} schoolName={schoolName} t={open} onDone={() => setOpen(null)} />}
      </Drawer>
    </div>
  );
}

function IssueBody({ schoolId, schoolName }: { schoolId: string; schoolName?: string }) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const [picked, setPicked] = useState<{ id: string; name: string; uid: string; cls?: string } | null>(null);
  // Leavers (graduated, left, expelled) get a 12-month leaving code instead of a transfer code
  const [who, setWho] = useState<'current' | 'left'>('current');
  const [reason, setReason] = useState('');
  const [issued, setIssued] = useState<Issued | null>(null);
  const [gate, setGate] = useState<FinanceGate | null>(null);
  const { data, isFetching } = useGetStudentsQuery(
    { schoolId, page: 1, limit: 8, search: debounced || undefined, status: who === 'left' ? 'left' : undefined },
    { skip: !!picked || !debounced },
  );
  const [generate, { isLoading }] = useGenerateTacMutation();

  const issue = async (financeOverrideReason?: string) => {
    if (!picked) return;
    try {
      const res = await generate({ schoolId, studentId: picked.id, reason: reason.trim() || undefined, financeOverrideReason }).unwrap();
      setGate(null);
      setIssued(res.data as Issued);
    } catch (e: any) {
      const g = financeGateFrom(e);
      if (g) return setGate({ ...g, studentId: picked.id, studentName: picked.name });
      toast.error(e?.data?.message || 'Could not issue a code');
    }
  };

  if (issued) {
    const text = shareText(issued, schoolName);
    const phones = (issued.guardians ?? []).filter((g) => g.phone);
    const emailed = (issued.guardians ?? []).filter((g) => g.email).map((g) => g.name);
    return (
      <div className="space-y-5 p-5">
        <div>
          <p className="font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>
            Code ready for {issued.studentName}
          </p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            {issued.leaving ? 'Leaving code. ' : ''}
            {issued.expiresAt ? `Works until ${formatDate(issued.expiresAt)}, once.` : 'Does not expire. Works once.'}
          </p>
        </div>
        <CodeBox label="Transfer code" value={issued.tac} />
        <CodeBox label="Student number" value={issued.studentId} />
        <Section title="Send it to the family">
          <p className="flex items-start gap-2 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
            <Mail className="mt-0.5 h-4 w-4 shrink-0" />
            {emailed.length ? `Emailed to the student and ${emailed.join(', ')}.` : 'Emailed to the student if they have an email. No parent email on file.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {phones.map((g) => (
              <WhatsAppButton key={g.phone} phone={g.phone} text={text} label={`WhatsApp ${g.name.split(' ')[0] || g.relationship || 'parent'}`} />
            ))}
            {!phones.length && <WhatsAppButton text={text} label="Share on WhatsApp" />}
          </div>
        </Section>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-5">
      <p className="text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
        The student&apos;s new school enters this code with their student number to take them over, records included. Codes work once.
      </p>
      {picked ? (
        <div className="flex items-center gap-3 rounded-xl border border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_5%,white)] p-3">
          <Avatar name={picked.name} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{picked.name}</span>
            <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {picked.uid}
              {picked.cls ? ` · ${picked.cls}` : ''}
            </span>
          </span>
          <button type="button" onClick={() => setPicked(null)} className="font-medium text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
            Change
          </button>
        </div>
      ) : (
        <div>
          <div className="mb-2">
            <FilterChips<'current' | 'left'>
              value={who}
              onChange={setWho}
              options={[
                { value: 'current', label: 'In school now' },
                { value: 'left', label: 'Graduated or left' },
              ]}
            />
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--light-text-muted)]" />
            <input autoFocus className={`${fieldCls} pl-9`} placeholder="Search a student by name or number" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {debounced && (
            <div className="mt-2 divide-y divide-[var(--light-border)] overflow-hidden rounded-xl border border-[var(--light-border)]">
              {isFetching || q.trim() !== debounced ? (
                <p className="p-3 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Searching…</p>
              ) : (data?.data?.items ?? []).length === 0 ? (
                <p className="p-3 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>No student found.</p>
              ) : (
                (data?.data?.items ?? []).map((s: any) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPicked({ id: s.id, name: `${s.firstName} ${s.lastName}`, uid: s.uid, cls: s.enrollment?.classLevel })}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50"
                  >
                    <Avatar name={`${s.firstName} ${s.lastName}`} size={30} image={s.profileImage} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" style={{ fontSize: 'var(--text-small)' }}>
                        {s.firstName} {s.lastName}
                      </span>
                      <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                        {s.uid} · {s.enrollment?.classLevel ?? 'No class'}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
      <label className="block">
        <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
          Reason <span className="font-normal text-[var(--light-text-muted)]">(optional, for your records)</span>
        </span>
        <input className={fieldCls} placeholder="e.g. Family relocating to Abuja" value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <Button variant="primary" className="w-full" disabled={!picked} isLoading={isLoading} onClick={() => issue()}>
        Issue code
      </Button>
      <FinanceGateModal gate={gate} onClose={() => setGate(null)} onContinue={(r) => issue(r)} isLoading={isLoading} />
    </div>
  );
}

function OutBody({ schoolId, schoolName, t, onDone }: { schoolId: string; schoolName?: string; t: any; onDone: () => void }) {
  const [withdrawing, setWithdrawing] = useState(false);
  const [revoke, { isLoading }] = useRevokeTacMutation();
  const { data: history, isLoading: loadingHistory } = useGetTransferHistoricalGradesQuery({ schoolId, transferId: t.id }, { skip: t.status !== 'COMPLETED' });
  const name = `${t.student?.firstName} ${t.student?.lastName}`;
  const b = badgeOf(t);
  const usable = t.tac && !t.tacUsedAt && ['PENDING', 'APPROVED'].includes(t.status);

  const withdraw = async () => {
    try {
      await revoke({ schoolId, transferId: t.id }).unwrap();
      toast.success('Code withdrawn. It no longer works.');
      onDone();
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not withdraw the code');
    }
  };

  return (
    <div className="space-y-6 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={name} image={t.student?.profileImage} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>
            {name}
          </p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            {t.student?.uid}
          </p>
        </div>
        <StatusBadge {...b} />
      </div>

      {usable && (
        <Section title="Code">
          <CodeBox label="Transfer code" value={t.tac} />
          <WhatsAppButton
            text={shareText({ studentName: name, tac: t.tac, studentId: t.student?.uid, expiresAt: t.tacExpiresAt }, schoolName)}
            label="Share on WhatsApp"
          />
        </Section>
      )}

      <Section title="Details">
        <Facts
          items={[
            ['Issued', t.tacGeneratedAt ? formatDate(t.tacGeneratedAt) : formatDate(t.createdAt)],
            ['Expires', t.status === 'COMPLETED' ? null : t.tacExpiresAt ? formatDate(t.tacExpiresAt) : 'Never'],
            ['New school', t.toSchool?.name],
            ['Moved on', t.completedAt ? formatDate(t.completedAt) : null],
            ['Reason', t.reason],
            ['Unpaid fees note', t.financeOverrideReason],
            ['Last decline', t.status === 'PENDING' ? t.rejectionReason : null],
          ]}
        />
      </Section>

      {t.status === 'COMPLETED' && (
        <Section title="Records kept here">
          {loadingHistory ? <div className="h-24 animate-pulse rounded-xl bg-slate-100" /> : <RecordsView enrollments={history?.data?.enrollments} />}
        </Section>
      )}

      {usable && (
        <PermissionGate resource={PermissionResource.TRANSFERS} type={PermissionType.WRITE}>
          {withdrawing ? (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
              <p className="text-rose-900" style={{ fontSize: 'var(--text-small)' }}>
                The code stops working straight away and the student is emailed. You can issue a new one later.
              </p>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setWithdrawing(false)}>
                  Keep it
                </Button>
                <Button size="sm" variant="danger" isLoading={isLoading} onClick={withdraw}>
                  Withdraw code
                </Button>
              </div>
            </motion.div>
          ) : (
            <button type="button" onClick={() => setWithdrawing(true)} className="font-medium text-rose-600 hover:underline" style={{ fontSize: 'var(--text-small)' }}>
              Withdraw this code
            </button>
          )}
        </PermissionGate>
      )}
    </div>
  );
}
