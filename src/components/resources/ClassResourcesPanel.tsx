'use client';

import { useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Download, ExternalLink, File as FileIcon, FileSpreadsheet, FileText, FolderOpen, Image as ImageIcon, Link2, Play, Plus, Presentation, Trash2, Upload, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/bursary/Drawer';
import { EmptyState, FilterChips, SkeletonRows, formatDate, listVariants, rowVariants } from '@/components/bursary/kit';
import { Toggle } from '@/components/bursary/StructureBuilder';
import { fieldCls } from '@/components/admissions/shared';
import { safeDownload } from '@/lib/utils/download';
import type { RootState } from '@/lib/store/store';
import {
  ClassResourceItem,
  downloadClassResource,
  useAddClassFileMutation,
  useAddClassLinkMutation,
  useGetClassResourceListQuery,
  useRemoveClassResourceMutation,
} from '@/lib/store/api/classResourcesApi';
import { VideoPlayer, clock, parseClock } from './VideoPlayer';

type Kind = 'all' | 'FILE' | 'VIDEO' | 'LINK';
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png,.webp,.gif';

function iconOf(r: ClassResourceItem) {
  if (r.kind === 'VIDEO') return Play;
  if (r.kind === 'LINK') return Link2;
  switch (r.fileType) {
    case 'IMAGE':
      return ImageIcon;
    case 'XLSX':
      return FileSpreadsheet;
    case 'PPTX':
      return Presentation;
    case 'PDF':
    case 'TXT':
      return FileText;
    default:
      return FileIcon;
  }
}

function sizeOf(bytes: number | null) {
  if (!bytes) return null;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * A class's resources, grouped by subject: files, links and videos (played here, not on YouTube).
 * Teachers and admins can add; anyone can remove what `canDelete` allows.
 */
export function ClassResourcesPanel({
  schoolId,
  classId,
  canAdd,
  subjects = [],
  levelName,
}: {
  schoolId: string;
  classId: string;
  canAdd: boolean;
  /** Subjects offered in the add form (the teacher's subjects in this class) */
  subjects?: Array<{ id: string; name: string }>;
  /** e.g. "JSS 1": offers sharing with every arm of the level */
  levelName?: string | null;
}) {
  const { data, isLoading, isError, error } = useGetClassResourceListQuery({ schoolId, classId }, { skip: !schoolId || !classId });
  const items = useMemo(() => data?.data ?? [], [data]);
  const [kind, setKind] = useState<Kind>('all');
  const [subject, setSubject] = useState<string>('all');
  const [adding, setAdding] = useState(false);
  const [watching, setWatching] = useState<ClassResourceItem | null>(null);

  const subjectChips = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of items) if (r.subjectId && r.subjectName) seen.set(r.subjectId, r.subjectName);
    return [...seen].sort((a, b) => a[1].localeCompare(b[1]));
  }, [items]);
  const shown = items.filter((r) => (kind === 'all' || r.kind === kind) && (subject === 'all' || (subject === 'none' ? !r.subjectId : r.subjectId === subject)));
  const groups = useMemo(() => {
    const g = new Map<string, ClassResourceItem[]>();
    for (const r of shown) {
      const k = r.subjectName ?? 'General';
      g.set(k, [...(g.get(k) ?? []), r]);
    }
    return [...g].sort((a, b) => (a[0] === 'General' ? 1 : b[0] === 'General' ? -1 : a[0].localeCompare(b[0])));
  }, [shown]);

  if (isError) {
    return (
      <div className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)] p-6 text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-body)' }}>
        {(error as any)?.data?.message || 'Could not load resources.'}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterChips<Kind>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'all', label: 'All', count: items.length },
            { value: 'FILE', label: 'Files' },
            { value: 'VIDEO', label: 'Videos' },
            { value: 'LINK', label: 'Links' },
          ]}
        />
        <div className="flex gap-2">
          {subjectChips.length > 0 && (
            <select className={`${fieldCls} h-9 py-0 sm:w-52`} value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
              <option value="all">All subjects</option>
              {subjectChips.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
              <option value="none">General</option>
            </select>
          )}
          {canAdd && (
            <Button variant="primary" size="sm" className="h-9 whitespace-nowrap" onClick={() => setAdding(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Add resource
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]">
          <SkeletonRows />
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]">
          <EmptyState
            icon={FolderOpen}
            title={items.length ? 'Nothing matches' : 'No resources yet'}
            body={
              items.length
                ? undefined
                : canAdd
                  ? 'Share notes, worksheets, photos of the board, useful links and videos. Students see them here, and videos play inside Schoolbud.'
                  : 'When your teachers share notes, links or videos, they appear here.'
            }
          />
        </div>
      ) : (
        groups.map(([name, rows]) => (
          <section key={name} className="overflow-hidden rounded-2xl border border-[var(--light-border)] bg-[var(--light-surface)]">
            <h3 className="border-b border-[var(--light-border)] px-4 py-2.5 font-semibold" style={{ fontSize: 'var(--text-small)' }}>
              {name} <span className="font-normal text-[var(--light-text-muted)]">· {rows.length}</span>
            </h3>
            <motion.ul variants={listVariants} initial="hidden" animate="show" className="divide-y divide-[var(--light-border)]">
              {rows.map((r) => (
                <Row key={r.id} r={r} schoolId={schoolId} classId={classId} onWatch={() => setWatching(r)} />
              ))}
            </motion.ul>
          </section>
        ))
      )}

      <Drawer open={adding} onClose={() => setAdding(false)} title="Add a resource">
        {adding && <AddBody schoolId={schoolId} classId={classId} subjects={subjects} levelName={levelName} onDone={() => setAdding(false)} />}
      </Drawer>
      <Modal isOpen={!!watching} onClose={() => setWatching(null)} title={watching?.name} size="4xl">
        {watching?.videoId && (
          <div className="space-y-3">
            <VideoPlayer videoId={watching.videoId} title={watching.name} start={watching.startSeconds} end={watching.endSeconds} />
            {(watching.startSeconds || watching.endSeconds || watching.description) && (
              <p className="text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
                {watching.startSeconds || watching.endSeconds
                  ? `Watch ${clock(watching.startSeconds ?? 0)}${watching.endSeconds ? ` to ${clock(watching.endSeconds)}` : ' onwards'}. `
                  : ''}
                {watching.description}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function Row({ r, schoolId, classId, onWatch }: { r: ClassResourceItem; schoolId: string; classId: string; onWatch: () => void }) {
  const token = useSelector((s: RootState) => s.auth.token);
  const [remove, { isLoading: removing }] = useRemoveClassResourceMutation();
  const [busy, setBusy] = useState(false);
  const Icon = iconOf(r);

  const open = async () => {
    if (r.kind === 'VIDEO') return onWatch();
    if (r.kind === 'LINK' && r.url) return void window.open(r.url, '_blank', 'noopener,noreferrer');
    setBusy(true);
    try {
      safeDownload(await downloadClassResource({ schoolId, classId, resourceId: r.id, token }), r.name);
    } catch (e: any) {
      toast.error(e?.message || 'Could not download this file');
    } finally {
      setBusy(false);
    }
  };
  const del = async () => {
    if (!window.confirm(`Remove "${r.name}"? Students will no longer see it.`)) return;
    try {
      await remove({ schoolId, classId, resourceId: r.id }).unwrap();
      toast.success('Removed');
    } catch (e: any) {
      toast.error(e?.data?.message || 'Could not remove it');
    }
  };

  const meta = [
    r.topic,
    r.kind === 'VIDEO' && (r.startSeconds || r.endSeconds) ? `${clock(r.startSeconds ?? 0)}${r.endSeconds ? `–${clock(r.endSeconds)}` : '+'}` : null,
    r.kind === 'LINK' && r.url ? new URL(r.url).hostname.replace(/^www\./, '') : null,
    sizeOf(r.fileSize),
    r.uploadedByName,
    formatDate(r.createdAt),
  ].filter(Boolean);

  return (
    <motion.li variants={rowVariants} className="flex items-center gap-3 px-4 py-3">
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          r.kind === 'VIDEO' ? 'bg-red-50 text-red-600' : r.kind === 'LINK' ? 'bg-emerald-50 text-emerald-700' : 'bg-[color-mix(in_srgb,var(--agora-blue)_10%,white)] text-[var(--agora-blue)]'
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <button type="button" onClick={open} className="min-w-0 flex-1 text-left">
        <span className="block truncate font-medium hover:text-[var(--agora-blue)]" style={{ fontSize: 'var(--text-body)' }}>
          {r.name}
        </span>
        <span className="block truncate text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-small)' }}>
          {meta.join(' · ')}
        </span>
        {r.description && r.kind !== 'VIDEO' && (
          <span className="block truncate text-[var(--light-text-secondary)]" style={{ fontSize: 'var(--text-small)' }}>
            {r.description}
          </span>
        )}
      </button>
      {r.wholeLevel && (
        <span className="hidden items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[var(--light-text-secondary)] sm:inline-flex" style={{ fontSize: 'var(--text-tiny)' }} title="Shared with every arm of this level">
          <Users className="h-3 w-3" /> All {r.classLevelName ?? 'arms'}
        </span>
      )}
      <Button variant="outline" size="sm" isLoading={busy} onClick={open} aria-label={r.kind === 'VIDEO' ? 'Watch' : r.kind === 'LINK' ? 'Open link' : 'Download'}>
        {r.kind === 'VIDEO' ? <Play className="h-4 w-4" /> : r.kind === 'LINK' ? <ExternalLink className="h-4 w-4" /> : <Download className="h-4 w-4" />}
        <span className="ml-1.5 hidden sm:inline">{r.kind === 'VIDEO' ? 'Watch' : r.kind === 'LINK' ? 'Open' : 'Download'}</span>
      </Button>
      {r.canDelete && (
        <button
          type="button"
          onClick={del}
          disabled={removing}
          className="rounded-lg p-2 text-[var(--light-text-muted)] transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          aria-label={`Remove ${r.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </motion.li>
  );
}

function AddBody({
  schoolId,
  classId,
  subjects,
  levelName,
  onDone,
}: {
  schoolId: string;
  classId: string;
  subjects: Array<{ id: string; name: string }>;
  levelName?: string | null;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<'file' | 'link'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [subjectId, setSubjectId] = useState(subjects.length === 1 ? subjects[0].id : '');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [wholeLevel, setWholeLevel] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [addFile, { isLoading: savingFile }] = useAddClassFileMutation();
  const [addLink, { isLoading: savingLink }] = useAddClassLinkMutation();
  const isVideo = /(?:youtube(?:-nocookie)?\.com|youtu\.be)\//i.test(url);

  const placement = { subjectId: subjectId || undefined, topic: topic.trim() || undefined, description: description.trim() || undefined, wholeLevel: wholeLevel || undefined };
  const save = async () => {
    try {
      if (mode === 'file') {
        if (!file) return toast.error('Choose a file');
        if (file.size > 50 * 1024 * 1024) return toast.error('Files can be up to 50 MB');
        await addFile({ schoolId, classId, file, ...placement }).unwrap();
      } else {
        const start = parseClock(from);
        const end = parseClock(to);
        if (Number.isNaN(start) || Number.isNaN(end)) return toast.error('Write times like 2:05');
        if (start !== undefined && end !== undefined && end <= start) return toast.error('The end must be after the start');
        await addLink({ schoolId, classId, url: url.trim(), title: title.trim() || undefined, startSeconds: isVideo ? start : undefined, endSeconds: isVideo ? end : undefined, ...placement }).unwrap();
      }
      toast.success('Added. Your students can see it now.');
      onDone();
    } catch (e: any) {
      const m = e?.data?.message;
      toast.error(Array.isArray(m) ? m[0] : m || 'Could not add it');
    }
  };

  const label = (text: string, hint?: string) => (
    <span className="mb-1.5 block font-medium" style={{ fontSize: 'var(--text-small)' }}>
      {text} {hint && <span className="font-normal text-[var(--light-text-muted)]">({hint})</span>}
    </span>
  );

  return (
    <div className="space-y-5 p-5">
      <FilterChips<'file' | 'link'>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'file', label: 'File or photo' },
          { value: 'link', label: 'Link or YouTube video' },
        ]}
      />

      {mode === 'file' ? (
        <div>
          <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-[var(--light-border)] p-6 text-center transition hover:border-[var(--agora-blue)]"
          >
            <Upload className="h-6 w-6 text-[var(--light-text-muted)]" />
            <span className="font-medium" style={{ fontSize: 'var(--text-small)' }}>
              {file ? file.name : 'Choose a file'}
            </span>
            <span className="text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              {file ? sizeOf(file.size) : 'PDF, Word, Excel, PowerPoint, text or a photo · up to 50 MB'}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <label className="block">
            {label('Web address')}
            <input className={fieldCls} placeholder="https://www.youtube.com/watch?v=… or any website" value={url} onChange={(e) => setUrl(e.target.value)} />
            {isVideo && (
              <span className="mt-1.5 block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
                Plays inside Schoolbud: no comments, no YouTube recommendations.
              </span>
            )}
          </label>
          <label className="block">
            {label('Title', 'what students see')}
            <input className={fieldCls} placeholder={isVideo ? 'e.g. How the heart pumps blood' : 'e.g. Fractions practice'} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          {isVideo && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                {label('Start at', 'optional')}
                <input className={fieldCls} placeholder="2:10" value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="block">
                {label('Stop at', 'optional')}
                <input className={fieldCls} placeholder="4:30" value={to} onChange={(e) => setTo(e.target.value)} />
              </label>
            </div>
          )}
        </div>
      )}

      {subjects.length > 0 && (
        <label className="block">
          {label('Subject')}
          <select className={fieldCls} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">General (no subject)</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block">
        {label('Topic or week', 'optional')}
        <input className={fieldCls} placeholder="e.g. Photosynthesis, or Week 3" value={topic} onChange={(e) => setTopic(e.target.value)} />
      </label>
      <label className="block">
        {label('Note for students', 'optional')}
        <input className={fieldCls} placeholder="e.g. Read pages 2–4 before Thursday" value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      {levelName && (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-[var(--light-border)] p-3">
          <span>
            <span className="block font-medium" style={{ fontSize: 'var(--text-small)' }}>
              Share with all of {levelName}
            </span>
            <span className="block text-[var(--light-text-muted)]" style={{ fontSize: 'var(--text-tiny)' }}>
              Every {levelName} arm sees it, and it stays for next year&apos;s {levelName}.
            </span>
          </span>
          <Toggle on={wholeLevel} onChange={setWholeLevel} />
        </div>
      )}
      <Button variant="primary" className="w-full" isLoading={savingFile || savingLink} disabled={mode === 'file' ? !file : !url.trim()} onClick={save}>
        Add resource
      </Button>
    </div>
  );
}
