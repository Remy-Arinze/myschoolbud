'use client';

import { PersonHover } from '@/components/people/PersonHover';
import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, Download, RotateCcw, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal, ConfirmModal } from '@/components/ui/Modal';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/utils';
import {
  saveFile,
  useFillPrincipalCommentsMutation,
  useGetClassResultsQuery,
  useLazyDownloadClassCardsQuery,
  useMarkClassCheckedMutation,
  useReleaseClassMutation,
  useReopenClassMutation,
  useReturnScoreSheetMutation,
  useSaveResultCommentsMutation,
  type ClassView,
} from '@/lib/store/api/resultsApi';
import { ClassChip, SheetChip, Notice, errMsg, num, avg, stat, ordinal, card, muted, releaseDay } from './kit';

type Args = { schoolId: string; termId: string; armId: string };
type View = 'subjects' | 'broadsheet' | 'comments';

/** A class's term results: where each subject is, the broadsheet, comments, and the check / release steps. */
export function ClassResults({ onOpenSheet, ...args }: Args & { onOpenSheet: (subjectId: string) => void }) {
  const { data, isLoading, error } = useGetClassResultsQuery(args);
  const [view, setView] = useState<View>('subjects');
  const [returning, setReturning] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReason] = useState('');
  const [reopening, setReopening] = useState(false);
  const [confirm, setConfirm] = useState<'check' | 'release' | null>(null);

  const [returnSheet, { isLoading: returningBusy }] = useReturnScoreSheetMutation();
  const [markChecked, { isLoading: checking }] = useMarkClassCheckedMutation();
  const [release, { isLoading: releasing }] = useReleaseClassMutation();
  const [reopen, { isLoading: reopeningBusy }] = useReopenClassMutation();
  const [download, { isFetching: downloading }] = useLazyDownloadClassCardsQuery();

  const c = data?.data;
  if (isLoading) return <div className={cn(card, 'p-6 text-sm', muted)}>Loading class results…</div>;
  if (error || !c) return <Notice tone="error">{errMsg(error, 'Could not load this class')}</Notice>;

  const submitted = c.subjects.filter((s) => s.status === 'SUBMITTED').length;
  const commented = c.students.filter((s) => s.formTeacherComment?.trim()).length;
  const released = c.status === 'RELEASED';
  const ready = submitted === c.subjects.length && c.subjects.length > 0;
  // The form teacher releases their own class when the school allows it
  const formTeacherReleases = c.releaseBy === 'FORM_TEACHER';
  const releasingAsFormTeacher = c.can.release && c.can.comment && !c.can.principalComment;
  // A first release waits for the term's release date; a re-release after a reopen goes out at once
  const holdUntil = c.releaseAt && new Date(c.releaseAt) > new Date() && (!c.releasedAt || c.scheduled) ? c.releaseAt : null;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(errMsg(e));
      throw e;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{c.arm.name}</h2>
            <ClassChip status={c.status} scheduled={c.scheduled} />
          </div>
          <p className={cn('text-sm', muted)}>
            {c.term.name} · {c.term.session} · {c.classSize} student{c.classSize === 1 ? '' : 's'} · {submitted} of {c.subjects.length} subjects in ·{' '}
            {commented} of {c.students.length} comments
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {released && (
            <Button
              variant="outline"
              disabled={downloading}
              onClick={async () => {
                try {
                  const url = await download(args).unwrap();
                  saveFile(url, `${c.arm.name} ${c.term.name} report cards.pdf`);
                } catch (e) {
                  toast.error(errMsg(e, 'Could not download the report cards'));
                }
              }}
            >
              <Download className="mr-1.5 h-4 w-4" />
              {downloading ? 'Preparing…' : 'Report cards'}
            </Button>
          )}
          {released && c.can.reopen && (
            <Button variant="outline" onClick={() => setReopening(true)}>
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Reopen
            </Button>
          )}
          {!released && c.can.check && c.status === 'OPEN' && (
            <Button variant={c.can.release ? 'outline' : 'primary'} onClick={() => setConfirm('check')} disabled={!ready}>
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              Mark checked
            </Button>
          )}
          {!released && c.can.release && (
            <Button onClick={() => setConfirm('release')} disabled={!ready || (releasingAsFormTeacher && commented < c.students.length)}>
              {holdUntil ? `Release for ${releaseDay(holdUntil)}` : 'Release results'}
            </Button>
          )}
        </div>
      </div>

      {released && c.scheduled && c.releasedAt && (
        <Notice>Released. Students see their report cards on {releaseDay(c.releasedAt, true)} at 8am, when the whole term&apos;s results go out.</Notice>
      )}
      {c.reopenReason && !released && <Notice tone="warn">Reopened: {c.reopenReason}. Students still see the last released card until you release again.</Notice>}
      {c.lockedReason && !released && <Notice>{c.lockedReason}</Notice>}
      {!ready && !released && (
        <Notice>
          Release opens once every subject is submitted{c.can.comment ? ' and you have written a comment for each student' : ''}.
          {formTeacherReleases && !c.can.comment ? ' This class\'s form teacher releases it once it is complete; you can also release it yourself.' : ''}
        </Notice>
      )}

      <Segmented<View>
        value={view}
        onChange={setView}
        options={[
          { value: 'subjects', label: 'Subjects', count: c.subjects.length },
          { value: 'broadsheet', label: 'Broadsheet' },
          { value: 'comments', label: 'Comments', count: c.students.length },
        ]}
        aria-label="Class results view"
      />

      {view === 'subjects' && (
        <div className={cn(card, 'divide-y divide-light-border dark:divide-dark-border')}>
          {c.subjects.length === 0 && <p className={cn('p-6 text-center text-sm', muted)}>No subjects found for this class. Set up its subject plan first.</p>}
          {c.subjects.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{s.name}</span>
                  <SheetChip status={s.status} />
                </div>
                <p className={cn('text-xs', muted)}>
                  {s.teachers.length ? s.teachers.join(', ') : 'No teacher assigned'}
                  {s.stats?.average != null && ` · average ${stat(s.stats.average)}`}
                  {s.incomplete > 0 && ` · ${s.incomplete} missing`}
                </p>
                {s.status === 'RETURNED' && s.returnReason && <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">Returned: {s.returnReason}</p>}
              </div>
              <div className="flex gap-2">
                {c.can.returnSheet && s.status === 'SUBMITTED' && !released && (
                  <Button size="sm" variant="ghost" onClick={() => setReturning({ id: s.id, name: s.name })}>
                    <Undo2 className="mr-1 h-3.5 w-3.5" />
                    Return
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => onOpenSheet(s.id)}>
                  Open sheet
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'broadsheet' && <Broadsheet c={c} />}
      {view === 'comments' && <Comments c={c} args={args} released={released} />}

      <Modal
        isOpen={!!returning}
        onClose={() => setReturning(null)}
        title={`Return ${returning?.name ?? ''}`}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReturning(null)}>
              Cancel
            </Button>
            <Button
              disabled={!reason.trim() || returningBusy}
              onClick={() =>
                run(() => returnSheet({ ...args, subjectId: returning!.id, reason }).unwrap(), 'Sheet returned to the teacher').then(
                  () => {
                    setReturning(null);
                    setReason('');
                  },
                  () => undefined,
                )
              }
            >
              Return sheet
            </Button>
          </div>
        }
      >
        <p className={cn('mb-2 text-sm', muted)}>The subject teacher gets this note and can edit the sheet again.</p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="What needs fixing?"
          className="w-full rounded-lg border border-light-border bg-transparent p-2 text-sm dark:border-dark-border"
        />
      </Modal>

      <Modal
        isOpen={reopening}
        onClose={() => setReopening(false)}
        title="Reopen this class"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReopening(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim() || reopeningBusy}
              onClick={() =>
                run(() => reopen({ ...args, reason }).unwrap(), 'Class reopened').then(
                  () => {
                    setReopening(false);
                    setReason('');
                  },
                  () => undefined,
                )
              }
            >
              Reopen
            </Button>
          </div>
        }
      >
        <p className={cn('mb-2 text-sm', muted)}>
          Students keep seeing the card they have until you release again. Sheets and comments can be changed in the meantime.
        </p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="Why is it being reopened?"
          className="w-full rounded-lg border border-light-border bg-transparent p-2 text-sm dark:border-dark-border"
        />
      </Modal>

      <ConfirmModal
        isOpen={confirm === 'check'}
        onClose={() => setConfirm(null)}
        onConfirm={() => run(() => markChecked(args).unwrap(), 'Checked. The principal can now release it.').then(() => setConfirm(null))}
        title="Mark this class checked?"
        message="You are confirming the scores and comments are right. The principal is told it is ready to release."
        confirmText="Mark checked"
        variant="primary"
        isLoading={checking}
      />
      <ConfirmModal
        isOpen={confirm === 'release'}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          run(
            () => release(args).unwrap(),
            holdUntil ? `Released. Students see it on ${releaseDay(holdUntil, true)}.` : 'Released. Students can now see their report cards.',
          ).then(() => setConfirm(null))
        }
        title={`Release ${c.arm.name}?`}
        message={
          `Each of the ${c.classSize} students gets their ${c.term.name} report card, frozen as it is now` +
          (holdUntil ? `, on ${releaseDay(holdUntil, true)} at 8am when the school's results go out.` : '.') +
          (releasingAsFormTeacher ? ' The principal is told, and can reopen it if something needs fixing.' : ' You can reopen it later if something is wrong.')
        }
        confirmText="Release"
        variant="primary"
        isLoading={releasing}
      />
    </div>
  );
}

