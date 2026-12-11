import { redirect } from 'next/navigation';

/** Reminders now live in Bursary settings. */
export default function RemindersPage() {
  redirect('/dashboard/school/bursary/settings#reminders');
}
