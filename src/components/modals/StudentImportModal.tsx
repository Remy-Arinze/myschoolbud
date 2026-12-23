'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { useBulkImportStudentsMutation } from '@/lib/store/api/schoolAdminApi';
import { usePreviewStudentImportMutation, type ImportPreview } from '@/lib/store/api/studentHubApi';
import { ReviewLockPanel, useSchoolUnderReview } from '@/components/review/UnderReview';
import { ColumnGuide, FilePicker, PreviewStep, ResultStep, downloadCsv } from '@/components/import/ImportSteps';
import { cn } from '@/lib/utils';

interface StudentImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
}

interface ImportResult {
  successCount: number;
  errors: Array<{ row: number; error: string }>;
}

const muted = 'text-light-text-muted dark:text-dark-text-muted';
const NOUN: [string, string] = ['student', 'students'];

const COLUMNS: Array<[string, string, boolean]> = [
  ['firstName', 'First name', true],
  ['lastName', 'Last name', true],
  ['middleName', 'Middle name', false],
  ['dateOfBirth', '2014-05-03 or 03/05/2014', true],
  ['gender', 'Male or Female', true],
  ['classLevel', 'Class, e.g. JSS 1 or Primary 3', true],
  ['classArm', 'Arm, e.g. A. Needed when the class has more than one', false],
  ['email', "Student's email, for their sign-in", true],
  ['nationality', 'e.g. Nigerian', true],
  ['state', 'State of origin', true],
  ['parentName', 'Parent or guardian', false],
  ['parentPhone', "Parent's phone", true],
  ['parentEmail', "Parent's email", false],
  ['parentRelationship', 'Father, Mother, Guardian…', false],
];
const HEALTH = 'bloodGroup, allergies, medications, emergencyContact, emergencyContactPhone, medicalNotes';

/**
 * Import students from a spreadsheet: pick a file, see every row checked (what will be added and
 * why any row can't be), then add the rows that are ready.
 */
export function StudentImportModal({ isOpen, onClose, schoolId }: StudentImportModalProps) {
  const underReview = useSchoolUnderReview();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [check, { isLoading: checking }] = usePreviewStudentImportMutation();
  const [bulkImportStudents, { isLoading: importing }] = useBulkImportStudentsMutation();

  const pick = async (f: File) => {
    if (!['csv', 'xlsx'].includes(f.name.split('.').pop()?.toLowerCase() || '')) {
      toast.error('Use a CSV or Excel (.xlsx) file');
      return;
    }
    setFile(f);
    setPreview(null);
    setResult(null);
    try {
      setPreview((await check({ schoolId, file: f }).unwrap()).data);
    } catch (e: any) {
      toast.error(e?.data?.message || "Couldn't read that file");
      setFile(null);
    }
  };

  const runImport = async () => {
    if (!file) return;
    try {
      const r = await bulkImportStudents({ schoolId, file }).unwrap();
      if (r.data) {
        setResult(r.data);
        toast.success(`${r.data.successCount} ${r.data.successCount === 1 ? 'student' : 'students'} added`);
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
      'student_import_template.csv',
      `${[...COLUMNS.map(([k]) => k), ...HEALTH.split(', ')].join(',')}
Ada,Okafor,,2014-05-03,Female,JSS 1,A,ada.okafor@example.com,Nigerian,Anambra,Ngozi Okafor,08031234567,ngozi@example.com,Mother,O+,,,,,
Tunde,Bello,Ade,12/09/2016,Male,Primary 3,A,tunde.bello@example.com,Nigerian,Oyo,Kunle Bello,08037654321,,Father,,,,,,`,
    );

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Import students" size="xl">
      <div className="space-y-4">
        {underReview ? (
          <ReviewLockPanel
            title="Bulk import opens once your school is verified"
            message="While our team reviews your school you can add up to 50 students one at a time from the Students page. Import the rest once you're verified."
          />
        ) : result ? (
          <ResultStep
            added={result.successCount}
            errors={result.errors}
            noun={NOUN}
            footnote="Students with an email get a link to set their password."
            onAgain={reset}
            onDone={handleClose}
          />
        ) : preview && file ? (
          <PreviewStep
            fileName={file.name}
            rows={preview.rows.map((r) => ({ ...r, detail: r.className }))}
            roomNote={
              preview.room !== null && preview.room < preview.totalRows
                ? `Your plan has room for ${preview.room} more ${preview.room === 1 ? 'student' : 'students'}.`
                : null
            }
            noun={NOUN}
            importing={importing}
            onReset={reset}
            onImport={runImport}
          />
        ) : (
          <div className="space-y-4">
            <p className={cn('text-sm', muted)}>Add many students from a spreadsheet. You&apos;ll see every row checked before anyone is added.</p>
            <FilePicker id="student-file-input" busy={checking} fileName={file?.name} onPick={pick} />
            <ColumnGuide
              columns={COLUMNS}
              onTemplate={template}
              extra={
                <tr>
                  <td className="px-4 py-1.5 font-mono text-xs">Health</td>
                  <td className={cn('px-2 py-1.5', muted)} colSpan={2}>
                    Optional: {HEALTH}
                  </td>
                </tr>
              }
            />
            <p className={cn('text-xs', muted)}>A student already on Schoolbud (same email) can&apos;t be imported. Admit them with their transfer code instead.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
