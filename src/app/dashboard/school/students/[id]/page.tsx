'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FadeInUp } from '@/components/ui/FadeInUp';
import {
  User,
  Edit,
  FileText,
  Heart,
  Award,
  Loader2,
  Filter,
  TrendingUp,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
} from 'lucide-react';
import {
  useGetStudentByIdQuery,
  useGetMySchoolQuery,
  useResendPasswordResetForStudentMutation,
  useGetStudentGradesQuery,
  useGetActiveSessionQuery,
  useGetSessionsQuery
} from '@/lib/store/api/schoolAdminApi';
import { EditStudentProfileModal } from '@/components/modals/EditStudentProfileModal';
import { BackButton } from '@/components/ui/BackButton';
import { EmptyStateIcon } from '@/components/ui/EmptyStateIcon';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { PermissionResource, PermissionType } from '@/hooks/usePermissions';
import toast from 'react-hot-toast';
import { LoisFocus } from '@/components/ai/LoisFocus';
import { Segmented } from '@/components/ui/Segmented';
import { StudentOverview } from '@/components/students/StudentOverview';
import { StudentHero, StudentProfileTab, StudentHealthTab } from '@/components/students/StudentProfileView';

type TabType = 'overview' | 'profile' | 'health' | 'grades' | 'transcript';

