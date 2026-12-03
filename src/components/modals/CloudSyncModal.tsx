import React from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Clock,
  History,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import type { CloudSyncMeta } from '../../utils/cloudSync';

interface CloudSyncModalProps {
  open: boolean;
  user: User | null;
  authLoading: boolean;
  syncing: boolean;
  hasPendingLocalChanges: boolean;
  syncMeta: CloudSyncMeta | null;
  syncError: string | null;
  localSnapshotCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: (forcePushAll?: boolean) => void;
  onToggleAllowTeamJoin: (next: boolean) => void;
  onOpenRestore: () => void;
  onClose: () => void;
}

export function formatSyncDateTime(d: Date | null): string {
  if (!d) return 'Chưa có mốc đồng bộ';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${hh}:${mm}:${ss} · ${dd}/${mo}/${yyyy}`;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  open,
  user,
  authLoading,
  syncing,
  hasPendingLocalChanges,
  syncMeta,
  syncError,
  localSnapshotCount,
  onSignIn,
  onSignOut,
  onSyncNow,
  onToggleAllowTeamJoin,
  onOpenRestore,
  onClose,
}) => {
  if (!open) return null;

  const canManageWorkspace =
    Boolean(user) && (syncMeta?.role === 'admin' || syncMeta?.ownerUid === user?.uid);
  const totalRestorePoints = (syncMeta?.recentSnapshots?.length || 0) + localSnapshotCount;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-[#dfe7e2] bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#cfdcd3] sm:hidden" />

        <div className="flex items-center justify-between border-b border-[#dfe7e2] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-[#255d28]" />
            <h3 className="text-base font-extrabold text-[#17211b]">
              Đồng bộ dữ liệu chung (Hiện trường &amp; Văn phòng)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ đồng bộ"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#55665c] hover:bg-[#eef3f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[78vh] space-y-4 overflow-y-auto px-5 py-4">
          {!user ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#c7decb] bg-[#f4faf5] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#255d28] shadow-xs">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#255d28]">
                      Dùng chung 1 nguồn dữ liệu cho tất cả kỹ sư &amp; văn phòng
                    </div>
                    <p className="text-xs leading-relaxed text-[#4d6154]">
                      Sau khi đăng nhập tài khoản Google, mọi dự án, báo cáo ngày, khối lượng BOQ
                      và hình chụp sẽ lưu trên đám mây chung. Khi bấm <strong>Đồng bộ hóa</strong>,
                      thời gian và dữ liệu mới nhất sẽ cập nhật ngay sang tất cả máy tính và điện
                      thoại khác.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-3 text-xs text-[#55665c]">
                <div className="flex items-center gap-1.5 font-semibold text-[#17211b]">
                  <CloudOff className="h-3.5 w-3.5 text-[#b45309]" />
                  <span>Trạng thái hiện tại: Chỉ lưu cục bộ trên máy này</span>
                </div>
                <p className="mt-1">
                  Dữ liệu bạn đã nhập trên máy này sẽ tự động được gộp vào nguồn chung ngay khi bạn
                  đăng nhập.
                </p>
              </div>

              {syncError && (
                <div className="rounded-xl border border-[#f5c2c2] bg-[#fdecec] px-3 py-2.5 text-xs font-medium text-[#a62626]">
                  {syncError}
                </div>
              )}

              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="btn-3d-green flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                <span>
                  {authLoading
                    ? 'Đang kết nối Google...'
                    : 'Đăng nhập Google để bật Đồng bộ chung'}
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Signed-in account card */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#c7decb] bg-[#f4faf5] p-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-extrabold text-[#17211b]">
                      {user.displayName || user.email}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#b7dec1] bg-white px-2 py-0.5 text-[11px] font-bold text-[#255d28]">
                      <ShieldCheck className="h-3 w-3" />
                      <span>
                        {syncMeta?.role === 'admin' ? 'Quản trị viên' : 'Kỹ sư hiện trường'}
                      </span>
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-[#4d6154]">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#55665c] hover:bg-[#eef3f0]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Đăng xuất</span>
                </button>
              </div>

              {/* Sync status & server timestamp */}
              <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#dfe7e2] bg-[#f9fbfa] p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <div className="flex items-center gap-1 text-[#55665c]">
                    <Clock className="h-3.5 w-3.5 text-[#255d28]" />
                    <span>Mốc thời gian đồng bộ chung</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums text-[#17211b]">
                    {formatSyncDateTime(syncMeta?.lastSyncedAt || null)}
                  </div>
                </div>
                <div>
                  <div className="text-[#55665c]">Cập nhật gần nhất bởi</div>
                  <div className="mt-1 font-semibold text-[#255d28]">
                    {syncMeta?.lastSyncedBy || 'Đang chờ đồng bộ'}
                    {syncMeta && syncMeta.syncCounter > 0 && (
                      <span className="ml-1.5 font-mono text-[11px] text-[#55665c]">
                        (Lần #{syncMeta.syncCounter})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {hasPendingLocalChanges ? (
                <div className="rounded-xl border border-[#f5d08a] bg-[#fffaf0] px-3.5 py-2.5 text-xs font-medium text-[#92400e]">
                  Máy này đang có thay đổi mới chưa đẩy lên nguồn chung — nhấn{' '}
                  <strong>Đồng bộ hóa ngay</strong> để cập nhật lên tất cả các máy khác.
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-[#b7dec1] bg-[#eef8f0] px-3.5 py-2.5 text-xs font-semibold text-[#1f6e33]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Dữ liệu trên máy này đã khớp với hệ thống chung.</span>
                </div>
              )}

              {syncError && (
                <div className="rounded-xl border border-[#f5c2c2] bg-[#fdecec] px-3 py-2.5 text-xs font-medium text-[#a62626]">
                  {syncError}
                </div>
              )}

              {/* Sync actions */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => onSyncNow(false)}
                  className="btn-3d-green flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>
                    {syncing
                      ? 'Đang đồng bộ hóa dữ liệu...'
                      : 'Đồng bộ hóa ngay lên tất cả các máy'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => onSyncNow(true)}
                  className="btn-3d-white flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-[#255d28] disabled:opacity-60"
                >
                  <UploadCloud className="h-4 w-4" />
                  <span>Đẩy lại toàn bộ dữ liệu máy này lên nguồn chung</span>
                </button>
              </div>

              {canManageWorkspace && (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#dfe7e2] bg-white p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={syncMeta?.allowTeamJoin ?? true}
                    onChange={(e) => onToggleAllowTeamJoin(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#2f7d36]"
                  />
                  <div>
                    <div className="font-bold text-[#17211b]">
                      Cho phép kỹ sư &amp; nhân viên văn phòng tự tham gia nhóm chung
                    </div>
                    <div className="mt-0.5 text-[#55665c]">
                      Khi bật, bất kỳ kỹ sư nào mở link và đăng nhập Google đều truy cập và đồng
                      bộ chung bộ dữ liệu này.
                    </div>
                  </div>
                </label>
              )}
            </div>
          )}

          <div className="border-t border-[#dfe7e2] pt-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRestore();
              }}
              className="btn-3d-white flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-4 py-2 text-xs font-bold text-[#255d28]"
            >
              <span className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#b46c0a]" />
                <span>Mở Khôi phục dữ liệu theo mốc thời gian</span>
              </span>
              <span className="font-mono text-[11px] font-bold text-[#55665c] tabular-nums">
                {totalRestorePoints} mốc
              </span>
            </button>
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
