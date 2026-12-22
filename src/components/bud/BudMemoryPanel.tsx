'use client';

import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { Drawer } from '@/components/bursary/Drawer';
import { Button } from '@/components/ui/Button';
import { useGetBudMemoryQuery, useUpdateBudMemoryMutation } from '@/lib/store/api/budApi';

/**
 * "What Bud remembers about me": the short memory Bud keeps, in plain words. The student can
 * edit or delete any line, forget everything, or turn memory off.
 */
export function BudMemoryPanel({ open, onClose, name }: { open: boolean; onClose: () => void; name: string }) {
  const { data, isLoading } = useGetBudMemoryQuery(undefined, { skip: !open });
  const [save, { isLoading: saving }] = useUpdateBudMemoryMutation();
  const memory = data?.data;
  // Saved lines until the student starts editing; then their draft
  const [draft, setDraft] = useState<string[] | null>(null);
  const lines = draft ?? memory?.lines ?? [];
  const dirty = draft !== null;

  const edit = (i: number, value: string | null) =>
    setDraft(value === null ? lines.filter((_, j) => j !== i) : lines.map((l, j) => (j === i ? value : l)));
  const commit = async (body: { enabled?: boolean; lines?: string[] }) => {
    const res = await save(body).unwrap().catch(() => null);
    if (res?.data) setDraft(null);
  };

  return (
    <Drawer open={open} onClose={onClose} width={460} title={`What ${name} remembers`}>
      <div className="space-y-5 p-5">
        <p className="text-sm text-light-text-secondary">
          {name} keeps a few short notes so it can help you better: your goals, what you find easy or hard, and how you like
          answers. Only you can see them. Your school can&apos;t.
        </p>

        <label className="flex items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 p-3">
          <span>
            <span className="block text-sm font-semibold text-light-text-primary">Remember our chats</span>
            <span className="block text-xs text-light-text-secondary">Off: {name} forgets these notes and each chat starts fresh.</span>
          </span>
          <input
            type="checkbox"
            className="h-5 w-5 accent-amber-600"
            checked={memory?.enabled ?? true}
            disabled={saving || isLoading}
            onChange={(e) => void commit({ enabled: e.target.checked })}
          />
        </label>

        {memory?.enabled !== false && (
          <section className="space-y-2">
            {isLoading ? (
              <p className="text-sm text-light-text-secondary">Loading…</p>
            ) : lines.length === 0 ? (
              <p className="text-sm text-light-text-secondary">Nothing yet. Notes appear after you&apos;ve chatted a little.</p>
            ) : (
              <ul className="space-y-2">
                {lines.map((line, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <textarea
                      value={line}
                      maxLength={200}
                      rows={1}
                      aria-label={`Note ${i + 1}`}
                      onChange={(e) => edit(i, e.target.value.replace(/\n/g, ' '))}
                      // Grows with the note instead of cutting it off
                      style={{ fieldSizing: 'content' } as React.CSSProperties}
                      className="min-h-[38px] flex-1 resize-none rounded-xl border border-amber-100 bg-white px-3 py-2 text-sm outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      aria-label="Delete this note"
                      onClick={() => edit(i, null)}
                      className="rounded-full p-2 text-light-text-secondary hover:bg-amber-50 hover:text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={saving || (!lines.length && !memory?.lines.length)}
                onClick={() => void commit({ lines: [] })}
                className="inline-flex items-center gap-1.5 text-sm text-red-700 hover:underline disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" /> Forget everything
              </button>
              {dirty && (
                <Button size="sm" bgColor="bg-amber-600 hover:bg-amber-500" textColor="text-white" disabled={saving} onClick={() => void commit({ lines })}>
                  Save changes
                </Button>
              )}
            </div>
          </section>
        )}
      </div>
    </Drawer>
  );
}
