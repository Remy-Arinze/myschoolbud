'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, ExternalLink, Inbox, Mail, Phone } from 'lucide-react';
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
import { Drawer } from '@/components/bursary/Drawer';
import { Avatar, EmptyState, FilterChips, Panel, SkeletonRows, formatDate, listVariants, relativeDays, rowVariants } from '@/components/bursary/kit';
import { ClassPicker, CodeBox, Facts, ReasonBox, Section, StatusBadge, WhatsAppButton } from './shared';

type AppStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
const BADGE = { PENDING: 'WAITING', ACCEPTED: 'ADMITTED', DECLINED: 'DECLINED' } as const;
const name = (a: any) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(' ');

export function ApplicationsTab({ schoolId, waitingCount }: { schoolId: string; waitingCount: number }) {
  const [status, setStatus] = useState<AppStatus>('PENDING');
  const [search, setSearch] = useState('');
  // A snapshot: after admitting, the row leaves the Waiting list but the drawer keeps the result on screen
  const [open, setOpen] = useState<any | null>(null);
  const { data, isLoading } = useGetAdmissionApplicationsQuery({ schoolId, status });
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = data?.data ?? [];
    return q ? all.filter((a: any) => `${name(a)} ${a.email ?? ''} ${a.parentEmail ?? ''} ${a.parentPhone ?? ''}`.toLowerCase().includes(q)) : all;
  }, [data, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterChips<AppStatus>
          value={status}
          onChange={setStatus}
          options={[
            { value: 'PENDING', label: 'Waiting', count: waitingCount },
            { value: 'ACCEPTED', label: 'Admitted' },
            { value: 'DECLINED', label: 'Declined' },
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
            title={search ? 'No matches' : status === 'PENDING' ? 'No applications waiting' : status === 'ACCEPTED' ? 'Nobody admitted from applications yet' : 'No declined applications'}
            body={search ? 'Try another name or clear the search.' : status === 'PENDING' ? 'Share your admission link and new applications land here.' : undefined}
          />
        ) : (
          <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
            {rows.map((a: any) => (
              <motion.li key={a.id} variants={rowVariants}>
                <button type="button" onClick={() => setOpen(a)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50">
                  <Avatar name={name(a)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-[var(--light-text-primary)]" style={{ fontSize: 'var(--text-body)' }}>
                      {name(a)}
                    </span>
                    <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
                      {a.classLevel ? `For ${a.classLevel}` : 'Class not chosen'} · {a.parentName || a.parentEmail || a.email}
                    </span>
                  </span>
                  <span className="hidden text-right text-[var(--light-text-muted)] sm:block" style={{ fontSize: 'var(--text-tiny)' }}>
                    {status === 'PENDING' ? `Applied ${relativeDays(a.createdAt)}` : a.reviewedAt ? formatDate(a.reviewedAt) : ''}
                  </span>
                  <StatusBadge status={BADGE[a.status as AppStatus]} />
                </button>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </Panel>

      <Drawer open={!!open} onClose={() => setOpen(null)} title="Application">
        {open && <ApplicationBody key={open.id} app={open} schoolId={schoolId} onDone={() => setOpen(null)} />}
      </Drawer>
    </div>
  );
}

function ApplicationBody({ app, schoolId, onDone }: { app: any; schoolId: string; onDone: () => void }) {
  const [place, setPlace] = useState({ level: '', armId: app.classArmId ?? '' });
  const [declining, setDeclining] = useState(false);
  const [admitted, setAdmitted] = useState<{ publicId: string; id: string } | null>(null);
  const [approve, { isLoading: admitting }] = useApproveAdmissionApplicationMutation();
  const [reject, { isLoading: rejecting }] = useRejectAdmissionApplicationMutation();
  const contact = app.email || app.parentEmail;

  const admit = async () => {
    try {
      const res = await approve({ schoolId, applicationId: app.id, classLevel: place.level, classArmId: place.armId }).unwrap();
      setAdmitted({ publicId: res.data?.publicId, id: res.data?.id });
      toast.success(`${app.firstName} is admitted. The family has been emailed.`);
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not admit');
    }
  };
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
    <div className="space-y-6 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={name(app)} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" style={{ fontSize: 'var(--text-card-title)' }}>
            {name(app)}
          </p>
          <p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
            Applied {formatDate(app.createdAt)}
            {app.classLevel ? ` for ${app.classLevel}` : ''}
          </p>
        </div>
        <StatusBadge status={admitted ? 'ADMITTED' : BADGE[app.status as AppStatus]} />
      </div>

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
              <a href={`tel:${app.parentPhone}`} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--light-border)] px-3 py-1.5 font-medium hover:bg-slate-50" style={{ fontSize: 'var(--text-small)' }}>
                <Phone className="h-4 w-4" /> Call
              </a>
            </>
          )}
          {contact && (
            <a href={`mailto:${contact}`} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--light-border)] px-3 py-1.5 font-medium hover:bg-slate-50" style={{ fontSize: 'var(--text-small)' }}>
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

      {admitted ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="flex items-center gap-2 font-semibold text-emerald-800">
            <CheckCircle2 className="h-5 w-5" /> {app.firstName} is now a student
          </p>
          {admitted.publicId && <CodeBox label="Schoolbud ID" value={admitted.publicId} />}
          <p className="text-emerald-900/80" style={{ fontSize: 'var(--text-small)' }}>
            We emailed the family this ID{app.email ? ', and the student a link to set a password' : ''}.
          </p>
          {admitted.id && (
            <TransitionLink href={`/dashboard/school/students/${admitted.id}`} className="inline-flex items-center gap-1 font-medium text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-small)' }}>
              Open student profile <ExternalLink className="h-3.5 w-3.5" />
            </TransitionLink>
          )}
        </motion.div>
      ) : app.status === 'PENDING' ? (
        <PermissionGate
          resource={PermissionResource.STUDENTS}
          type={PermissionType.WRITE}
          fallback={<p className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>Someone who can add students decides on this application.</p>}
        >
          <Section title="Admit">
            <ClassPicker schoolId={schoolId} value={place} onChange={setPlace} suggestLevel={app.classLevel} />
            {declining ? (
              <ReasonBox
                note="The family gets an email with your reason."
                placeholder="e.g. Primary 3 is full for this session"
                busy={rejecting}
                onCancel={() => setDeclining(false)}
                onSubmit={decline}
              />
            ) : (
              <div className="flex items-center justify-between gap-2 pt-1">
                <button type="button" onClick={() => setDeclining(true)} className="font-medium text-rose-600 hover:underline" style={{ fontSize: 'var(--text-small)' }}>
                  Decline
                </button>
                <Button variant="primary" size="sm" disabled={!place.armId} isLoading={admitting} onClick={admit}>
                  Admit to {place.armId ? 'this class' : '…'}
                </Button>
              </div>
            )}
          </Section>
        </PermissionGate>
      ) : app.status === 'DECLINED' ? (
        <Section title="Decision">
          <p className="rounded-xl bg-slate-50 p-3 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
            Declined {app.reviewedAt ? formatDate(app.reviewedAt) : ''}: {app.rejectionReason || 'no reason given'}
          </p>
        </Section>
      ) : (
        <Section title="Decision">
          <p className="text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
            Admitted {app.reviewedAt ? formatDate(app.reviewedAt) : ''}.
          </p>
        </Section>
      )}
    </div>
  );
}
