'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Loader2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import {
  useGetSubjectChoicesQuery,
  useGetSubjectTracksQuery,
  useSaveOptionBlocksMutation,
  useSaveSubjectChoicesMutation,
  useSaveSubjectTracksMutation,
  useSetUpSubjectTracksMutation,
  type OptionBlock,
  type SubjectChoicesData,
  type SubjectTrack,
  type SubjectTracksData,
} from '@/lib/store/api/schoolAdminApi';
import { FIELD_META, type FieldKey } from './SubjectsBoard';

const KIND_LABEL: Record<string, string> = {
  ELECTIVE: 'Electives',
  TRADE: 'Trade (one each)',
  FAITH: 'Religion (one each)',
  LANGUAGE: 'Language (one each)',
  OPTIONAL: 'Optional',
};

const chip = (on: boolean) =>
  cn(
    'rounded-full border px-2.5 py-1 text-[12px] transition-colors',
    on
      ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
      : 'border-light-border text-light-text-secondary hover:border-blue-400 dark:border-dark-border dark:text-dark-text-secondary',
  );

/** SS tracks (Science, Arts, Commercial...) and each student's electives. */
export function ElectivesBoard({ schoolId }: { schoolId: string }) {
  const { data, isLoading } = useGetSubjectTracksQuery({ schoolId });
  const tracksData = data?.data;

  if (isLoading || !tracksData) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-light-text-muted" />
      </div>
    );
  }
  if (tracksData.levels.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-light-border px-6 py-16 text-center text-[14px] text-light-text-secondary dark:border-white/10">
        Tracks and electives are for senior secondary classes. Add SS 1 to SS 3 first.
      </div>
    );
  }
  return (
    <div className="space-y-8">
      <TracksSection schoolId={schoolId} data={tracksData} />
      {tracksData.tracks.length > 0 && <ChoicesSection schoolId={schoolId} data={tracksData} />}
    </div>
  );
}

