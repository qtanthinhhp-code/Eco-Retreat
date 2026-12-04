import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  ClipboardEdit,
  ClipboardList,
  CheckSquare,
  Camera,
  ShieldCheck,
  LayoutGrid,
  Download,
  HardDrive,
  History,
  Printer,
  X,
} from 'lucide-react';
import type { TabId } from '../types';

interface TabNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  showInstallOption?: boolean;
  onOpenInstall?: () => void;
  onOpenPrintExport?: () => void;
  onOpenGoogleDrive?: () => void;
  onOpenRestore?: () => void;
  onOpenGuide?: (section?: 'guide' | 'install') => void;
  counts: {
    dailyEntries: number;
    weeklyDays: number;
    boqActive: number;
    qa: number;
    photosFilled: number;
    proposals: number;
  };
}

const TAB_ITEMS: {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  countKey?: keyof TabNavProps['counts'];
}[] = [
  { id: 't1', label: '1. Tổng quan', shortLabel: 'Tổng quan', icon: Building2 },
  {
    id: 'daily',
    label: '2. Báo cáo ngày',
    shortLabel: 'Ngày',
    icon: ClipboardEdit,
    countKey: 'dailyEntries',
  },
  {
    id: 'weekly',
    label: '3. Báo cáo tuần',
    shortLabel: 'Tuần',
    icon: BarChart3,
    countKey: 'weeklyDays',
  },
  {
    id: 't4',
    label: '4. Khối lượng & Quy đổi BOQ',
    shortLabel: 'BOQ',
    icon: ClipboardList,
    countKey: 'boqActive',
  },
  {
    id: 't5',
    label: '5. Nghiệm thu & Hồ sơ',
    shortLabel: 'Nghiệm thu',
    icon: CheckSquare,
    countKey: 'qa',
  },
  {
    id: 't6',
    label: '6. Hình ảnh',
    shortLabel: 'Ảnh tuần',
    icon: Camera,
    countKey: 'photosFilled',
  },
  {
    id: 't7',
    label: '7. An toàn & Đề xuất',
    shortLabel: 'An toàn',
    icon: ShieldCheck,
    countKey: 'proposals',
  },
];

const PRIMARY_MOBILE_TABS: TabId[] = ['t1', 'daily', 'weekly', 't4'];
const MORE_MOBILE_TABS: TabId[] = ['t5', 't6', 't7'];

export const TabNav: React.FC<TabNavProps> = ({
  activeTab,
  onSelectTab,
  showInstallOption,
  onOpenInstall,
  onOpenPrintExport,
  onOpenGoogleDrive,
  onOpenRestore,
  onOpenGuide,
  counts,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = MORE_MOBILE_TABS.includes(activeTab);

  return (
    <>
      {/* Desktop / Tablet 3D Raised Tabs */}
      <nav
        aria-label="Các mục báo cáo"
        className="no-print mb-4 hidden gap-2 overflow-x-auto pb-2 md:flex"
      >
        {TAB_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const count = item.countKey ? counts[item.countKey] : undefined;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold ${
                active ? 'btn-3d-amber' : 'btn-3d-white text-[#17211b]'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-[#182118]' : 'text-[#2d7631]'}`} />
              <span>{item.label}</span>
              {typeof count === 'number' && (
                <span
                  className={`tabular-nums text-xs font-extrabold ${
                    active ? 'text-[#182118]/80' : 'text-[#4d6154]'
                  }`}
                >
                  ({count})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Mobile Bottom Thumb-Zone Navigation Bar with 3D lift */}
      <nav
        aria-label="Điều hướng điện thoại"
        className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-[#c6dccb] bg-white/95 shadow-[0_-8px_22px_-6px_rgba(34,83,37,0.16)] backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {PRIMARY_MOBILE_TABS.map((id) => {
            const item = TAB_ITEMS.find((t) => t.id === id)!;
            const Icon = item.icon;
            const active = activeTab === item.id;
            const count = item.countKey ? counts[item.countKey] : undefined;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectTab(item.id);
                }}
                className={`relative flex h-full min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 transition ${
                  active ? 'text-[#255d28]' : 'text-[#55665c]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-1 w-9 rounded-b-full bg-gradient-to-r from-[#75b743] to-[#2f7d36] shadow-2xs" />
                )}
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
                <span className="max-w-full truncate text-[10px] font-bold tracking-tight">
                  {item.shortLabel}
                  {typeof count === 'number' && count > 0 ? ` (${count})` : ''}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`relative flex h-full min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 transition ${
              isMoreActive || moreOpen ? 'text-[#255d28]' : 'text-[#55665c]'
            }`}
          >
            {isMoreActive && (
              <span className="absolute top-0 h-1 w-9 rounded-b-full bg-gradient-to-r from-[#75b743] to-[#2f7d36]" />
            )}
            <LayoutGrid className="h-5 w-5" />
            <span className="text-[10px] font-bold tracking-tight">Mục khác</span>
          </button>
        </div>
      </nav>

      {/* Mobile Secondary Sections Bottom Sheet */}
      {moreOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-[#c6dccb] bg-white px-4 pb-6 pt-3 shadow-2xl pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#c4d8ca]" />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#255d28]">Các mục báo cáo khác</h3>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="btn-3d-slate flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {MORE_MOBILE_TABS.map((id) => {
                const item = TAB_ITEMS.find((t) => t.id === id)!;
                const Icon = item.icon;
                const active = activeTab === item.id;
                const count = item.countKey ? counts[item.countKey] : undefined;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex min-h-[48px] w-full cursor-pointer items-center justify-between rounded-xl px-4 py-2.5 text-left text-sm font-bold ${
                      active ? 'btn-3d-amber' : 'btn-3d-white text-[#17211b]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-[#286429]" />
                      <span>{item.label}</span>
                    </span>
                    {typeof count === 'number' && (
                      <span className="font-mono text-xs font-bold text-[#55665c]">({count})</span>
                    )}
                  </button>
                );
              })}

              {onOpenPrintExport && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenPrintExport();
                  }}
                  className="btn-3d-green mt-1 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  <Printer className="h-4 w-4" />
                  <span>In PDF / Máy in WiFi · Xuất Excel</span>
                </button>
              )}

              {onOpenGoogleDrive && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenGoogleDrive();
                  }}
                  className="btn-3d-teal flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  <HardDrive className="h-4 w-4" />
                  <span>Google Drive — Lưu &amp; Mở hồ sơ</span>
                </button>
              )}

              {onOpenRestore && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenRestore();
                  }}
                  className="btn-3d-cream flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  <History className="h-4 w-4" />
                  <span>Khôi phục dữ liệu theo mốc thời gian</span>
                </button>
              )}

              {onOpenGuide && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenGuide('guide');
                  }}
                  className="btn-3d-white flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Hướng dẫn sử dụng &amp; Cài đặt mọi thiết bị</span>
                </button>
              )}

              {showInstallOption && onOpenInstall && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenInstall();
                  }}
                  className="btn-3d-violet flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  <Download className="h-4 w-4" />
                  <span>Cài App lên thiết bị này</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
