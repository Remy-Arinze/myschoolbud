'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch } from 'react-redux';
import { AnimatePresence, motion, Reorder } from 'framer-motion';
import {
  ListPlus,
  Archive,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  GripVertical,
  Plus,
  RefreshCw,
  Rocket,
  School,
  Trash2,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { SharedElement, TransitionLink } from '@/components/ui/PageTransition';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';
import {
  FeeItem,
  FeeStructure,
  TargetScope,
  UpsertStructureBody,
  bursaryApi,
  bursaryError,
  useArchiveFeeStructureMutation,
  useCloneFeeStructureMutation,
  useCreateFeeItemMutation,
  useCreateFeeStructureMutation,
  useDeleteFeeStructureMutation,
  useGetBursaryOptionsQuery,
  useGetFeeItemsQuery,
  usePreviewFeeStructureQuery,
  usePublishFeeStructureMutation,
  useSeedFeeItemsMutation,
  useSyncFeeStructureMutation,
  useUpdateFeeStructureMutation,
} from '@/lib/store/api/bursaryApi';
import { AnimatedMoney, BursaryShell, Kpi, Panel, StatusPill, formatDate, naira } from './kit';
import { Field, inputCls } from './RecordPaymentModal';

interface LineDraft {
  key: string;
  categoryId: string;
  amount: string;
  dueDate: string;
  isOptional: boolean;
}

const uid = () => Math.random().toString(36).slice(2, 10);
const plusDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const toNumber = (s: string) => Number((s || '').replace(/,/g, '')) || 0;
const prettyAmount = (raw: string) => {
  const clean = raw.replace(/[^\d.]/g, '');
  const [whole, frac] = clean.split('.');
  const w = whole ? Number(whole).toLocaleString('en-NG') : '';
  return frac !== undefined ? `${w}.${frac.slice(0, 2)}` : w;
};

export function StructureBuilder({ existing }: { existing?: FeeStructure }) {
  if (existing && existing.status !== 'DRAFT') return <PublishedStructure s={existing} />;
  return <DraftEditor existing={existing} />;
}

// =====================================================================================
// Draft editor
// =====================================================================================

function DraftEditor({ existing }: { existing?: FeeStructure }) {
  const router = useRouter();
  const dispatch = useDispatch();
  const { data: optionsRes } = useGetBursaryOptionsQuery();
  const { data: itemsRes } = useGetFeeItemsQuery();
  const options = optionsRes?.data;
  const items = useMemo(() => (itemsRes?.data ?? []).filter((i) => i.isActive), [itemsRes]);

  const [create, { isLoading: creating }] = useCreateFeeStructureMutation();
  const [update, { isLoading: updating }] = useUpdateFeeStructureMutation();
  const [remove, { isLoading: deleting }] = useDeleteFeeStructureMutation();
  const [seed, { isLoading: seeding }] = useSeedFeeItemsMutation();

  const [name, setName] = useState(existing?.name ?? '');
  const [nameTouched, setNameTouched] = useState(!!existing);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [sessionId, setSessionId] = useState(existing?.academicSession?.id ?? '');
  const [termId, setTermId] = useState(existing?.term?.id ?? '');
  const [wholeSchool, setWholeSchool] = useState(existing ? existing.targets.some((t) => t.scope === 'SCHOOL') : false);
  const [targets, setTargets] = useState<Set<string>>(
    () => new Set((existing?.targets ?? []).filter((t) => t.scope !== 'SCHOOL').map((t) => `${t.scope}:${t.scopeId}`)),
  );
  const [lines, setLines] = useState<LineDraft[]>(
    () =>
      existing?.lines.map((l) => ({
        key: uid(),
        categoryId: l.categoryId,
        amount: Number(l.amount).toLocaleString('en-NG'),
        dueDate: String(l.dueDate).slice(0, 10),
        isOptional: l.isOptional,
      })) ?? [],
  );
  const [publishOpen, setPublishOpen] = useState(false);
  const [savedId, setSavedId] = useState(existing?.id);

  // Default to the active session & term
  useEffect(() => {
    if (!options || existing || sessionId) return;
    const active = options.sessions.find((s) => s.status === 'ACTIVE') ?? options.sessions[0];
    if (!active) return;
    setSessionId(active.id);
    const term = active.terms.find((t) => t.status === 'ACTIVE') ?? active.terms[0];
    if (term) setTermId(term.id);
  }, [options, existing, sessionId]);

  const session = options?.sessions.find((s) => s.id === sessionId);
  const term = session?.terms.find((t) => t.id === termId);

  // Suggest a name until the bursar types one
  useEffect(() => {
    if (nameTouched) return;
    const suggestion = [term?.name, session?.name].filter(Boolean).join(' ');
    setName(suggestion ? `${suggestion} fees` : '');
  }, [term, session, nameTouched]);

  // Start with one empty line once the catalogue is known
  useEffect(() => {
    if (!existing && lines.length === 0 && items.length > 0) {
      const tuition = items.find((i) => /tuition|school fee/i.test(i.name)) ?? items[0];
      setLines([{ key: uid(), categoryId: tuition.id, amount: '', dueDate: term?.startDate ? String(term.startDate).slice(0, 10) : plusDays(14), isOptional: tuition.kind === 'OPTIONAL' }]);
    }
  }, [items, existing, lines.length, term]);

  const isTertiary = !!options?.schoolTypes?.hasTertiary;
  const mandatory = lines.filter((l) => !l.isOptional).reduce((a, l) => a + toNumber(l.amount), 0);
  const optional = lines.filter((l) => l.isOptional).reduce((a, l) => a + toNumber(l.amount), 0);
  const targetLabels = useMemo(() => {
    if (wholeSchool) return ['Whole school'];
    const out: string[] = [];
    for (const key of targets) {
      const [scope, id] = key.split(':');
      if (scope === 'CLASS_LEVEL') out.push(options?.levels.find((l) => l.id === id)?.name ?? 'Class');
      else if (scope === 'FACULTY') out.push(options?.faculties.find((f) => f.id === id)?.name ?? 'Faculty');
      else if (scope === 'CLASS_ARM') {
        const level = options?.levels.find((l) => l.classArms.some((a) => a.id === id));
        out.push(`${level?.name ?? ''} ${level?.classArms.find((a) => a.id === id)?.name ?? ''}`.trim());
      }
    }
    return out;
  }, [wholeSchool, targets, options]);

  const problems: string[] = [];
  if (!name.trim()) problems.push('Give it a name');
  if (!wholeSchool && targets.size === 0) problems.push('Choose who pays');
  if (lines.length === 0) problems.push('Add at least one fee');
  if (lines.some((l) => !l.categoryId || toNumber(l.amount) <= 0 || !l.dueDate)) problems.push('Every fee needs an amount and due date');

  const body = (): UpsertStructureBody => ({
    name: name.trim(),
    description: description.trim() || undefined,
    academicSessionId: sessionId || null,
    termId: termId || null,
    lines: lines.map((l) => ({ categoryId: l.categoryId, amount: toNumber(l.amount), dueDate: l.dueDate, isOptional: l.isOptional })),
    targets: wholeSchool
      ? [{ scope: 'SCHOOL' }]
      : [...targets].map((k) => {
          const [scope, scopeId] = k.split(':');
          return { scope: scope as TargetScope, scopeId };
        }),
  });

  const save = async (quiet = false): Promise<string | null> => {
    if (problems.length) {
      toast.error(problems[0]);
      return null;
    }
    try {
      if (savedId) {
        await update({ id: savedId, body: body() }).unwrap();
        if (!quiet) toast.success('Draft saved');
        return savedId;
      }
      const res = await create(body()).unwrap();
      setSavedId(res.data.id);
      if (!quiet) toast.success('Draft saved');
      window.history.replaceState(null, '', `/dashboard/school/bursary/structures/${res.data.id}`);
      return res.data.id;
    } catch (e) {
      toast.error(bursaryError(e, 'Could not save'));
      return null;
    }
  };

  const reviewAndPublish = async () => {
    const id = await save(true);
    if (id) setPublishOpen(true);
  };

  const toggleTarget = (key: string) => {
    setWholeSchool(false);
    setTargets((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const levelsByType = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof options>['levels']>();
    for (const l of options?.levels ?? []) {
      const k = l.type || 'OTHER';
      groups.set(k, [...(groups.get(k) ?? []), l]);
    }
    return [...groups.entries()];
  }, [options]);

  return (
    <BursaryShell
      back={{ href: '/dashboard/school/bursary/structures', label: 'Fee structures' }}
      title={
        savedId ? (
          <SharedElement name={`structure-title-${savedId}`}>
            <span>{name || 'Untitled structure'}</span>
          </SharedElement>
        ) : (
          'New fee structure'
        )
      }
      subtitle={savedId ? 'Draft — students are not billed until you publish.' : 'Set what a group of students pays, then publish to bill them.'}
      actions={
        <>
          {savedId && (
            <Button
              variant="ghost"
              size="sm"
              isLoading={deleting}
              onClick={async () => {
                try {
                  await remove(savedId).unwrap();
                  toast.success('Draft deleted');
                  router.push('/dashboard/school/bursary/structures', { transitionTypes: ['nav-back'] } as never);
                } catch (e) {
                  toast.error(bursaryError(e));
                }
              }}
            >
              <Trash2 className="mr-1 h-4 w-4" /> Delete
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => save()} isLoading={creating || updating}>
            Save draft
          </Button>
          <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.ADMIN}>
            <Button variant="primary" size="sm" onClick={reviewAndPublish} disabled={problems.length > 0}>
              <Rocket className="mr-1 h-4 w-4" /> Review & publish
            </Button>
          </PermissionGate>
        </>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          {/* 1. Basics */}
          <Step n={1} title="What is this for?">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Session">
                <select
                  className={inputCls}
                  value={sessionId}
                  onChange={(e) => {
                    setSessionId(e.target.value);
                    setTermId('');
                  }}
                >
                  <option value="">Any session</option>
                  {options?.sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.status === 'ACTIVE' ? ' (current)' : ''}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={isTertiary ? 'Term / semester' : 'Term'} hint={!termId ? 'Whole session — billed once for the year' : undefined}>
                <select className={inputCls} value={termId} onChange={(e) => setTermId(e.target.value)} disabled={!session}>
                  <option value="">Whole session</option>
                  {session?.terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.status === 'ACTIVE' ? ' (current)' : ''}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Name" className="sm:col-span-2">
                <input
                  className={inputCls}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setNameTouched(true);
                  }}
                  placeholder="e.g. First term fees — JSS"
                />
              </Field>
              <Field label="Note for students (optional)" className="sm:col-span-2">
                <input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Pay before resumption to avoid a late fee" />
              </Field>
            </div>
          </Step>

          {/* 2. Who pays */}
          <Step n={2} title="Who pays?" hint="Students with an active enrolment in the chosen period are billed.">
            <button
              type="button"
              onClick={() => {
                setWholeSchool((w) => !w);
                setTargets(new Set());
              }}
              className={cn(
                'mb-4 flex w-full items-center gap-3 rounded-xl border p-3 text-left transition',
                wholeSchool ? 'border-[var(--agora-blue)] bg-[color-mix(in_srgb,var(--agora-blue)_7%,white)]' : 'border-[var(--light-border)] bg-white hover:border-slate-300',
              )}
            >
              <span className={cn('grid h-9 w-9 place-items-center rounded-lg', wholeSchool ? 'bg-[var(--agora-blue)] text-white' : 'bg-[var(--light-card)] text-[var(--light-text-muted)]')}>
                <School className="h-4 w-4" />
              </span>
              <span className="flex-1">
                <span className="block font-medium" style={{ fontSize: 'var(--text-body)' }}>Every student in the school</span>
                <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Or pick specific {isTertiary ? 'faculties, departments or levels' : 'classes or arms'} below</span>
              </span>
              <CheckDot on={wholeSchool} />
            </button>

            <div className={cn('space-y-4 transition-opacity', wholeSchool && 'pointer-events-none opacity-40')}>
              {isTertiary && (options?.faculties.length ?? 0) > 0 && (
                <div>
                  <p className="mb-2 font-medium text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>FACULTIES</p>
                  <div className="flex flex-wrap gap-2">
                    {options!.faculties.map((f) => (
                      <Chip key={f.id} on={targets.has(`FACULTY:${f.id}`)} onClick={() => toggleTarget(`FACULTY:${f.id}`)}>
                        {f.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
              {levelsByType.map(([type, levels]) => (
                <div key={type}>
                  <p className="mb-2 font-medium uppercase text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                    {type === 'TERTIARY' ? 'Departments' : type.toLowerCase()}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {levels.map((l) => (
                      <LevelChip
                        key={l.id}
                        level={l}
                        selected={targets}
                        onToggle={toggleTarget}
                        armLabel={isTertiary && type === 'TERTIARY' ? 'levels' : 'arms'}
                      />
                    ))}
                  </div>
                </div>
              ))}
              {options && options.levels.length === 0 && (
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  No classes set up yet — you can still bill the whole school.
                </p>
              )}
            </div>
          </Step>

          {/* 3. Fees */}
          <Step n={3} title="What do they pay?" hint="Drag to reorder. Optional items (bus, uniform…) are only billed when the student opts in.">
            {items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--light-border)] bg-white p-6 text-center">
                <ListPlus className="mx-auto mb-2 h-6 w-6 text-[var(--agora-blue)]" />
                <p className="font-medium" style={{ fontSize: 'var(--text-body)' }}>Your fee list is empty</p>
                <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  Start with common Nigerian school fees — tuition, development levy, PTA, books, bus, uniform — and edit them later.
                </p>
                <Button className="mt-3" variant="primary" size="sm" isLoading={seeding} onClick={() => seed().unwrap().then(() => toast.success('Fee items added')).catch((e) => toast.error(bursaryError(e)))}>
                  Add common fees
                </Button>
              </div>
            ) : (
              <>
                <div className="mb-2 hidden grid-cols-[20px_minmax(0,1fr)_150px_140px_84px_28px] gap-2 px-1 text-[var(--light-text-muted)] sm:grid" style={{ fontSize: 'var(--text-tiny)' }}>
                  <span />
                  <span>Item</span>
                  <span>Amount</span>
                  <span>Due</span>
                  <span>Optional</span>
                  <span />
                </div>
                <Reorder.Group axis="y" values={lines} onReorder={setLines} className="space-y-2">
                  <AnimatePresence initial={false}>
                    {lines.map((l) => (
                      <LineRow
                        key={l.key}
                        line={l}
                        items={items}
                        onChange={(patch) => setLines((prev) => prev.map((x) => (x.key === l.key ? { ...x, ...patch } : x)))}
                        onRemove={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
                      />
                    ))}
                  </AnimatePresence>
                </Reorder.Group>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const used = new Set(lines.map((x) => x.categoryId));
                      const next = items.find((i) => !used.has(i.id)) ?? items[0];
                      setLines((prev) => [
                        ...prev,
                        { key: uid(), categoryId: next.id, amount: '', dueDate: prev[prev.length - 1]?.dueDate ?? plusDays(14), isOptional: next.kind === 'OPTIONAL' },
                      ]);
                    }}
                  >
                    <Plus className="mr-1 h-4 w-4" /> Add fee
                  </Button>
                  <QuickAddItem onCreated={(item) => setLines((prev) => [...prev, { key: uid(), categoryId: item.id, amount: '', dueDate: prev[prev.length - 1]?.dueDate ?? plusDays(14), isOptional: item.kind === 'OPTIONAL' }])} />
                </div>
              </>
            )}
          </Step>
        </div>

        {/* Live summary */}
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-[var(--light-border)] bg-white shadow-[0_8px_30px_rgba(2,23,61,0.06)]">
            <div className="bg-gradient-to-br from-[var(--agora-text)] to-[#0b3a7a] p-5 text-white">
              <p className="opacity-70" style={{ fontSize: 'var(--text-tiny)' }}>Each student pays</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
                <AnimatedMoney value={mandatory} />
              </p>
              {optional > 0 && <p className="mt-0.5 opacity-70" style={{ fontSize: 'var(--text-small)' }}>+ up to {naira(optional)} in optional items</p>}
            </div>
            <div className="space-y-3 p-4" style={{ fontSize: 'var(--text-small)' }}>
              <SummaryRow icon={CalendarDays} label="Period" value={[term?.name ?? (sessionId ? 'Whole session' : null), session?.name].filter(Boolean).join(' · ') || 'Any period'} />
              <SummaryRow icon={Users} label="Billed to" value={targetLabels.length ? targetLabels.slice(0, 3).join(', ') + (targetLabels.length > 3 ? ` +${targetLabels.length - 3}` : '') : '—'} />
              <ul className="space-y-1.5 border-t border-[var(--light-border)] pt-3">
                <AnimatePresence initial={false}>
                  {lines.map((l) => (
                    <motion.li
                      key={l.key}
                      layout
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex justify-between gap-2"
                    >
                      <span className={cn('truncate', l.isOptional && 'text-[var(--light-text-muted)]')}>
                        {items.find((i) => i.id === l.categoryId)?.name ?? 'Fee'}
                        {l.isOptional && ' (optional)'}
                      </span>
                      <span className="tabular-money">{naira(toNumber(l.amount))}</span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
              {savedId && <LivePreview id={savedId} />}
              <AnimatePresence>
                {problems.length > 0 && (
                  <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-1 rounded-lg bg-amber-50 p-2.5 text-amber-800" style={{ fontSize: 'var(--text-tiny)' }}>
                    {problems.map((p) => (
                      <li key={p}>• {p}</li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          </div>
        </aside>
      </div>

      {savedId && (
        <PublishDialog
          id={savedId}
          isOpen={publishOpen}
          onClose={() => setPublishOpen(false)}
          name={name}
          perStudent={mandatory}
          onDone={() => {
            setPublishOpen(false);
            // Swap to the published view: the page is keyed on status, so refreshing the detail remounts it.
            dispatch(bursaryApi.util.invalidateTags([{ type: 'FeeStructure', id: `detail-${savedId}` }]));
            if (!existing) router.replace(`/dashboard/school/bursary/structures/${savedId}`);
          }}
        />
      )}
    </BursaryShell>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: n * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)] p-5"
    >
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--agora-blue)] text-xs font-bold text-white">{n}</span>
        <div>
          <h2 className="font-semibold" style={{ fontSize: 'var(--text-card-title)', fontFamily: 'var(--font-heading)' }}>{title}</h2>
          {hint && <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{hint}</p>}
        </div>
      </div>
      {children}
    </motion.section>
  );
}

function CheckDot({ on }: { on: boolean }) {
  return (
    <span className={cn('grid h-5 w-5 place-items-center rounded-full border transition', on ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white' : 'border-slate-300 bg-white')}>
      <AnimatePresence>{on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Check className="h-3 w-3" /></motion.span>}</AnimatePresence>
    </span>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition-colors',
        on ? 'border-[var(--agora-blue)] bg-[var(--agora-blue)] text-white shadow-sm' : 'border-[var(--light-border)] bg-white text-[var(--light-text-primary)] hover:border-slate-300',
      )}
      style={{ fontSize: 'var(--text-small)' }}
    >
      {on && <Check className="h-3.5 w-3.5" />}
      {children}
    </motion.button>
  );
}

function LevelChip({
  level,
  selected,
  onToggle,
  armLabel,
}: {
  level: { id: string; name: string; classArms: Array<{ id: string; name: string }> };
  selected: Set<string>;
  onToggle: (k: string) => void;
  armLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const levelOn = selected.has(`CLASS_LEVEL:${level.id}`);
  const armsOn = level.classArms.filter((a) => selected.has(`CLASS_ARM:${a.id}`)).length;
  return (
    <div className="relative">
      <div className={cn('inline-flex overflow-hidden rounded-full border transition-colors', levelOn ? 'border-[var(--agora-blue)]' : 'border-[var(--light-border)]')}>
        <button
          type="button"
          onClick={() => onToggle(`CLASS_LEVEL:${level.id}`)}
          className={cn('inline-flex items-center gap-1.5 px-3 py-1.5 font-medium transition-colors', levelOn ? 'bg-[var(--agora-blue)] text-white' : 'bg-white hover:bg-slate-50')}
          style={{ fontSize: 'var(--text-small)' }}
        >
          {levelOn && <Check className="h-3.5 w-3.5" />}
          {level.name}
          {!levelOn && armsOn > 0 && <span className="rounded-full bg-[var(--agora-blue)] px-1.5 text-[10px] text-white">{armsOn}</span>}
        </button>
        {level.classArms.length > 0 && !levelOn && (
          <button type="button" onClick={() => setOpen((o) => !o)} className="border-l border-[var(--light-border)] bg-white px-1.5 hover:bg-slate-50" aria-label={`Choose ${armLabel}`}>
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
          </button>
        )}
      </div>
      <AnimatePresence>
        {open && !levelOn && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            className="absolute left-0 z-20 mt-1 min-w-[160px] rounded-xl border border-[var(--light-border)] bg-white p-1 shadow-xl"
          >
            <p className="px-2 py-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Only some {armLabel}</p>
            {level.classArms.map((a) => {
              const on = selected.has(`CLASS_ARM:${a.id}`);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onToggle(`CLASS_ARM:${a.id}`)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--light-hover)]"
                  style={{ fontSize: 'var(--text-small)' }}
                >
                  {level.name} {a.name}
                  <CheckDot on={on} />
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LineRow({ line, items, onChange, onRemove }: { line: LineDraft; items: FeeItem[]; onChange: (p: Partial<LineDraft>) => void; onRemove: () => void }) {
  return (
    <Reorder.Item
      value={line}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20, transition: { duration: 0.15 } }}
      whileDrag={{ scale: 1.01, boxShadow: '0 12px 30px rgba(2,23,61,0.12)' }}
      className="grid grid-cols-[20px_minmax(0,1fr)_28px] items-center gap-2 rounded-xl border border-[var(--light-border)] bg-white p-2 sm:grid-cols-[20px_minmax(0,1fr)_150px_140px_84px_28px]"
    >
      <GripVertical className="h-4 w-4 cursor-grab text-slate-300 active:cursor-grabbing" />
      <select
        className={cn(inputCls, 'border-transparent bg-transparent px-1 font-medium focus:bg-white')}
        value={line.categoryId}
        onChange={(e) => {
          const item = items.find((i) => i.id === e.target.value);
          onChange({ categoryId: e.target.value, isOptional: item?.kind === 'OPTIONAL' });
        }}
      >
        {items.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name}
          </option>
        ))}
      </select>
      <button type="button" onClick={onRemove} className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 sm:order-last" aria-label="Remove">
        <Trash2 className="h-4 w-4" />
      </button>
      <div className="relative col-span-3 sm:col-span-1">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--light-text-muted)]">₦</span>
        <input
          inputMode="decimal"
          className={cn(inputCls, 'tabular-money pl-6 text-right font-semibold')}
          value={line.amount}
          placeholder="0"
          onChange={(e) => onChange({ amount: prettyAmount(e.target.value) })}
        />
      </div>
      <input type="date" className={cn(inputCls, 'col-span-2 sm:col-span-1')} value={line.dueDate} onChange={(e) => onChange({ dueDate: e.target.value })} />
      <label className="flex cursor-pointer items-center justify-center gap-2">
        <Toggle on={line.isOptional} onChange={(v) => onChange({ isOptional: v })} />
        <span className="text-[var(--light-text-muted)] sm:hidden" style={{ fontSize: 'var(--text-tiny)' }}>Optional</span>
      </label>
    </Reorder.Item>
  );
}

export function Toggle({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50', on ? 'bg-[var(--agora-blue)]' : 'bg-slate-300')}
    >
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow', on ? 'right-0.5' : 'left-0.5')} />
    </button>
  );
}

function QuickAddItem({ onCreated }: { onCreated: (item: FeeItem) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [optional, setOptional] = useState(false);
  const [createItem, { isLoading }] = useCreateFeeItemMutation();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);
  const submit = async () => {
    if (!name.trim()) return;
    try {
      const res = await createItem({ name: name.trim(), kind: optional ? 'OPTIONAL' : 'MANDATORY', clearanceRelevant: !optional }).unwrap();
      onCreated(res.data);
      setName('');
      setOpen(false);
      toast.success(`“${res.data.name}” added`);
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };
  return (
    <AnimatePresence mode="wait" initial={false}>
      {open ? (
        <motion.div key="form" initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} exit={{ opacity: 0, width: 0 }} className="flex items-center gap-2 overflow-hidden">
          <input
            ref={ref}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
              if (e.key === 'Escape') setOpen(false);
            }}
            placeholder="New fee item name"
            className={cn(inputCls, 'w-48 py-1.5')}
          />
          <label className="flex items-center gap-1.5 whitespace-nowrap text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            <Toggle on={optional} onChange={setOptional} /> Optional
          </label>
          <Button size="sm" variant="primary" onClick={submit} isLoading={isLoading}>
            Add
          </Button>
        </motion.div>
      ) : (
        <motion.button key="btn" type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(true)} className="text-[var(--agora-blue)] hover:underline" style={{ fontSize: 'var(--text-small)' }}>
          + New fee item
        </motion.button>
      )}
    </AnimatePresence>
  );
}

