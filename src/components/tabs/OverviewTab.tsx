import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  FileSpreadsheet,
  Fuel,
  Hammer,
  History,
  Package,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import ecoRetreatPerspectiveImg from '../../assets/images/eco_retreat_perspective_1796304718590.jpg';
import type { Project, ProjectCostConfig, ProjectMeta } from '../../types';
import {
  fmtDateVn,
  fmtNum,
  fmtVnd,
  getCat,
  getProjectSchedule,
  getWeekBundle,
  todayStr,
  weekRange,
} from '../../utils/calculations';
import { computeProjectToDateSummary } from '../../utils/dailyConversions';
import { CostConfigModal } from '../modals/CostConfigModal';

interface OverviewTabProps {
  project: Project;
  week: string;
  canDeleteProject: boolean;
  onOpenScheduleModal: () => void;
  onOpenScheduleBoqImport: () => void;
  onOpenVariationModal: () => void;
  onOpenRestore: () => void;
  onUpdateProjectMeta: (patch: {
    name: string;
    scope: string;
    meta: ProjectMeta;
    toastMessage?: string;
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
  onOpenScheduleBoqImport,
  onOpenVariationModal,
  onOpenRestore,
  onUpdateProjectMeta,
  onDuplicateProject,
  onDeleteProject,
  onResetDefaults,
}) => {
  const cat = getCat(project);
  const bundle = getWeekBundle(project, week);
  const schedule = getProjectSchedule(project);
  const [startStr, endStr] = weekRange(week);
  const currentDate = todayStr();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(project.name);
  const [scope, setScope] = useState(project.scope);
  const [meta, setMeta] = useState<ProjectMeta>(cat.meta);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [costModalOpen, setCostModalOpen] = useState(false);
  const [showMaterialDetails, setShowMaterialDetails] = useState(false);
  const [perspectiveImgError, setPerspectiveImgError] = useState(false);

  useEffect(() => {
    setName(project.name);
    setScope(project.scope);
    setMeta(getCat(project).meta);
    setEditing(false);
    setConfirmDelete(false);
  }, [project]);

  const toDate = useMemo(
    () => computeProjectToDateSummary(project, currentDate),
    [project, currentDate]
  );

  // Tiến độ % BOQ đến ngày hiện tại
  const validBoq = cat.boq.filter((l) => (l.hd || 0) + (Number(l.varQty) || 0) > 0);
  const computedProgressPct = useMemo(() => {
    if (validBoq.length === 0) return 0;
    const entryCum: Record<string, number> = {};
    (project.entries || []).forEach((e) => {
      if (!e.date || e.date > currentDate) return;
      Object.entries(e.q || {}).forEach(([k, v]) => {
        entryCum[k] = (entryCum[k] || 0) + (Number(v) || 0);
      });
    });
    return (
      validBoq.reduce((sum, l) => {
        const adjHd = Math.max(0.0001, (l.hd || 0) + (Number(l.varQty) || 0));
        const cum = (l.prev || 0) + (l.cur || 0) + (entryCum[String(l.r)] || 0);
        return sum + Math.min(100, (cum / adjHd) * 100);
      }, 0) / validBoq.length
    );
  }, [validBoq, project.entries, currentDate]);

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

  const handleSaveCostConfig = (nextConfig: ProjectCostConfig) => {
    onUpdateProjectMeta({
      name: project.name,
      scope: project.scope,
      meta: {
        ...cat.meta,
        costConfig: nextConfig,
      },
      toastMessage: 'Đã cập nhật đơn giá chi phí nhân công, nhiên liệu & vật tư.',
    });
  };

  return (
    <div className="space-y-4">
      {/* Hero Split: Executive To-Date Position (Left) + Eco Retreat Project Perspective (Right) */}
      <section className="card-3d overflow-hidden rounded-2xl">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-4 sm:p-6 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#4d6154]">
                <span className="font-bold text-[#255d28]">
                  {cat.meta.congtrinh || 'Khu đô thị sinh thái Eco Retreat'}
                </span>
                {cat.meta.hopdong && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">HĐ {cat.meta.hopdong}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>
                  Lũy kế đến <strong className="font-mono text-[#17211b]">{fmtDateVn(toDate.cutoffDate)}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    bundle.safety.rating === 'Đạt'
                      ? 'font-bold text-[#1f6e33]'
                      : bundle.safety.rating === 'Cảnh báo'
                        ? 'font-bold text-[#b45309]'
                        : 'font-bold text-[#a62626]'
                  }
                >
                  ATLĐ: {bundle.safety.rating}
                </span>
              </div>

              <h2 className="mt-2 text-lg font-extrabold tracking-tight text-[#17211b] sm:text-2xl">
                {project.name}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4d6154] sm:text-sm">
                {project.scope}
              </p>

              {/* Two primary financial headlines */}
              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#dfe7e2] pt-4 sm:grid-cols-2">
                <div className="pr-2 sm:border-r sm:border-[#dfe7e2]">
                  <div className="text-xs font-semibold text-[#4d6154]">
                    Tổng chi phí thực hiện đầu vào đến hiện tại
                  </div>
                  <div className="mt-1 font-mono text-2xl font-extrabold tracking-tight tabular-nums text-[#255d28] sm:text-[26px]">
                    {fmtVnd(toDate.totalExecutionCostVnd)}
                  </div>
                  <div className="mt-1 text-xs text-[#55665c]">
                    <span className="font-mono font-semibold text-[#17211b]">
                      {toDate.reportedDaysCount} ngày
                    </span>{' '}
                    báo cáo ·{' '}
                    <span className="font-mono font-semibold text-[#17211b]">
                      {toDate.reportedWeeksCount} tuần
                    </span>{' '}
                    (Nhân công + Nhiên liệu + Vật tư)
                  </div>
                </div>

                <div className="sm:pl-2">
                  <div className="text-xs font-semibold text-[#4d6154]">
                    Dự kiến thanh toán theo BOQ (sản lượng hiện tại)
                  </div>
                  <div className="mt-1 font-mono text-2xl font-extrabold tracking-tight tabular-nums text-[#095c7d] sm:text-[26px]">
                    {fmtVnd(toDate.boqEstimatedPaymentVnd)}
                  </div>
                  <div className="mt-1 text-xs text-[#55665c]">
                    {toDate.boqDoneAndPricedCount > 0 ? (
                      <>
                        Tính trên{' '}
                        <span className="font-mono font-semibold text-[#17211b]">
                          {toDate.boqDoneAndPricedCount}/{toDate.boqDoneItemCount}
                        </span>{' '}
                        đầu mục đã thi công có đơn giá
                      </>
                    ) : (
                      <span>
                        Có <strong className="font-mono text-[#17211b]">{toDate.boqDoneItemCount}</strong> mục có sản lượng — chưa nhập đơn giá BOQ
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="no-print mt-4 flex flex-wrap items-center gap-2 border-t border-[#dfe7e2] pt-3.5">
              <button
                type="button"
                onClick={() => setCostModalOpen(true)}
                className="btn-3d-green inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Cài đặt đơn giá nhân công / NL / VT</span>
              </button>
              <button
                type="button"
                onClick={onOpenVariationModal}
                className="btn-3d-white inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                <Coins className="h-3.5 w-3.5 text-[#095c7d]" />
                <span>Cập nhật đơn giá &amp; phát sinh BOQ</span>
              </button>
            </div>
          </div>

          {/* Right column: Eco Retreat Perspective Image */}
          <div className="relative min-h-[220px] border-t border-[#dfe7e2] bg-[#e5f0e7] lg:col-span-5 lg:min-h-[300px] lg:border-t-0 lg:border-l">
            {!perspectiveImgError ? (
              <img
                src={ecoRetreatPerspectiveImg}
                alt="Phối cảnh tổng thể dự án Eco Retreat"
                referrerPolicy="no-referrer"
                onError={() => setPerspectiveImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#d9ecdc] via-[#edf6ef] to-[#f8ecd1] p-6 text-center">
                <Building2 className="h-10 w-10 text-[#255d28]" />
                <div className="mt-2 text-sm font-extrabold text-[#255d28]">
                  Khu đô thị sinh thái Eco Retreat
                </div>
                <div className="mt-1 text-xs text-[#4d6154]">
                  Hạ tầng kỹ thuật · Công ty TNHH Hà Xanh House
                </div>
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0f2414]/85 via-[#0f2414]/45 to-transparent px-4 py-3 text-white">
              <div className="text-[11px] font-semibold tracking-wide text-[#d3ecd7] uppercase">
                Phối cảnh dự án
              </div>
              <div className="text-sm font-extrabold">
                Khu đô thị sinh thái Eco Retreat
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Row 1: 4 Clean To-Date KPI Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#255d28] p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#4d6154]">
            <span>Ngày báo cáo &amp; Sản lượng NC/Máy</span>
            <CalendarClock className="h-4 w-4 shrink-0 text-[#255d28]" />
          </div>
          <div className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#17211b]">
            {toDate.reportedDaysCount} ngày · {toDate.reportedWeeksCount} tuần
          </div>
          <div className="mt-1.5 space-y-0.5 text-xs text-[#4d6154]">
            <div>
              Nhân công:{' '}
              <strong className="font-mono tabular-nums text-[#255d28]">
                {fmtNum(toDate.laborActualManDays, 0)} công
              </strong>{' '}
              <span className="text-[#6b7d72]">(KH: {fmtNum(toDate.laborPlannedManDays, 0)})</span>
            </div>
            <div>
              Máy thi công:{' '}
              <strong className="font-mono tabular-nums text-[#17211b]">
                {fmtNum(toDate.totalMachineShifts, 1)} ca
              </strong>
              {toDate.totalMachineHours > 0 && (
                <>
                  {' · '}
                  <strong className="font-mono tabular-nums text-[#17211b]">
                    {fmtNum(toDate.totalMachineHours, 1)} giờ
                  </strong>
                </>
              )}
              {toDate.elapsedCalendarDays > 0 && (
                <span className="text-[#6b7d72]">
                  {' '}
                  · Thời gian dự án: {toDate.elapsedCalendarDays}N ({toDate.elapsedWeeksCount}T)
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#499239] p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#4d6154]">
            <span>Tiền nhân công đến hiện tại</span>
            <Hammer className="h-4 w-4 shrink-0 text-[#499239]" />
          </div>
          <div className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#255d28]">
            {fmtVnd(toDate.laborCostVnd)}
          </div>
          <div className="mt-1.5 space-y-0.5 text-xs text-[#4d6154]">
            <div>
              <strong className="font-mono tabular-nums text-[#17211b]">
                {fmtNum(toDate.laborActualManDays, 0)} công
              </strong>{' '}
              trong{' '}
              <strong className="font-mono tabular-nums text-[#17211b]">
                {toDate.laborDaysCount} ngày · {toDate.laborWeeksCount} tuần
              </strong>
            </div>
            <div className="text-[#6b7d72]">
              Đơn giá: <span className="font-mono">{fmtVnd(toDate.costConfig.laborRatePerDay)}/công</span>
            </div>
          </div>
        </div>

        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#e49f24] p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#4d6154]">
            <span>Tiền nhiên liệu đến hiện tại</span>
            <Fuel className="h-4 w-4 shrink-0 text-[#c77e0f]" />
          </div>
          <div className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#b45309]">
            {fmtVnd(toDate.fuelCostVnd)}
          </div>
          <div className="mt-1.5 space-y-0.5 text-xs text-[#4d6154]">
            <div>
              DO: <strong className="font-mono tabular-nums">{fmtNum(toDate.doUsedTotal, 1)}L</strong>
              {' · '}Xăng:{' '}
              <strong className="font-mono tabular-nums">{fmtNum(toDate.gasUsedTotal, 1)}L</strong>
              {toDate.elecUsedTotal > 0 && (
                <>
                  {' · '}Điện:{' '}
                  <strong className="font-mono tabular-nums">
                    {fmtNum(toDate.elecUsedTotal, 1)}kWh
                  </strong>
                </>
              )}
            </div>
            <div className="text-[#6b7d72]">
              Phát sinh trong{' '}
              <strong className="font-mono text-[#17211b]">
                {toDate.machineDaysCount} ngày · {toDate.machineWeeksCount} tuần
              </strong>
            </div>
          </div>
        </div>

        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#117ba4] p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#4d6154]">
            <span>Tiền nhập vật tư đến hiện tại</span>
            <Package className="h-4 w-4 shrink-0 text-[#095c7d]" />
          </div>
          <div className="mt-1.5 font-mono text-xl font-extrabold tabular-nums text-[#095c7d]">
            {fmtVnd(toDate.materialCostVnd)}
          </div>
          <div className="mt-1.5 space-y-0.5 text-xs text-[#4d6154]">
            <div>
              <strong className="font-mono tabular-nums text-[#17211b]">
                {toDate.materialItems.length}
              </strong>{' '}
              loại vật tư nhập trong{' '}
              <strong className="font-mono tabular-nums text-[#17211b]">
                {toDate.materialDaysCount} ngày · {toDate.materialWeeksCount} tuần
              </strong>
            </div>
            <div className="text-[#6b7d72]">
              Tính theo KL nhập tại Nhật ký công trường
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: Structured Table of Cumulative Execution Costs & Expected BOQ Payment */}
      <section className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] pb-2.5">
          <div>
            <h3 className="text-sm font-extrabold text-[#255d28]">
              Bảng tổng hợp giá trị thực hiện &amp; dự kiến thanh toán đến {fmtDateVn(toDate.cutoffDate)}
            </h3>
            <p className="text-xs text-[#55665c]">
              Tổng hợp toàn bộ Nhật ký công trường đã lưu từ đầu dự án đến ngày hiện tại
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {toDate.materialItems.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMaterialDetails((v) => !v)}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#255d28] hover:bg-[#eef3f0]"
              >
                {showMaterialDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                <span>
                  {showMaterialDetails
                    ? 'Ẩn chi tiết vật tư nhập'
                    : `Xem ${toDate.materialItems.length} loại vật tư nhập`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCostModalOpen(true)}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cfdcd3] bg-[#f4f8f5] px-3 py-1.5 text-xs font-bold text-[#255d28] hover:bg-[#e7f1ea]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Chỉnh đơn giá</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#dfe7e2] text-[11px] font-bold tracking-wide text-[#4d6154] uppercase">
                <th className="py-2 pr-3">Khoản mục thực hiện</th>
                <th className="px-3 py-2 text-right">Số ngày / Số tuần</th>
                <th className="px-3 py-2 text-right">Sản lượng đến hiện tại</th>
                <th className="px-3 py-2 text-right">Đơn giá áp dụng</th>
                <th className="py-2 pl-3 text-right">Thành tiền đến hiện tại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebf1ed]">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#17211b]">
                  1. Chi phí nhân công công trường
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[#4d6154]">
                  {toDate.laborDaysCount} ngày · {toDate.laborWeeksCount} tuần
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#17211b]">
                  {fmtNum(toDate.laborActualManDays, 0)} công
                  <span className="ml-1 text-xs text-[#6b7d72]">
                    (KH {fmtNum(toDate.laborPlannedManDays, 0)})
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[#55665c]">
                  {fmtVnd(toDate.costConfig.laborRatePerDay)} / công
                </td>
                <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-[#255d28]">
                  {fmtVnd(toDate.laborCostVnd)}
                </td>
              </tr>

              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#17211b]">
                  2. Chi phí nhiên liệu &amp; ca máy thi công
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[#4d6154]">
                  {toDate.machineDaysCount} ngày · {toDate.machineWeeksCount} tuần
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[#17211b]">
                  <div>
                    {fmtNum(toDate.totalMachineShifts, 1)} ca
                    {toDate.totalMachineHours > 0 && ` · ${fmtNum(toDate.totalMachineHours, 1)} giờ`}
                  </div>
                  <div className="text-[11px] text-[#55665c]">
                    DO {fmtNum(toDate.doUsedTotal, 1)}L · Xăng {fmtNum(toDate.gasUsedTotal, 1)}L · Điện{' '}
                    {fmtNum(toDate.elecUsedTotal, 1)}kWh
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-[11px] tabular-nums text-[#55665c]">
                  DO {fmtVnd(toDate.costConfig.doPricePerLiter)} · Xăng{' '}
                  {fmtVnd(toDate.costConfig.gasPricePerLiter)}
                </td>
                <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-[#b45309]">
                  {fmtVnd(toDate.fuelCostVnd)}
                </td>
              </tr>

              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#17211b]">
                  3. Chi phí nhập vật tư công trình
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[#4d6154]">
                  {toDate.materialDaysCount} ngày · {toDate.materialWeeksCount} tuần
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[#17211b]">
                  {toDate.materialItems.length} loại vật tư đã nhập
                </td>
                <td className="px-3 py-2.5 text-right text-xs text-[#55665c]">
                  Theo đơn giá từng loại VT
                </td>
                <td className="py-2.5 pl-3 text-right font-mono font-bold tabular-nums text-[#095c7d]">
                  {fmtVnd(toDate.materialCostVnd)}
                </td>
              </tr>

              <tr className="bg-[#f4f8f5]">
                <td className="py-2.5 pr-3 font-extrabold text-[#17211b]">
                  Tổng giá trị thực hiện đầu vào (1 + 2 + 3)
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs font-bold tabular-nums text-[#255d28]">
                  {toDate.reportedDaysCount} ngày · {toDate.reportedWeeksCount} tuần
                </td>
                <td className="px-3 py-2.5 text-right text-xs text-[#4d6154]">
                  Tổng hợp ngày đã ghi nhận
                </td>
                <td className="px-3 py-2.5 text-right text-xs text-[#4d6154]">—</td>
                <td className="py-2.5 pl-3 text-right font-mono text-base font-extrabold tabular-nums text-[#255d28]">
                  {fmtVnd(toDate.totalExecutionCostVnd)}
                </td>
              </tr>

              <tr className="bg-[#f0f7fa]">
                <td className="py-2.5 pr-3 font-extrabold text-[#095c7d]">
                  Dự kiến thanh toán theo BOQ (sản lượng hiện tại)
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[#095c7d]">
                  Đến {fmtDateVn(toDate.cutoffDate)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[#095c7d]">
                  {toDate.boqDoneAndPricedCount}/{toDate.boqDoneItemCount} đầu mục có KL &amp; ĐG
                </td>
                <td className="px-3 py-2.5 text-right text-xs text-[#095c7d]">
                  Đơn giá BOQ hợp đồng
                </td>
                <td className="py-2.5 pl-3 text-right font-mono text-base font-extrabold tabular-nums text-[#095c7d]">
                  {fmtVnd(toDate.boqEstimatedPaymentVnd)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {showMaterialDetails && toDate.materialItems.length > 0 && (
          <div className="mt-3 border-t border-[#dfe7e2] pt-3">
            <div className="mb-2 text-xs font-bold text-[#255d28]">
              Chi tiết vật tư nhập kho đến {fmtDateVn(toDate.cutoffDate)}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#dfe7e2] text-[11px] font-bold text-[#55665c]">
                    <th className="py-1.5 pr-2">Mã</th>
                    <th className="px-2 py-1.5">Tên vật tư</th>
                    <th className="px-2 py-1.5 text-center">ĐVT</th>
                    <th className="px-2 py-1.5 text-right">Số ngày nhập</th>
                    <th className="px-2 py-1.5 text-right">KL nhập lũy kế</th>
                    <th className="px-2 py-1.5 text-right">Đơn giá</th>
                    <th className="py-1.5 pl-2 text-right">Tiền vật tư</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebf1ed]">
                  {toDate.materialItems.map((item) => (
                    <tr key={item.key}>
                      <td className="py-1.5 pr-2 font-mono font-bold text-[#255d28]">{item.code}</td>
                      <td className="px-2 py-1.5 font-medium text-[#17211b]">
                        {item.materialName}
                      </td>
                      <td className="px-2 py-1.5 text-center text-[#55665c]">{item.unit}</td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[#55665c]">
                        {item.daysCount} ngày
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-[#17211b]">
                        {fmtNum(item.totalInQty, 2)}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[#55665c]">
                        {fmtVnd(item.unitPrice)}
                      </td>
                      <td className="py-1.5 pl-2 text-right font-mono font-bold tabular-nums text-[#095c7d]">
                        {fmtVnd(item.totalInCostVnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {toDate.reportedDaysCount === 0 && (
          <p className="mt-3 rounded-lg bg-[#fffaf0] px-3 py-2 text-xs text-[#92400e]">
            Chưa có nhật ký ngày nào được lưu đến {fmtDateVn(toDate.cutoffDate)}. Hãy vào mục{' '}
            <strong>2. Báo cáo ngày</strong> và bấm <strong>Lưu báo cáo ngày</strong> để số liệu nhân công, nhiên liệu và nhập vật tư tự động cộng dồn tại đây.
          </p>
        )}
      </section>

      {/* Row 3: Contract Schedule / Extension & BOQ Variation Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card-3d rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] pb-2.5">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#b46c0a]" />
              <h3 className="text-sm font-extrabold text-[#255d28]">
                Tiến độ thi công &amp; Gia hạn hợp đồng
              </h3>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenScheduleBoqImport}
                className="btn-3d-blue inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>AI File Excel/PDF Tiến độ</span>
              </button>
              <button
                type="button"
                onClick={onOpenScheduleModal}
                className="btn-3d-amber inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                <span>Cập nhật tiến độ / Gia hạn</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="border-r border-[#ebf1ed] pr-2">
              <div className="text-[#55665c]">Khởi công</div>
              <div className="mt-0.5 font-mono font-bold tabular-nums text-[#17211b]">
                {fmtDateVn(schedule.startDate) || '—'}
              </div>
            </div>
            <div className="sm:border-r sm:border-[#ebf1ed] sm:pr-2">
              <div className="text-[#55665c]">Hoàn thành HĐ</div>
              <div className="mt-0.5 font-mono font-bold tabular-nums text-[#17211b]">
                {fmtDateVn(schedule.contractEndDate) || '—'}
              </div>
            </div>
            <div className="border-r border-[#ebf1ed] pr-2">
              <div className="text-[#92400e]">Hạn sau gia hạn</div>
              <div className="mt-0.5 font-mono font-bold tabular-nums text-[#92400e]">
                {fmtDateVn(schedule.extendedEndDate) || fmtDateVn(schedule.contractEndDate) || '—'}
              </div>
              {schedule.extensionDays > 0 && (
                <div className="font-mono text-[11px] font-bold text-[#b45309]">
                  +{schedule.extensionDays} ngày
                </div>
              )}
            </div>
            <div>
              <div className="text-[#28572b]">Tiến độ hiện tại</div>
              <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#255d28]">
                {fmtNum(displayProgressPct, 1)}%
              </div>
              <div className="text-[11px] font-bold text-[#28572b]">{schedule.status}</div>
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
              className="btn-3d-green no-print inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Cập nhật phát sinh BOQ</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div className="border-r border-[#ebf1ed] pr-2">
              <div className="text-[#55665c]">GT BOQ hợp đồng</div>
              <div className="mt-0.5 font-mono font-bold tabular-nums text-[#17211b]">
                {fmtVnd(toDate.boqContractTotalVnd)}
              </div>
            </div>
            <div className="sm:border-r sm:border-[#ebf1ed] sm:pr-2">
              <div className="text-[#55665c]">Phát sinh ròng</div>
              <div
                className={`mt-0.5 font-mono font-extrabold tabular-nums ${
                  toDate.boqVariationTotalVnd > 0
                    ? 'text-[#b45309]'
                    : toDate.boqVariationTotalVnd < 0
                      ? 'text-[#15803d]'
                      : 'text-[#17211b]'
                }`}
              >
                {toDate.boqVariationTotalVnd > 0 ? '+' : ''}
                {fmtVnd(toDate.boqVariationTotalVnd)}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="text-[#28572b]">Giá trị sau điều chỉnh</div>
              <div className="mt-0.5 font-mono font-extrabold tabular-nums text-[#255d28]">
                {fmtVnd(toDate.boqAdjustedTotalVnd)}
              </div>
            </div>
          </div>

          <div className="mt-3 border-t border-[#ebf1ed] pt-2.5 text-xs text-[#4d6154]">
            <span>
              Dự kiến thanh toán theo KL đã thi công:{' '}
              <strong className="font-mono text-[#095c7d]">
                {fmtVnd(toDate.boqEstimatedPaymentVnd)}
              </strong>
            </span>
            <span className="mx-2 text-[#b9cabe]">·</span>
            <span>
              Mục BOQ đã có đơn giá:{' '}
              <strong className="font-mono text-[#255d28]">
                {toDate.boqPricedItemCount}/{toDate.boqTotalItemCount}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main project info & editable metadata */}
      <div className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#28572b]">
              Thông tin dự án &amp; hợp đồng thi công
            </h2>
            <p className="text-xs text-[#55665c]">
              Tuần đang xem: <span className="font-mono font-semibold">{week}</span> (
              {fmtDateVn(startStr)} → {fmtDateVn(endStr)})
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            {!editing ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#28572b] hover:bg-[#eef3f0]"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Chỉnh sửa thông tin dự án</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[36px] cursor-pointer whitespace-nowrap rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#55665c] hover:bg-[#eef3f0]"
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
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#28572b] bg-[#2f7d36] px-4 py-2 text-sm font-semibold text-white hover:bg-[#28572b]"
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
            className="btn-3d-amber inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold"
          >
            <History className="h-3.5 w-3.5" />
            <span>Khôi phục dữ liệu theo mốc thời gian</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateProject}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-xs font-semibold text-[#17211b] hover:bg-[#eef3f0]"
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
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#f5c2c2] bg-white px-3 py-2 text-xs font-semibold text-[#a62626] hover:bg-[#fdecec]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa dự án này</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 rounded-lg border border-[#f5c2c2] bg-[#fdecec] px-2.5 py-1.5 text-xs">
                  <span className="font-semibold text-[#a62626]">Xóa dự án?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteProject();
                      setConfirmDelete(false);
                    }}
                    className="cursor-pointer rounded bg-[#dc2626] px-2.5 py-1 font-semibold text-white"
                  >
                    Xác nhận
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="cursor-pointer rounded bg-white px-2.5 py-1 font-semibold text-[#17211b]"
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
              className="ml-auto inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfe7e2] bg-[#f9fbfa] px-3 py-2 text-xs font-medium text-[#55665c] hover:bg-[#eef3f0]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Khôi phục dữ liệu mẫu ban đầu</span>
            </button>
          ) : (
            <div className="ml-auto flex items-center gap-1.5 rounded-lg border border-[#f5d08a] bg-[#fff8e8] px-2.5 py-1.5 text-xs">
              <span className="font-semibold text-[#92400e]">Đặt lại dữ liệu gốc?</span>
              <button
                type="button"
                onClick={() => {
                  onResetDefaults();
                  setConfirmReset(false);
                }}
                className="cursor-pointer rounded bg-[#d97706] px-2.5 py-1 font-semibold text-white"
              >
                Khôi phục
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer rounded bg-white px-2.5 py-1 font-semibold text-[#17211b]"
              >
                Hủy
              </button>
            </div>
          )}
        </div>
      </div>

      <CostConfigModal
        open={costModalOpen}
        project={project}
        loggedMaterials={toDate.materialItems}
        onSave={handleSaveCostConfig}
        onClose={() => setCostModalOpen(false)}
      />
    </div>
  );
};
