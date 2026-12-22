'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  useGetTeachingBoardQuery,
  useSaveTeachingChangesMutation,
  type LoadState,
  type TeachingBoard,
  type TeachingChange,
} from '@/lib/store/api/schoolAdminApi';

export type BoardTeacher = TeachingBoard['teachers'][number];
export type SchoolKind = 'PRIMARY' | 'SECONDARY';

const keyOf = (armId: string, subjectId: string) => `${armId}:${subjectId}`;

/**
 * Who teaches what, with unsaved edits on top. Shared by the board (subject-first) and the
 * teacher sheet (teacher-first) so both count loads the same way.
 *
 * Primary schools: an arm's class teacher teaches every subject that has no specialist, so a
 * cell with no specialist falls back to the class teacher and counts toward their load.
 */
export function useTeachingModel(schoolId: string, schoolType: SchoolKind, opts: { skip?: boolean } = {}) {
  // currentData, not data: after a section switch, data still holds the other section's board.
  const { currentData, isFetching } = useGetTeachingBoardQuery({ schoolId, schoolType }, { skip: opts.skip });
  const isLoading = isFetching && !currentData;
  const [saveMutation, { isLoading: isSaving }] = useSaveTeachingChangesMutation();
  const board = currentData?.data;
  const isPrimary = schoolType === 'PRIMARY';

  const [draft, setDraft] = useState<Record<string, string | null>>({});
  // Cells the system proposed (Suggest, Rebalance): saved as AUTO so later rebalancing may move them.
  const [autoCells, setAutoCells] = useState<Record<string, true>>({});
  const [classDraft, setClassDraft] = useState<Record<string, string | null>>({});

  const saved = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of board?.assignments ?? []) m.set(keyOf(a.classArmId, a.subjectId), a.teacherId);
    return m;
  }, [board]);
  const savedClass = useMemo(() => new Map((board?.classTeachers ?? []).map((c) => [c.classArmId, c.teacherId])), [board]);

  const specialistAt = useCallback(
    (armId: string, subjectId: string): string | null => {
      const k = keyOf(armId, subjectId);
      return k in draft ? draft[k] : saved.get(k) ?? null;
    },
    [draft, saved],
  );
  const classTeacherAt = useCallback(
    (armId: string): string | null => (armId in classDraft ? classDraft[armId] : savedClass.get(armId) ?? null),
    [classDraft, savedClass],
  );
  /** Who actually teaches the lesson: the specialist, or in primary the class teacher. */
  const teacherAt = useCallback(
    (armId: string, subjectId: string): string | null => specialistAt(armId, subjectId) ?? (isPrimary ? classTeacherAt(armId) : null),
    [specialistAt, classTeacherAt, isPrimary],
  );

  const teacherById = useMemo(() => new Map((board?.teachers ?? []).map((t) => [t.id, t])), [board]);
  const subjectById = useMemo(() => new Map((board?.subjects ?? []).map((s) => [s.id, s])), [board]);
  const levelOfArm = useMemo(() => {
    const m = new Map<string, NonNullable<typeof board>['levels'][number]>();
    for (const l of board?.levels ?? []) for (const a of l.arms) m.set(a.id, l);
    return m;
  }, [board]);
  // Subjects taught inside an option block aren't per-arm lessons: their groups have their own teachers
  const blocked = useMemo(
    () => new Set((board?.blocks ?? []).flatMap((b) => b.options.map((o) => `${b.classLevelId}:${o.subjectId}`))),
    [board],
  );
  const planByLevel = useMemo(() => {
    const m = new Map<string, NonNullable<typeof board>['plan']>();
    for (const p of board?.plan ?? []) {
      if (blocked.has(`${p.classLevelId}:${p.subjectId}`)) continue;
      m.set(p.classLevelId, [...(m.get(p.classLevelId) ?? []), p]);
    }
    return m;
  }, [board, blocked]);
  const periodsOf = useCallback(
    (levelId: string, subjectId: string) => planByLevel.get(levelId)?.find((p) => p.subjectId === subjectId)?.periods ?? 0,
    [planByLevel],
  );

  /** Every teacher's weekly lessons across the school, edits included. */
  const loads = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of board?.levels ?? []) {
      const plan = planByLevel.get(l.id) ?? [];
      for (const arm of l.arms) {
        for (const p of plan) {
          const t = teacherAt(arm.id, p.subjectId);
          if (t) m.set(t, (m.get(t) ?? 0) + p.periods);
        }
      }
    }
    for (const b of board?.blocks ?? []) {
      for (const o of b.options) if (o.teacherId) m.set(o.teacherId, (m.get(o.teacherId) ?? 0) + b.periods);
    }
    return m;
  }, [board, planByLevel, teacherAt]);

  const changes = useMemo<TeachingChange[]>(
    () =>
      Object.entries(draft).flatMap(([k, teacherId]): TeachingChange[] => {
        if ((saved.get(k) ?? null) === teacherId) return [];
        const [classArmId, subjectId] = k.split(':');
        return [{ classArmId, subjectId, teacherId, origin: autoCells[k] ? 'AUTO' : 'MANUAL' }];
      }),
    [draft, saved, autoCells],
  );
  const classChanges = useMemo(
    () =>
      Object.entries(classDraft)
        .filter(([armId, t]) => (savedClass.get(armId) ?? null) !== t)
        .map(([classArmId, teacherId]) => ({ classArmId, teacherId })),
    [classDraft, savedClass],
  );
  const changeCount = changes.length + classChanges.length;

  const isDirty = useCallback(
    (armId: string, subjectId: string) => {
      const k = keyOf(armId, subjectId);
      return k in draft && (saved.get(k) ?? null) !== draft[k];
    },
    [draft, saved],
  );

  const assign = useCallback(
    (armIds: string[], subjectId: string, teacherId: string | null, origin: 'MANUAL' | 'AUTO' = 'MANUAL') => {
      setDraft((d) => {
        const next = { ...d };
        for (const armId of armIds) next[keyOf(armId, subjectId)] = teacherId;
        return next;
      });
      setAutoCells((a) => {
        const next = { ...a };
        for (const armId of armIds) {
          if (origin === 'AUTO') next[keyOf(armId, subjectId)] = true;
          else delete next[keyOf(armId, subjectId)];
        }
        return next;
      });
    },
    [],
  );

  /** Put suggested moves into the draft (system-made, so marked AUTO). */
  const applyMoves = useCallback((moves: { classArmId: string; subjectId: string; toTeacherId: string }[]) => {
    setDraft((d) => {
      const next = { ...d };
      for (const m of moves) next[keyOf(m.classArmId, m.subjectId)] = m.toTeacherId;
      return next;
    });
    setAutoCells((a) => {
      const next = { ...a };
      for (const m of moves) next[keyOf(m.classArmId, m.subjectId)] = true;
      return next;
    });
  }, []);

  /** A teacher's state on the live (unsaved-included) load, using their own range. */
  const stateOf = useCallback(
    (teacherId: string): LoadState => {
      const t = teacherById.get(teacherId);
      if (!t || !board) return 'HEALTHY';
      const load = loads.get(teacherId) ?? 0;
      if (load > t.cap) return t.overloadApprovedUpTo !== null && load <= t.overloadApprovedUpTo ? 'OVER_APPROVED' : 'OVER';
      if (load >= Math.ceil((t.cap * board.loadPolicy.nearFullPercent) / 100)) return 'NEAR_FULL';
      if (load < t.min) return 'UNDER';
      return 'HEALTHY';
    },
    [teacherById, board, loads],
  );
  const setClassTeacher = useCallback((armIds: string[], teacherId: string | null) => {
    setClassDraft((d) => {
      const next = { ...d };
      for (const armId of armIds) next[armId] = teacherId;
      return next;
    });
  }, []);

  const discard = useCallback(() => {
    setDraft({});
    setAutoCells({});
    setClassDraft({});
  }, []);

  useEffect(() => {
    if (changeCount === 0) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [changeCount]);

  const save = useCallback(async () => {
    try {
      const res = await saveMutation({ schoolId, schoolType, changes, classTeachers: classChanges }).unwrap();
      discard();
      const r = res.data;
      const parts = ['Saved'];
      if (r.lessonsMoved) parts.push(`${r.lessonsMoved} lesson${r.lessonsMoved === 1 ? '' : 's'} on the timetable moved to the new teacher${r.lessonsMoved === 1 ? '' : 's'}`);
      if (r.newSubjectsForTeachers) parts.push(`${r.newSubjectsForTeachers} subject${r.newSubjectsForTeachers === 1 ? '' : 's'} added to teachers' profiles`);
      toast.success(parts.join('. '));
      if (r.clashes) {
        toast(`${r.clashes} of those lesson${r.clashes === 1 ? ' now clashes' : 's now clash'} with another lesson the teacher has. Fix ${r.clashes === 1 ? 'it' : 'them'} on Timetables.`, { icon: '⚠️', duration: 8000 });
      }
      return true;
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not save');
      return false;
    }
  }, [saveMutation, schoolId, schoolType, changes, classChanges, discard]);

  /**
   * Fill empty classes with teachers marked for the subject: keep one teacher across a level's
   * arms where possible, otherwise the least-loaded teacher who stays under their cap. Only
   * fills the draft; nothing is saved until the user saves.
   */
  const suggest = useCallback(() => {
    if (!board) return { filled: 0, unfilled: [] as string[] };
    const load = new Map(loads);
    const picks: Record<string, string> = {};
    const unfilled = new Set<string>();
    const pickedAt = (armId: string, subjectId: string) => picks[keyOf(armId, subjectId)] ?? teacherAt(armId, subjectId);

    // Bigger subjects first: they are hardest to place.
    const jobs = board.levels.flatMap((l) =>
      (planByLevel.get(l.id) ?? []).map((p) => ({ level: l, subjectId: p.subjectId, periods: p.periods })),
    );
    jobs.sort((a, b) => b.periods - a.periods);

    for (const job of jobs) {
      const able = board.teachers.filter((t) => t.subjectIds.includes(job.subjectId));
      for (const arm of job.level.arms) {
        if (pickedAt(arm.id, job.subjectId)) continue;
        const fits = (t: BoardTeacher) => (load.get(t.id) ?? 0) + job.periods <= t.cap;
        // Continuity: whoever already has this subject in a sibling arm.
        const sibling = job.level.arms
          .map((a) => pickedAt(a.id, job.subjectId))
          .find((id) => id && able.some((t) => t.id === id));
        const sib = sibling ? able.find((t) => t.id === sibling) : undefined;
        const choice =
          (sib && fits(sib) ? sib : undefined) ??
          able
            .filter(fits)
            .sort((a, b) => (load.get(a.id) ?? 0) / a.cap - (load.get(b.id) ?? 0) / b.cap)[0];
        if (!choice) {
          unfilled.add(subjectById.get(job.subjectId)?.name ?? 'a subject');
          continue;
        }
        picks[keyOf(arm.id, job.subjectId)] = choice.id;
        load.set(choice.id, (load.get(choice.id) ?? 0) + job.periods);
      }
    }
    setDraft((d) => ({ ...d, ...picks }));
    setAutoCells((a) => ({ ...a, ...Object.fromEntries(Object.keys(picks).map((k) => [k, true as const])) }));
    return { filled: Object.keys(picks).length, unfilled: [...unfilled].sort() };
  }, [board, loads, teacherAt, planByLevel, subjectById]);

  return {
    schoolId,
    board,
    isLoading,
    isSaving,
    isPrimary,
    teacherById,
    subjectById,
    levelOfArm,
    planByLevel,
    periodsOf,
    specialistAt,
    classTeacherAt,
    teacherAt,
    loads,
    isDirty,
    changeCount,
    assign,
    applyMoves,
    stateOf,
    setClassTeacher,
    discard,
    save,
    suggest,
  };
}

export type TeachingModel = ReturnType<typeof useTeachingModel>;

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}
