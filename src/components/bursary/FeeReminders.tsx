'use client';

import { Segmented } from '@/components/ui/Segmented';
import { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { BellRing, CalendarClock, Mail, Pencil, Plus, Repeat, Send, Trash2, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { PermissionResource, PermissionType, useCurrentAdminPermissions } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';
import {
  FeeReminderRule,
  bursaryError,
  useCreateFeeReminderMutation,
  useDeleteFeeReminderMutation,
  useGetFeeRemindersQuery,
  useListPocketsQuery,
  usePreviewFeeReminderMutation,
  useUpdateBursarySettingsMutation,
  useUpdateFeeReminderMutation,
} from '@/lib/store/api/bursaryApi';
import { Panel, SkeletonRows, listVariants, rowVariants } from '@/components/bursary/kit';
import { Toggle } from '@/components/bursary/StructureBuilder';
import { inputCls } from '@/components/bursary/RecordPaymentModal';
import { MessageEditor, MessagePreview, defaultWording, describeRule, fillMessage, previewTitle } from '@/components/bursary/reminders';

/**
 * Fee reminders, as a section of Bursary settings: the automatic schedule (each step's timing is
 * editable), how they're delivered, and the wording. Reminding one plan by hand lives in its "…" menu.
 */
export function FeeRemindersSection() {
  const { data, isLoading } = useGetFeeRemindersQuery();
  const { hasPermission } = useCurrentAdminPermissions();
  const canAdmin = hasPermission(PermissionResource.BURSARY, PermissionType.ADMIN);
  const [editing, setEditing] = useState<FeeReminderRule | 'new' | null>(null);
  const r = data?.data;
  // Free: the standard reminders go out, but only Core and Pro can change them.
  const standard = r?.editable === false;
  const canEditRules = canAdmin && !standard;

  return (
    <section id="reminders" className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-semibold" style={{ fontSize: 'var(--text-section-title)', fontFamily: 'var(--font-heading)' }}>
            Fee reminders
          </h2>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            {standard
              ? 'Automatic nudges before and after each due date, until fees are paid.'
              : 'Automatic nudges, in your words, until fees are paid. Change when each one goes out, or add your own.'}
          </p>
        </div>
        {canEditRules && (
          <Button variant="ghost" size="sm" onClick={() => setEditing('new')}>
            <Plus className="mr-1 h-4 w-4" /> Add reminder
          </Button>
        )}
      </div>
      {isLoading || !r ? (
        <div className="space-y-5">
          <div className="h-28 animate-pulse rounded-2xl bg-[var(--light-surface)]" />
          <SkeletonRows rows={3} />
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <Timeline rules={r.rules.filter((x) => x.isActive && r.enabled)} />
            {standard && (
              <p className="rounded-xl bg-[color-mix(in_srgb,var(--agora-blue)_7%,white)] px-4 py-3 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
                These are our standard reminders, and they go out on every plan. <b>Your own timing and words</b> are part of Core and Pro.
              </p>
            )}
            <Panel title="Schedule" description="Each student gets at most one reminder a day, covering everything they owe." bodyClassName="p-0">
              <LayoutGroup>
                <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
                  <AnimatePresence initial={false}>
                    {r.rules.map((rule) => (
                      <motion.li key={rule.id} layout variants={rowVariants} exit={{ opacity: 0, height: 0 }}>
                        <RuleRow rule={rule} canAdmin={canEditRules} dimmed={!r.enabled} onEdit={() => setEditing(rule)} lastOne={r.rules.length === 1} />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </motion.ul>
              </LayoutGroup>
              {r.rules.length === 0 && (
                <p className="p-6 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                  No reminders yet. Add one, or families will only hear about new bills and receipts.
                </p>
              )}
            </Panel>
          </div>
          <Delivery data={r} canAdmin={canAdmin} />
        </div>
      )}
      <RuleEditor open={editing !== null} rule={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
    </section>
  );
}

// ------------------------------------------------------------------ timeline

const SPAN_BEFORE = 14;
const SPAN_AFTER = 60;

/** Where each reminder lands around the due date, at a glance. */
function Timeline({ rules }: { rules: FeeReminderRule[] }) {
  const points = useMemo(() => {
    const out: Array<{ day: number; repeat: boolean; key: string }> = [];
    for (const r of rules) {
      out.push({ day: r.offsetDays, repeat: false, key: `${r.id}-0` });
      if (r.repeatEveryDays && r.repeatUntilDays) {
        for (let d = r.offsetDays + r.repeatEveryDays; d <= r.repeatUntilDays; d += r.repeatEveryDays) out.push({ day: d, repeat: true, key: `${r.id}-${d}` });
      }
    }
    return out;
  }, [rules]);
  const pos = (d: number) => `${((Math.max(-SPAN_BEFORE, Math.min(SPAN_AFTER, d)) + SPAN_BEFORE) / (SPAN_BEFORE + SPAN_AFTER)) * 100}%`;

  return (
    <div className="rounded-2xl border border-[var(--light-border)] bg-white p-5">
      <div className="mb-6 flex items-center justify-between">
        <p className="font-semibold" style={{ fontSize: 'var(--text-section-title)' }}>
          When families hear from you
        </p>
        <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          {points.length ? `${points.length} reminder${points.length === 1 ? '' : 's'} per unpaid bill, at most` : 'Nothing scheduled'}
        </span>
      </div>
      <div className="relative mx-2 h-16">
        <div className="absolute inset-x-0 top-6 h-1.5 rounded-full bg-gradient-to-r from-sky-100 via-amber-100 to-rose-100" />
        {/* due date */}
        <div className="absolute top-0 -translate-x-1/2" style={{ left: pos(0) }}>
          <div className="mx-auto h-14 w-0.5 rounded bg-slate-800" />
          <span className="absolute left-1/2 top-[3.6rem] -translate-x-1/2 whitespace-nowrap font-semibold" style={{ fontSize: 'var(--text-tiny)' }}>
            Due date
          </span>
        </div>
        {points.map((p, i) => (
          <motion.span
            key={p.key}
            initial={{ scale: 0, y: -6 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ delay: 0.04 * i, type: 'spring', stiffness: 400, damping: 22 }}
            title={p.day < 0 ? `${-p.day} days before` : p.day === 0 ? 'On the due date' : `${p.day} days late`}
            className={cn(
              'absolute top-[1.05rem] h-4 w-4 -translate-x-1/2 rounded-full border-2 border-white shadow',
              p.day < 0 ? 'bg-sky-500' : p.day === 0 ? 'bg-amber-500' : p.repeat ? 'bg-rose-300' : 'bg-rose-500',
            )}
            style={{ left: pos(p.day) }}
          />
        ))}
        <span className="absolute left-0 top-[3.6rem] text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          2 weeks before
        </span>
        <span className="absolute right-0 top-[3.6rem] text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          2 months late
        </span>
      </div>
      <div className="h-4" />
    </div>
  );
}

// ------------------------------------------------------------------ rules

function RuleRow({ rule, canAdmin, dimmed, onEdit, lastOne }: { rule: FeeReminderRule; canAdmin: boolean; dimmed: boolean; onEdit: () => void; lastOne: boolean }) {
  const [update] = useUpdateFeeReminderMutation();
  const [remove, { isLoading: removing }] = useDeleteFeeReminderMutation();
  const [confirm, setConfirm] = useState(false);
  const tone = rule.offsetDays < 0 ? 'bg-sky-50 text-sky-600' : rule.offsetDays === 0 ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600';

  const toggle = async (v: boolean) => {
    try {
      await update({ id: rule.id, isActive: v }).unwrap();
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };
  const del = async () => {
    try {
      await remove(rule.id).unwrap();
      toast.success('Reminder removed');
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  return (
    <div className={cn('flex gap-4 px-4 py-4 transition sm:px-5', (!rule.isActive || dimmed) && 'opacity-55')}>
      <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', tone)}>
        {rule.repeatEveryDays ? <Repeat className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold" style={{ fontSize: 'var(--text-body)' }}>
            {describeRule(rule)}
          </p>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600" style={{ fontSize: 'var(--text-tiny)' }}>
            {rule.pocket ? rule.pocket.name : 'All fees'}
          </span>
          {!rule.message && (
            <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              · standard wording
            </span>
          )}
        </div>
        <p className="mt-1 line-clamp-2 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
          “{rule.preview.body}”
        </p>
      </div>
      {canAdmin && (
        <div className="flex shrink-0 items-start gap-1">
          <Toggle on={rule.isActive} onChange={toggle} />
          <button type="button" onClick={onEdit} className="rounded-lg p-2 text-[var(--light-text-muted)] transition hover:bg-slate-100 hover:text-[var(--light-text-primary)]" aria-label="Edit reminder">
            <Pencil className="h-4 w-4" />
          </button>
          <AnimatePresence mode="wait" initial={false}>
            {confirm ? (
              <motion.button
                key="sure"
                type="button"
                initial={{ opacity: 0, x: 6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                onClick={del}
                onBlur={() => setConfirm(false)}
                disabled={removing}
                autoFocus
                className="rounded-lg bg-rose-600 px-2.5 py-1.5 font-medium text-white"
                style={{ fontSize: 'var(--text-tiny)' }}
              >
                Remove
              </motion.button>
            ) : (
              <motion.button
                key="bin"
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={() => (lastOne ? toast('To stop all reminders, switch them off on the right instead.') : setConfirm(true))}
                className="rounded-lg p-2 text-[var(--light-text-muted)] transition hover:bg-rose-50 hover:text-rose-600"
                aria-label="Remove reminder"
              >
                <Trash2 className="h-4 w-4" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

type When = 'before' | 'on' | 'after';

function RuleEditor({ open, rule, onClose }: { open: boolean; rule: FeeReminderRule | null; onClose: () => void }) {
  return (
    <Modal isOpen={open} onClose={onClose} title={rule ? 'Edit reminder' : 'New reminder'} size="2xl">
      {open && <RuleForm key={rule?.id ?? 'new'} rule={rule} onDone={onClose} />}
    </Modal>
  );
}

function RuleForm({ rule, onDone }: { rule: FeeReminderRule | null; onDone: () => void }) {
  const { data: pocketsRes } = useListPocketsQuery();
  const [create, { isLoading: creating }] = useCreateFeeReminderMutation();
  const [update, { isLoading: updating }] = useUpdateFeeReminderMutation();
  const [preview, { isLoading: previewing }] = usePreviewFeeReminderMutation();
  const pockets = (pocketsRes?.data ?? []).filter((p) => p.status !== 'ARCHIVED');

  const initialWhen: When = !rule ? 'before' : rule.offsetDays < 0 ? 'before' : rule.offsetDays === 0 ? 'on' : 'after';
  const [when, setWhen] = useState<When>(initialWhen);
  const [n, setN] = useState(rule ? Math.abs(rule.offsetDays) || 3 : 3);
  const [repeat, setRepeat] = useState(!!rule?.repeatEveryDays);
  const [every, setEvery] = useState(rule?.repeatEveryDays ?? 7);
  const [until, setUntil] = useState(rule?.repeatUntilDays ?? 30);
  const [pocketId, setPocketId] = useState(rule?.pocket?.id ?? '');
  const [message, setMessage] = useState(rule?.message ?? '');

  const offsetDays = when === 'before' ? -n : when === 'on' ? 0 : n;
  const repeats = when === 'after' && repeat;
  const wording = message.trim() || defaultWording(offsetDays);
  const untilBad = repeats && until <= n;

  const save = async () => {
    const body = {
      offsetDays,
      pocketId: pocketId || null,
      repeatEveryDays: repeats ? every : null,
      repeatUntilDays: repeats ? until : null,
      message: message.trim() || null,
    };
    try {
      if (rule) await update({ id: rule.id, ...body }).unwrap();
      else await create(body).unwrap();
      toast.success(rule ? 'Reminder updated' : 'Reminder added');
      onDone();
    } catch (e) {
      toast.error(bursaryError(e, 'Only someone with Bursary full control can change reminders'));
    }
  };
  const sendPreview = async () => {
    try {
      const r = (await preview({ offsetDays, message: message.trim() || null }).unwrap()).data;
      toast.success(r.email ? `Preview sent to ${r.email}` : 'Your account has no email address');
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Field label="When">
          <Segmented<When>
            aria-label="When"
            className="flex w-full [&>button]:flex-1"
            value={when}
            onChange={setWhen}
            options={[
              { value: 'before', label: 'Before it’s due' },
              { value: 'on', label: 'On the day' },
              { value: 'after', label: 'After it’s due' },
            ]}
          />
          <AnimatePresence initial={false}>
            {when !== 'on' && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mt-3 flex items-center gap-3">
                  <Stepper value={n} onChange={setN} min={1} max={when === 'before' ? 30 : 90} />
                  <span style={{ fontSize: 'var(--text-body)' }}>
                    day{n === 1 ? '' : 's'} {when === 'before' ? 'before the due date' : 'after the due date'}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Field>

        <AnimatePresence initial={false}>
          {when === 'after' && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="rounded-xl border border-[var(--light-border)] p-3">
                <label className="flex items-center justify-between gap-3">
                  <span>
                    <span className="block font-medium" style={{ fontSize: 'var(--text-small)' }}>
                      Keep reminding until it’s paid
                    </span>
                    <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                      Stops the moment the balance is cleared.
                    </span>
                  </span>
                  <Toggle on={repeat} onChange={setRepeat} />
                </label>
                <AnimatePresence initial={false}>
                  {repeat && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="mt-3 flex flex-wrap items-center gap-2" style={{ fontSize: 'var(--text-small)' }}>
                        Every
                        <select value={every} onChange={(e) => setEvery(Number(e.target.value))} className={cn(inputCls, 'w-auto py-1.5')}>
                          {[3, 7, 14, 21, 30].map((d) => (
                            <option key={d} value={d}>
                              {d === 7 ? 'week' : d === 14 ? '2 weeks' : d === 21 ? '3 weeks' : `${d} days`}
                            </option>
                          ))}
                        </select>
                        until
                        <Stepper value={until} onChange={setUntil} min={2} max={180} />
                        days late
                      </div>
                      {untilBad && (
                        <p className="mt-1.5 text-rose-600" style={{ fontSize: 'var(--text-tiny)' }}>
                          Must be later than the first reminder ({n} days).
                        </p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <Field label="For">
          <select value={pocketId} onChange={(e) => setPocketId(e.target.value)} className={inputCls}>
            <option value="">All fees</option>
            {pockets.map((p) => (
              <option key={p.id} value={p.id}>
                Only {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Your message" hint="Leave it empty to use the standard wording.">
          <MessageEditor value={message} onChange={setMessage} placeholder={defaultWording(offsetDays)} />
        </Field>
      </div>

      <div className="flex flex-col gap-3">
        <MessagePreview title={previewTitle(offsetDays)} body={fillMessage(wording)} />
        <p className="px-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          Goes out at 8am, {describeRule({ offsetDays, repeatEveryDays: repeats ? every : null, repeatUntilDays: repeats ? until : null }).toLowerCase()}, only to students who still owe.
        </p>
        <div className="mt-auto flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={sendPreview} isLoading={previewing}>
            <Send className="mr-1.5 h-4 w-4" /> Email me a preview
          </Button>
          <Button variant="primary" onClick={save} isLoading={creating || updating} disabled={untilBad}>
            {rule ? 'Save changes' : 'Add reminder'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ delivery

function Delivery({ data, canAdmin }: { data: { enabled: boolean; emailFeeNotices: boolean; emailGuardians: boolean }; canAdmin: boolean }) {
  const [update, { isLoading }] = useUpdateBursarySettingsMutation();
  const save = async (patch: Parameters<typeof update>[0], msg: string) => {
    try {
      await update(patch).unwrap();
      toast.success(msg);
    } catch (e) {
      toast.error(bursaryError(e, 'Only someone with Bursary full control can change this'));
    }
  };

  return (
    <div className="space-y-5">
      <Panel title="Delivery" description="Every student already sees bills, receipts and reminders in their Schoolbud account. These decide what happens on top of that.">
        <div className="space-y-4">
          <SwitchRow
            icon={BellRing}
            title="Send on schedule"
            body={data.enabled ? 'On: each reminder in the schedule goes out by itself on its day, to students who still owe.' : 'Off: no scheduled reminders go out. You can still send one yourself from a fee plan.'}
            on={data.enabled}
            disabled={!canAdmin || isLoading}
            onChange={(v) => save({ remindersEnabled: v }, v ? 'Reminders are on' : 'Scheduled reminders paused')}
          />
          <SwitchRow
            icon={Mail}
            title="Also email the student"
            body="A copy of every bill, receipt and reminder goes to the student’s email address, not only their Schoolbud account."
            on={data.emailFeeNotices}
            disabled={!canAdmin || isLoading}
            onChange={(v) => save({ emailFeeNotices: v }, v ? 'Fee emails on' : 'Fee emails off')}
          />
          <SwitchRow
            icon={Users}
            title="Email parents and guardians"
            body={data.emailFeeNotices ? 'Parents or guardians listed on the student’s profile get the same emails. They don’t need a Schoolbud account.' : 'Turn on “Also email the student” first. Parents and guardians get a copy of those emails.'}
            on={data.emailGuardians}
            disabled={!canAdmin || isLoading || !data.emailFeeNotices}
            onChange={(v) => save({ emailGuardians: v }, v ? 'Guardians will be copied' : 'Guardians won’t be copied')}
          />
        </div>
      </Panel>

      <div className="rounded-2xl bg-slate-50 p-4 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
        <p className="font-medium text-[var(--light-text-primary)]">Good to know</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4">
          <li>Anyone who has paid in full is never reminded.</li>
          <li>A reminder for one fee plan replaces the general one on the same day.</li>
          <li>Need to nudge everyone right now? Open a fee plan and choose “Send a reminder now” from its … menu.</li>
        </ul>
      </div>
    </div>
  );
}

function SwitchRow({ icon: Icon, title, body, on, disabled, onChange }: { icon: typeof Mail; title: string; body: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className={cn('flex items-start gap-3', disabled && !on && 'opacity-60')}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--agora-blue)_12%,white)] text-[var(--agora-blue)]">
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex-1">
        <p className="font-medium" style={{ fontSize: 'var(--text-body)' }}>
          {title}
        </p>
        <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {body}
        </p>
      </div>
      <Toggle on={on} disabled={disabled} onChange={onChange} />
    </div>
  );
}

// ------------------------------------------------------------------ bits

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 font-medium" style={{ fontSize: 'var(--text-small)' }}>
        {label}
        {hint && (
          <span className="ml-2 font-normal text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {hint}
          </span>
        )}
      </p>
      {children}
    </div>
  );
}

function Stepper({ value, onChange, min, max }: { value: number; onChange: (v: number) => void; min: number; max: number }) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, Number.isFinite(v) ? v : min)));
  return (
    <div className="inline-flex items-center overflow-hidden rounded-lg border border-[var(--light-border)] bg-white">
      <button type="button" onClick={() => set(value - 1)} className="px-2.5 py-1.5 text-[var(--light-text-muted)] hover:bg-slate-50" aria-label="Fewer days">
        −
      </button>
      <input
        value={value}
        inputMode="numeric"
        onChange={(e) => set(Number(e.target.value.replace(/\D/g, '')) || min)}
        className="w-12 border-x border-[var(--light-border)] py-1.5 text-center font-semibold tabular-nums outline-none"
        style={{ fontSize: 'var(--text-small)' }}
      />
      <button type="button" onClick={() => set(value + 1)} className="px-2.5 py-1.5 text-[var(--light-text-muted)] hover:bg-slate-50" aria-label="More days">
        +
      </button>
    </div>
  );
}
