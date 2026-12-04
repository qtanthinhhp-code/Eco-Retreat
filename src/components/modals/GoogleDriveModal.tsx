import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  ClipboardEdit,
  DatabaseBackup,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Home,
  Image as ImageIcon,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppState, Project } from '../../types';
import {
  clearDriveAccessToken,
  getDriveAccessToken,
  signInWithGoogleWorkspace,
  subscribeDriveAccessToken,
} from '../../firebase';
import { buildBoqCsvBlob, fmtDateVn } from '../../utils/calculations';
import { buildDailyExcelBlob, buildWeeklyExcelBlob } from '../../utils/reportExport';
import {
  createDriveFolder,
  DRIVE_ROOT_FOLDER_NAME,
  downloadDriveFileContent,
  DriveAuthError,
  findExistingFileInFolder,
  findOrCreateDriveFolder,
  formatDriveBytes,
  formatDriveDateTime,
  listDriveFiles,
  renameDriveFile,
  trashDriveFile,
  uploadFileToDrive,
  type DriveFileCategory,
  type DriveFileItem,
} from '../../utils/googleDrive';

export type DriveQuickUploadKind = 'daily_excel' | 'weekly_excel' | 'boq_csv' | 'json_backup';

export interface DrivePickedAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
  previewDataUrl?: string;
}

interface GoogleDriveModalProps {
  open: boolean;
  mode?: 'manage' | 'pick_schedule' | 'pick_daily';
  initialQuickUpload?: DriveQuickUploadKind | null;
  project: Project;
  appState: AppState;
  week: string;
  dailyDate: string;
  onImportScheduleFile?: (file: DrivePickedAttachment) => void;
  onImportDailyFile?: (file: DrivePickedAttachment) => void;
  onRestoreBackupJson?: (jsonText: string, fileName: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

type ConfirmOperation =
  | {
      type: 'upload_quick';
      kind: DriveQuickUploadKind;
      fileName: string;
      mimeType: string;
      folderLabel: string;
    }
  | {
      type: 'upload_local';
      file: File;
      folderId: string | null;
      folderLabel: string;
      existingFile: DriveFileItem | null;
    }
  | {
      type: 'create_folder';
      folderName: string;
      parentId: string | null;
      parentLabel: string;
    }
  | {
      type: 'rename';
      file: DriveFileItem;
      nextName: string;
    }
  | {
      type: 'trash';
      file: DriveFileItem;
    }
  | {
      type: 'restore_json';
      file: DriveFileItem;
    };

function getFileVisual(mimeType: string, name: string) {
  const lower = name.toLowerCase();
  if (mimeType === 'application/vnd.google-apps.folder') {
    return {
      icon: Folder,
      color: 'text-[#d97706]',
      bg: 'bg-[#fef3c7]',
      label: 'Thư mục',
    };
  }
  if (
    mimeType.includes('spreadsheet') ||
    mimeType.includes('excel') ||
    mimeType === 'text/csv' ||
    /\.(xlsx?|csv)$/i.test(lower)
  ) {
    return {
      icon: FileSpreadsheet,
      color: 'text-[#15803d]',
      bg: 'bg-[#dcfce7]',
      label: 'Bảng tính',
    };
  }
  if (mimeType === 'application/pdf' || mimeType === 'application/vnd.google-apps.document' || lower.endsWith('.pdf')) {
    return {
      icon: FileText,
      color: 'text-[#b91c1c]',
      bg: 'bg-[#fee2e2]',
      label: 'PDF / Tài liệu',
    };
  }
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lower)) {
    return {
      icon: ImageIcon,
      color: 'text-[#0369a1]',
      bg: 'bg-[#e0f2fe]',
      label: 'Hình ảnh',
    };
  }
  if (mimeType === 'application/json' || lower.endsWith('.json')) {
    return {
      icon: DatabaseBackup,
      color: 'text-[#6d28d9]',
      bg: 'bg-[#ede9fe]',
      label: 'Sao lưu JSON',
    };
  }
  return {
    icon: FileText,
    color: 'text-[#4d6154]',
    bg: 'bg-[#eef3f0]',
    label: 'Tệp',
  };
}

