import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  History,
  Pencil,
  RotateCcw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { Project, ProjectMeta } from '../../types';
import {
  aggregate,
  computeBoqVariationStats,
  fmtDateVn,
  fmtNum,
  fmtVnd,
  getCat,
  getProjectSchedule,
  getWeekBundle,
  weekRange,
} from '../../utils/calculations';
import { aggregateWeeklyFromDaily } from '../../utils/dailyConversions';

interface OverviewTabProps {
  project: Project;
  week: string;
  canDeleteProject: boolean;
  onOpenScheduleModal: () => void;
  onOpenVariationModal: () => void;
  onOpenRestore: () => void;
  onUpdateProjectMeta: (patch: {
    name: string;
    scope: string;
    meta: ProjectMeta;
  }) => void;
  onDuplicateProject: () => void;
  onDeleteProject: () => void;
  onResetDefaults: () => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  project,
  week,
  canDeleteProject,
  onOpenScheduleModal,
  onOpenVariationModal,
  onOpenRestore,
  onUpdateProjectMeta,
  onDuplicateProject,
  onDeleteProject,
  onResetDefaults,
}) => {
  const cat = getCat(project);
  const ag = aggregate(project, week);
  const bundle = getWeekBundle(project, week);
  const schedule = getProjectSchedule(project);
  const varStats = computeBoqVariationStats(cat.boq);
  const [startStr, endStr] = weekRange(week);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(project.name);
  const [scope, setScope] = useState(project.scope);
  const [meta, setMeta] = useState<ProjectMeta>(cat.meta);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setName(project.name);
    setScope(project.scope);
    setMeta(getCat(project).meta);
    setEditing(false);
    setConfirmDelete(false);
  }, [project]);

  const dailySummary = aggregateWeeklyFromDaily(project, week);
  const totalPlanned = dailySummary.totalPlanned;
  const totalActual = dailySummary.totalActual;
  const activeBoqCount = cat.boq.filter((l) => (ag.wk[String(l.r)] || 0) > 0).length;
  const qaPassedCount = bundle.qa.filter((q) => q[1] === 'Đạt').length;
  const filledPhotosCount = bundle.photoData.filter(Boolean).length;

  const validBoq = cat.boq.filter((l) => (l.hd || 0) + (Number(l.varQty) || 0) > 0);
  const computedProgressPct =
    validBoq.length > 0
      ? validBoq.reduce((sum, l) => {
          const adjHd = Math.max(0.0001, (l.hd || 0) + (Number(l.varQty) || 0));
          const cum = (l.prev || 0) + (l.cur || 0) + (ag.cum[String(l.r)] || 0);
          return sum + Math.min(100, (cum / adjHd) * 100);
        }, 0) / validBoq.length
      : 0;
  const displayProgressPct =
    schedule.actualProgressPct !== null && schedule.actualProgressPct !== undefined
      ? schedule.actualProgressPct
      : computedProgressPct;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProjectMeta({
      name: name.trim() || project.name,
      scope: scope.trim() || project.scope,
      meta,
    });
    setEditing(false);
  };

  return (
    <div className="space-y-4">
      {/* KPI summary strip with crisp 3D depth */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#499239] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Nhân công tuần (TT/KH)</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#255d28]">
            {fmtNum(totalActual, 0)} / {fmtNum(totalPlanned, 0)}
          </div>
        </div>
        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#e49f24] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Báo cáo ngày / Nhiên liệu DO</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#17211b]">
            {dailySummary.savedDayCount}/7 ngày
            {dailySummary.fuelTotals.doUsed > 0 && (
              <span className="ml-1.5 text-xs font-bold text-[#b45309]">
                · {fmtNum(dailySummary.fuelTotals.doUsed, 0)}L
              </span>
            )}
          </div>
        </div>
        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#6db043] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Đầu mục BOQ có KL</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#255d28]">
            {activeBoqCount} / {cat.boq.length}
          </div>
        </div>
        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#117ba4] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Nghiệm thu đạt</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#15803d]">
            {qaPassedCount} / {bundle.qa.length}
          </div>
        </div>
        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#e49f24] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Hình ảnh hiện trường</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#17211b]">
            {filledPhotosCount} / {bundle.photos.length}
          </div>
        </div>
        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#286429] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">An toàn lao động</div>
          <div className="mt-1">
            <span
              className={`inline-block rounded-lg border px-2.5 py-0.5 text-xs font-bold ${
                bundle.safety.rating === 'Đạt'
                  ? 'border-[#b7dec1] bg-[#e7f5ea] text-[#1f6e33]'
                  : bundle.safety.rating === 'Cảnh báo'
                    ? 'border-[#f4d186] bg-[#fef3c7] text-[#92400e]'
                    : 'border-[#f5c2c2] bg-[#fdecec] text-[#a62626]'
              }`}
            >
              {bundle.safety.rating}
            </span>
          </div>
        </div>
      </div>

      {/* Contract Schedule / Extension & BOQ Variation Summary Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card-3d rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] pb-2.5">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#b46c0a]" />
              <h3 className="text-sm font-extrabold text-[#255d28]">
                Tiến độ thi công &amp; Gia hạn hợp đồng
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenScheduleModal}
              className="btn-3d-amber no-print inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>Cập nhật tiến độ / Gia hạn</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            <div className="rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-2.5">
              <div className="text-[#55665c]">Khởi công</div>
              <div className="mt-0.5 font-mono font-bold text-[#17211b]">
                {fmtDateVn(schedule.startDate) || '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-2.5">
              <div className="text-[#55665c]">Hoàn thành HĐ</div>
              <div className="mt-0.5 font-mono font-bold text-[#17211b]">
                {fmtDateVn(schedule.contractEndDate) || '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[#f5d08a] bg-[#fffaf0] p-2.5">
              <div className="text-[#92400e]">Hạn sau gia hạn</div>
              <div className="mt-0.5 font-mono font-bold text-[#92400e]">
                {fmtDateVn(schedule.extendedEndDate) || fmtDateVn(schedule.contractEndDate) || '—'}
              </div>
              {schedule.extensionDays > 0 && (
                <div className="font-mono text-[10px] font-bold text-[#b45309]">
                  +{schedule.extensionDays} ngày
                </div>
              )}
            </div>
            <div className="rounded-xl border border-[#c7decb] bg-[#f0f7f1] p-2.5">
              <div className="text-[#28572b]">Tiến độ hiện tại</div>
              <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#255d28]">
                {fmtNum(displayProgressPct, 1)}%
              </div>
              <div className="text-[10px] font-bold text-[#28572b]">{schedule.status}</div>
            </div>
          </div>

          <div className="mt-3">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e4eee6]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#75b743] to-[#2f7d36]"
                style={{ width: `${Math.min(100, Math.max(0, displayProgressPct))}%` }}
              />
            </div>
            {schedule.updateNote && (
              <p className="mt-2 text-xs text-[#4d6154]">{schedule.updateNote}</p>
            )}
          </div>
        </div>

        <div className="card-3d rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] pb-2.5">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#075985]" />
              <h3 className="text-sm font-extrabold text-[#255d28]">
                Giá trị &amp; Khối lượng phát sinh so với BOQ HĐ
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenVariationModal}
              className="btn-3d-green no-print inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Cập nhật phát sinh BOQ</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
            <div className="rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-2.5">
              <div className="text-[#55665c]">GT BOQ có đơn giá</div>
              <div className="mt-0.5 font-mono font-bold tabular-nums text-[#17211b]">
                {fmtVnd(varStats.contractTotal)}
              </div>
            </div>
            <div
              className={`rounded-xl border p-2.5 ${
                varStats.variationTotal > 0
                  ? 'border-[#f5d08a] bg-[#fffaf0]'
                  : varStats.variationTotal < 0
                    ? 'border-[#b7dec1] bg-[#eef8f0]'
                    : 'border-[#dfe7e2] bg-[#f9fbfa]'
              }`}
            >
              <div className="text-[#55665c]">Giá trị phát sinh ròng</div>
              <div
                className={`mt-0.5 font-mono font-extrabold tabular-nums ${
                  varStats.variationTotal > 0
                    ? 'text-[#b45309]'
                    : varStats.variationTotal < 0
                      ? 'text-[#15803d]'
                      : 'text-[#17211b]'
                }`}
              >
                {varStats.variationTotal > 0 ? '+' : ''}
                {fmtVnd(varStats.variationTotal)}
              </div>
            </div>
            <div className="col-span-2 rounded-xl border border-[#c7decb] bg-[#f0f7f1] p-2.5 sm:col-span-1">
              <div className="text-[#28572b]">Giá trị sau điều chỉnh</div>
              <div className="mt-0.5 font-mono font-extrabold tabular-nums text-[#255d28]">
                {fmtVnd(varStats.adjustedTotal)}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#4d6154]">
            <span>
              Đầu mục phát sinh:{' '}
              <strong className="font-mono text-[#255d28]">{varStats.changedCount}</strong>
            </span>
            <span>
              Tăng KL: <strong className="font-mono text-[#b45309]">{varStats.increasedCount}</strong>
            </span>
            <span>
              Giảm KL: <strong className="font-mono text-[#15803d]">{varStats.decreasedCount}</strong>
            </span>
            <span>
              Ngoài HĐ:{' '}
              <strong className="font-mono text-[#075985]">{varStats.extraItemCount}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main project info & editable metadata */}
      <div className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#28572b]">
              Thông tin dự án & hợp đồng thi công
            </h2>
            <p className="text-xs text-[#55665c]">
              Tuần báo cáo: <span className="font-mono font-semibold">{week}</span> ({fmtDateVn(startStr)} →{' '}
              {fmtDateVn(endStr)})
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {!editing ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#28572b] hover:bg-[#eef3f0]"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Chỉnh sửa thông tin dự án</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="cursor-pointer rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#55665c] hover:bg-[#eef3f0]"
              >
                Hủy chỉnh sửa
              </button>
            )}
          </div>
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Tên hiển thị dự án / phân khu
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Hạng mục thi công chính (tóm tắt)
                </label>
                <input
                  type="text"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">Công trình</label>
                <input
                  type="text"
                  value={meta.congtrinh}
                  onChange={(e) => setMeta({ ...meta, congtrinh: e.target.value })}
                  className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">Địa điểm</label>
                <input
                  type="text"
                  value={meta.diadiem}
                  onChange={(e) => setMeta({ ...meta, diadiem: e.target.value })}
                  className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Hạng mục chi tiết trong hợp đồng
                </label>
                <input
                  type="text"
                  value={meta.hangmuc}
                  onChange={(e) => setMeta({ ...meta, hangmuc: e.target.value })}
                  className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Chủ đầu tư (CĐT)
                </label>
                <input
                  type="text"
                  value={meta.cdt}
                  onChange={(e) => setMeta({ ...meta, cdt: e.target.value })}
                  className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Tư vấn giám sát (TVGS)
                </label>
                <input
                  type="text"
                  value={meta.tvgs}
                  onChange={(e) => setMeta({ ...meta, tvgs: e.target.value })}
                  className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Nhà thầu thi công
                </label>
                <input
                  type="text"
                  value={meta.nhathau}
                  onChange={(e) => setMeta({ ...meta, nhathau: e.target.value })}
                  className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Số hợp đồng
                  </label>
                  <input
                    type="text"
                    value={meta.hopdong}
                    onChange={(e) => setMeta({ ...meta, hopdong: e.target.value })}
                    className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 font-mono text-sm outline-none focus:border-[#3b7a3e]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Ngày ký
                  </label>
                  <input
                    type="text"
                    value={meta.ngayky}
                    onChange={(e) => setMeta({ ...meta, ngayky: e.target.value })}
                    className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#28572b] bg-[#2f7d36] px-4 py-2 text-sm font-semibold text-white hover:bg-[#28572b]"
              >
                <Check className="h-4 w-4" />
                <span>Lưu thông tin dự án</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm md:grid-cols-2">
            <div>
              <span className="font-semibold text-[#55665c]">Dự án / Phân khu: </span>
              <span className="font-semibold text-[#17211b]">{project.name}</span>
            </div>
            <div>
              <span className="font-semibold text-[#55665c]">Công trình: </span>
              <span>{meta.congtrinh || '—'}</span>
            </div>
            <div>
              <span className="font-semibold text-[#55665c]">Hạng mục chính: </span>
              <span>{project.scope}</span>
            </div>
            {meta.hangmuc && meta.hangmuc !== project.scope && (
              <div>
                <span className="font-semibold text-[#55665c]">Phạm vi hợp đồng: </span>
                <span>{meta.hangmuc}</span>
              </div>
            )}
            <div>
              <span className="font-semibold text-[#55665c]">Địa điểm: </span>
              <span>{meta.diadiem || '—'}</span>
            </div>
            <div>
              <span className="font-semibold text-[#55665c]">Chủ đầu tư: </span>
              <span>{meta.cdt || '—'}</span>
            </div>
            <div>
              <span className="font-semibold text-[#55665c]">Tư vấn giám sát: </span>
              <span>{meta.tvgs || '—'}</span>
            </div>
            <div>
              <span className="font-semibold text-[#55665c]">Nhà thầu thi công: </span>
              <span className="font-semibold text-[#28572b]">
                {meta.nhathau || 'CÔNG TY TNHH HÀ XANH HOUSE'}
              </span>
            </div>
            <div>
              <span className="font-semibold text-[#55665c]">Hợp đồng số: </span>
              <span className="font-mono font-semibold">{meta.hopdong || '—'}</span>
              {meta.ngayky && <span className="text-[#55665c]"> ({meta.ngayky})</span>}
            </div>
          </div>
        )}
      </div>

      {/* Project management & Time-travel Data Restore */}
      <div className="no-print card-3d rounded-2xl p-4 sm:p-5">
        <h2 className="mb-3 text-sm font-bold text-[#28572b]">
          Quản lý dự án &amp; Khôi phục dữ liệu
        </h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenRestore}
            className="btn-3d-amber inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold"
          >
            <History className="h-3.5 w-3.5" />
            <span>Khôi phục dữ liệu theo mốc thời gian</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateProject}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-xs font-semibold text-[#17211b] hover:bg-[#eef3f0]"
          >
            <Copy className="h-3.5 w-3.5 text-[#28572b]" />
            <span>Nhân bản dự án hiện tại</span>
          </button>

          {canDeleteProject && (
            <>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f5c2c2] bg-white px-3 py-2 text-xs font-semibold text-[#a62626] hover:bg-[#fdecec]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa dự án này</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 rounded-lg border border-[#f5c2c2] bg-[#fdecec] px-2.5 py-1 text-xs">
                  <span className="font-semibold text-[#a62626]">Xóa dự án?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteProject();
                      setConfirmDelete(false);
                    }}
                    className="cursor-pointer rounded bg-[#dc2626] px-2 py-0.5 font-semibold text-white"
                  >
                    Xác nhận
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="cursor-pointer rounded bg-white px-2 py-0.5 font-semibold text-[#17211b]"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </>
          )}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfe7e2] bg-[#f9fbfa] px-3 py-2 text-xs font-medium text-[#55665c] hover:bg-[#eef3f0]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Khôi phục dữ liệu mẫu ban đầu</span>
            </button>
          ) : (
            <div className="ml-auto flex items-center gap-1.5 rounded-lg border border-[#f5d08a] bg-[#fff8e8] px-2.5 py-1 text-xs">
              <span className="font-semibold text-[#92400e]">Đặt lại dữ liệu gốc?</span>
              <button
                type="button"
                onClick={() => {
                  onResetDefaults();
                  setConfirmReset(false);
                }}
                className="cursor-pointer rounded bg-[#d97706] px-2 py-0.5 font-semibold text-white"
              >
                Khôi phục
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer rounded bg-white px-2 py-0.5 font-semibold text-[#17211b]"
              >
                Hủy
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
