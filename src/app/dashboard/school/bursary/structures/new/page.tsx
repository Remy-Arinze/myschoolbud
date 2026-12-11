import { redirect } from 'next/navigation';

/** New fees are fee plans now. */
export default function NewFeeStructurePage() {
  redirect('/dashboard/school/bursary/plans/new');
}