type C = ClassView;

function Broadsheet({ c }: { c: C }) {
  const rows = useMemo(
    () => [...c.students].sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || a.name.localeCompare(b.name)),
    [c.students],
  );
  if (!c.students.length) return <div className={cn(card, 'p-6 text-center text-sm', muted)}>No students in this class.</div>;
  return (
    <div className={cn(card, 'overflow-x-auto')}>
      <table className="w-full text-sm">
        <thead>
          <tr className={cn('border-b border-light-border text-left text-xs dark:border-dark-border', muted)}>
            {c.showPositions && <th className="px-3 py-2 font-medium">Pos.</th>}
            <th className="sticky left-0 bg-light-card px-3 py-2 font-medium dark:bg-dark-card">Student</th>
            {c.subjects.map((s) => (
              <th key={s.id} className="px-2 py-2 text-center font-medium" title={s.name}>
                <span className="block max-w-[5.5rem] truncate">{s.name}</span>
              </th>
            ))}
            <th className="px-2 py-2 text-center font-medium">Average</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-light-border dark:divide-dark-border">
          {rows.map((st) => (
            <tr key={st.enrollmentId}>
              {c.showPositions && <td className="px-3 py-1.5 tabular-nums">{ordinal(st.position)}</td>}
              <td className="sticky left-0 whitespace-nowrap bg-light-card px-3 py-1.5 font-medium dark:bg-dark-card"><PersonHover kind="student" id={st.studentId}>{st.name}</PersonHover></td>
              {c.subjects.map((s) => {
                const x = st.subjects.find((y) => y.subjectId === s.id);
                return (
                  <td key={s.id} className={cn('px-2 py-1.5 text-center tabular-nums', x && !x.complete && 'text-amber-700 dark:text-amber-300')}>
                    {!x ? <span className={muted}>·</span> : x.total == null ? '–' : `${num(x.total, 0)} ${x.grade ?? ''}`}
                  </td>
                );
              })}
              <td className="px-2 py-1.5 text-center font-semibold tabular-nums">{avg(st.average)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={cn('px-3 py-2 text-xs', muted)}>Amber marks a subject still missing a score. A dot means the student doesn&apos;t take it.</p>
    </div>
  );
}

function Comments({ c, args, released }: { c: C; args: Args; released: boolean }) {
  const [drafts, setDrafts] = useState<Record<string, { formTeacherComment?: string; principalComment?: string }>>({});
  const [save, { isLoading: saving }] = useSaveResultCommentsMutation();
  const [fill, { isLoading: filling }] = useFillPrincipalCommentsMutation();
  const dirty = Object.keys(drafts).length;
  const editable = !released && (c.can.comment || c.can.principalComment);

  const saveAll = async () => {
    try {
      await save({
        ...args,
        items: Object.entries(drafts).map(([enrollmentId, d]) => ({ enrollmentId, ...d })),
      }).unwrap();
      toast.success('Comments saved');
      setDrafts({});
    } catch (e) {
      toast.error(errMsg(e, 'Could not save comments'));
    }
  };

  const set = (id: string, key: 'formTeacherComment' | 'principalComment', value: string) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], [key]: value } }));

  // Saved drafts are refetched through the class query only on demand; keep local text showing until then
  return (
    <div className="space-y-3">
      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={cn('text-sm', muted)}>
            {c.can.comment ? 'Write a short comment for each student. ' : ''}
            {c.can.principalComment ? 'The principal comment is suggested from the average; edit any you want.' : ''}
          </p>
          <div className="flex gap-2">
            {c.can.principalComment && (
              <Button
                size="sm"
                variant="outline"
                disabled={filling || dirty > 0}
                title={dirty ? 'Save your changes first' : undefined}
                onClick={async () => {
                  try {
                    const r = await fill(args).unwrap();
                    toast.success(r.data.saved ? `Filled ${r.data.saved} principal comment${r.data.saved === 1 ? '' : 's'}` : 'Every student already has one');
                  } catch (e) {
                    toast.error(errMsg(e));
                  }
                }}
              >
                Fill empty principal comments
              </Button>
            )}
            <Button size="sm" disabled={!dirty || saving} onClick={saveAll}>
              {saving ? 'Saving…' : dirty ? `Save ${dirty} change${dirty === 1 ? '' : 's'}` : 'Saved'}
            </Button>
          </div>
        </div>
      )}
      <div className={cn(card, 'divide-y divide-light-border dark:divide-dark-border')}>
        {c.students.map((st) => {
          const d = drafts[st.enrollmentId] ?? {};
          return (
            <div key={st.enrollmentId} className="grid gap-3 px-4 py-3 md:grid-cols-[12rem_1fr_1fr]">
              <div>
                <PersonHover kind="student" id={st.studentId}><div className="font-medium">{st.name}</div></PersonHover>
                <div className={cn('text-xs', muted)}>
                  Average {avg(st.average)}
                  {c.showPositions && st.position ? ` · ${ordinal(st.position)}` : ''}
                </div>
              </div>
              <label className="block">
                <span className={cn('mb-1 block text-xs', muted)}>Form teacher</span>
                {!released && c.can.comment ? (
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={d.formTeacherComment ?? st.formTeacherComment ?? ''}
                    onChange={(e) => set(st.enrollmentId, 'formTeacherComment', e.target.value)}
                    className="w-full rounded-lg border border-light-border bg-transparent p-2 text-sm dark:border-dark-border"
                  />
                ) : (
                  <p className="text-sm">{st.formTeacherComment || <span className={muted}>Not written</span>}</p>
                )}
              </label>
              <label className="block">
                <span className={cn('mb-1 block text-xs', muted)}>Principal</span>
                {!released && c.can.principalComment ? (
                  <textarea
                    rows={2}
                    maxLength={600}
                    placeholder={st.suggestedPrincipalComment ?? ''}
                    value={d.principalComment ?? st.principalComment ?? ''}
                    onChange={(e) => set(st.enrollmentId, 'principalComment', e.target.value)}
                    className="w-full rounded-lg border border-light-border bg-transparent p-2 text-sm dark:border-dark-border"
                  />
                ) : (
                  <p className="text-sm">
                    {st.principalComment || <span className={muted}>{st.suggestedPrincipalComment ? `Will read: ${st.suggestedPrincipalComment}` : 'Not written'}</span>}
                  </p>
                )}
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
}