function TracksSection({ schoolId, data }: { schoolId: string; data: SubjectTracksData }) {
  const [setUp, { isLoading: settingUp }] = useSetUpSubjectTracksMutation();
  const [save, { isLoading: saving }] = useSaveSubjectTracksMutation();
  // Edits wait here until Save; null = nothing changed
  const [draft, setDraft] = useState<{ tracks: SubjectTrack[]; removeIds: string[]; arms: Record<string, string | null> } | null>(null);
  const tracks = draft?.tracks ?? data.tracks;
  const armTrack = (armId: string, saved: string | null) => (draft && armId in draft.arms ? draft.arms[armId] : saved);
  const edit = (fn: (d: NonNullable<typeof draft>) => NonNullable<typeof draft>) =>
    setDraft((d) => fn(d ?? { tracks: data.tracks.map((t) => ({ ...t, subjectIds: [...t.subjectIds] })), removeIds: [], arms: {} }));

  const electivesByField = useMemo(() => {
    const groups = new Map<string, SubjectTracksData["electives"]>();
    for (const e of data.electives) {
      const k = e.field ?? 'OTHER';
      groups.set(k, [...(groups.get(k) ?? []), e]);
    }
    return groups;
  }, [data]);

  if (data.tracks.length === 0 && !draft) {
    return (
      <section className="rounded-2xl border border-light-border p-6 dark:border-dark-border">
        <h2 className="text-[16px] font-semibold text-light-text-primary dark:text-dark-text-primary">Tracks</h2>
        <p className="mt-1 max-w-2xl text-[14px] text-light-text-secondary dark:text-dark-text-secondary">
          Most schools run SS arms as tracks: SS 1 Science, SS 1 Arts. An arm&apos;s track decides the electives its students take,
          and the timetable gives that arm only those subjects. A student can still differ from their arm.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={settingUp || data.electives.length === 0}
            onClick={async () => {
              try {
                await setUp({ schoolId }).unwrap();
                toast.success('Tracks set up. Check which arm follows which.');
              } catch (e: any) {
                toast.error(e?.data?.message || 'Could not set up tracks');
              }
            }}
          >
            {settingUp && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Set up Science, Arts and Commercial
          </Button>
          <Button variant="ghost" onClick={() => edit((d) => ({ ...d, tracks: [{ id: `new:${Date.now()}`, name: 'Track 1', subjectIds: [] }] }))}>
            Start with an empty track
          </Button>
        </div>
        {data.electives.length === 0 && (
          <p className="mt-3 text-[13px] text-amber-700 dark:text-amber-400">
            No SS electives yet. Mark subjects as electives on the Weekly plan tab first.
          </p>
        )}
      </section>
    );
  }

  const saveAll = async () => {
    if (!draft) return;
    try {
      await save({
        schoolId,
        tracks: draft.tracks,
        removeIds: draft.removeIds,
        arms: Object.entries(draft.arms).map(([armId, trackId]) => ({ armId, trackId })),
      }).unwrap();
      setDraft(null);
      toast.success('Tracks saved');
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not save tracks');
    }
  };

  return (
    <section className="rounded-2xl border border-light-border p-6 dark:border-dark-border">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-light-text-primary dark:text-dark-text-primary">Tracks</h2>
          <p className="mt-0.5 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
            The electives each track takes. Compulsory subjects are for everyone and aren&apos;t listed.
          </p>
        </div>
        {draft && (
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDraft(null)} disabled={saving}>
              Discard
            </Button>
            <Button variant="primary" size="sm" onClick={saveAll} disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Save tracks
            </Button>
          </div>
        )}
      </div>

      <ul className="mt-4 space-y-3">
        {tracks.map((t, i) => (
          <li key={t.id} className="rounded-xl border border-light-border p-3 dark:border-dark-border">
            <div className="flex items-center gap-2">
              <input
                aria-label="Track name"
                value={t.name}
                onChange={(e) => edit((d) => ({ ...d, tracks: d.tracks.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }))}
                className="h-8 w-48 rounded-lg border border-light-border bg-transparent px-2 text-[14px] font-medium dark:border-dark-border"
              />
              <span className="text-[12px] text-light-text-muted">
                {t.subjectIds.length} elective{t.subjectIds.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                aria-label={`Delete ${t.name}`}
                onClick={() =>
                  edit((d) => ({
                    ...d,
                    tracks: d.tracks.filter((x) => x.id !== t.id),
                    removeIds: t.id.startsWith('new:') ? d.removeIds : [...d.removeIds, t.id],
                  }))
                }
                className="ml-auto rounded-lg p-1.5 text-light-text-muted hover:bg-black/[0.04] hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 space-y-1.5">
              {[...electivesByField.entries()].map(([field, list]) => (
                <div key={field} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-24 shrink-0 text-[11px] text-light-text-muted">
                    {FIELD_META[field as FieldKey]?.label ?? 'Other'}
                  </span>
                  {list.map((e) => {
                    const on = t.subjectIds.includes(e.id);
                    return (
                      <button
                        key={e.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          edit((d) => ({
                            ...d,
                            tracks: d.tracks.map((x, j) =>
                              j === i ? { ...x, subjectIds: on ? x.subjectIds.filter((s) => s !== e.id) : [...x.subjectIds, e.id] } : x,
                            ),
                          }))
                        }
                        className={chip(on)}
                      >
                        {e.name}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {tracks.length < 12 && (
        <button
          type="button"
          onClick={() => edit((d) => ({ ...d, tracks: [...d.tracks, { id: `new:${Date.now()}`, name: `Track ${d.tracks.length + 1}`, subjectIds: [] }] }))}
          className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          <Plus className="h-4 w-4" /> Add a track
        </button>
      )}

      <h3 className="mt-6 text-[14px] font-semibold text-light-text-primary dark:text-dark-text-primary">Which arm follows which</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.levels.map((l) => (
          <div key={l.id} className="rounded-xl border border-light-border p-3 dark:border-dark-border">
            <div className="mb-2 text-[13px] font-medium text-light-text-primary dark:text-dark-text-primary">{l.name}</div>
            {l.arms.length === 0 && <p className="text-[12px] text-light-text-muted">No arms yet.</p>}
            <ul className="space-y-1.5">
              {l.arms.map((a) => (
                <li key={a.id} className="flex items-center gap-2 text-[13px]">
                  <span className="w-24 truncate text-light-text-secondary dark:text-dark-text-secondary" title={a.name}>
                    {l.name} {a.name}
                  </span>
                  <select
                    aria-label={`Track for ${l.name} ${a.name}`}
                    value={armTrack(a.id, a.trackId) ?? ''}
                    onChange={(e) => edit((d) => ({ ...d, arms: { ...d.arms, [a.id]: e.target.value || null } }))}
                    className="h-8 flex-1 rounded-lg border border-light-border bg-white px-2 dark:border-dark-border dark:bg-dark-surface"
                  >
                    <option value="">No track (every elective)</option>
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <span className="w-10 text-right text-[12px] text-light-text-muted tabular-nums">{a.students}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function ChoicesSection({ schoolId, data }: { schoolId: string; data: SubjectTracksData }) {
  const [levelId, setLevelId] = useState(data.levels[0]?.id ?? '');
  const { data: res, isFetching } = useGetSubjectChoicesQuery({ schoolId, classLevelId: levelId }, { skip: !levelId });
  const choices = res?.data;

  return (
    <section className="rounded-2xl border border-light-border p-6 dark:border-dark-border">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-light-text-primary dark:text-dark-text-primary">Student choices</h2>
          <p className="mt-0.5 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
            Each student takes their arm&apos;s track unless you change them here{choices ? ` (${choices.session.name})` : ''}.
          </p>
        </div>
        {data.levels.length > 1 && (
          <Segmented
            aria-label="Level"
            value={levelId}
            onChange={setLevelId}
            options={data.levels.map((l) => ({ value: l.id, label: l.name }))}
          />
        )}
      </div>
      {!choices || (isFetching && choices.level.id !== levelId) ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-5 w-5 animate-spin text-light-text-muted" />
        </div>
      ) : (
        <>
          <BlocksPanel key={`blocks-${choices.level.id}`} schoolId={schoolId} data={choices} />
          <ChoicesTable key={choices.level.id} schoolId={schoolId} data={choices} />
        </>
      )}
    </section>
  );
}

function ChoicesTable({ schoolId, data }: { schoolId: string; data: SubjectChoicesData }) {
  const [save, { isLoading: saving }] = useSaveSubjectChoicesMutation();
  // studentId -> their own list (array) or back to track (null); only edited students
  const [draft, setDraft] = useState<Record<string, string[] | null>>({});
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const armById = useMemo(() => new Map(data.arms.map((a) => [a.id, a])), [data.arms]);
  const choiceIds = useMemo(() => new Set(data.subjects.map((s) => s.id)), [data.subjects]);

  const trackOf = (armId: string) => (armById.get(armId)?.track?.subjectIds ?? []).filter((id) => choiceIds.has(id));
  const ownOf = (s: SubjectChoicesData['students'][number]) => (s.id in draft ? draft[s.id] : s.choices);
  const takes = (s: SubjectChoicesData['students'][number]) => ownOf(s) ?? trackOf(s.armId);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of data.students) for (const id of takes(s)) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.students, draft]);

  const groups = useMemo(() => {
    const g = new Map<string, SubjectChoicesData['subjects']>();
    for (const s of data.subjects) g.set(s.kind, [...(g.get(s.kind) ?? []), s]);
    return [...g.entries()];
  }, [data.subjects]);

  if (data.subjects.length === 0) {
    return (
      <p className="mt-4 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
        {data.level.name} has no electives in its plan. Mark some on the Weekly plan tab.
      </p>
    );
  }
  if (data.students.length === 0) {
    return <p className="mt-4 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">No students in {data.level.name} yet.</p>;
  }

  const toggle = (s: SubjectChoicesData['students'][number], subjectId: string, kind: string) => {
    const current = takes(s);
    let next = current.includes(subjectId) ? current.filter((x) => x !== subjectId) : [...current, subjectId];
    // Trade, religion and language: one each
    if (kind !== 'ELECTIVE' && kind !== 'OPTIONAL' && !current.includes(subjectId)) {
      const sameKind = new Set(data.subjects.filter((x) => x.kind === kind && x.id !== subjectId).map((x) => x.id));
      next = next.filter((x) => !sameKind.has(x));
    }
    setDraft((d) => ({ ...d, [s.id]: next }));
  };
  const dirty = Object.keys(draft).length > 0;
  const allPicked = picked.size === data.students.length;

  const saveAll = async () => {
    try {
      await save({ schoolId, items: Object.entries(draft).map(([studentId, subjectIds]) => ({ studentId, subjectIds })) }).unwrap();
      setDraft({});
      toast.success('Choices saved');
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not save choices');
    }
  };

  return (
    <div className="mt-4">
      {/* Live counts, so a school sees "Physics: 41" before it plans groups */}
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-light-text-secondary dark:text-dark-text-secondary">
        {data.subjects.map((s) => (
          <span key={s.id}>
            {s.name}: <strong className="font-semibold tabular-nums text-light-text-primary dark:text-dark-text-primary">{counts.get(s.id) ?? 0}</strong>
          </span>
        ))}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        {picked.size > 0 ? (
          <>
            <span className="text-[13px] text-light-text-secondary">{picked.size} selected:</span>
            {data.arms
              .map((a) => a.track)
              .filter((t, i, all): t is NonNullable<typeof t> => !!t && all.findIndex((x) => x?.id === t.id) === i)
              .map((t) => (
                <Button
                  key={t.id}
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const ids = t.subjectIds.filter((id) => choiceIds.has(id));
                    setDraft((d) => ({ ...d, ...Object.fromEntries([...picked].map((id) => [id, ids])) }));
                  }}
                >
                  Give {t.name} electives
                </Button>
              ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDraft((d) => ({ ...d, ...Object.fromEntries([...picked].map((id) => [id, null])) }))}
            >
              Back to their arm&apos;s track
            </Button>
          </>
        ) : (
          <span className="text-[12px] text-light-text-muted">Tick students to change several at once.</span>
        )}
        {dirty && (
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDraft({})} disabled={saving}>
              Discard
            </Button>
            <Button variant="primary" size="sm" onClick={saveAll} disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Save {Object.keys(draft).length} student{Object.keys(draft).length === 1 ? '' : 's'}
            </Button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-light-border dark:border-dark-border">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-light-border text-left text-[12px] text-light-text-muted dark:border-dark-border">
              <th className="w-8 px-3 py-2">
                <input
                  type="checkbox"
                  aria-label="Select every student"
                  checked={allPicked}
                  onChange={() => setPicked(allPicked ? new Set() : new Set(data.students.map((s) => s.id)))}
                />
              </th>
              <th className="px-3 py-2 font-medium">Student</th>
              <th className="px-3 py-2 font-medium">Arm</th>
              <th className="px-3 py-2 font-medium">Takes</th>
            </tr>
          </thead>
          <tbody>
            {data.students.map((s) => {
              const arm = armById.get(s.armId);
              const own = ownOf(s);
              const mine = takes(s);
              return (
                <tr key={s.id} className="border-b border-light-border last:border-0 dark:border-dark-border">
                  <td className="px-3 py-2 align-top">
                    <input
                      type="checkbox"
                      aria-label={`Select ${s.name}`}
                      checked={picked.has(s.id)}
                      onChange={() =>
                        setPicked((p) => {
                          const n = new Set(p);
                          if (n.has(s.id)) n.delete(s.id);
                          else n.add(s.id);
                          return n;
                        })
                      }
                    />
                  </td>
                  <td className="px-3 py-2 align-top font-medium text-light-text-primary dark:text-dark-text-primary">{s.name}</td>
                  <td className="px-3 py-2 align-top text-light-text-secondary dark:text-dark-text-secondary">
                    {arm?.name}
                    <div className="text-[11px] text-light-text-muted">
                      {own ? 'Own choice' : arm?.track ? `Follows ${arm.track.name}` : 'No track'}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="space-y-1.5">
                      {groups.map(([kind, list]) => (
                        <div key={kind} className="flex flex-wrap items-center gap-1.5">
                          {groups.length > 1 && (
                            <span className="w-28 shrink-0 text-[11px] text-light-text-muted">{KIND_LABEL[kind] ?? kind}</span>
                          )}
                          {list.map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              aria-pressed={mine.includes(sub.id)}
                              onClick={() => toggle(s, sub.id, kind)}
                              className={chip(mine.includes(sub.id))}
                            >
                              {sub.name}
                            </button>
                          ))}
                        </div>
                      ))}
                      {own && arm?.track && (
                        <button
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, [s.id]: null }))}
                          className="inline-flex items-center gap-1 text-[12px] text-blue-600 hover:underline dark:text-blue-400"
                        >
                          <RotateCcw className="h-3 w-3" /> Back to {arm.track.name}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type BlockDraft = { id: string; name: string; periods: number; options: { subjectId: string; teacherId: string | null }[] };

const toDraft = (b: OptionBlock): BlockDraft => ({
  id: b.id,
  name: b.name,
  periods: b.periods,
  options: b.options.map((o) => ({ subjectId: o.subjectId, teacherId: o.teacherId })),
});

/**
 * Option blocks for one level: electives that run at the same time in every arm, so each
 * student goes to their own option from whichever arm. Each option is a group with a teacher.
 */
function BlocksPanel({ schoolId, data }: { schoolId: string; data: SubjectChoicesData }) {
  const [save, { isLoading: saving }] = useSaveOptionBlocksMutation();
  const [draft, setDraft] = useState<BlockDraft[] | null>(null);
  const blocks = draft ?? data.blocks.map(toDraft);
  const edit = (fn: (b: BlockDraft[]) => BlockDraft[]) => setDraft((d) => fn(d ?? data.blocks.map(toDraft)));
  const subjectName = useMemo(() => new Map(data.subjects.map((s) => [s.id, s.name])), [data.subjects]);

  // Who takes what: own choices, else the arm's track (as on the table below)
  const takers = useMemo(() => {
    const trackOf = new Map(data.arms.map((a) => [a.id, a.track?.subjectIds ?? []]));
    const m = new Map<string, Set<string>>();
    for (const st of data.students) {
      for (const id of st.choices ?? trackOf.get(st.armId) ?? []) {
        if (!m.has(id)) m.set(id, new Set());
        m.get(id)!.add(st.id);
      }
    }
    return m;
  }, [data]);

  const used = new Set(blocks.flatMap((b) => b.options.map((o) => o.subjectId)));
  const teachersFor = (subjectId: string) => {
    const can = data.teachers.filter((t) => t.subjectIds.includes(subjectId));
    const rest = data.teachers.filter((t) => !t.subjectIds.includes(subjectId));
    return { can, rest };
  };

  const saveAll = async () => {
    if (!draft) return;
    try {
      await save({
        schoolId,
        classLevelId: data.level.id,
        blocks: draft.map((b) => ({ ...b, name: b.name.trim() })),
      }).unwrap();
      setDraft(null);
      toast.success('Option blocks saved. Fill the timetable again to place them.');
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not save option blocks');
    }
  };

  const addBlock = () =>
    edit((b) => [
      ...b,
      { id: `new:${Date.now()}`, name: `Block ${String.fromCharCode(65 + b.length)}`, periods: 3, options: [] },
    ]);

  return (
    <div className="mt-5 rounded-xl border border-light-border p-4 dark:border-dark-border">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h3 className="text-[14px] font-semibold text-light-text-primary dark:text-dark-text-primary">Option blocks</h3>
          <p className="mt-0.5 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
            A block runs at the same time in every {data.level.name} arm, and each student goes to the one subject they take
            in it, whatever their arm. Leave this empty to teach electives arm by arm.
          </p>
        </div>
        <div className="flex gap-2">
          {draft && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setDraft(null)} disabled={saving}>
                Discard
              </Button>
              <Button variant="primary" size="sm" onClick={saveAll} disabled={saving}>
                {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Save blocks
              </Button>
            </>
          )}
        </div>
      </div>

      {blocks.length > 0 && (
        <ul className="mt-3 space-y-3">
          {blocks.map((b, i) => {
            // Two subjects in one block at the same time: a student can't take both
            const both = new Set<string>();
            b.options.forEach((o, j) =>
              b.options.slice(j + 1).forEach((p) => {
                for (const st of takers.get(o.subjectId) ?? []) if (takers.get(p.subjectId)?.has(st)) both.add(st);
              }),
            );
            const set = (patch: Partial<BlockDraft>) => edit((all) => all.map((x, k) => (k === i ? { ...x, ...patch } : x)));
            return (
              <li key={b.id} className="rounded-lg border border-light-border p-3 dark:border-dark-border">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    aria-label="Block name"
                    value={b.name}
                    onChange={(e) => set({ name: e.target.value })}
                    className="h-8 w-36 rounded-lg border border-light-border bg-transparent px-2 text-[14px] font-medium dark:border-dark-border"
                  />
                  <label className="flex items-center gap-1.5 text-[13px] text-light-text-secondary dark:text-dark-text-secondary">
                    <input
                      type="number"
                      min={1}
                      max={10}
                      aria-label={`Lessons a week for ${b.name}`}
                      value={b.periods}
                      onChange={(e) => set({ periods: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
                      className="h-8 w-14 rounded-lg border border-light-border bg-transparent px-2 text-center tabular-nums dark:border-dark-border"
                    />
                    lessons a week
                  </label>
                  <button
                    type="button"
                    aria-label={`Delete ${b.name}`}
                    onClick={() => edit((all) => all.filter((_, k) => k !== i))}
                    className="ml-auto rounded-lg p-1.5 text-light-text-muted hover:bg-black/[0.04] hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {data.subjects
                    .filter((sub) => !used.has(sub.id) || b.options.some((o) => o.subjectId === sub.id))
                    .map((sub) => {
                      const on = b.options.some((o) => o.subjectId === sub.id);
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            set({
                              options: on
                                ? b.options.filter((o) => o.subjectId !== sub.id)
                                : [...b.options, { subjectId: sub.id, teacherId: teachersFor(sub.id).can[0]?.id ?? null }],
                            })
                          }
                          className={chip(on)}
                        >
                          {sub.name}
                        </button>
                      );
                    })}
                </div>

                {b.options.length > 0 && (
                  <ul className="mt-3 divide-y divide-light-border rounded-lg border border-light-border dark:divide-dark-border dark:border-dark-border">
                    {b.options.map((o) => {
                      const { can, rest } = teachersFor(o.subjectId);
                      const count = takers.get(o.subjectId)?.size ?? 0;
                      return (
                        <li key={o.subjectId} className="flex flex-wrap items-center gap-2 px-3 py-2 text-[13px]">
                          <span className="w-44 truncate font-medium text-light-text-primary dark:text-dark-text-primary">
                            {subjectName.get(o.subjectId) ?? 'Subject'}
                          </span>
                          <select
                            aria-label={`Teacher for ${subjectName.get(o.subjectId)}`}
                            value={o.teacherId ?? ''}
                            onChange={(e) =>
                              set({
                                options: b.options.map((x) => (x.subjectId === o.subjectId ? { ...x, teacherId: e.target.value || null } : x)),
                              })
                            }
                            className="h-8 min-w-[12rem] rounded-lg border border-light-border bg-white px-2 dark:border-dark-border dark:bg-dark-surface"
                          >
                            <option value="">No teacher yet</option>
                            {can.length > 0 && (
                              <optgroup label="Teaches this subject">
                                {can.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label={can.length ? 'Other teachers' : 'Teachers'}>
                              {rest.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                          <span className="ml-auto text-[12px] tabular-nums text-light-text-muted">
                            {count} student{count === 1 ? '' : 's'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {b.options.length === 1 && (
                  <p className="mt-2 text-[12px] text-light-text-muted">Add at least one more subject to choose between.</p>
                )}
                {(() => {
                  const ids = b.options.map((o) => o.teacherId).filter(Boolean);
                  return new Set(ids).size !== ids.length ? (
                    <p className="mt-2 flex items-center gap-1.5 text-[12px] text-red-600 dark:text-red-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      One teacher has two groups in {b.name}, and they run at the same time. Pick another teacher for one.
                    </p>
                  ) : null;
                })()}
                {both.size > 0 && (
                  <p className="mt-2 flex items-center gap-1.5 text-[12px] text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {both.size} student{both.size === 1 ? ' takes' : 's take'} two subjects in {b.name}, which run at the same
                    time. Move one subject to another block or change their choices.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {blocks.length < 10 && data.subjects.length > 1 && (
        <button
          type="button"
          onClick={addBlock}
          className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          <Plus className="h-4 w-4" /> Add a block
        </button>
      )}
    </div>
  );
}
