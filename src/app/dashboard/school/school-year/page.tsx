import { redirect } from 'next/navigation';

// The school year lives at the top of the Calendar page.
export default function SchoolYearRedirect() {
  redirect('/dashboard/school/calendar');
}
