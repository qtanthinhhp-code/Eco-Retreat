import React, { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Download,
  History,
  Laptop,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { LocalRestoreSnapshot, RestoreSnapshotMeta } from '../../types';
import { findSnapshotBeforeTimestamp, formatSnapshotTime } from '../../utils/restoreSnapshots';

interface RestoreModalProps {
  open: boolean;
  isSignedIn: boolean;
  restoring: boolean;
  cloudSnapshots: RestoreSnapshotMeta[];
  localSnapshots: LocalRestoreSnapshot[];
  onCreateCheckpoint: (reason: string) => Promise<void>;
  onRestoreSnapshot: (
    snapshot: RestoreSnapshotMeta,
    syncToCloudAfter: boolean
  ) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onClose: () => void;
}

export const RestoreModal: React.FC<RestoreModalProps> = ({
  open,
  isSignedIn,
  restoring,
  cloudSnapshots,
  localSnapshots,
  onCreateCheckpoint,
  onRestoreSnapshot,
  onExportJson,
  onImportJson,
  onClose,
}) => {
  const [sourceFilter, setSourceFilter] = useState<'all' | 'cloud' | 'local'>('all');
  const [targetDate, setTargetDate] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [targetTime, setTargetTime] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [syncCloudOnRestore, setSyncCloudOnRestore] = useState<boolean>(true);
  const [checkpointNote, setCheckpointNote] = useState<string>('');
  const [savingCheckpoint, setSavingCheckpoint] = useState<boolean>(false);
  const [confirmRestore, setConfirmRestore] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allSnapshots = useMemo(() => {
    const combined: RestoreSnapshotMeta[] = [...cloudSnapshots, ...localSnapshots];
    return combined.sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
  }, [cloudSnapshots, localSnapshots]);

  const visibleSnapshots = useMemo(() => {
    if (sourceFilter === 'all') return allSnapshots;
    return allSnapshots.filter((s) => s.source === sourceFilter);
  }, [allSnapshots, sourceFilter]);

  const selectedSnapshot = useMemo(
    () =>
      visibleSnapshots.find((s) => s.id === selectedId) ||
      allSnapshots.find((s) => s.id === selectedId) ||
      visibleSnapshots[0] ||
      null,
    [visibleSnapshots, allSnapshots, selectedId]
  );

  if (!open) return null;

  const handleFindBeforeTime = () => {
    if (!targetDate) return;
    const timeStr = targetTime || '23:59';
    const targetMs = Date.parse(`${targetDate}T${timeStr}:59`);
    if (!Number.isFinite(targetMs)) return;
    const match = findSnapshotBeforeTimestamp(visibleSnapshots, targetMs);
    if (match) {
      setSelectedId(match.id);
      setConfirmRestore(false);
    }
  };

  const handleSaveCheckpoint = async () => {
    setSavingCheckpoint(true);
    try {
      await onCreateCheckpoint(
        checkpointNote.trim() || 'Mốc lưu thủ công trước khi chỉnh sửa'
      );
      setCheckpointNote('');
    } finally {
      setSavingCheckpoint(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#dfe7e2] bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#cfdcd3] sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#dfe7e2] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-[#255d28]" />
            <div>
              <h3 className="text-base font-extrabold text-[#17211b]">
                Khôi phục dữ liệu theo mốc thời gian
              </h3>
              <p className="text-xs text-[#55665c]">
                Quay lại trạng thái trước khi nhập liệu hoặc đồng bộ dữ liệu sai
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ khôi phục"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#55665c] hover:bg-[#eef3f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Time Picker Lookup */}
          <div className="rounded-xl border border-[#d5e5d9] bg-[#f7fbf8] p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#255d28]">
              <CalendarClock className="h-4 w-4" />
              <span>Tìm mốc dữ liệu ngay trước thời điểm nhập / đồng bộ sai</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Ngày cần quay về trước đó"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[#cfdcd3] bg-white px-2.5 font-mono text-xs outline-none focus:border-[#3b7a3e]"
              />
              <input
                type="time"
                aria-label="Giờ cần quay về trước đó"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[#cfdcd3] bg-white px-2.5 font-mono text-xs outline-none focus:border-[#3b7a3e]"
              />
              <button
                type="button"
                onClick={handleFindBeforeTime}
                className="btn-3d-amber min-h-[38px] cursor-pointer rounded-lg px-3.5 text-xs font-bold"
              >
                Chọn mốc trước giờ này
              </button>
            </div>
          </div>

          {/* Save manual checkpoint */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={checkpointNote}
              onChange={(e) => setCheckpointNote(e.target.value)}
              placeholder="Ghi chú mốc lưu mới (VD: Trước khi chỉnh sửa BOQ tuần)..."
              className="min-h-[38px] min-w-[200px] flex-1 rounded-lg border border-[#cfdcd3] bg-white px-3 text-xs outline-none focus:border-[#3b7a3e]"
            />
            <button
              type="button"
              disabled={savingCheckpoint}
              onClick={() => void handleSaveCheckpoint()}
              className="btn-3d-white inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-[#255d28] disabled:opacity-50"
            >
              <BookmarkPlus className="h-4 w-4" />
              <span>{savingCheckpoint ? 'Đang tạo mốc...' : 'Tạo mốc sao lưu ngay'}</span>
            </button>
          </div>

          {/* Source Filter Tabs */}
          <div className="flex items-center justify-between gap-2 border-b border-[#dfe7e2] pb-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#f0f5f2] p-1">
              {[
                { id: 'all' as const, label: `Tất cả (${allSnapshots.length})` },
                { id: 'cloud' as const, label: `Đám mây chung (${cloudSnapshots.length})` },
                { id: 'local' as const, label: `Trên máy này (${localSnapshots.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSourceFilter(tab.id);
                    setConfirmRestore(false);
                  }}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    sourceFilter === tab.id
                      ? 'bg-white text-[#255d28] shadow-2xs'
                      : 'text-[#55665c] hover:text-[#17211b]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Snapshot List */}
          {visibleSnapshots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cfdcd3] bg-[#f9fbfa] p-6 text-center text-xs text-[#55665c]">
              Chưa có mốc thời gian nào được ghi nhận. Hệ thống sẽ tự động tạo mốc mỗi khi bấm Đồng bộ
              hóa hoặc khi bạn bấm &quot;Tạo mốc sao lưu ngay&quot;.
            </div>
          ) : (
            <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
              {visibleSnapshots.map((snap) => {
                const isSelected = selectedSnapshot?.id === snap.id;
                return (
                  <button
                    key={snap.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(snap.id);
                      setConfirmRestore(false);
                    }}
                    className={`w-full cursor-pointer rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-[#2f7d36] bg-[#f0f9f2] shadow-xs'
                        : 'border-[#dfe7e2] bg-white hover:bg-[#f9fbfa]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {snap.source === 'cloud' ? (
                          <Cloud className="h-4 w-4 shrink-0 text-[#075985]" />
                        ) : (
                          <Laptop className="h-4 w-4 shrink-0 text-[#55665c]" />
                        )}
                        <span className="font-mono text-xs font-extrabold tabular-nums text-[#17211b]">
                          {formatSnapshotTime(snap.createdAtIso)}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-[#55665c]">
                        {snap.source === 'cloud' ? 'Đám mây chung' : 'Trên máy này'}
                        {snap.syncCounter > 0 ? ` · Đồng bộ #${snap.syncCounter}` : ''}
                      </span>
                    </div>

                    <div className="mt-1 text-xs font-semibold text-[#255d28]">{snap.reason}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#55665c]">
                      <span>Bởi {snap.createdBy}</span>
                      <span aria-hidden="true">·</span>
                      <span>{snap.projectCount} dự án</span>
                      {snap.activeProjectName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{snap.activeProjectName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">Tuần {snap.week}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Snapshot Action Box */}
          {selectedSnapshot && (
            <div className="space-y-2.5 rounded-xl border border-[#c7decb] bg-[#f4faf5] p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-[#17211b]">
                  Mốc đang chọn:{' '}
                  <span className="font-mono text-[#255d28]">
                    {formatSnapshotTime(selectedSnapshot.createdAtIso)}
                  </span>
                </div>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2f7d36]" />
              </div>

              {isSignedIn && (
                <label className="flex cursor-pointer items-start gap-2 text-xs text-[#37513f]">
                  <input
                    type="checkbox"
                    checked={syncCloudOnRestore}
                    onChange={(e) => setSyncCloudOnRestore(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#2f7d36]"
                  />
                  <span>
                    Đồng thời đẩy bản khôi phục này lên đám mây chung để các máy khác cùng quay về
                    đúng mốc thời gian này (hệ thống tự lưu dự phòng trạng thái hiện tại trước khi
                    khôi phục).
                  </span>
                </label>
              )}

              {!confirmRestore ? (
                <button
                  type="button"
                  disabled={restoring}
                  onClick={() => setConfirmRestore(true)}
                  className="btn-3d-green flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>
                    {restoring
                      ? 'Đang tải và khôi phục dữ liệu...'
                      : 'Khôi phục dữ liệu về mốc thời gian này'}
                  </span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#f5d08a] bg-[#fff8e8] p-2.5">
                  <span className="font-semibold text-[#92400e]">
                    Xác nhận quay về mốc {formatSnapshotTime(selectedSnapshot.createdAtIso)}?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => {
                        setConfirmRestore(false);
                        void onRestoreSnapshot(
                          selectedSnapshot,
                          isSignedIn && syncCloudOnRestore
                        );
                      }}
                      className="cursor-pointer rounded-lg bg-[#d97706] px-3 py-1.5 font-bold text-white hover:bg-[#b45309] disabled:opacity-50"
                    >
                      Xác nhận khôi phục
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRestore(false)}
                      className="cursor-pointer rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 font-semibold text-[#17211b]"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Secondary JSON File Archive */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe7e2] pt-3 text-xs">
            <span className="font-medium text-[#55665c]">Lưu trữ ngoại tuyến (.json):</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 font-semibold text-[#17211b] hover:bg-[#eef3f0]"
              >
                <Download className="h-3.5 w-3.5 text-[#28572b]" />
                <span>Tải file sao lưu (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 font-semibold text-[#17211b] hover:bg-[#eef3f0]"
              >
                <Upload className="h-3.5 w-3.5 text-[#28572b]" />
                <span>Nạp từ file (.json)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportJson(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-[#dfe7e2] bg-white px-5 py-3 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] w-full cursor-pointer rounded-xl border border-[#cfdcd3] bg-[#f9fbfa] py-2 text-sm font-semibold text-[#17211b] hover:bg-[#eef3f0]"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