function SummaryRow({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--light-text-muted)]" />
      <div className="min-w-0">
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>{label}</p>
        <p className="font-medium">{value}</p>
      </div>
    </div>
  );
}

function LivePreview({ id }: { id: string }) {
  const { data, isFetching } = usePreviewFeeStructureQuery(id);
  const p = data?.data;
  if (!p) return null;
  return (
    <div className={cn('rounded-lg bg-[var(--light-card)] p-2.5 transition-opacity', isFetching && 'opacity-60')} style={{ fontSize: 'var(--text-tiny)' }}>
      <p>
        <strong>{p.studentCount.toLocaleString()}</strong> students match right now · expected <strong className="tabular-money">{naira(p.expectedTotal)}</strong>
      </p>
      <p className="mt-0.5 text-[var(--light-text-muted)]">Updates when you save.</p>
    </div>
  );
}

// =====================================================================================
// Publish dialog
// =====================================================================================

function PublishDialog({ id, isOpen, onClose, name, perStudent, onDone }: { id: string; isOpen: boolean; onClose: () => void; name: string; perStudent: number; onDone: () => void }) {
  const { data, isFetching, refetch } = usePreviewFeeStructureQuery(id, { skip: !isOpen });
  const [publish, { isLoading }] = usePublishFeeStructureMutation();
  const [result, setResult] = useState<{ created: number; skipped: number; failed: number } | null>(null);
  const p = data?.data;

  useEffect(() => {
    if (isOpen) {
      setResult(null);
      refetch();
    }
  }, [isOpen, refetch]);

  const go = async () => {
    try {
      const res = await publish(id).unwrap();
      setResult(res.data.issued ?? { created: 0, skipped: 0, failed: 0 });
    } catch (e) {
      toast.error(bursaryError(e, 'Could not publish'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={result ? onDone : onClose} size="lg" hideHeader closeOnBackdrop={!isLoading}>
      <AnimatePresence mode="wait">
        {result ? (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center px-4 py-8 text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 14 }} className="relative mb-5">
              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-200 opacity-40" />
              <span className="relative grid h-16 w-16 place-items-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
                <CheckCircle2 className="h-9 w-9" />
              </span>
            </motion.div>
            <h3 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{name} is live</h3>
            <p className="mt-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-body)' }}>
              <strong className="text-[var(--light-text-primary)]">{result.created.toLocaleString()}</strong> invoice{result.created === 1 ? '' : 's'} issued
              {result.skipped > 0 && ` · ${result.skipped} already billed`}
              {result.failed > 0 && ` · ${result.failed} failed (try “Bill new students”)`}.
            </p>
            <div className="mt-6 flex gap-2">
              <TransitionLink href={`/dashboard/school/bursary/invoices?structureId=${id}`}>
                <Button variant="primary">See invoices</Button>
              </TransitionLink>
              <Button variant="outline" onClick={onDone}>
                Done
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-1">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_12%,white)] text-[var(--agora-blue)]">
                <Rocket className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>Publish {name}?</h3>
                <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Every matching student gets an invoice now. Published structures are locked.</p>
              </div>
            </div>

            {isFetching || !p ? (
              <div className="mt-5 h-40 animate-pulse rounded-xl bg-[var(--light-card)]" />
            ) : (
              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <Stat label="Students" value={p.newStudentCount.toLocaleString()} />
                  <Stat label="Each pays" value={naira(perStudent)} />
                  <Stat label="Expected" value={naira(p.perStudentMandatory * p.newStudentCount, { compact: true })} highlight />
                </div>
                {p.newStudentCount === 0 ? (
                  <p className="rounded-lg bg-amber-50 p-3 text-amber-800" style={{ fontSize: 'var(--text-small)' }}>
                    No students match yet. You can still publish — use “Bill new students” after enrolments are added.
                  </p>
                ) : (
                  <div className="max-h-48 overflow-auto rounded-xl border border-[var(--light-border)]">
                    {p.byClass.map((c) => (
                      <div key={c.name} className="flex justify-between border-b border-[var(--light-border)] px-3 py-2 last:border-0" style={{ fontSize: 'var(--text-small)' }}>
                        <span>{c.name}</span>
                        <span className="tabular-money text-[var(--light-text-muted)]">{c.students} students</span>
                      </div>
                    ))}
                  </div>
                )}
                {p.alreadyInvoiced > 0 && (
                  <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                    {p.alreadyInvoiced} students already have this invoice and will be skipped.
                  </p>
                )}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose} disabled={isLoading}>
                Not yet
              </Button>
              <Button variant="primary" onClick={go} isLoading={isLoading} disabled={isFetching}>
                {isLoading ? 'Issuing invoices…' : 'Publish & bill students'}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={cn('rounded-xl p-3', highlight ? 'bg-[var(--agora-blue)] text-white' : 'bg-[var(--light-card)]')}>
      <p className={cn(highlight ? 'opacity-80' : 'text-[var(--light-text-muted)]')} style={{ fontSize: 'var(--text-tiny)' }}>{label}</p>
      <p className="tabular-money mt-0.5 font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>{value}</p>
    </div>
  );
}

// =====================================================================================
// Published (read-only) view
// =====================================================================================

function PublishedStructure({ s }: { s: FeeStructure }) {
  const router = useRouter();
  const [sync, { isLoading: syncing }] = useSyncFeeStructureMutation();
  const [clone, { isLoading: cloning }] = useCloneFeeStructureMutation();
  const [archive, { isLoading: archiving }] = useArchiveFeeStructureMutation();

  const stats = s.stats;
  const period = [s.term?.name, s.academicSession?.name].filter(Boolean).join(' · ') || 'Any period';

  return (
    <BursaryShell
      back={{ href: '/dashboard/school/bursary/structures', label: 'Fee structures' }}
      title={
        <span className="inline-flex items-center gap-2">
          <SharedElement name={`structure-title-${s.id}`}>
            <span>{s.name}</span>
          </SharedElement>
          <StatusPill status={s.status} />
        </span>
      }
      subtitle={`${period} · published ${formatDate(s.publishedAt)}`}
      actions={
        <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
          {s.status === 'PUBLISHED' && (
            <Button
              variant="outline"
              size="sm"
              isLoading={syncing}
              onClick={async () => {
                try {
                  const r = await sync(s.id).unwrap();
                  toast.success(r.data.created ? `${r.data.created} new student${r.data.created === 1 ? '' : 's'} billed` : 'Everyone is already billed');
                } catch (e) {
                  toast.error(bursaryError(e));
                }
              }}
            >
              <RefreshCw className="mr-1 h-4 w-4" /> Bill new students
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            isLoading={cloning}
            onClick={async () => {
              try {
                const r = await clone(s.id).unwrap();
                router.push(`/dashboard/school/bursary/structures/${r.data.id}`, { transitionTypes: ['nav-forward'] } as never);
              } catch (e) {
                toast.error(bursaryError(e));
              }
            }}
          >
            <Copy className="mr-1 h-4 w-4" /> Duplicate
          </Button>
          {s.status === 'PUBLISHED' && (
            <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.ADMIN}>
              <Button
                variant="ghost"
                size="sm"
                isLoading={archiving}
                onClick={async () => {
                  try {
                    await archive(s.id).unwrap();
                    toast.success('Archived — existing invoices are unchanged');
                  } catch (e) {
                    toast.error(bursaryError(e));
                  }
                }}
              >
                <Archive className="mr-1 h-4 w-4" /> Archive
              </Button>
            </PermissionGate>
          )}
        </PermissionGate>
      }
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi index={0} label="Invoices" value={s.invoiceCount} money={false} icon={Users} tone="slate" />
        <Kpi index={1} label="Billed" value={stats?.billed ?? s.perStudentMandatory * s.invoiceCount} icon={CalendarDays} tone="blue" />
        <Kpi index={2} label="Collected" value={stats?.collected ?? 0} icon={CheckCircle2} tone="green" progress={stats && stats.billed ? (stats.collected / stats.billed) * 100 : 0} />
        <Kpi index={3} label="Outstanding" value={stats?.outstanding ?? 0} icon={RefreshCw} tone="amber" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="Fees"
          action={
            <TransitionLink href={`/dashboard/school/bursary/invoices?structureId=${s.id}`} className="text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
              View invoices →
            </TransitionLink>
          }
          bodyClassName="p-0"
        >
          <table className="w-full" style={{ fontSize: 'var(--text-small)' }}>
            <thead className="text-left text-[var(--light-text-muted)]">
              <tr className="border-b border-[var(--light-border)]">
                <th className="px-4 py-2 font-medium">Item</th>
                <th className="px-4 py-2 font-medium">Due</th>
                <th className="px-4 py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {s.lines.map((l) => (
                <tr key={l.id} className="border-b border-[var(--light-border)] last:border-0">
                  <td className="px-4 py-2.5">
                    {l.name}
                    {l.isOptional && <span className="ml-2 rounded bg-[var(--light-card)] px-1.5 py-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>optional</span>}
                  </td>
                  <td className="px-4 py-2.5 text-[var(--light-text-muted)]">{formatDate(l.dueDate)}</td>
                  <td className="tabular-money px-4 py-2.5 text-right font-medium">{naira(l.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[var(--light-card)]">
                <td className="px-4 py-2.5 font-semibold" colSpan={2}>Per student</td>
                <td className="tabular-money px-4 py-2.5 text-right font-semibold">{naira(s.perStudentMandatory)}</td>
              </tr>
            </tfoot>
          </table>
        </Panel>
        <Panel title="Billed to">
          <div className="flex flex-wrap gap-1.5">
            {s.targets.map((t) => (
              <span key={`${t.scope}-${t.scopeId}`} className="rounded-full bg-[var(--light-card)] px-2.5 py-1" style={{ fontSize: 'var(--text-small)' }}>
                {t.label}
              </span>
            ))}
          </div>
          {s.description && (
            <p className="mt-4 rounded-lg bg-[var(--light-card)] p-3 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              “{s.description}”
            </p>
          )}
          <p className="mt-4 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            New students who join after publishing are not billed automatically — use “Bill new students”.
          </p>
        </Panel>
      </div>
    </BursaryShell>
  );
}
