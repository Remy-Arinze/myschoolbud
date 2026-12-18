import type { ImportChange, ImportPreview, ResultColumn, ScoreSheet } from '@/lib/store/api/resultsApi';

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const isValue = (s: string) => /^(\d+(\.\d+)?|abs(ent)?)$/i.test(s.trim()) || s.trim() === '';

type Line = { label: string | null; values: string[] };

/**
 * Read pasted text from Excel, Google Sheets or a typed list (WhatsApp, Notes).
 * Each line becomes an optional name and its scores, e.g. "Ada Obi\t35\t52", "3. Ada Obi - 35, 52" or "35".
 */
export function parsePaste(text: string): Line[] {
  const lines = text.replace(/\r/g, '').split('\n');
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.map((raw) => {
    if (raw.includes('\t')) {
      const cells = raw.split('\t').map((c) => c.trim());
      const firstValue = cells.findIndex((c, i) => isValue(c) && cells.slice(i).every(isValue));
      const at = firstValue < 0 ? cells.length : firstValue;
      const label = cells.slice(0, at).filter(Boolean).join(' ');
      return { label: label || null, values: cells.slice(at) };
    }
    const line = raw.trim();
    if (isValue(line)) return { label: null, values: [line] };
    // "1. Ada Obi - 35 / 52": the trailing numbers are the scores, the rest is the name
    const m = line.match(/^(.*?)[\s:,=\-–]*((?:(?:\d+(?:\.\d+)?|abs(?:ent)?)(?:[\s,/]+|$))+)$/i);
    if (!m) return { label: line, values: [] };
    return { label: m[1].trim() || null, values: m[2].trim().split(/[\s,/]+/) };
  });
}

/** What a paste into one box would change: by position from that box, or by name when the lines have names. */
export function previewPaste(sheet: ScoreSheet, text: string, startRow: number, startCol: string): ImportPreview {
  const lines = parsePaste(text);
  const colIdx = sheet.columns.findIndex((c) => c.key === startCol);
  const byName = new Map<string, ScoreSheet['rows']>();
  for (const r of sheet.rows) byName.set(norm(r.name), [...(byName.get(norm(r.name)) ?? []), r]);
  const byId = new Map(sheet.rows.filter((r) => r.publicId).map((r) => [norm(r.publicId!), r]));
  const named = lines.some((l) => l.label);

  const changes: ImportChange[] = [];
  const problems: ImportPreview['problems'] = [];
  const touched = new Set<string>();

  lines.forEach((line, i) => {
    let row: ScoreSheet['rows'][number] | undefined;
    if (named) {
      if (!line.label) return;
      // Drop list numbering like "3." or "3)"
      const label = line.label.replace(/^\d+[.)]\s*/, '');
      const same = byName.get(norm(label)) ?? [];
      row = byId.get(norm(label)) ?? (same.length === 1 ? same[0] : undefined);
      if (!row) {
        problems.push({ line: i + 1, message: same.length > 1 ? `${label}: two students have this name` : `${label}: not on this sheet` });
        return;
      }
    } else {
      row = sheet.rows[startRow + i];
      if (!row) {
        if (line.values.some((v) => v.trim())) problems.push({ line: i + 1, message: `Line ${i + 1}: more lines than students below this box` });
        return;
      }
    }
    touched.add(row.enrollmentId);
    line.values.forEach((raw, j) => {
      const col: ResultColumn | undefined = sheet.columns[colIdx + j];
      const v = raw.trim();
      if (!v) return;
      if (!col) {
        problems.push({ line: i + 1, message: `${row!.name}: "${v}" is past the last column` });
        return;
      }
      const cell = row!.cells[col.key];
      if (cell?.source === 'assessment') {
        problems.push({ line: i + 1, message: `${row!.name}: ${col.name} comes from an online assessment` });
        return;
      }
      const absent = /^abs(ent)?$/i.test(v);
      const score = absent ? null : Number(v);
      if (score != null && (!Number.isFinite(score) || score < 0 || score > col.weight)) {
        problems.push({ line: i + 1, message: `${row!.name}: ${col.name} is out of ${col.weight}, not ${v}` });
        return;
      }
      const before = cell?.absent ? 'ABS' : cell?.manualScore != null ? String(Math.round(cell.manualScore * 100) / 100) : '';
      const after = absent ? 'ABS' : String(score);
      if (before === after) return;
      changes.push({ enrollmentId: row!.enrollmentId, name: row!.name, columnKey: col.key, column: col.name, before, after, score, absent });
    });
  });
  return { changes, problems, studentsInFile: touched.size, studentsNotInFile: sheet.rows.length - touched.size };
}
