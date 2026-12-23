'use client';

import { useState, useMemo } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '@/lib/store/store';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FadeInUp } from '@/components/ui/FadeInUp';
import { FileText, Download, X, Loader2, AlertCircle, Upload, File, Image as ImageIcon, FileSpreadsheet, Presentation } from 'lucide-react';
import {
  useGetMyStudentPersonalResourcesQuery,
  useUploadPersonalResourceMutation,
  useDeletePersonalResourceMutation,
  useGetMyStudentClassesQuery,
  useGetMyStudentSchoolQuery,
} from '@/lib/store/api/schoolAdminApi';
import { FileUploadModal } from '@/components/modals/FileUploadModal';
import { safeDownload } from '@/lib/utils/download';
import { ClassResourcesPanel } from '@/components/resources/ClassResourcesPanel';
import { useGetClassResourceListQuery } from '@/lib/store/api/classResourcesApi';
import toast from 'react-hot-toast';

type ResourceType = 'class' | 'personal';

export default function StudentResourcesPage() {
  const [activeTab, setActiveTab] = useState<ResourceType>('class');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const token = useSelector((state: RootState) => state.auth.token);

  // Get student's school and classes
  const { data: schoolResponse, isLoading: loadingSchool } = useGetMyStudentSchoolQuery();
  const { data: classesResponse, isLoading: loadingClasses } = useGetMyStudentClassesQuery();
  const schoolId = schoolResponse?.data?.id;
  const classes = classesResponse?.data || [];
  const classData = useMemo(() => classes[0] || null, [classes]);

  // Class resources (files, links, videos), the arm's own and its whole level's
  const { data: classResourcesResponse } = useGetClassResourceListQuery(
    { schoolId: schoolId!, classId: classData?.id },
    { skip: !schoolId || !classData?.id }
  );
  const classResources = classResourcesResponse?.data;

  // Get personal resources
  const { data: personalResourcesResponse, isLoading: isLoadingPersonalResources } = useGetMyStudentPersonalResourcesQuery();
  const personalResources = personalResourcesResponse?.data;

  // Upload and delete mutations
  const [uploadPersonalResource, { isLoading: isUploadingMutation }] = useUploadPersonalResourceMutation();
  const [deletePersonalResource] = useDeletePersonalResourceMutation();

  // Allowed file types for personal resources (documents only, no images)
  const allowedFileTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
  ];

  const handleUpload = async (file: File, description?: string) => {
    await uploadPersonalResource({
      file,
      description: description || undefined,
    }).unwrap();
    toast.success('Resource uploaded successfully');
  };

  // Personal files download signed in (class files download from the class panel)
  const handleDownload = async (resource: any) => {
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const response = await fetch(`${baseUrl}/students/me/personal-resources/${resource.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) throw new Error('Could not download this file');
      safeDownload(await response.blob(), resource.name || resource.fileName || 'resource');
    } catch (error: any) {
      toast.error(error?.message || 'Could not download this file');
    }
  };

  const handleDelete = async (resourceId: string) => {
    if (!confirm('Are you sure you want to delete this resource?')) {
      return;
    }

    try {
      await deletePersonalResource({ resourceId }).unwrap();
      toast.success('Resource deleted successfully');
    } catch (error: any) {
      toast.error(error?.data?.message || error?.message || 'Failed to delete resource');
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'PDF':
        return <FileText className="h-8 w-8 text-black dark:text-white" />;
      case 'IMAGE':
        return <ImageIcon className="h-8 w-8 text-black dark:text-white" />;
      case 'DOCX':
        return <File className="h-8 w-8 text-black dark:text-white" />;
      case 'XLSX':
        return <FileSpreadsheet className="h-8 w-8 text-black dark:text-white" />;
      case 'PPTX':
        return <Presentation className="h-8 w-8 text-black dark:text-white" />;
      default:
        return <FileText className="h-8 w-8 text-black dark:text-white" />;
    }
  };

  return (
    <ProtectedRoute roles={['STUDENT']}>
      <div className="w-full">
        {/* Header */}
        <FadeInUp from={{ opacity: 0, y: -20 }} to={{ opacity: 1, y: 0 }} duration={0.5} className="mb-8">
          <div>
            <h1 className="text-4xl font-bold text-light-text-primary dark:text-dark-text-primary mb-2">
              Resources
            </h1>
            <p className="text-light-text-secondary dark:text-dark-text-secondary">
              Access class resources and manage your personal study materials
            </p>
          </div>
        </FadeInUp>

        {/* Resources List */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary">
                Resources
              </CardTitle>
              {activeTab === 'personal' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setShowUploadModal(true)}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Resource
                </Button>
              )}
            </div>
            <div className="flex gap-3 mt-4">
              <Button
                variant={activeTab === 'class' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('class')}
              >
                Class Resources ({classResources?.length || 0})
              </Button>
              <Button
                variant={activeTab === 'personal' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('personal')}
              >
                Personal Resources ({personalResources?.length || 0})
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {activeTab === 'class' ? (
              schoolId && classData?.id ? (
                <ClassResourcesPanel schoolId={schoolId} classId={classData.id} canAdd={false} />
              ) : loadingSchool || loadingClasses ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-light-text-muted dark:text-dark-text-muted" />
                </div>
              ) : (
                <div className="text-center py-12">
                  <FileText className="h-12 w-12 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4" />
                  <p className="text-light-text-secondary dark:text-dark-text-secondary">
                    You are not in a class yet, so there are no class resources.
                  </p>
                </div>
              )
            ) : (personalResources?.length ?? 0) > 0 ? (
              <div className="space-y-3">
                {personalResources?.map((resource: any) => (
                  <FadeInUp key={resource.id} from={{ opacity: 0, y: 10 }} to={{ opacity: 1, y: 0 }} duration={0.4} className="border border-light-border dark:border-dark-border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-[var(--dark-hover)] transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="text-2xl flex-shrink-0">
                          {getFileIcon(resource.fileType)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-light-text-primary dark:text-dark-text-primary truncate">
                            {resource.name}
                          </h3>
                          {resource.description && (
                            <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary truncate mt-1">
                              {resource.description}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mt-2 text-xs text-light-text-muted dark:text-dark-text-muted">
                            <span>{resource.fileType}</span>
                            <span>•</span>
                            <span>{formatFileSize(resource.fileSize || 0)}</span>
                            <span>•</span>
                            <span>{new Date(resource.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownload(resource)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(resource.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </FadeInUp>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 text-light-text-muted dark:text-dark-text-muted mx-auto mb-4" />
                <p className="text-light-text-secondary dark:text-dark-text-secondary mb-4">
                  No personal resources yet
                </p>
                <Button
                  variant="primary"
                  onClick={() => setShowUploadModal(true)}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Your First Resource
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upload Modal */}
        <FileUploadModal
          isOpen={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          onUpload={handleUpload}
          title="Upload Personal Resource"
          acceptedFileTypes={allowedFileTypes}
          isUploading={isUploadingMutation}
        />
      </div>
    </ProtectedRoute>
  );
}

