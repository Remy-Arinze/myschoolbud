import { redirect } from 'next/navigation';

/** /settings has no page of its own: send people to the first settings section. */
export default function SettingsIndex() {
  redirect('/dashboard/school/settings/profile');
}