export default function StudentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const studentId = params.id as string;
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);

  // Get school ID
  const { data: schoolResponse } = useGetMySchoolQuery();
  const schoolId = schoolResponse?.data?.id;

  const { data: studentResponse, isLoading, error } = useGetStudentByIdQuery(
    { schoolId: schoolId!, id: studentId },
    { skip: !schoolId || !studentId }
  );
  const student = studentResponse?.data;

  // Resend password reset mutation
  const [resendPasswordReset, { isLoading: isResendingPasswordReset }] = useResendPasswordResetForStudentMutation();

  // Check if user hasn't set their password yet
  const hasNotSetPassword = student?.user?.accountStatus === 'SHADOW';

  const handleResendPasswordReset = async () => {
    if (!schoolId || !studentId) return;

    try {
      await resendPasswordReset({ schoolId, studentId }).unwrap();
      toast.success('Password reset email sent successfully');
    } catch (error: any) {
      toast.error(error?.data?.message || 'Failed to send password reset email');
    }
  };

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'profile', label: 'Profile', icon: <User className="h-4 w-4" /> },
    { id: 'health', label: 'Health', icon: <Heart className="h-4 w-4" /> },
    { id: 'grades', label: 'Grades', icon: <Award className="h-4 w-4" /> },
    { id: 'transcript', label: 'Transcript', icon: <FileText className="h-4 w-4" /> },
  ];

  // Get active session for term filtering
  const { data: activeSessionResponse } = useGetActiveSessionQuery(
    { schoolId: schoolId! },
    { skip: !schoolId }
  );
  const activeSession = activeSessionResponse?.data;

  // Get all sessions
  const { data: sessionsResponse } = useGetSessionsQuery(
    { schoolId: schoolId || '' },
    { skip: !schoolId }
  );
  const sessions = sessionsResponse?.data || [];

  // Get student grades
  const {
    data: gradesResponse,
    isLoading: isLoadingGrades,
    error: gradesError
  } = useGetStudentGradesQuery(
    { schoolId: schoolId!, studentId },
    { skip: !schoolId || !studentId }
  );
  const grades = gradesResponse?.data || [];

  // Filter states
  const [gradeTypeFilter, setGradeTypeFilter] = useState<'ALL' | 'CA' | 'ASSIGNMENT' | 'EXAM'>('ALL');
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const [expandedTerms, setExpandedTerms] = useState<Set<string>>(new Set());
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());
  const hasAutoExpanded = useRef(false);

  // Helper function to get letter grade
  const getLetterGrade = (percentage: number): string => {
    if (percentage >= 75) return 'A';
    if (percentage >= 70) return 'B';
    if (percentage >= 65) return 'C';
    if (percentage >= 60) return 'D';
    if (percentage >= 50) return 'E';
    return 'F';
  };

  // Filter grades by type
  const filteredGrades = useMemo(() => {
    if (gradeTypeFilter === 'ALL') return grades;
    return grades.filter((grade) => grade.gradeType === gradeTypeFilter);
  }, [grades, gradeTypeFilter]);

  // Build hierarchical structure: Session -> Term -> Subject -> Grades
  type SubjectData = {
    name: string;
    totalScore: number;
    totalMaxScore: number;
    percentage: number;
    grade: string;
    assessments: any[];
    caScore: number;
    caMaxScore: number;
    testScore: number;
    testMaxScore: number;
    examScore: number;
    examMaxScore: number;
  };

  type TermData = {
    termId: string;
    termName: string;
    termNumber: number;
    subjects: Map<string, SubjectData>;
    totalScore: number;
    totalMaxScore: number;
    averagePercentage: number;
  };

  type SessionData = {
    sessionId: string;
    sessionName: string;
    terms: Map<string, TermData>;
    totalScore: number;
    totalMaxScore: number;
    averagePercentage: number;
  };

  const hierarchicalData = useMemo(() => {
    const sessionMap = new Map<string, SessionData>();

    // Process each grade
    filteredGrades.forEach((grade: any) => {
      const academicYear = grade.academicYear || 'Unknown';
      const termName = grade.term || 'Unknown Term';
      const subjectName = grade.subject || 'Unknown';

      // Find or create session
      let sessionData = sessionMap.get(academicYear);
      if (!sessionData) {
        const session = sessions.find(s => s.name === academicYear);
        sessionData = {
          sessionId: session?.id || academicYear,
          sessionName: academicYear,
          terms: new Map(),
          totalScore: 0,
          totalMaxScore: 0,
          averagePercentage: 0,
        };
        sessionMap.set(academicYear, sessionData);
      }

      // Find or create term within session
      let termData = sessionData.terms.get(termName);
      if (!termData) {
        const session = sessions.find(s => s.name === academicYear);
        const term = session?.terms?.find(t => t.name === termName);
        termData = {
          termId: term?.id || `${academicYear}-${termName}`,
          termName,
          termNumber: term?.number || 0,
          subjects: new Map(),
          totalScore: 0,
          totalMaxScore: 0,
          averagePercentage: 0,
        };
        sessionData.terms.set(termName, termData);
      }

      // Find or create subject within term
      let subjectData = termData.subjects.get(subjectName);
      if (!subjectData) {
        subjectData = {
          name: subjectName,
          totalScore: 0,
          totalMaxScore: 0,
          percentage: 0,
          grade: 'F',
          assessments: [],
          caScore: 0,
          caMaxScore: 0,
          testScore: 0,
          testMaxScore: 0,
          examScore: 0,
          examMaxScore: 0,
        };
        termData.subjects.set(subjectName, subjectData);
      }

      // Add grade to subject
      subjectData.assessments.push(grade);
      subjectData.totalScore += grade.score;
      subjectData.totalMaxScore += grade.maxScore;

      if (grade.gradeType === 'CA') {
        subjectData.caScore += grade.score;
        subjectData.caMaxScore += grade.maxScore;
      } else if (grade.gradeType === 'ASSIGNMENT') {
        subjectData.testScore += grade.score;
        subjectData.testMaxScore += grade.maxScore;
      } else if (grade.gradeType === 'EXAM') {
        subjectData.examScore += grade.score;
        subjectData.examMaxScore += grade.maxScore;
      }
    });

    // Calculate percentages and grades for all levels
    sessionMap.forEach((sessionData) => {
      let sessionTotalScore = 0;
      let sessionTotalMaxScore = 0;

      sessionData.terms.forEach((termData) => {
        let termTotalScore = 0;
        let termTotalMaxScore = 0;

        termData.subjects.forEach((subjectData) => {
          if (subjectData.totalMaxScore > 0) {
            subjectData.percentage = (subjectData.totalScore / subjectData.totalMaxScore) * 100;
            subjectData.grade = getLetterGrade(subjectData.percentage);
          }
          termTotalScore += subjectData.totalScore;
          termTotalMaxScore += subjectData.totalMaxScore;

          // Sort assessments by date
          subjectData.assessments.sort((a, b) => {
            if (a.assessmentDate && b.assessmentDate) {
              return new Date(b.assessmentDate).getTime() - new Date(a.assessmentDate).getTime();
            }
            return 0;
          });
        });

        termData.totalScore = termTotalScore;
        termData.totalMaxScore = termTotalMaxScore;
        if (termTotalMaxScore > 0) {
          termData.averagePercentage = (termTotalScore / termTotalMaxScore) * 100;
        }

        sessionTotalScore += termTotalScore;
        sessionTotalMaxScore += termTotalMaxScore;
      });

      sessionData.totalScore = sessionTotalScore;
      sessionData.totalMaxScore = sessionTotalMaxScore;
      if (sessionTotalMaxScore > 0) {
        sessionData.averagePercentage = (sessionTotalScore / sessionTotalMaxScore) * 100;
      }
    });

    // Convert to sorted arrays
    return Array.from(sessionMap.values())
      .sort((a, b) => b.sessionName.localeCompare(a.sessionName))
      .map(sessionData => ({
        ...sessionData,
        terms: Array.from(sessionData.terms.values())
          .sort((a, b) => b.termNumber - a.termNumber)
          .map(termData => ({
            ...termData,
            subjects: Array.from(termData.subjects.values())
              .sort((a, b) => a.name.localeCompare(b.name))
          }))
      }));
  }, [filteredGrades, sessions]);

  // Auto-expand first session when data loads
  useEffect(() => {
    if (hierarchicalData.length > 0 && !hasAutoExpanded.current) {
      const firstSessionId = hierarchicalData[0].sessionId;
      setExpandedSessions(new Set([firstSessionId]));
      // Also expand first term of first session
      if (hierarchicalData[0].terms.length > 0) {
        setExpandedTerms(new Set([hierarchicalData[0].terms[0].termId]));
      }
      hasAutoExpanded.current = true;
    }
  }, [hierarchicalData]);

  // Get available grade types
  const availableGradeTypes = useMemo(() => {
    const types = new Set<string>();
    grades.forEach((grade: any) => {
      types.add(grade.gradeType);
    });
    return Array.from(types);
  }, [grades]);

  // Toggle functions for collapsible sections
  const toggleSession = (sessionId: string) => {
    setExpandedSessions(prev => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  };

  const toggleTerm = (termId: string) => {
    setExpandedTerms(prev => {
      const next = new Set(prev);
      if (next.has(termId)) {
        next.delete(termId);
      } else {
        next.add(termId);
      }
      return next;
    });
  };

  const toggleSubject = (subjectKey: string) => {
    setExpandedSubjects(prev => {
      const next = new Set(prev);
      if (next.has(subjectKey)) {
        next.delete(subjectKey);
      } else {
        next.add(subjectKey);
      }
      return next;
    });
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'CA':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'ASSIGNMENT':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400';
      case 'EXAM':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400';
    }
  };

  if (isLoading) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="w-full flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <Loader2 className="h-8 w-8 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4 animate-spin" />
            <p className="text-light-text-secondary dark:text-dark-text-secondary">
              Loading student details...
            </p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (error || !student) {
    return (
      <ProtectedRoute roles={['SCHOOL_ADMIN']}>
        <div className="w-full">
          <BackButton fallbackUrl="/dashboard/school/students" className="mb-4" />
          <div className="text-center py-12">
            <EmptyStateIcon type="document_not_found" />
            <p className="text-light-text-secondary dark:text-dark-text-secondary">
              Student not found or error loading student details.
            </p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute roles={['SCHOOL_ADMIN']}>
      <div className="w-full">
        {schoolId && (
          <LoisFocus
            context={{
              type: 'student',
              schoolId,
              studentId,
              label: `${student.firstName} ${student.lastName}`.trim(),
              path: `/dashboard/school/students/${studentId}`,
            }}
          />
        )}
        <BackButton fallbackUrl="/dashboard/school/students" className="mb-4" />
        <StudentHero
          student={student}
          onEdit={() => setShowEditProfileModal(true)}
          onResendSetup={hasNotSetPassword ? handleResendPasswordReset : undefined}
          isResending={isResendingPasswordReset}
        />

        {/* Tabs */}
        <div className="my-5 overflow-x-auto">
          <Segmented<TabType>
            aria-label="Student sections"
            value={activeTab}
            onChange={setActiveTab}
            options={tabs.map((t) => ({ value: t.id, label: t.label, icon: t.icon }))}
          />
        </div>

        {/* Tab Content */}
        <FadeInUp key={activeTab} from={{ opacity: 0, y: 8 }} to={{ opacity: 1, y: 0 }} duration={0.25}>
          {activeTab === 'overview' && schoolId && (
            <StudentOverview schoolId={schoolId} studentId={studentId} name={`${student.firstName} ${student.lastName}`.trim()} />
          )}

          {activeTab === 'profile' && <StudentProfileTab student={student} />}

          {activeTab === 'health' && (
            <StudentHealthTab student={student} onEdit={() => setShowEditProfileModal(true)} />
          )}

          {activeTab === 'grades' && (
            <div className="space-y-6">
              {isLoadingGrades ? (
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 text-light-text-muted dark:text-dark-text-muted animate-spin" />
                    </div>
                  </CardContent>
                </Card>
              ) : gradesError ? (
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center py-12">
                      <EmptyStateIcon type="document_not_found" />
                      <p className="text-light-text-secondary dark:text-dark-text-secondary">
                        Unable to load grades
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : grades.length === 0 ? (
                <section className="rounded-3xl border border-dashed border-light-border px-6 py-14 text-center dark:border-white/15">
                  <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--agora-blue)]/10 text-[var(--agora-blue)]">
                    <Award className="h-5 w-5" />
                  </div>
                  <p className="font-medium text-light-text-primary dark:text-dark-text-primary">No grades yet</p>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-light-text-muted dark:text-neutral-400">
                    Scores appear here as teachers record tests, assignments and exams.
                  </p>
                </section>
              ) : (
                <>
                  {/* Grade Type Filter */}
                  {availableGradeTypes.length > 0 && (
                    <Segmented
                      aria-label="Assessment type"
                      size="sm"
                      value={gradeTypeFilter}
                      onChange={(v) => setGradeTypeFilter(v as typeof gradeTypeFilter)}
                      options={[
                        { value: 'ALL', label: 'All' },
                        ...availableGradeTypes.map((t) => ({ value: t as typeof gradeTypeFilter, label: t === 'CA' ? 'CA' : t.charAt(0) + t.slice(1).toLowerCase() })),
                      ]}
                    />
                  )}

                  {/* Hierarchical Grades Display */}
                  <div className="space-y-4">
                    {hierarchicalData.map((sessionData) => {
                      const isSessionExpanded = expandedSessions.has(sessionData.sessionId);
                      return (
                        <Card key={sessionData.sessionId}>
                          <CardHeader>
                            <button
                              onClick={() => toggleSession(sessionData.sessionId)}
                              className="w-full flex items-center justify-between text-left hover:opacity-80 transition-opacity"
                            >
                              <div className="flex items-center gap-3 flex-1">
                                {isSessionExpanded ? (
                                  <ChevronDown className="h-5 w-5 text-light-text-secondary dark:text-dark-text-secondary" />
                                ) : (
                                  <ChevronRight className="h-5 w-5 text-light-text-secondary dark:text-dark-text-secondary" />
                                )}
                                <CardTitle className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary">
                                  {sessionData.sessionName}
                                </CardTitle>
                              </div>
                              {sessionData.averagePercentage > 0 && (
                                <div className="flex items-center gap-2">
                                  <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                                  <span className="text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary">
                                    Session Average: {sessionData.averagePercentage.toFixed(1)}%
                                  </span>
                                </div>
                              )}
                            </button>
                          </CardHeader>
                          {isSessionExpanded && (
                            <CardContent>
                              <div className="space-y-4 pl-8">
                                {sessionData.terms.map((termData) => {
                                  const termKey = termData.termId;
                                  const isTermExpanded = expandedTerms.has(termKey);
                                  return (
                                    <div
                                      key={termKey}
                                      className="border border-light-border dark:border-dark-border rounded-lg overflow-hidden"
                                    >
                                      <button
                                        onClick={() => toggleTerm(termKey)}
                                        className="w-full flex items-center justify-between p-4 hover:bg-light-surface dark:hover:bg-dark-surface transition-colors text-left"
                                      >
                                        <div className="flex items-center gap-3 flex-1">
                                          {isTermExpanded ? (
                                            <ChevronDown className="h-4 w-4 text-light-text-secondary dark:text-dark-text-secondary" />
                                          ) : (
                                            <ChevronRight className="h-4 w-4 text-light-text-secondary dark:text-dark-text-secondary" />
                                          )}
                                          <div>
                                            <h3 className="font-semibold text-light-text-primary dark:text-dark-text-primary">
                                              {termData.termName}
                                            </h3>
                                            {termData.averagePercentage > 0 && (
                                              <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                                Term Average: {termData.averagePercentage.toFixed(1)}%
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                        <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                          {termData.subjects.length} {termData.subjects.length === 1 ? 'Subject' : 'Subjects'}
                                        </span>
                                      </button>
                                      {isTermExpanded && (
                                        <div className="border-t border-light-border dark:border-dark-border p-4 space-y-3">
                                          {termData.subjects.map((subject) => {
                                            const subjectKey = `${termKey}-${subject.name}`;
                                            const isSubjectExpanded = expandedSubjects.has(subjectKey);
                                            return (
                                              <div
                                                key={subject.name}
                                                className="bg-light-surface dark:bg-dark-surface rounded-lg p-4"
                                              >
                                                <div className="flex items-center justify-between mb-2">
                                                  <div className="flex-1">
                                                    <h4 className="font-medium text-light-text-primary dark:text-dark-text-primary">
                                                      {subject.name}
                                                    </h4>
                                                    <div className="flex items-center gap-3 mt-1">
                                                      <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                                        {subject.totalScore} / {subject.totalMaxScore}
                                                      </span>
                                                      {subject.percentage > 0 && (
                                                        <>
                                                          <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                                            {subject.percentage.toFixed(1)}%
                                                          </span>
                                                          <span className={`px-2 py-1 rounded text-xs font-medium ${subject.grade === 'A' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                                                              subject.grade === 'B' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' :
                                                                subject.grade === 'C' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' :
                                                                  'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                                            }`}>
                                                            {subject.grade}
                                                          </span>
                                                        </>
                                                      )}
                                                    </div>
                                                  </div>
                                                  {subject.assessments.length > 0 && (
                                                    <Button
                                                      variant="ghost"
                                                      size="sm"
                                                      onClick={() => toggleSubject(subjectKey)}
                                                    >
                                                      {isSubjectExpanded ? (
                                                        <ChevronDown className="h-4 w-4" />
                                                      ) : (
                                                        <ChevronRight className="h-4 w-4" />
                                                      )}
                                                    </Button>
                                                  )}
                                                </div>
                                                {isSubjectExpanded && subject.assessments.length > 0 && (
                                                  <div className="mt-3 pt-3 border-t border-light-border dark:border-dark-border space-y-2">
                                                    {subject.assessments.map((assessment: any, idx: number) => (
                                                      <div
                                                        key={idx}
                                                        className="flex items-center justify-between p-2 bg-white dark:bg-gray-800 rounded"
                                                      >
                                                        <div className="flex items-center gap-2">
                                                          <span className={`px-2 py-1 rounded text-xs font-medium ${getTypeColor(assessment.gradeType)}`}>
                                                            {assessment.gradeType}
                                                          </span>
                                                          <span className="text-sm font-medium text-light-text-primary dark:text-dark-text-primary">
                                                            {assessment.assessmentName || 'Assessment'}
                                                          </span>
                                                          {assessment.assessmentDate && (
                                                            <span className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                                                              {new Date(assessment.assessmentDate).toLocaleDateString()}
                                                            </span>
                                                          )}
                                                        </div>
                                                        <span className="text-sm font-medium text-light-text-primary dark:text-dark-text-primary">
                                                          {assessment.score} / {assessment.maxScore}
                                                        </span>
                                                      </div>
                                                    ))}
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </CardContent>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'transcript' && (
            <div className="space-y-6">
              {isLoadingGrades ? (
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 text-light-text-muted dark:text-dark-text-muted animate-spin" />
                    </div>
                  </CardContent>
                </Card>
              ) : grades.length === 0 ? (
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center py-12">
                      <EmptyStateIcon type="document_not_found" />
                      <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">
                        No Transcript Available
                      </h3>
                      <p className="text-light-text-secondary dark:text-dark-text-secondary">
                        This student doesn&apos;t have any academic records yet.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary flex items-center gap-2">
                        <FileText className="h-5 w-5" />
                        Academic Transcript
                      </CardTitle>
                      <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mt-2">
                        Complete academic history for {student?.firstName} {student?.lastName}
                      </p>
                    </CardHeader>
                  </Card>

                  {/* Hierarchical Transcript Display */}
                  <div className="space-y-4">
                    {hierarchicalData.map((sessionData) => {
                      const isSessionExpanded = expandedSessions.has(sessionData.sessionId);
                      return (
                        <Card key={sessionData.sessionId}>
                          <CardHeader>
                            <button
                              onClick={() => toggleSession(sessionData.sessionId)}
                              className="w-full flex items-center justify-between text-left hover:opacity-80 transition-opacity"
                            >
                              <div className="flex items-center gap-3 flex-1">
                                {isSessionExpanded ? (
                                  <ChevronDown className="h-5 w-5 text-light-text-secondary dark:text-dark-text-secondary" />
                                ) : (
                                  <ChevronRight className="h-5 w-5 text-light-text-secondary dark:text-dark-text-secondary" />
                                )}
                                <div>
                                  <CardTitle className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary">
                                    {sessionData.sessionName}
                                  </CardTitle>
                                  <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mt-1">
                                    {sessionData.terms.length} {sessionData.terms.length === 1 ? 'Term' : 'Terms'}
                                  </p>
                                </div>
                              </div>
                              {sessionData.averagePercentage > 0 && (
                                <div className="text-right">
                                  <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                    Session Average
                                  </p>
                                  <p className="text-2xl font-bold text-light-text-primary dark:text-dark-text-primary">
                                    {sessionData.averagePercentage.toFixed(1)}%
                                  </p>
                                  <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                                    {sessionData.totalScore} / {sessionData.totalMaxScore} points
                                  </p>
                                </div>
                              )}
                            </button>
                          </CardHeader>
                          {isSessionExpanded && (
                            <CardContent>
                              <div className="space-y-4 pl-8">
                                {sessionData.terms.map((termData) => {
                                  const termKey = termData.termId;
                                  const isTermExpanded = expandedTerms.has(termKey);
                                  return (
                                    <div
                                      key={termKey}
                                      className="border border-light-border dark:border-dark-border rounded-lg overflow-hidden"
                                    >
                                      <button
                                        onClick={() => toggleTerm(termKey)}
                                        className="w-full flex items-center justify-between p-4 hover:bg-light-surface dark:hover:bg-dark-surface transition-colors text-left"
                                      >
                                        <div className="flex items-center gap-3 flex-1">
                                          {isTermExpanded ? (
                                            <ChevronDown className="h-4 w-4 text-light-text-secondary dark:text-dark-text-secondary" />
                                          ) : (
                                            <ChevronRight className="h-4 w-4 text-light-text-secondary dark:text-dark-text-secondary" />
                                          )}
                                          <div>
                                            <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">
                                              {termData.termName}
                                            </h3>
                                            <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                              {termData.subjects.length} {termData.subjects.length === 1 ? 'Subject' : 'Subjects'}
                                            </p>
                                          </div>
                                        </div>
                                        {termData.averagePercentage > 0 && (
                                          <div className="text-right">
                                            <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                              Term Average
                                            </p>
                                            <p className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary">
                                              {termData.averagePercentage.toFixed(1)}%
                                            </p>
                                            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                                              {termData.totalScore} / {termData.totalMaxScore} points
                                            </p>
                                          </div>
                                        )}
                                      </button>
                                      {isTermExpanded && (
                                        <div className="border-t border-light-border dark:border-dark-border p-4 space-y-3">
                                          {termData.subjects.map((subject) => (
                                            <div
                                              key={subject.name}
                                              className="flex items-center justify-between p-3 bg-light-surface dark:bg-dark-surface rounded-lg"
                                            >
                                              <div className="flex-1">
                                                <p className="font-medium text-light-text-primary dark:text-dark-text-primary">
                                                  {subject.name}
                                                </p>
                                                <div className="flex items-center gap-3 mt-1">
                                                  <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                                    {subject.totalScore} / {subject.totalMaxScore}
                                                  </span>
                                                  {subject.percentage > 0 && (
                                                    <>
                                                      <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                                        {subject.percentage.toFixed(1)}%
                                                      </span>
                                                      <span className={`px-2 py-1 rounded text-xs font-medium ${subject.grade === 'A' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                                                          subject.grade === 'B' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' :
                                                            subject.grade === 'C' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' :
                                                              'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                                        }`}>
                                                        {subject.grade}
                                                      </span>
                                                    </>
                                                  )}
                                                </div>
                                              </div>
                                              <div className="text-right">
                                                <div className="flex gap-2">
                                                  {subject.caScore > 0 && (
                                                    <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 rounded">
                                                      CA: {subject.caScore}/{subject.caMaxScore}
                                                    </span>
                                                  )}
                                                  {subject.examScore > 0 && (
                                                    <span className="text-xs px-2 py-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 rounded">
                                                      Exam: {subject.examScore}/{subject.examMaxScore}
                                                    </span>
                                                  )}
                                                </div>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </CardContent>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </FadeInUp>

        {/* Edit Profile Modal */}
        {showEditProfileModal && student && (
          <EditStudentProfileModal
            isOpen={showEditProfileModal}
            onClose={() => setShowEditProfileModal(false)}
            student={{
              id: student.id,
              firstName: student.firstName,
              lastName: student.lastName,
              middleName: student.middleName,
              gender: student.gender ?? null,
              phone: student.user?.phone || undefined,
              profileImage: student.profileImage || null,
              healthInfo: student.healthInfo || undefined,
            }}
            schoolId={schoolId!}
            onSuccess={() => {
              // RTK Query will automatically refetch due to tag invalidation
              // No need to manually reload the page
            }}
          />
        )}
      </div>
    </ProtectedRoute>
  );
}

