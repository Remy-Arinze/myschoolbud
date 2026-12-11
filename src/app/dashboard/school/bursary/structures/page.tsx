'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, Copy, FileStack, Plus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import { Button } from '@/components/ui/Button';
import { PageTransition, SharedElement, TransitionLink } from '@/components/ui/PageTransition';
import { FeeStructure, StructureStatus, bursaryError, useCloneFeeStructureMutation, useGetFeeStructuresQuery } from '@/lib/store/api/bursaryApi';
import { BursaryShell, EmptyState, FilterChips, ProgressBar, StatusPill, formatDate, listVariants, naira, rowVariants } from '@/components/bursary/kit';

type Filter = 'ALL' | StructureStatus;

export default function FeeStructuresPage() {
  const router = useRouter();
  const { data, isLoading } = useGetFeeStructuresQuery();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [clone, { isLoading: cloning }] = useCloneFeeStructureMutation();
  const all = data?.data ?? [];
  const items = useMemo(() => (filter === 'ALL' ? all : all.filter((s) => s.status === filter)), [all, filter]);
  const count = (s: StructureStatus) => all.filter((x) => x.status === s).length;

  const doClone = async (id: string) => {
    try {
      const res = await clone(id).unwrap();
      toast.success('Copied as a new draft');
      router.push(`/dashboard/school/bursary/structures/${res.data.id}`, { transitionTypes: ['nav-forward'] } as never);
    } catch (e) {
      toast.error(bursaryError(e));
    }
  };

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <PageTransition>
        <BursaryShell
          title="Fee structures"
          subtitle="A fee structure is what a group of students pays for a term or session."
          actions={
            <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
              <TransitionLink href="/dashboard/school/bursary/structures/new">
                <Button variant="primary" size="sm">
                  <Plus className="mr-1 h-4 w-4" /> New fee structure
                </Button>
              </TransitionLink>
            </PermissionGate>
          }
        >
          {all.length > 0 && (
            <FilterChips
              layoutId="structure-filter"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'ALL', label: 'All' },
                { value: 'DRAFT', label: 'Drafts', count: count('DRAFT') },
                { value: 'PUBLISHED', label: 'Published' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
            />
          )}

          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-48 animate-pulse rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]" />
              ))}
            </div>
          ) : all.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--light-border)] bg-[var(--light-surface)]">
              <EmptyState
                icon={FileStack}
                title="No fee structures yet"
                body="Create one for this term — choose the classes, add tuition and levies, then publish to bill every student at once."
                action={
                  <TransitionLink href="/dashboard/school/bursary/structures/new">
                    <Button variant="primary">
                      <Plus className="mr-1 h-4 w-4" /> Create your first
                    </Button>
                  </TransitionLink>
                }
              />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
              Nothing here.
            </p>
          ) : (
            <motion.div key={filter} variants={listVariants} initial="hidden" animate="show" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((s) => (
                <motion.div key={s.id} variants={rowVariants}>
                  <StructureCard s={s} onClone={() => doClone(s.id)} cloning={cloning} />
                </motion.div>
              ))}
            </motion.div>
          )}
        </BursaryShell>
      </PageTransition>
    </ProtectedRoute>
  );
}

function StructureCard({ s, onClone, cloning }: { s: FeeStructure; onClone: () => void; cloning: boolean }) {
  const rate = s.stats && s.stats.billed > 0 ? (s.stats.collected / s.stats.billed) * 100 : 0;
  const period = [s.term?.name, s.academicSession?.name].filter(Boolean).join(' · ') || 'Any period';
  return (
    <div className="group relative flex h-full flex-col rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)] p-4 shadow-[0_1px_2px_rgba(2,23,61,0.04)] transition hover:-translate-y-0.5 hover:shadow-lg">
      <TransitionLink href={`/dashboard/school/bursary/structures/${s.id}`} className="absolute inset-0 rounded-2xl" aria-label={`Open ${s.name}`} />
      <div className="flex items-start justify-between gap-2">
        <SharedElement name={`structure-title-${s.id}`}>
          <h3 className="font-semibold leading-snug" style={{ fontSize: 'var(--text-card-title)', fontFamily: 'var(--font-heading)' }}>
            {s.name}
          </h3>
        </SharedElement>
        <StatusPill status={s.status} />
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
        <CalendarDays className="h-3.5 w-3.5" /> {period}
      </p>

      <div className="mt-3 flex flex-wrap gap-1">
        {s.targets.slice(0, 4).map((t) => (
          <span key={`${t.scope}-${t.scopeId}`} className="rounded-md bg-[var(--light-card)] px-1.5 py-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            {t.label}
          </span>
        ))}
        {s.targets.length > 4 && (
          <span className="rounded-md bg-[var(--light-card)] px-1.5 py-0.5 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            +{s.targets.length - 4}
          </span>
        )}
      </div>

      <div className="mt-4 flex items-end justify-between gap-2">
        <div>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>Per student</p>
          <p className="tabular-money font-semibold" style={{ fontSize: '1.05rem', fontFamily: 'var(--font-heading)' }}>{naira(s.perStudentMandatory)}</p>
          {s.perStudentOptional > 0 && (
            <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>+ {naira(s.perStudentOptional)} optional</p>
          )}
        </div>
        <p className="flex items-center gap-1 text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
          <FileStack className="h-3.5 w-3.5" /> {s.lines.length} item{s.lines.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className="mt-auto pt-4">
        {s.status === 'DRAFT' ? (
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
            Edited {formatDate(s.updatedAt)} · not billed yet
          </p>
        ) : (
          <>
            <div className="mb-1 flex justify-between" style={{ fontSize: 'var(--text-tiny)' }}>
              <span className="flex items-center gap-1 text-[var(--light-text-muted)]">
                <Users className="h-3.5 w-3.5" /> {s.stats?.invoices ?? 0} billed
              </span>
              <span className="tabular-money font-medium">
                {naira(s.stats?.collected ?? 0, { compact: true })} of {naira(s.stats?.billed ?? 0, { compact: true })}
              </span>
            </div>
            <ProgressBar value={rate} tone={rate >= 75 ? 'green' : rate >= 40 ? 'amber' : 'blue'} />
          </>
        )}
      </div>

      <PermissionGate resource={PermissionResource.BURSARY} type={PermissionType.WRITE}>
        <button
          type="button"
          onClick={onClone}
          disabled={cloning}
          className="absolute right-3 top-10 z-10 hidden items-center gap-1 rounded-md bg-white px-2 py-1 text-[var(--light-text-muted)] shadow-sm ring-1 ring-[var(--light-border)] transition hover:text-[var(--agora-blue)] group-hover:flex"
          style={{ fontSize: 'var(--text-tiny)' }}
        >
          <Copy className="h-3 w-3" /> Duplicate
        </button>
      </PermissionGate>
    </div>
  );
}
