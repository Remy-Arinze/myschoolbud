'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { useBulkImportStaffMutation } from '@/lib/store/api/schoolAdminApi';
import { usePreviewStaffImportMutation, type StaffImportPreview } from '@/lib/store/api/studentHubApi';
import { useSchoolType } from '@/hooks/useSchoolType';
import { ReviewLockPanel, useSchoolUnderReview } from '@/components/review/UnderReview';
import { ColumnGuide, FilePicker, PreviewStep, ResultStep, downloadCsv } from '@/components/import/ImportSteps';
import { cn } from '@/lib/utils';

interface StaffImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
}

interface ImportResult {
  successCount: number;
  errors: Array<{ row: number; error: string }>;
}

const muted = 'text-light-text-muted dark:text-dark-text-muted';
const NOUN: [string, string] = ['person', 'people'];

/**
 * Import teachers and admins from a spreadsheet: every row is checked first, then the ready
 * rows are added the same way as adding one person by hand.
 */
export function StaffImportModal({ isOpen, onClose, schoolId }: StaffImportModalProps) {
  const underReview = useSchoolUnderReview();
  const { currentType } = useSchoolType();
  const isPrimary = currentType === 'PRIMARY';
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<StaffImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [check, { isLoading: checking }] = usePreviewStaffImportMutation();
  const [bulkImportStaff, { isLoading: importing }] = useBulkImportStaffMutation();

  const columns: Array<[string, string, boolean]> = [
    ['type', 'teacher or admin', true],
    ['firstName', 'First name', true],
    ['lastName', 'Last name', true],
    ['email', 'For their sign-in', true],
    ['phone', 'Phone number', true],
    ['role', 'Admins only, e.g. Bursar. A role that matches one under Roles gets its access', false],
    ['subject', 'Teachers: subjects they can teach, comma-separated, e.g. Mathematics, Physics', false],
    ['classArm', `Teachers: the class they lead, e.g. ${isPrimary ? 'Primary 3 A' : 'JSS 1 A'}`, false],
    ['employeeId', 'Your own staff number', false],
    ['isTemporary', 'true for temporary staff', false],
  ];

  const pick = async (f: File) => {
    if (!['csv', 'xlsx'].includes(f.name.split('.').pop()?.toLowerCase() || '')) {
      toast.error('Use a CSV or Excel (.xlsx) file');
      return;
    }
    setFile(f);
    setPreview(null);
    setResult(null);
    try {
      setPreview((await check({ schoolId, file: f, schoolType: currentType || undefined }).unwrap()).data);
    } catch (e: any) {
      toast.error(e?.data?.message || "Couldn't read that file");
      setFile(null);
    }
  };

  const runImport = async () => {
    if (!file) return;
    try {
      const r = await bulkImportStaff({ schoolId, file, schoolType: currentType || undefined }).unwrap();
      if (r.data) {
        setResult(r.data);
        toast.success(`${r.data.successCount} ${r.data.successCount === 1 ? 'person' : 'people'} added`);
      }
    } catch (error: any) {
      toast.error(error?.data?.message || 'The import failed. Nothing was added.');
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
  };
  const handleClose = () => {
    reset();
    onClose();
  };

  const template = () =>
    downloadCsv(
      'staff_import_template.csv',
      `${columns.map(([k]) => k).join(',')}
teacher,Chinyere,Adeleke,chinyere@example.com,08031234567,,"Mathematics, Further Mathematics",${isPrimary ? 'Primary 1 A' : 'JSS 1 A'},EMP001,false
teacher,Ibrahim,Musa,ibrahim@example.com,08031234568,,English Language,,EMP002,false
admin,Grace,Eze,grace@example.com,08031234569,Bursar,,,,`,
    );

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Import staff" size="xl">
      <div className="space-y-4">
        {underReview ? (
          <ReviewLockPanel
            title="Bulk import opens once your school is verified"
            message="While our team reviews your school you can add up to 10 staff one at a time from the Staff page. Import the rest once you're verified."
          />
        ) : result ? (
          <ResultStep
            added={result.successCount}
            errors={result.errors}
            noun={NOUN}
            footnote="Each person gets an email to set their password."
            onAgain={reset}
            onDone={handleClose}
          />
        ) : preview && file ? (
          <PreviewStep
            fileName={file.name}
            rows={preview.rows.map((r) => ({ ...r, detail: r.summary }))}
            noun={NOUN}
            importing={importing}
            onReset={reset}
            onImport={runImport}
          />
        ) : (
          <div className="space-y-4">
            <p className={cn('text-sm', muted)}>Add teachers and admins from a spreadsheet. You&apos;ll see every row checked before anyone is added.</p>
            <FilePicker id="staff-file-input" busy={checking} fileName={file?.name} onPick={pick} />
            <ColumnGuide columns={columns} onTemplate={template} />
          </div>
        )}
      </div>
    </Modal>
  );
}
