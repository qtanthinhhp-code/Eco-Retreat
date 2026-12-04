import React, { useState } from 'react';
import {
  BookOpen,
  Cloud,
  CloudOff,
  Download,
  FolderPlus,
  HardDrive,
  History,
  Printer,
  RefreshCw,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import type { Project } from '../types';
import { buildWeekOptions, fmtDateVn, weekRange } from '../utils/calculations';
import { formatSyncDateTime } from './modals/CloudSyncModal';

interface HeaderBarProps {
  projects: Project[];
  activeProject: Project;
  week: string;
  showInstallButton: boolean;
  isSignedIn: boolean;
  syncing: boolean;
  hasPendingSync: boolean;
  lastSyncedAt: Date | null;
  lastSyncedBy: string | null;
  onSyncNow: () => void;
  onOpenCloudSync: () => void;
  onOpenRestore: () => void;
  onOpenInstall: () => void;
  onSelectProject: (id: string) => void;
  onSelectWeek: (week: string) => void;
  onOpenNewProject: () => void;
  onOpenPrintExport: () => void;
  onOpenGoogleDrive: () => void;
  onOpenGuide: (section?: 'guide' | 'install') => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  projects,
  activeProject,
  week,
  showInstallButton,
  isSignedIn,
  syncing,
  hasPendingSync,
  lastSyncedAt,
  lastSyncedBy,
  onSyncNow,
  onOpenCloudSync,
  onOpenRestore,
  onOpenInstall,
  onSelectProject,
  onSelectWeek,
  onOpenNewProject,
  onOpenPrintExport,
  onOpenGoogleDrive,
  onOpenGuide,
}) => {
  const weekOptions = buildWeekOptions();
  const [startStr, endStr] = weekRange(week);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  return (
    <>
      <header className="header-3d sticky top-0 z-30 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-3 py-2 md:flex-wrap md:gap-3 md:px-4 md:py-3">
          {/* Brand Zone with Raised 3D Logo Medallion */}
          <div className="flex min-w-0 items-center gap-2.5 md:gap-3">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#b9d3c0] bg-white p-0.5 shadow-[0_4px_10px_-2px_rgba(40,100,41,0.24),inset_0_1px_0_#ffffff] md:h-11 md:w-11">
              <img
                src="/apple-touch-icon.png"
                alt="Hà Xanh House"
                className="h-full w-full rounded-lg object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight text-[#255d28] md:text-base">
                CÔNG TY TNHH HÀ XANH HOUSE
              </h1>
              <p className="truncate text-[11px] font-medium text-[#4d6154] md:text-xs">
                {activeProject.name} · Tuần {week} ({fmtDateVn(startStr)} → {fmtDateVn(endStr)})
              </p>
            </div>
          </div>

          {/* Mobile Compact Actions (Sync, Print PDF/WiFi, Project Menu) */}
          <div className="no-print flex shrink-0 items-center gap-1.5 md:hidden">
            <button
              type="button"
              disabled={syncing}
              onClick={isSignedIn ? onSyncNow : onOpenCloudSync}
              className={`${
                hasPendingSync || !isSignedIn ? 'btn-3d-amber' : 'btn-3d-blue'
              } inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold disabled:opacity-60`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Đang lưu' : 'Đồng bộ'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenPrintExport}
              className="btn-3d-green inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>In</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              aria-label="Chọn dự án, tuần & lịch sử"
              className="btn-3d-slate inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Dự án</span>
            </button>
          </div>

          {/* Desktop / Tablet 3D Toolbar (De-duplicated: Tabs live in TabNav) */}
          <div className="no-print hidden flex-wrap items-center gap-2 md:flex">
            <select
              aria-label="Chọn công trình / dự án"
              title="Chọn công trình / dự án"
              value={activeProject.id}
              onChange={(e) => onSelectProject(e.target.value)}
              className="h-9 max-w-[230px] rounded-lg border border-[#bdd2c3] bg-white px-2.5 text-sm font-semibold text-[#17211b] shadow-2xs outline-none focus:border-[#3c8635]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenNewProject}
              className="btn-3d-white inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-bold"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Tạo mới</span>
            </button>

            <select
              aria-label="Chọn tuần báo cáo"
              title="Chọn tuần báo cáo"
              value={week}
              onChange={(e) => onSelectWeek(e.target.value)}
              className="h-9 rounded-lg border border-[#bdd2c3] bg-white px-2.5 font-mono text-xs font-semibold text-[#17211b] shadow-2xs outline-none focus:border-[#3c8635]"
            >
              {weekOptions.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={syncing}
              onClick={isSignedIn ? onSyncNow : onOpenCloudSync}
              className={`${
                hasPendingSync || !isSignedIn ? 'btn-3d-amber' : 'btn-3d-blue'
              } inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-bold disabled:opacity-60`}
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ hóa'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrintExport}
              className="btn-3d-green inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-bold"
            >
              <Printer className="h-4 w-4" />
              <span>In PDF / WiFi · Excel</span>
            </button>

            <button
              type="button"
              onClick={onOpenGoogleDrive}
              className="btn-3d-teal inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-bold"
            >
              <HardDrive className="h-4 w-4" />
              <span>Google Drive</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenGuide('guide')}
              className="btn-3d-cream inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-bold"
            >
              <BookOpen className="h-4 w-4" />
              <span>Hướng dẫn</span>
            </button>

            {showInstallButton && (
              <button
                type="button"
                onClick={onOpenInstall}
                className="btn-3d-violet inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-bold"
              >
                <Download className="h-4 w-4" />
                <span>Cài App</span>
              </button>
            )}
          </div>
        </div>

        {/* Shared Cloud Sync Timestamp Strip */}
        <div className="no-print border-t border-[#dfe8e1] bg-[#f6faf7]">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] md:px-4 md:text-xs">
            <div className="flex min-w-0 items-center gap-1.5 text-[#37513f]">
              {isSignedIn ? (
                <Cloud className="h-3.5 w-3.5 shrink-0 text-[#255d28]" />
              ) : (
                <CloudOff className="h-3.5 w-3.5 shrink-0 text-[#b45309]" />
              )}
              {isSignedIn ? (
                <span className="truncate">
                  Dữ liệu chung · Đồng bộ:{' '}
                  <strong className="font-mono tabular-nums text-[#17211b]">
                    {formatSyncDateTime(lastSyncedAt)}
                  </strong>
                  {lastSyncedBy && (
                    <span className="hidden sm:inline"> · Bởi {lastSyncedBy}</span>
                  )}
                  {hasPendingSync && (
                    <span className="ml-1.5 font-semibold text-[#b45309]">
                      (Có thay đổi mới chưa đẩy)
                    </span>
                  )}
                </span>
              ) : (
                <span className="truncate text-[#92400e]">
                  Đang lưu cục bộ trên máy này · Đăng nhập Google để dùng chung dữ liệu toàn nhóm
                </span>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenGoogleDrive}
                className="btn-3d-teal inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-0.5 font-bold"
              >
                <HardDrive className="h-3 w-3" />
                <span>Google Drive</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenGuide('guide')}
                className="btn-3d-white inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-0.5 font-bold"
              >
                <BookOpen className="h-3 w-3" />
                <span>Hướng dẫn &amp; Cài đặt</span>
              </button>
              <button
                type="button"
                onClick={onOpenRestore}
                className="btn-3d-cream inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-0.5 font-bold"
              >
                <History className="h-3 w-3" />
                <span>Khôi phục theo giờ</span>
              </button>
              <button
                type="button"
                onClick={onOpenCloudSync}
                className="btn-3d-violet inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-0.5 font-bold"
              >
                <Users className="h-3 w-3" />
                <span>{isSignedIn ? 'Tài khoản & Nhóm' : 'Đăng nhập đồng bộ'}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Project, Week & Cloud Account Sheet */}
      {mobileSheetOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-[#c6dccb] bg-white px-4 pb-6 pt-3 shadow-2xl pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#c4d8ca]" />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#255d28]">
                Chọn công trình &amp; Đồng bộ
              </h3>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="btn-3d-slate flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Công trình đang thi công
                </label>
                <select
                  value={activeProject.id}
                  onChange={(e) => {
                    onSelectProject(e.target.value);
                    setMobileSheetOpen(false);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#bdd2c3] bg-white px-3 text-base font-medium text-[#17211b] outline-none focus:border-[#3c8635]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Tuần báo cáo
                </label>
                <select
                  value={week}
                  onChange={(e) => {
                    onSelectWeek(e.target.value);
                    setMobileSheetOpen(false);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#bdd2c3] bg-white px-3 font-mono text-base font-medium text-[#17211b] outline-none focus:border-[#3c8635]"
                >
                  {weekOptions.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    onOpenCloudSync();
                  }}
                  className="btn-3d-blue col-span-2 flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold"
                >
                  <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>
                    {isSignedIn
                      ? 'Đồng bộ hóa & Tài khoản nhóm'
                      : 'Đăng nhập Google để đồng bộ chung'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    onOpenNewProject();
                  }}
                  className="btn-3d-white flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
                >
                  <FolderPlus className="h-4 w-4" />
                  <span>Tạo mới dự án</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    onOpenRestore();
                  }}
                  className="btn-3d-cream flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
                >
                  <History className="h-4 w-4" />
                  <span>Khôi phục theo giờ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    onOpenGoogleDrive();
                  }}
                  className="btn-3d-teal col-span-2 flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
                >
                  <HardDrive className="h-4 w-4" />
                  <span>Google Drive — Lưu &amp; Mở hồ sơ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileSheetOpen(false);
                    onOpenGuide('guide');
                  }}
                  className="btn-3d-violet col-span-2 flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Hướng dẫn sử dụng &amp; Cài đặt mọi thiết bị</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
