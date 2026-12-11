import {
  Award,
  BedDouble,
  BookOpen,
  Bus,
  GraduationCap,
  type LucideIcon,
  PartyPopper,
  PencilLine,
  Plus,
  School,
  UserPlus,
} from 'lucide-react';

import type { FeeRecurrence } from '@/lib/store/api/bursaryApi';

/**
 * Ready-made starting points for fee plans. A fee plan is a standing fee that bills itself every
 * term or session (or once, for trips and events).
 * Amounts are never invented: they come from what the school charged last time, or the bursar types them.
 * Item names are matched against (or added to) the school's catalogue on save.
 */
export type TemplateAudience = 'ALL' | 'ENTRY' | 'FINAL';

export interface FeeTemplate {
  id: string;
  title: string;
  blurb: string;
  icon: LucideIcon;
  /** Tailwind gradient for the card. */
  tone: string;
  recurrence: FeeRecurrence;
  audience: TemplateAudience;
  /** The fee plan's name — no term in it: the fee plan outlives every term. */
  defaultName: string;
  lines: Array<{ name: string; isOptional?: boolean }>;
  /** Shown only to schools with (or without) tertiary arms. */
  only?: 'TERTIARY' | 'BASIC';
}

export const FEE_TEMPLATES: FeeTemplate[] = [
  {
    id: 'term-fees',
    title: 'Term school fees',
    blurb: 'Tuition, levies and exam fees every student pays each term',
    icon: School,
    tone: 'from-[#0b5fff] to-[#3b82f6]',
    recurrence: 'PER_TERM',
    audience: 'ALL',
    defaultName: 'School fees',
    lines: [{ name: 'Tuition' }, { name: 'Development levy' }, { name: 'PTA levy' }, { name: 'Examination fee' }],
    only: 'BASIC',
  },
  {
    id: 'session-charges',
    title: 'School charges',
    blurb: 'Tuition and charges billed once per session',
    icon: GraduationCap,
    tone: 'from-[#0b5fff] to-[#3b82f6]',
    recurrence: 'PER_SESSION',
    audience: 'ALL',
    defaultName: 'School charges',
    lines: [{ name: 'Tuition' }, { name: 'Registration fee' }, { name: 'ICT / portal fee' }, { name: 'Medical fee' }, { name: 'Departmental dues' }],
    only: 'TERTIARY',
  },
  {
    id: 'new-students',
    title: 'New student pack',
    blurb: 'Admission, uniform and ID card — billed to each new intake',
    icon: UserPlus,
    tone: 'from-[#7c3aed] to-[#a855f7]',
    recurrence: 'PER_SESSION',
    audience: 'ENTRY',
    defaultName: 'New student fees',
    lines: [{ name: 'Admission fee' }, { name: 'Uniform' }, { name: 'ID card' }, { name: 'Medical examination' }],
    only: 'BASIC',
  },
  {
    id: 'acceptance',
    title: 'Acceptance fee',
    blurb: 'One-off fee for newly admitted students',
    icon: UserPlus,
    tone: 'from-[#7c3aed] to-[#a855f7]',
    recurrence: 'PER_SESSION',
    audience: 'ENTRY',
    defaultName: 'Acceptance fee',
    lines: [{ name: 'Acceptance fee' }],
    only: 'TERTIARY',
  },
  {
    id: 'hostel',
    title: 'Hostel & feeding',
    blurb: 'Boarding students opt in — day students are never billed',
    icon: BedDouble,
    tone: 'from-[#0f766e] to-[#14b8a6]',
    recurrence: 'PER_TERM',
    audience: 'ALL',
    defaultName: 'Hostel & feeding',
    lines: [
      { name: 'Hostel accommodation', isOptional: true },
      { name: 'Feeding', isOptional: true },
    ],
  },
  {
    id: 'bus',
    title: 'School bus',
    blurb: 'Optional transport — only students who sign up pay',
    icon: Bus,
    tone: 'from-[#ea580c] to-[#f59e0b]',
    recurrence: 'PER_TERM',
    audience: 'ALL',
    defaultName: 'School bus',
    lines: [{ name: 'School bus', isOptional: true }],
    only: 'BASIC',
  },
  {
    id: 'books',
    title: 'Books & uniform',
    blurb: 'Textbooks, notebooks and kit for the session',
    icon: BookOpen,
    tone: 'from-[#be123c] to-[#f43f5e]',
    recurrence: 'PER_SESSION',
    audience: 'ALL',
    defaultName: 'Books & uniform',
    lines: [{ name: 'Textbooks' }, { name: 'Notebooks & stationery' }, { name: 'Sportswear', isOptional: true }],
    only: 'BASIC',
  },
  {
    id: 'external-exams',
    title: 'External exams',
    blurb: 'WAEC, NECO or BECE for final-year classes',
    icon: PencilLine,
    tone: 'from-[#1e293b] to-[#475569]',
    recurrence: 'PER_SESSION',
    audience: 'FINAL',
    defaultName: 'External exams',
    lines: [{ name: 'WAEC registration', isOptional: true }, { name: 'NECO registration', isOptional: true }],
    only: 'BASIC',
  },
  {
    id: 'graduation',
    title: 'Final year fees',
    blurb: 'Graduation, convocation or yearbook for the final class',
    icon: Award,
    tone: 'from-[#1e293b] to-[#475569]',
    recurrence: 'PER_SESSION',
    audience: 'FINAL',
    defaultName: 'Final year fees',
    lines: [{ name: 'Graduation fee' }, { name: 'Yearbook', isOptional: true }],
  },
  {
    id: 'event',
    title: 'Trip or event',
    blurb: 'Excursions, sports day, end-of-year party',
    icon: PartyPopper,
    tone: 'from-[#c026d3] to-[#ec4899]',
    recurrence: 'ONE_OFF',
    audience: 'ALL',
    defaultName: 'Excursion',
    lines: [{ name: 'Excursion', isOptional: true }],
  },
];

/** Items offered as one-tap additions on the amounts screen. */
export const SUGGESTED_ITEMS = [
  'Tuition',
  'Development levy',
  'PTA levy',
  'Examination fee',
  'Sports levy',
  'Lesson / extra classes',
  'ICT / computer',
  'Library',
  'Laboratory',
  'Medical',
  'Uniform',
  'Textbooks',
  'Feeding',
  'Hostel accommodation',
  'School bus',
  'Excursion',
];

export const BLANK_TEMPLATE: FeeTemplate = {
  id: 'blank',
  title: 'Start from scratch',
  blurb: 'Name it and add your own items',
  icon: Plus,
  tone: 'from-[#334155] to-[#64748b]',
  recurrence: 'PER_TERM',
  audience: 'ALL',
  defaultName: '',
  lines: [],
};

/** Icon and colour for a fee plan, from the template it started with. */
export function templateFor(id: string | null | undefined): FeeTemplate {
  return [...FEE_TEMPLATES, BLANK_TEMPLATE].find((t) => t.id === id) ?? BLANK_TEMPLATE;
}

export const RECURRENCE_LABEL: Record<FeeRecurrence, string> = {
  PER_TERM: 'Every term',
  PER_SESSION: 'Every session',
  ONE_OFF: 'One-off',
};
