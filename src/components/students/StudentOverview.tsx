'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { LogOut, RotateCcw, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Figure, FigureStrip, Panel, Tag } from '@/components/dashboard/PageKit';
import { Notice, card, errMsg, muted } from '@/components/results/kit';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import {
  useDeleteStudentMutation,
  useGetStudentHubQuery,
  useUndoWithdrawStudentMutation,
  useWithdrawStudentMutation,
  type LeavingReason,
  type StudentHub,
} from '@/lib/store/api/studentHubApi';

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
const lagosToday = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);

export const LEAVING_LABEL: Record<LeavingReason, string> = {
  LEFT: 'Left the school',
  TRANSFERRED_OUT: 'Transferred to another school',
  GRADUATED: 'Graduated',
  EXPELLED: 'Expelled',
  DECEASED: 'Deceased',
  OTHER: 'Other reason',
};
const MANUAL: LeavingReason[] = ['LEFT', 'EXPELLED', 'DECEASED', 'OTHER'];
const MARK: Record<string, { short: string; cls: string }> = {
  PRESENT: { short: 'P', cls: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' },
  LATE: { short: 'L', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  ABSENT: { short: 'A', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300' },
  EXCUSED: { short: 'E', cls: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300' },
};

/**
 * A student at this school in one place: where they are, how often they're in, their report
 * cards, fees and history; plus withdrawing them when they leave.
 */
export function StudentOverview({ schoolId, studentId, name }: { schoolId: string; studentId: string; name: string }) {
  const { currentData, error } = useGetStudentHubQuery({ schoolId, studentId });
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [undo, { isLoading: undoing }] = useUndoWithdrawStudentMutation();

  if (error) return <Notice tone="error">{errMsg(error, "Couldn't load this student's record")}</Notice>;
  const hub = currentData?.data;
  if (!hub) return <div className={cn(card, 'p-6 text-sm', muted)}>Loading…</div>;

  const att = hub.attendance;
  const lastCard = hub.reportCards[0];

  return (
    <div className="space-y-5">
      {hub.leaving && (
        <Notice tone="warn">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <strong>{hub.leaving.reason ? LEAVING_LABEL[hub.leaving.reason] : 'No longer here'}</strong> on {day(hub.leaving.endedAt)}
              {hub.leaving.by && <> · recorded by {hub.leaving.by}</>}
              {hub.leaving.note && <div className="mt-1 text-sm">{hub.leaving.note}</div>}
              <div className="mt-1 text-xs">Their scores, registers, report cards and fees stay on record.</div>
            </div>
            {hub.leaving.undoUntil && (
              <PermissionGate resource={PermissionResource.STUDENTS} type={PermissionType.WRITE}>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={undoing}
                  onClick={async () => {
                    try {
                      await undo({ schoolId, studentId }).unwrap();
                      toast.success(`${name} is back in ${hub.current.className}`);
                    } catch (e) {
                      toast.error(errMsg(e));
                    }
                  }}
                >
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  Undo (until {day(hub.leaving.undoUntil)})
                </Button>
              </PermissionGate>
            )}
          </div>
        </Notice>
      )}

      <FigureStrip cols={hub.fees ? 3 : 2}>
        <Figure
          label={`Attendance${att ? ` · ${att.term.name}` : ''}`}
          value={att?.percent != null ? `${att.percent}%` : '–'}
          tone={att?.percent != null && att.percent < 75 ? 'amber' : undefined}
          note={
            !att
              ? 'No term running'
              : att.marked
                ? `In ${att.present} of ${att.marked} days marked`
                : new Date(att.term.startDate) > new Date()
                  ? `${att.term.name} starts ${new Date(att.term.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })}`
                  : 'No registers marked yet this term'
          }
        />
        <Figure
          label="Last report card"
          value={lastCard?.average != null ? `${lastCard.average.toFixed(1)}%` : '–'}
          note={
            lastCard
              ? `${lastCard.termName}${lastCard.session ? `, ${lastCard.session}` : ''}${lastCard.position ? ` · ${lastCard.position} of ${lastCard.classSize}` : ''}`
              : 'None released yet'
          }
        />
        {hub.fees && (
          <Figure
            label="Fees owing"
            value={naira(hub.fees.owing)}
            tone={hub.fees.owing > 0 ? 'amber' : hub.fees.invoices ? 'green' : undefined}
            progress={hub.fees.billed ? Math.min(100, (hub.fees.paid / hub.fees.billed) * 100) : undefined}
            note={hub.fees.invoices ? `${naira(hub.fees.paid)} of ${naira(hub.fees.billed)} paid` : 'No bills yet'}
          />
        )}
      </FigureStrip>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Panel title="Report cards" note={hub.reportCards.length ? undefined : 'Released report cards show here.'}>
            {hub.reportCards.length > 0 && (
              <table className="w-full text-sm">
                <thead>
                  <tr className={cn('text-left text-xs', muted)}>
                    <th className="px-5 py-2 font-medium">Term</th>
                    <th className="px-3 py-2 text-right font-medium">Average</th>
                    <th className="px-3 py-2 text-right font-medium">Position</th>
                    <th className="px-5 py-2 text-right font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border">
                  {hub.reportCards.map((r) => (
                    <tr key={r.termId}>
                      <td className="px-5 py-2.5">
                        {r.termName}
                        {r.session && <span className={muted}> · {r.session}</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.average != null ? `${r.average.toFixed(1)}%` : '–'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.position ? `${r.position} of ${r.classSize}` : '–'}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums">{r.attendance ? `${r.attendance.present} of ${r.attendance.marked}` : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>

          {att && att.recent.length > 0 && (
            <Panel title={`Recent registers · ${att.term.name}`} note={att.absent ? `Absent ${att.absent} ${att.absent === 1 ? 'day' : 'days'} this term` : undefined}>
              <div className="flex flex-wrap gap-1.5 px-5 py-4">
                {[...att.recent].reverse().map((m) => {
                  const k = MARK[m.status] ?? MARK.EXCUSED;
                  return (
                    <span
                      key={m.date}
                      title={`${day(m.date)}: ${m.status.toLowerCase()}${m.remarks ? ` (${m.remarks})` : ''}`}
                      className={cn('flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold', k.cls)}
                    >
                      {k.short}
                    </span>
                  );
                })}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-5">
          <Panel title="At this school">
            <ul className="divide-y divide-light-border text-sm dark:divide-dark-border">
              {hub.status === 'ENROLLED' && (
                <li className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <span className={muted}>{hub.current.section === 'PRIMARY' ? 'Class teacher' : 'Form teacher'}</span>
                  {hub.current.formTeacher ? (
                    <Link href={`/dashboard/school/staff/${hub.current.formTeacher.id}`} className="font-medium hover:underline">
                      {hub.current.formTeacher.name}
                    </Link>
                  ) : hub.current.classArmId ? (
                    <Link href={`/dashboard/school/courses/${hub.current.classArmId}`} className="font-medium text-rose-600 hover:underline">
                      None yet
                    </Link>
                  ) : (
                    <span className={muted}>None yet</span>
                  )}
                </li>
              )}
              {hub.history.map((h) => (
                <li key={h.enrollmentId} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <div>
                    <div className="font-medium">{h.className}</div>
                    <div className={cn('text-xs', muted)}>{h.academicYear}</div>
                  </div>
                  {h.active ? (
                    <Tag tone="green">Now</Tag>
                  ) : h.endReason ? (
                    <Tag tone={h.endReason === 'GRADUATED' ? 'blue' : 'grey'}>{LEAVING_LABEL[h.endReason]}</Tag>
                  ) : (
                    <Tag tone="grey">Moved on</Tag>
                  )}
                </li>
              ))}
              {hub.transfers.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <div>
                    <div className="font-medium">
                      {t.direction === 'IN' ? 'Transfer from' : 'Transfer to'} {t.otherSchool ?? 'another school'}
                    </div>
                    <div className={cn('text-xs', muted)}>{day(t.completedAt ?? t.createdAt)}</div>
                  </div>
                  <Tag tone={t.status === 'COMPLETED' ? 'green' : t.status === 'PENDING' || t.status === 'APPROVED' ? 'amber' : 'grey'}>
                    {t.status.charAt(0) + t.status.slice(1).toLowerCase()}
                  </Tag>
                </li>
              ))}
            </ul>
          </Panel>

          {hub.status === 'ENROLLED' && (
            <PermissionGate resource={PermissionResource.STUDENTS} type={PermissionType.WRITE}>
              <Panel title="Leaving">
                <div className="space-y-3 px-5 py-4 text-sm">
                  <p className={muted}>When {name} leaves, withdraw them: they drop off class lists, registers and new fee bills, and everything they did here stays.</p>
                  <Button variant="outline" size="sm" onClick={() => setWithdrawOpen(true)}>
                    <LogOut className="mr-1.5 h-4 w-4" />
                    Withdraw student
                  </Button>
                  {hub.removable.canDelete && (
                    <button type="button" onClick={() => setDeleteOpen(true)} className="flex items-center gap-1.5 text-xs text-rose-600 hover:underline">
                      <Trash2 className="h-3.5 w-3.5" />
                      Entered by mistake? Delete this student
                    </button>
                  )}
                </div>
              </Panel>
            </PermissionGate>
          )}
        </div>
      </div>

      <WithdrawModal open={withdrawOpen} onClose={() => setWithdrawOpen(false)} schoolId={schoolId} studentId={studentId} name={name} hub={hub} />
      <DeleteModal open={deleteOpen} onClose={() => setDeleteOpen(false)} schoolId={schoolId} studentId={studentId} name={name} />
    </div>
  );
}

const field = 'w-full rounded-xl border border-light-border bg-white px-3 py-2 text-sm dark:border-dark-border dark:bg-dark-bg';

function WithdrawModal({ open, onClose, schoolId, studentId, name, hub }: { open: boolean; onClose: () => void; schoolId: string; studentId: string; name: string; hub: StudentHub }) {
  const [reason, setReason] = useState<LeavingReason>('LEFT');
  const [date, setDate] = useState(lagosToday);
  const [note, setNote] = useState('');
  const [withdraw, { isLoading }] = useWithdrawStudentMutation();
  const owing = hub.fees?.owing ?? 0;

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={`Withdraw ${name}`}
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={isLoading}
            onClick={async () => {
              try {
                const r = await withdraw({ schoolId, studentId, reason, date, note: note.trim() || undefined }).unwrap();
                toast.success(`${name} is withdrawn. You can undo this for ${r.data.undoDays} days.`);
                onClose();
              } catch (e) {
                toast.error(errMsg(e));
              }
            }}
          >
            Withdraw
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-sm">
        <p className={muted}>
          {name} leaves {hub.current.className}. Scores, registers, report cards and fee records stay. You can undo this for 7 days.
        </p>
        {owing > 0 && <Notice tone="warn">{name} still owes {naira(owing)}. Withdrawing doesn&apos;t clear it.</Notice>}
        <label className="block space-y-1">
          <span className="font-medium">Why are they leaving?</span>
          <select className={field} value={reason} onChange={(e) => setReason(e.target.value as LeavingReason)}>
            {MANUAL.map((r) => (
              <option key={r} value={r}>
                {LEAVING_LABEL[r]}
              </option>
            ))}
          </select>
          <span className={cn('block text-xs', muted)}>
            Moving to another school? Give them a transfer code from <Link href="/dashboard/school/admissions" className="underline">Admissions</Link> so their record follows them. Final-year students graduate when the new year starts.
          </span>
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Last day</span>
          <input type="date" className={field} value={date} max={lagosToday()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Note (optional)</span>
          <textarea className={field} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </Modal>
  );
}

function DeleteModal({ open, onClose, schoolId, studentId, name }: { open: boolean; onClose: () => void; schoolId: string; studentId: string; name: string }) {
  const router = useRouter();
  const [typed, setTyped] = useState('');
  const [remove, { isLoading }] = useDeleteStudentMutation();
  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={`Delete ${name}?`}
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={isLoading || typed.trim().toLowerCase() !== 'delete'}
            onClick={async () => {
              try {
                await remove({ schoolId, studentId }).unwrap();
                toast.success(`${name} is deleted`);
                router.push('/dashboard/school/students');
              } catch (e) {
                toast.error(errMsg(e));
              }
            }}
          >
            Delete for good
          </Button>
        </div>
      }
    >
      <div className="space-y-3 text-sm">
        <p>Only for a student added by mistake. Their record and sign-in are removed and can&apos;t be brought back. Only the principal or owner can do this.</p>
        <p className={muted}>If they were a real student who has left, withdraw them instead.</p>
        <label className="block space-y-1">
          <span className="font-medium">Type delete to confirm</span>
          <input className={field} value={typed} onChange={(e) => setTyped(e.target.value)} />
        </label>
      </div>
    </Modal>
  );
}