function getQuickUploadSpec(
  kind: DriveQuickUploadKind,
  project: Project,
  week: string,
  dailyDate: string
): { fileName: string; mimeType: string; label: string } {
  if (kind === 'daily_excel') {
    return {
      fileName: `BaoCaoNgay_${project.id}_${dailyDate}.xls`,
      mimeType: 'application/vnd.ms-excel',
      label: `Báo cáo ngày ${fmtDateVn(dailyDate)} (.xls)`,
    };
  }
  if (kind === 'weekly_excel') {
    return {
      fileName: `BaoCaoTuan_${project.id}_${week}.xls`,
      mimeType: 'application/vnd.ms-excel',
      label: `Báo cáo tuần ${week} (.xls)`,
    };
  }
  if (kind === 'boq_csv') {
    return {
      fileName: `BOQ_${project.id}_${week}.csv`,
      mimeType: 'text/csv',
      label: `Bảng BOQ tuần ${week} (.csv)`,
    };
  }
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  return {
    fileName: `HaXanhHouse_Backup_${project.id}_${stamp}.json`,
    mimeType: 'application/json',
    label: 'Sao lưu toàn bộ dữ liệu dự án (.json)',
  };
}

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({
  open,
  mode = 'manage',
  initialQuickUpload = null,
  project,
  appState,
  week,
  dailyDate,
  onImportScheduleFile,
  onImportDailyFile,
  onRestoreBackupJson,
  onClose,
  onToast,
}) => {
  const [driveToken, setDriveToken] = useState<string | null>(() => getDriveAccessToken());
  const [authBusy, setAuthBusy] = useState(false);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<DriveFileCategory>(() => {
    if (mode === 'pick_schedule') return 'spreadsheets';
    if (mode === 'pick_daily') return 'all';
    return 'all';
  });
  const [folderStack, setFolderStack] = useState<{ id: string | null; name: string }[]>([
    { id: null, name: 'Drive của tôi' },
  ]);

  const [confirmOp, setConfirmOp] = useState<ConfirmOperation | null>(null);
  const [newFolderPromptOpen, setNewFolderPromptOpen] = useState(false);
  const [newFolderInput, setNewFolderInput] = useState('');

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const currentFolder = folderStack[folderStack.length - 1] || { id: null, name: 'Drive của tôi' };

  useEffect(() => {
    setDriveToken(getDriveAccessToken());
    return subscribeDriveAccessToken((tok) => setDriveToken(tok));
  }, []);

  useEffect(() => {
    if (!open) {
      setConfirmOp(null);
      setNewFolderPromptOpen(false);
      setErrorMsg(null);
      return;
    }
    if (mode === 'pick_schedule') {
      setCategory('all');
    } else if (mode === 'pick_daily') {
      setCategory('all');
    }
  }, [open, mode]);

  const handleAuthError = useCallback((err: unknown) => {
    if (err instanceof DriveAuthError) {
      clearDriveAccessToken();
      setErrorMsg(err.message);
      return true;
    }
    setErrorMsg(err instanceof Error ? err.message : 'Đã xảy ra lỗi khi kết nối Google Drive.');
    return false;
  }, []);

  const loadFiles = useCallback(
    async (tokenOverride?: string) => {
      const tok = tokenOverride || driveToken;
      if (!tok) return;
      setLoadingList(true);
      setErrorMsg(null);
      try {
        const res = await listDriveFiles(tok, {
          query: searchQuery,
          folderId: searchQuery.trim() ? null : currentFolder.id,
          category,
        });
        setFiles(res.files);
      } catch (err) {
        handleAuthError(err);
      } finally {
        setLoadingList(false);
      }
    },
    [driveToken, searchQuery, currentFolder.id, category, handleAuthError]
  );

  useEffect(() => {
    if (open && driveToken) {
      void loadFiles();
    }
  }, [open, driveToken, loadFiles]);

  // If opened with a quick upload request from PrintExportModal, queue its confirmation dialog
  useEffect(() => {
    if (!open || !initialQuickUpload || !driveToken) return;
    const spec = getQuickUploadSpec(initialQuickUpload, project, week, dailyDate);
    setConfirmOp({
      type: 'upload_quick',
      kind: initialQuickUpload,
      fileName: spec.fileName,
      mimeType: spec.mimeType,
      folderLabel: `${DRIVE_ROOT_FOLDER_NAME} / ${project.name}`,
    });
  }, [open, initialQuickUpload, driveToken, project, week, dailyDate]);

  if (!open) return null;

  const handleConnectGoogleDrive = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      const { accessToken } = await signInWithGoogleWorkspace();
      setDriveToken(accessToken);
      onToast('Đã kết nối tài khoản Google Drive thành công.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg(
          'Không thể cấp quyền Google Drive. Vui lòng thử lại và chấp nhận quyền truy cập tệp Google Drive.'
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOpenAppFolder = async () => {
    if (!driveToken) return;
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const { folder: rootFolder } = await findOrCreateDriveFolder(
        driveToken,
        DRIVE_ROOT_FOLDER_NAME
      );
      setFolderStack([
        { id: null, name: 'Drive của tôi' },
        { id: rootFolder.id, name: rootFolder.name },
      ]);
      setSearchQuery('');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setLoadingList(false);
    }
  };

  const handleQueueQuickUpload = (kind: DriveQuickUploadKind) => {
    const spec = getQuickUploadSpec(kind, project, week, dailyDate);
    setConfirmOp({
      type: 'upload_quick',
      kind,
      fileName: spec.fileName,
      mimeType: spec.mimeType,
      folderLabel:
        currentFolder.id !== null
          ? currentFolder.name
          : `${DRIVE_ROOT_FOLDER_NAME} / ${project.name}`,
    });
  };

  const handlePickLocalFileToUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !driveToken) return;
    const file = fileList[0];
    if (uploadInputRef.current) uploadInputRef.current.value = '';
    setErrorMsg(null);
    try {
      const existing = await findExistingFileInFolder(driveToken, file.name, currentFolder.id);
      setConfirmOp({
        type: 'upload_local',
        file,
        folderId: currentFolder.id,
        folderLabel: currentFolder.name,
        existingFile: existing,
      });
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleUseFileForAiOrRestore = async (file: DriveFileItem) => {
    if (!driveToken) return;
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.json') || file.mimeType === 'application/json') {
      setConfirmOp({ type: 'restore_json', file });
      return;
    }

    setBusyAction(true);
    setErrorMsg(null);
    try {
      const downloaded = await downloadDriveFileContent(driveToken, file);
      const isImage = downloaded.mimeType.startsWith('image/');
      const previewDataUrl = isImage
        ? `data:${downloaded.mimeType};base64,${downloaded.base64}`
        : undefined;

      const picked: DrivePickedAttachment = {
        name: downloaded.fileName,
        mimeType: downloaded.mimeType,
        sizeBytes: downloaded.blob.size,
        base64Data: downloaded.base64,
        previewDataUrl,
      };

      if (mode === 'pick_daily') {
        onImportDailyFile?.(picked);
        onClose();
        return;
      }

      if (mode === 'pick_schedule') {
        onImportScheduleFile?.(picked);
        onClose();
        return;
      }

      // In manage mode, route Excel/CSV directly to AI Schedule/BOQ, images/PDF ask or route cleanly
      if (
        /\.(xlsx?|csv)$/i.test(downloaded.fileName) ||
        downloaded.mimeType.includes('spreadsheet') ||
        downloaded.mimeType.includes('excel') ||
        downloaded.mimeType === 'text/csv'
      ) {
        onImportScheduleFile?.(picked);
        onClose();
        onToast(`Đã nạp "${downloaded.fileName}" từ Google Drive vào AI Tiến độ / BOQ.`);
      } else {
        onImportDailyFile?.(picked);
        onClose();
        onToast(`Đã nạp "${downloaded.fileName}" từ Google Drive vào AI Báo cáo ngày.`);
      }
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownloadToDevice = async (file: DriveFileItem) => {
    if (!driveToken) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      const downloaded = await downloadDriveFileContent(driveToken, file);
      const url = URL.createObjectURL(downloaded.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloaded.fileName;
      a.click();
      URL.revokeObjectURL(url);
      onToast(`Đã tải "${downloaded.fileName}" về thiết bị.`);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const executeConfirmedOperation = async () => {
    if (!confirmOp || !driveToken) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      if (confirmOp.type === 'upload_quick') {
        let targetFolderId = currentFolder.id;
        if (!targetFolderId) {
          const { folder: rootFolder } = await findOrCreateDriveFolder(
            driveToken,
            DRIVE_ROOT_FOLDER_NAME
          );
          const { folder: projectFolder } = await findOrCreateDriveFolder(
            driveToken,
            project.name,
            rootFolder.id
          );
          targetFolderId = projectFolder.id;
        }

        let content: Blob | string;
        if (confirmOp.kind === 'daily_excel') {
          content = buildDailyExcelBlob(project, week, dailyDate);
        } else if (confirmOp.kind === 'weekly_excel') {
          content = buildWeeklyExcelBlob(project, week);
        } else if (confirmOp.kind === 'boq_csv') {
          content = buildBoqCsvBlob(project, week);
        } else {
          content = JSON.stringify(appState, null, 2);
        }

        const existing = await findExistingFileInFolder(
          driveToken,
          confirmOp.fileName,
          targetFolderId
        );
        const uploaded = await uploadFileToDrive(driveToken, {
          name: confirmOp.fileName,
          mimeType: confirmOp.mimeType,
          content,
          folderId: targetFolderId,
          overwriteFileId: existing?.id || null,
        });
        onToast(
          existing
            ? `Đã cập nhật tệp "${uploaded.name}" trên Google Drive.`
            : `Đã lưu tệp "${uploaded.name}" lên Google Drive.`
        );
        setConfirmOp(null);
        await loadFiles();
      } else if (confirmOp.type === 'upload_local') {
        const uploaded = await uploadFileToDrive(driveToken, {
          name: confirmOp.file.name,
          mimeType: confirmOp.file.type || 'application/octet-stream',
          content: confirmOp.file,
          folderId: confirmOp.folderId,
          overwriteFileId: confirmOp.existingFile?.id || null,
        });
        onToast(`Đã tải "${uploaded.name}" lên Google Drive.`);
        setConfirmOp(null);
        await loadFiles();
      } else if (confirmOp.type === 'create_folder') {
        const created = await createDriveFolder(
          driveToken,
          confirmOp.folderName,
          confirmOp.parentId
        );
        onToast(`Đã tạo thư mục "${created.name}" trên Google Drive.`);
        setConfirmOp(null);
        setNewFolderPromptOpen(false);
        setNewFolderInput('');
        await loadFiles();
      } else if (confirmOp.type === 'rename') {
        const cleanName = confirmOp.nextName.trim();
        if (!cleanName) return;
        const renamed = await renameDriveFile(driveToken, confirmOp.file.id, cleanName);
        onToast(`Đã đổi tên thành "${renamed.name}".`);
        setConfirmOp(null);
        await loadFiles();
      } else if (confirmOp.type === 'trash') {
        await trashDriveFile(driveToken, confirmOp.file.id);
        onToast(`Đã chuyển "${confirmOp.file.name}" vào thùng rác Google Drive.`);
        setConfirmOp(null);
        await loadFiles();
      } else if (confirmOp.type === 'restore_json') {
        const downloaded = await downloadDriveFileContent(driveToken, confirmOp.file);
        if (!downloaded.textContent) {
          throw new Error('Không thể đọc nội dung JSON từ tệp sao lưu.');
        }
        onRestoreBackupJson?.(downloaded.textContent, confirmOp.file.name);
        setConfirmOp(null);
        onClose();
      }
    } catch (err) {
      handleAuthError(err);
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-3d relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#c4d8ca] sm:hidden" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e5d9] bg-gradient-to-r from-[#eef7ef] to-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#2ca1cc] to-[#095c7d] text-white shadow-sm">
              <HardDrive className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#17211b]">
                {mode === 'pick_schedule'
                  ? 'Chọn file Tiến độ / BOQ từ Google Drive'
                  : mode === 'pick_daily'
                    ? 'Chọn Ảnh / PDF báo cáo từ Google Drive'
                    : 'Google Drive — Lưu trữ & Mở hồ sơ công trình'}
              </h3>
              <p className="text-xs text-[#4d6154]">
                {project.name} · Tuần {week}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Google Drive"
            className="btn-3d-slate flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5">
          {!driveToken ? (
            <div className="rounded-2xl border border-[#cde0d3] bg-[#f4f9f5] p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#095c7d] shadow-xs">
                <HardDrive className="h-6 w-6" />
              </div>
              <h4 className="mt-3 text-base font-extrabold text-[#17211b]">
                Kết nối Google Drive của bạn
              </h4>
              <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#4d6154]">
                Đăng nhập Google để duyệt tệp trên Google Drive, lưu trực tiếp Báo cáo ngày, Báo cáo
                tuần, Bảng BOQ CSV, sao lưu toàn bộ dự án (.json) và mở file Excel/PDF/Ảnh từ Drive
                đưa thẳng vào AI xử lý.
              </p>

              {errorMsg && (
                <div className="mx-auto mt-3 max-w-md rounded-xl border border-[#f5c2c2] bg-[#fdecec] px-3 py-2 text-xs font-medium text-[#a62626]">
                  {errorMsg}
                </div>
              )}

              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleConnectGoogleDrive()}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {authBusy ? 'Đang kết nối Google...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Quick Save Reports & Backup Strip (in manage mode) */}
              {mode === 'manage' && (
                <div className="rounded-2xl border border-[#cfe0d4] bg-[#f4faf5] p-3.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#255d28]">
                      Lưu nhanh hồ sơ dự án lên Google Drive
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleOpenAppFolder()}
                        className="btn-3d-cream inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold"
                      >
                        <Folder className="h-3.5 w-3.5" />
                        <span>Thư mục Hà Xanh House</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewFolderPromptOpen((v) => !v)}
                        className="btn-3d-white inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold"
                      >
                        <FolderPlus className="h-3.5 w-3.5" />
                        <span>Tạo thư mục</span>
                      </button>
                      <label className="btn-3d-teal inline-flex cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Tải tệp từ máy lên Drive</span>
                        <input
                          ref={uploadInputRef}
                          type="file"
                          className="hidden"
                          onChange={(e) => void handlePickLocalFileToUpload(e.target.files)}
                        />
                      </label>
                    </div>
                  </div>

                  {newFolderPromptOpen && (
                    <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-[#cfdcd3] bg-white p-2.5">
                      <input
                        type="text"
                        value={newFolderInput}
                        onChange={(e) => setNewFolderInput(e.target.value)}
                        placeholder="Tên thư mục mới (VD: Ho so nghiem thu Thang 12)..."
                        className="min-w-[200px] flex-1 rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const name = newFolderInput.trim();
                          if (!name) {
                            onToast('Vui lòng nhập tên thư mục.');
                            return;
                          }
                          setConfirmOp({
                            type: 'create_folder',
                            folderName: name,
                            parentId: currentFolder.id,
                            parentLabel: currentFolder.name,
                          });
                        }}
                        className="btn-3d-green cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold"
                      >
                        Tạo thư mục
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewFolderPromptOpen(false)}
                        className="btn-3d-slate cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold"
                      >
                        Hủy
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => handleQueueQuickUpload('daily_excel')}
                      className="btn-3d-cream flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold"
                    >
                      <ClipboardEdit className="h-3.5 w-3.5" />
                      <span>Lưu BC Ngày (.xls)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQueueQuickUpload('weekly_excel')}
                      className="btn-3d-white flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      <span>Lưu BC Tuần (.xls)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQueueQuickUpload('boq_csv')}
                      className="btn-3d-teal flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      <span>Lưu BOQ (.csv)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQueueQuickUpload('json_backup')}
                      className="btn-3d-violet flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold"
                    >
                      <DatabaseBackup className="h-3.5 w-3.5" />
                      <span>Sao lưu Dự án</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Search, Breadcrumbs & Category Filter */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[200px] flex-1">
                    <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#55665c]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void loadFiles();
                      }}
                      placeholder="Tìm file trên Google Drive (tiến độ, BOQ, nhật ký, PDF...)..."
                      className="w-full rounded-xl border border-[#cfdcd3] bg-white py-2 pr-3 pl-9 text-xs outline-none focus:border-[#3b7a3e]"
                    />
                  </div>
                  <select
                    aria-label="Lọc loại tệp Google Drive"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DriveFileCategory)}
                    className="rounded-xl border border-[#cfdcd3] bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                  >
                    <option value="all">Tất cả loại tệp</option>
                    <option value="folders">Chỉ thư mục</option>
                    <option value="spreadsheets">Excel / Google Sheets / CSV</option>
                    <option value="pdfs">PDF / Google Docs</option>
                    <option value="images">Hình ảnh</option>
                    <option value="backups">Bản sao lưu (.json)</option>
                  </select>
                  <button
                    type="button"
                    disabled={loadingList}
                    onClick={() => void loadFiles()}
                    className="btn-3d-teal inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                    <span>Làm mới</span>
                  </button>
                </div>

                {/* Folder Breadcrumbs */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#4d6154]">
                  {folderStack.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFolderStack((prev) => prev.slice(0, -1))}
                      className="btn-3d-slate mr-1 inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-0.5 font-bold"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span>Lùi lại</span>
                    </button>
                  )}
                  {folderStack.map((crumb, idx) => (
                    <React.Fragment key={`${crumb.id || 'root'}_${idx}`}>
                      {idx > 0 && <span className="text-[#94a3b8]">/</span>}
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setFolderStack((prev) => prev.slice(0, idx + 1));
                        }}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 font-bold ${
                          idx === folderStack.length - 1 ? 'btn-3d-white' : 'btn-3d-slate'
                        }`}
                      >
                        {idx === 0 && <Home className="h-3 w-3" />}
                        <span>{crumb.name}</span>
                      </button>
                    </React.Fragment>
                  ))}
                  {searchQuery.trim() && (
                    <span className="ml-2 text-[11px] font-semibold text-[#095c7d]">
                      (Đang tìm toàn bộ Drive theo &quot;{searchQuery.trim()}&quot;)
                    </span>
                  )}
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-start justify-between gap-2 rounded-xl border border-[#f5c2c2] bg-[#fdecec] px-3.5 py-2.5 text-xs font-medium text-[#a62626]">
                  <span>{errorMsg}</span>
                  <button
                    type="button"
                    onClick={() => void handleConnectGoogleDrive()}
                    className="btn-3d-rose shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold"
                  >
                    Đăng nhập lại
                  </button>
                </div>
              )}

              {/* File List */}
              <div className="overflow-hidden rounded-xl border border-[#dfe7e2] bg-white">
                {loadingList ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs font-semibold text-[#4d6154]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#255d28]" />
                    <span>Đang tải danh sách tệp từ Google Drive...</span>
                  </div>
                ) : files.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#55665c]">
                    Không tìm thấy tệp hoặc thư mục phù hợp trên Google Drive.
                  </div>
                ) : (
                  <div className="divide-y divide-[#eaf0ec]">
                    {files.map((file) => {
                      const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                      const visual = getFileVisual(file.mimeType, file.name);
                      const Icon = visual.icon;
                      const lower = file.name.toLowerCase();
                      const isAiSupported =
                        !isFolder &&
                        (/\.(xlsx?|csv|pdf|png|jpe?g|webp|gif)$/i.test(lower) ||
                          file.mimeType.includes('spreadsheet') ||
                          file.mimeType.includes('excel') ||
                          file.mimeType === 'application/vnd.google-apps.document' ||
                          file.mimeType === 'application/pdf' ||
                          file.mimeType.startsWith('image/'));
                      const isBackupJson =
                        !isFolder && (lower.endsWith('.json') || file.mimeType === 'application/json');

                      return (
                        <div
                          key={file.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-[#f8fbf9]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (isFolder) {
                                setSearchQuery('');
                                setFolderStack((prev) => [
                                  ...prev,
                                  { id: file.id, name: file.name },
                                ]);
                              }
                            }}
                            className={`flex min-w-0 flex-1 items-center gap-3 text-left ${
                              isFolder ? 'cursor-pointer' : 'cursor-default'
                            }`}
                          >
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visual.bg} ${visual.color}`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-bold text-[#17211b] sm:text-sm">
                                {file.name}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#55665c]">
                                <span>{visual.label}</span>
                                {!isFolder && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono">{formatDriveBytes(file.size)}</span>
                                  </>
                                )}
                                <span>·</span>
                                <span>{formatDriveDateTime(file.modifiedTime)}</span>
                              </div>
                            </div>
                          </button>

                          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                            {isFolder ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchQuery('');
                                  setFolderStack((prev) => [
                                    ...prev,
                                    { id: file.id, name: file.name },
                                  ]);
                                }}
                                className="btn-3d-cream cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-bold"
                              >
                                Mở thư mục
                              </button>
                            ) : (
                              <>
                                {(mode === 'pick_schedule' || mode === 'pick_daily') &&
                                  isAiSupported && (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => void handleUseFileForAiOrRestore(file)}
                                      className="btn-3d-blue inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                                    >
                                      <Check className="h-3 w-3" />
                                      <span>Chọn tệp này</span>
                                    </button>
                                  )}

                                {mode === 'manage' && isAiSupported && (
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => void handleUseFileForAiOrRestore(file)}
                                    className="btn-3d-blue inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                                  >
                                    <Sparkles className="h-3 w-3" />
                                    <span>
                                      {/\.(xlsx?|csv)$/i.test(lower) ||
                                      file.mimeType.includes('spreadsheet')
                                        ? 'Nhập vào AI BOQ'
                                        : 'Đọc bằng AI'}
                                    </span>
                                  </button>
                                )}

                                {mode === 'manage' && isBackupJson && (
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => void handleUseFileForAiOrRestore(file)}
                                    className="btn-3d-amber inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                                  >
                                    <DatabaseBackup className="h-3 w-3" />
                                    <span>Khôi phục</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => void handleDownloadToDevice(file)}
                                  title="Tải về máy"
                                  className="btn-3d-white cursor-pointer rounded-lg p-1.5"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>

                                {file.webViewLink && (
                                  <a
                                    href={file.webViewLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Mở trên Google Drive"
                                    className="btn-3d-teal inline-flex items-center justify-center rounded-lg p-1.5"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                              </>
                            )}

                            {mode === 'manage' && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() =>
                                    setConfirmOp({ type: 'rename', file, nextName: file.name })
                                  }
                                  title="Đổi tên trên Google Drive"
                                  className="btn-3d-cream cursor-pointer rounded-lg p-1.5"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => setConfirmOp({ type: 'trash', file })}
                                  title="Chuyển vào thùng rác Google Drive"
                                  className="btn-3d-rose cursor-pointer rounded-lg p-1.5"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#d5e5d9] bg-white px-5 py-3 pb-safe">
          <span className="text-[11px] text-[#55665c]">
            {driveToken ? 'Đã kết nối Google Drive' : 'Chưa kết nối Google Drive'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="btn-3d-slate min-h-[40px] cursor-pointer rounded-xl px-5 py-1.5 text-xs font-bold"
          >
            Đóng
          </button>
        </div>

        {/* Mandatory Explicit Confirmation Overlay for Any Mutating / Destructive Operation */}
        {confirmOp && (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            onClick={() => !busyAction && setConfirmOp(null)}
          >
            <div
              className="card-3d w-full max-w-md rounded-2xl p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    confirmOp.type === 'trash' || confirmOp.type === 'restore_json'
                      ? 'bg-[#fdecec] text-[#a62626]'
                      : 'bg-[#eef7ef] text-[#255d28]'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-extrabold text-[#17211b]">
                    {confirmOp.type === 'upload_quick' &&
                      'Xác nhận lưu báo cáo lên Google Drive?'}
                    {confirmOp.type === 'upload_local' &&
                      (confirmOp.existingFile
                        ? 'Xác nhận ghi đè tệp trên Google Drive?'
                        : 'Xác nhận tải tệp lên Google Drive?')}
                    {confirmOp.type === 'create_folder' &&
                      'Xác nhận tạo thư mục trên Google Drive?'}
                    {confirmOp.type === 'rename' &&
                      'Xác nhận đổi tên trên Google Drive?'}
                    {confirmOp.type === 'trash' &&
                      'Xác nhận chuyển tệp vào thùng rác Google Drive?'}
                    {confirmOp.type === 'restore_json' &&
                      'Xác nhận khôi phục dữ liệu từ bản sao lưu Drive?'}
                  </h4>

                  <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4d6154]">
                    {confirmOp.type === 'upload_quick' && (
                      <>
                        <p>
                          Tên tệp: <strong className="text-[#17211b]">{confirmOp.fileName}</strong>
                        </p>
                        <p>
                          Thư mục đích:{' '}
                          <strong className="text-[#255d28]">{confirmOp.folderLabel}</strong>
                        </p>
                        <p>Nếu tệp cùng tên đã tồn tại trong thư mục này, phiên bản mới sẽ cập nhật thay thế tệp đó.</p>
                      </>
                    )}
                    {confirmOp.type === 'upload_local' && (
                      <>
                        <p>
                          Tệp tải lên:{' '}
                          <strong className="text-[#17211b]">{confirmOp.file.name}</strong>
                        </p>
                        <p>
                          Thư mục đích:{' '}
                          <strong className="text-[#255d28]">{confirmOp.folderLabel}</strong>
                        </p>
                        {confirmOp.existingFile && (
                          <p className="font-semibold text-[#b45309]">
                            Tệp cùng tên đã tồn tại — xác nhận sẽ ghi đè nội dung tệp trên Google
                            Drive.
                          </p>
                        )}
                      </>
                    )}
                    {confirmOp.type === 'create_folder' && (
                      <p>
                        Tạo thư mục mới{' '}
                        <strong className="text-[#17211b]">{confirmOp.folderName}</strong> bên trong{' '}
                        <strong>{confirmOp.parentLabel}</strong>.
                      </p>
                    )}
                    {confirmOp.type === 'rename' && (
                      <div className="space-y-2">
                        <p>
                          Tên hiện tại:{' '}
                          <strong className="text-[#17211b]">{confirmOp.file.name}</strong>
                        </p>
                        <input
                          type="text"
                          value={confirmOp.nextName}
                          onChange={(e) =>
                            setConfirmOp({ ...confirmOp, nextName: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-xs font-semibold text-[#17211b] outline-none focus:border-[#3b7a3e]"
                        />
                      </div>
                    )}
                    {confirmOp.type === 'trash' && (
                      <p>
                        Bạn có chắc chắn muốn chuyển{' '}
                        <strong className="text-[#a62626]">{confirmOp.file.name}</strong> vào thùng
                        rác Google Drive không? Bạn vẫn có thể khôi phục trong Thùng rác của Google
                        Drive.
                      </p>
                    )}
                    {confirmOp.type === 'restore_json' && (
                      <p>
                        Hệ thống sẽ khôi phục toàn bộ dự án từ tệp{' '}
                        <strong className="text-[#17211b]">{confirmOp.file.name}</strong>. Một bản
                        dự phòng của trạng thái hiện tại sẽ được tự động lưu trên máy trước khi thay
                        thế.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => setConfirmOp(null)}
                  className="btn-3d-slate cursor-pointer rounded-xl px-4 py-2 text-xs font-bold"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={
                    busyAction ||
                    (confirmOp.type === 'rename' && !confirmOp.nextName.trim())
                  }
                  onClick={() => void executeConfirmedOperation()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                    confirmOp.type === 'trash' ? 'btn-3d-red' : 'btn-3d-green'
                  } disabled:opacity-60`}
                >
                  {busyAction && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {confirmOp.type === 'trash' ? 'Xác nhận xóa' : 'Xác nhận thực hiện'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
