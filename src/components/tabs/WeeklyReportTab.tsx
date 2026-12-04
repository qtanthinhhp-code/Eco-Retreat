import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Camera,
  CheckCircle2,
  ClipboardEdit,
  ClipboardList,
  FileDown,
  FileSpreadsheet,
  Fuel,
  Package,
  PackagePlus,
  Printer,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  DailyAcceptanceItem,
  MaterialTuple,
  Project,
} from '../../types';
import {
  aggregate,
  buildWeekOptions,
  computeBoqVariationStats,
  DAY_LABELS,
  fmtDateVn,
  fmtNum,
  fmtVnd,
  getCat,
  getProjectSchedule,
  getWeekBundle,
} from '../../utils/calculations';
import { aggregateWeeklyFromDaily } from '../../utils/dailyConversions';

interface WeeklyReportTabProps {
  project: Project;
  week: string;
  onSelectWeek: (week: string) => void;
  onOpenDailyDate: (dateStr: string) => void;
  onOpenBoqTab: () => void;
  onChangeMaterials: (next: MaterialTuple[]) => void;
  onSyncDailyToWeekly: () => void;
  onSyncAcceptancesToWeeklyQa: (items: { date: string; item: DailyAcceptanceItem }[]) => void;
  onExportCsv: () => void;
  onExportWeeklyExcel: () => void;
  onPrintWeekly: () => void;
  onToast: (msg: string) => void;
}

type WeeklySectionView = 'all' | 'labor' | 'equipment' | 'boq' | 'qa';

export const WeeklyReportTab: React.FC<WeeklyReportTabProps> = ({
  project,
  week,
  onSelectWeek,
  onOpenDailyDate,
  onOpenBoqTab,
  onChangeMaterials,
  onSyncDailyToWeekly,
  onSyncAcceptancesToWeeklyQa,
  onExportCsv,
  onExportWeeklyExcel,
  onPrintWeekly,
  onToast,
}) => {
  const [sectionView, setSectionView] = useState<WeeklySectionView>('all');
  const [boqFilter, setBoqFilter] = useState<'active' | 'period' | 'all'>('active');
  const [showMaterialsLedger, setShowMaterialsLedger] = useState(false);

  // Quick add weekly material state
  const [matCode, setMatCode] = useState('');
  const [matName, setMatName] = useState('');
  const [matUnit, setMatUnit] = useState('m3');
  const [matQty, setMatQty] = useState('');
  const [matNote, setMatNote] = useState('');

  const cat = useMemo(() => getCat(project), [project]);
  const ag = useMemo(() => aggregate(project, week), [project, week]);
  const bundle = useMemo(() => getWeekBundle(project, week), [project, week]);
  const schedule = useMemo(() => getProjectSchedule(project), [project]);
  const varStats = useMemo(() => computeBoqVariationStats(cat.boq), [cat.boq]);
  const weekOptions = useMemo(() => buildWeekOptions(), []);

  const summary = useMemo(
    () => aggregateWeeklyFromDaily(project, week),
    [project, week]
  );

  const boqRows = useMemo(
    () =>
      cat.boq.filter((l) => {
        if (boqFilter === 'all') return true;
        if (boqFilter === 'period') return (ag.cum[String(l.r)] || 0) > 0;
        return (ag.wk[String(l.r)] || 0) > 0;
      }),
    [cat.boq, boqFilter, ag.wk, ag.cum]
  );

  const activeBoqCount = useMemo(
    () => cat.boq.filter((l) => (ag.wk[String(l.r)] || 0) > 0).length,
    [cat.boq, ag.wk]
  );

  const periodBoqCount = useMemo(
    () => cat.boq.filter((l) => (ag.cum[String(l.r)] || 0) > 0).length,
    [cat.boq, ag.cum]
  );

  const laborPct =
    summary.totalPlanned > 0
      ? (summary.totalActual / summary.totalPlanned) * 100
      : 0;

  const passedAcceptances = summary.acceptances.filter(
    ({ item }) =>
      item.result === 'Đạt - Nghiệm thu' || item.result === 'Đạt có điều kiện'
  ).length;

  const handleAddMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!matName.trim()) {
      onToast('Vui lòng nhập tên vật tư hoặc thiết bị nhập tuần.');
      return;
    }
    const nextIdx = bundle.materials.length + 1;
    const newRow: MaterialTuple = [
      matCode.trim() || `VT-${String(nextIdx).padStart(2, '0')}`,
      matName.trim(),
      matUnit.trim() || 'm3',
      Number(matQty) || 0,
      matNote.trim() || 'Tập kết tại công trường',
    ];
    onChangeMaterials([...bundle.materials, newRow]);
    setMatCode('');
    setMatName('');
    setMatQty('');
    setMatNote('');
    onToast(`Đã thêm ${newRow[0]} — ${newRow[1]}`);
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls Card */}
      <section className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#d5e5d9] pb-3.5">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#255d28]">
              <BarChart3 className="h-5 w-5 text-[#2f7d36]" />
              <span>Báo cáo tuần công trường (Tổng hợp từ Báo cáo ngày)</span>
            </h2>
            <p className="mt-1 text-xs text-[#4d6154]">
              {project.name} · Tuần <span className="font-mono font-bold">{week}</span> (
              {fmtDateVn(summary.startStr)} → {fmtDateVn(summary.endStr)}) · Đã lập nhật ký{' '}
              <strong className="font-mono text-[#255d28]">{summary.savedDayCount}/7</strong> ngày ·{' '}
              <strong className="font-mono text-[#255d28]">{summary.totalEntries}</strong> phiếu KL
            </p>
          </div>

          <div className="no-print flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              aria-label="Chọn tuần báo cáo"
              value={week}
              onChange={(e) => onSelectWeek(e.target.value)}
              className="min-h-[40px] flex-1 rounded-xl border border-[#bdd2c3] bg-white px-3 font-mono text-xs font-semibold outline-none focus:border-[#3c8635] sm:min-h-0 sm:flex-none sm:rounded-lg sm:py-2"
            >
              {weekOptions.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onSyncDailyToWeekly}
              className="btn-3d-amber inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold sm:min-h-0 sm:rounded-lg"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Đồng bộ từ Báo cáo ngày</span>
            </button>

            <button
              type="button"
              onClick={onExportWeeklyExcel}
              className="btn-3d-white inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold text-[#255d28] sm:min-h-0 sm:rounded-lg"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#2f7d36]" />
              <span>Xuất Excel tuần</span>
            </button>

            <button
              type="button"
              onClick={onPrintWeekly}
              className="btn-3d-green inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-bold sm:min-h-0 sm:rounded-lg"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>In PDF / Máy in WiFi</span>
            </button>
          </div>
        </div>

        {/* Section Filter Bar */}
        <div className="no-print mt-3">
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-0.5">
            {[
              { id: 'all' as const, label: 'Tất cả tổng hợp' },
              { id: 'labor' as const, label: `Thời tiết & Nhân lực (${summary.savedDayCount}/7)` },
              {
                id: 'equipment' as const,
                label: `Máy, Nhiên liệu & Vật tư (${summary.equipmentSummary.length + summary.materialsSummary.length})`,
              },
              { id: 'boq' as const, label: `Khối lượng BOQ (${activeBoqCount})` },
              { id: 'qa' as const, label: `Nghiệm thu & Nhật ký (${summary.acceptances.length})` },
            ].map((tab) => {
              const active = sectionView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSectionView(tab.id)}
                  className={`min-h-[38px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 text-xs font-bold ${
                    active ? 'btn-3d-green' : 'btn-3d-white text-[#17211b]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Weekly KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#499239] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Công nhân tuần (TT / KH)</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#255d28]">
            {fmtNum(summary.totalActual, 0)} / {fmtNum(summary.totalPlanned, 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#55665c]">
            Đạt <span className="font-mono font-bold">{fmtNum(laborPct, 1)}%</span> ·{' '}
            {summary.savedDayCount}/7 ngày có báo cáo ngày
          </div>
        </div>

        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#e49f24] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Nhiên liệu &amp; Ca máy tuần</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#92400e]">
            {fmtNum(summary.fuelTotals.doUsed, 1)} L DO
          </div>
          <div className="mt-0.5 text-[11px] text-[#55665c]">
            Xăng {fmtNum(summary.fuelTotals.gasUsed, 1)} L · Điện{' '}
            {fmtNum(summary.fuelTotals.elecUsed, 1)} kWh ·{' '}
            <span className="font-mono font-semibold">
              {fmtNum(summary.fuelTotals.totalMachineShifts, 1)} ca
            </span>
          </div>
        </div>

        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#6db043] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Khối lượng BOQ trong tuần</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#255d28]">
            {activeBoqCount} / {cat.boq.length} mục
          </div>
          <div className="mt-0.5 text-[11px] text-[#55665c]">
            {summary.totalEntries} phiếu hiện trường · Phát sinh:{' '}
            <span className="font-mono font-semibold">
              {varStats.variationTotal > 0 ? '+' : ''}
              {fmtVnd(varStats.variationTotal)}
            </span>
          </div>
        </div>

        <div className="card-3d rounded-2xl border-t-[3px] border-t-[#117ba4] p-3.5">
          <div className="text-xs font-semibold text-[#4d6154]">Nghiệm thu &amp; Tiến độ</div>
          <div className="mt-1 font-mono text-lg font-extrabold tabular-nums text-[#15803d]">
            {passedAcceptances} / {summary.acceptances.length} mục đạt
          </div>
          <div className="mt-0.5 text-[11px] text-[#55665c]">
            {schedule.status}
            {schedule.extensionDays > 0 ? ` (+${schedule.extensionDays} ngày GH)` : ''}
          </div>
        </div>
      </div>

      {/* Section 1: Tổng hợp Thời tiết & Nhân lực T2 -> CN */}
      {(sectionView === 'all' || sectionView === 'labor') && (
        <section className="card-3d rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e5d9] pb-2.5">
            <div>
              <h3 className="text-sm font-extrabold text-[#255d28]">
                1. Tổng hợp Thời tiết, Nhân lực &amp; Hoạt động 7 ngày (T2 → CN)
              </h3>
              <p className="text-xs text-[#55665c]">
                Dữ liệu tự động tổng hợp từ từng Báo cáo ngày. Nhấn nút &quot;Mở ngày&quot; để cập
                nhật chi tiết ngoài công trường.
              </p>
            </div>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="space-y-2.5 md:hidden">
            {summary.days.map((d) => (
              <div
                key={d.dateStr}
                className="rounded-xl border border-[#dfe7e2] bg-[#fafcfb] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#17211b]">
                      {d.dayName} ({d.shortDate})
                    </div>
                    <div className="text-[11px] text-[#55665c]">
                      {d.hasSavedLog ? 'Đã nhập báo cáo ngày' : 'Theo kế hoạch tuần'} ·{' '}
                      {d.weather}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDailyDate(d.dateStr)}
                    className="btn-3d-amber no-print inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold"
                  >
                    <ClipboardEdit className="h-3.5 w-3.5" />
                    <span>Mở ngày</span>
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
                  <span>
                    Quân TT/KH:{' '}
                    <strong className="text-[#255d28]">
                      {d.actual}/{d.planned}
                    </strong>
                  </span>
                  <span>
                    Máy: <strong>{d.machineCount}</strong>
                  </span>
                  <span>
                    DO: <strong className="text-[#92400e]">{fmtNum(d.doUsed, 1)} L</strong>
                  </span>
                  <span>
                    Phiếu KL: <strong>{d.entryCount}</strong>
                  </span>
                </div>
                {d.workContent && (
                  <p className="mt-1.5 text-[#3b4e42]">{d.workContent}</p>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-lg border border-[#dfe7e2] md:block">
            <table className="w-full border-collapse bg-white text-xs">
              <thead>
                <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                  <th className="px-2.5 py-2.5">Ngày</th>
                  <th className="px-2.5 py-2.5">Nguồn dữ liệu</th>
                  <th className="px-2.5 py-2.5">Thời tiết (Sáng / Chiều)</th>
                  <th className="px-2.5 py-2.5 text-right">CN KH</th>
                  <th className="px-2.5 py-2.5 text-right">CN TT</th>
                  <th className="px-2.5 py-2.5 text-right">DO (L)</th>
                  <th className="px-2.5 py-2.5 text-right">Phiếu KL</th>
                  <th className="min-w-[220px] px-2.5 py-2.5">Nội dung thi công chính</th>
                  <th className="no-print px-2.5 py-2.5 text-center">Chi tiết ngày</th>
                </tr>
              </thead>
              <tbody>
                {summary.days.map((d) => (
                  <tr key={d.dateStr} className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                    <td className="px-2.5 py-2 font-semibold whitespace-nowrap text-[#17211b]">
                      {d.dayName}{' '}
                      <span className="font-mono text-[#55665c]">({d.shortDate})</span>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-semibold ${
                          d.hasSavedLog ? 'text-[#15803d]' : 'text-[#64748b]'
                        }`}
                      >
                        {d.hasSavedLog ? 'Từ Báo cáo ngày' : 'Theo KH tuần'}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-[#17211b]">
                      {d.weather}
                      {d.temperature ? ` · ${d.temperature}` : ''}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {fmtNum(d.planned, 0)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-[#255d28]">
                      {fmtNum(d.actual, 0)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-[#92400e]">
                      {d.doUsed > 0 ? fmtNum(d.doUsed, 1) : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {d.entryCount > 0 ? d.entryCount : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-[#3b4e42]">{d.workContent || '—'}</td>
                    <td className="no-print px-2.5 py-2 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenDailyDate(d.dateStr)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1 text-[11px] font-bold text-[#255d28] hover:bg-[#eef3f0]"
                      >
                        <ClipboardEdit className="h-3 w-3" />
                        <span>Mở ngày</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#f0f5f2] font-bold text-[#17211b]">
                  <td colSpan={3} className="px-2.5 py-2.5">
                    Tổng cộng tuần ({summary.savedDayCount}/7 ngày đã lập nhật ký ngày)
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">
                    {fmtNum(summary.totalPlanned, 0)}
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-[#255d28]">
                    {fmtNum(summary.totalActual, 0)}
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-[#92400e]">
                    {fmtNum(summary.fuelTotals.doUsed, 1)}
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">
                    {summary.totalEntries}
                  </td>
                  <td colSpan={2} className="px-2.5 py-2.5 text-[#55665c]">
                    Đạt {fmtNum(laborPct, 1)}% nhân lực kế hoạch
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* Section 2: Tổng hợp Máy thi công & Nhiên liệu từ Báo cáo ngày (+ Vật tư tuần) */}
      {(sectionView === 'all' || sectionView === 'equipment') && (
        <section className="card-3d rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e5d9] pb-2.5">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#255d28]">
                <Fuel className="h-4 w-4 text-[#b46c0a]" />
                <span>2. Tổng hợp Máy thi công &amp; Nhiên liệu trong tuần (từ Báo cáo ngày)</span>
              </h3>
              <p className="text-xs text-[#55665c]">
                Dầu DO: <strong className="font-mono">{fmtNum(summary.fuelTotals.doUsed, 1)} L</strong>{' '}
                (Cấp mới {fmtNum(summary.fuelTotals.doRefill, 1)} L) · Xăng:{' '}
                <strong className="font-mono">{fmtNum(summary.fuelTotals.gasUsed, 1)} L</strong> · Điện:{' '}
                <strong className="font-mono">{fmtNum(summary.fuelTotals.elecUsed, 1)} kWh</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMaterialsLedger((v) => !v)}
              className="btn-3d-white no-print inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold text-[#255d28]"
            >
              <PackagePlus className="h-3.5 w-3.5 text-[#2f7d36]" />
              <span>
                {showMaterialsLedger
                  ? 'Ẩn bảng Vật tư nhập tuần'
                  : `Vật tư nhập tuần (${bundle.materials.length})`}
              </span>
            </button>
          </div>

          {summary.equipmentSummary.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#cfdcd3] bg-[#f9fbfa] p-4 text-xs text-[#55665c]">
              <span>
                Chưa có nhật ký ngày nào ghi nhận máy thi công trong tuần {week}. Nhập máy &amp;
                nhiên liệu ở tab Báo cáo ngày để tự động tổng hợp vào đây.
              </span>
              <button
                type="button"
                onClick={() => onOpenDailyDate(summary.startStr)}
                className="btn-3d-amber no-print inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold"
              >
                <ClipboardEdit className="h-3.5 w-3.5" />
                <span>Nhập máy &amp; nhiên liệu ngày</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
              <table className="w-full border-collapse bg-white text-xs">
                <thead>
                  <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                    <th className="px-2.5 py-2.5">Loại máy / Thiết bị</th>
                    <th className="px-2.5 py-2.5 text-right">Số ngày</th>
                    <th className="px-2.5 py-2.5 text-right">SL tối đa/ngày</th>
                    <th className="px-2.5 py-2.5 text-right">Tổng thời lượng</th>
                    <th className="px-2.5 py-2.5">Nhiên liệu</th>
                    <th className="px-2.5 py-2.5 text-right">Tiêu thụ tuần</th>
                    <th className="px-2.5 py-2.5 text-right">Cấp mới tuần</th>
                    <th className="px-2.5 py-2.5 text-right">Định mức TB</th>
                    <th className="px-2.5 py-2.5">Phạm vi phục vụ</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.equipmentSummary.map((eq) => {
                    const fuelUnit =
                      eq.fuelType === 'Điện'
                        ? 'kWh'
                        : eq.fuelType === 'Không dùng'
                          ? ''
                          : 'L';
                    const avgRate =
                      eq.totalTimeUnits > 0 ? eq.totalFuelUsed / eq.totalTimeUnits : 0;
                    return (
                      <tr key={eq.key} className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                        <td className="min-w-[200px] px-2.5 py-2 font-semibold text-[#17211b]">
                          {eq.machineName}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {eq.daysWorked}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {eq.maxCountPerDay}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-[#255d28]">
                          {fmtNum(eq.totalTimeUnits, 1)} {eq.unitTime}
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap">{eq.fuelType}</td>
                        <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-[#92400e]">
                          {eq.fuelType === 'Không dùng'
                            ? '—'
                            : `${fmtNum(eq.totalFuelUsed, 1)} ${fuelUnit}`}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {eq.fuelType === 'Không dùng' || eq.totalFuelRefilled === 0
                            ? '—'
                            : `${fmtNum(eq.totalFuelRefilled, 1)} ${fuelUnit}`}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums text-[#55665c]">
                          {eq.fuelType === 'Không dùng'
                            ? '—'
                            : `${fmtNum(avgRate, 1)} ${fuelUnit}/${eq.unitTime}`}
                        </td>
                        <td className="px-2.5 py-2 text-[#55665c]">
                          {eq.notes.join('; ') || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* 2B. Tổng hợp Vật tư nhập & sử dụng từ Báo cáo ngày (T2 -> CN) */}
          <div className="mt-4 border-t border-[#dfe7e2] pt-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#255d28]">
                  <Package className="h-3.5 w-3.5 text-[#2f7d36]" />
                  <span>
                    2B. Tổng hợp Vật tư nhập &amp; sử dụng trong tuần từ Báo cáo ngày (
                    {summary.materialsSummary.length} loại)
                  </span>
                </h4>
                <p className="text-[11px] text-[#55665c]">
                  Tự động cộng dồn từ Mục 4 Vật tư của 7 ngày T2 → CN.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenDailyDate(summary.startStr)}
                className="btn-3d-white no-print inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold text-[#255d28]"
              >
                <ClipboardEdit className="h-3.5 w-3.5" />
                <span>Nhập vật tư ngày</span>
              </button>
            </div>

            {summary.materialsSummary.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#cfdcd3] bg-[#f9fbfa] p-3.5 text-xs text-[#55665c]">
                <span>
                  Chưa có báo cáo ngày nào ghi nhận vật tư nhập/sử dụng trong tuần {week}. Nhập tại
                  Mục 4 (Vật tư) của Tab Báo cáo ngày để tự động tổng hợp vào đây.
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
                <table className="w-full border-collapse bg-white text-xs">
                  <thead>
                    <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                      <th className="w-24 px-2.5 py-2">Mã VT</th>
                      <th className="min-w-[200px] px-2.5 py-2">Tên vật tư / Quy cách</th>
                      <th className="w-16 px-2.5 py-2">ĐV</th>
                      <th className="w-20 px-2.5 py-2 text-right">Số ngày</th>
                      <th className="w-28 px-2.5 py-2 text-right">Tổng nhập tuần</th>
                      <th className="w-28 px-2.5 py-2 text-right">Tổng dùng tuần</th>
                      <th className="min-w-[160px] px-2.5 py-2">Nguồn cấp / Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.materialsSummary.map((mat) => (
                      <tr key={mat.key} className="border-b border-[#dfe7e2] last:border-b-0 hover:bg-[#f9fbfa]">
                        <td className="px-2.5 py-2 font-mono font-semibold text-[#28572b]">
                          {mat.code || '—'}
                        </td>
                        <td className="px-2.5 py-2 font-semibold text-[#17211b]">
                          {mat.materialName}
                        </td>
                        <td className="px-2.5 py-2 text-[#55665c]">{mat.unit}</td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {mat.daysCount}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-[#255d28]">
                          {fmtNum(mat.totalInQty)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-[#92400e]">
                          {fmtNum(mat.totalUsedQty)}
                        </td>
                        <td className="px-2.5 py-2 text-[#55665c]">
                          {mat.notes.join('; ') || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Optional expandable Weekly Materials Ledger */}
          {showMaterialsLedger && (
            <div className="mt-4 border-t border-[#dfe7e2] pt-4">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#255d28]">
                Bảng theo dõi Vật tư nhập về công trường tuần {week} ({bundle.materials.length} mục)
              </h4>

              <form
                onSubmit={handleAddMaterial}
                className="no-print mb-3 grid grid-cols-1 gap-2 rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-3 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={matCode}
                  onChange={(e) => setMatCode(e.target.value)}
                  placeholder={`VT-${String(bundle.materials.length + 1).padStart(2, '0')}`}
                  className="rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 font-mono text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  value={matName}
                  onChange={(e) => setMatName(e.target.value)}
                  placeholder="Tên vật tư nhập tuần (đá dăm, cát đen, BT...)"
                  className="rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                />
                <input
                  type="text"
                  value={matUnit}
                  onChange={(e) => setMatUnit(e.target.value)}
                  placeholder="ĐV"
                  className="rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs sm:col-span-1"
                />
                <input
                  type="number"
                  step="any"
                  value={matQty}
                  onChange={(e) => setMatQty(e.target.value)}
                  placeholder="Số lượng"
                  className="rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-xs sm:col-span-2"
                />
                <div className="flex gap-1.5 sm:col-span-3">
                  <input
                    type="text"
                    value={matNote}
                    onChange={(e) => setMatNote(e.target.value)}
                    placeholder="Ghi chú"
                    className="min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="btn-3d-green shrink-0 cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold"
                  >
                    Thêm
                  </button>
                </div>
              </form>

              <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
                <table className="w-full border-collapse bg-white text-xs">
                  <thead>
                    <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold">
                      <th className="px-2.5 py-2">Mã</th>
                      <th className="px-2.5 py-2">Tên vật tư / thiết bị</th>
                      <th className="px-2.5 py-2">ĐV</th>
                      <th className="px-2.5 py-2 text-right">KL / SL tuần</th>
                      <th className="px-2.5 py-2">Ghi chú</th>
                      <th className="no-print px-2 py-2 text-center">Xóa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bundle.materials.map((m, idx) => (
                      <tr key={idx} className="border-b border-[#dfe7e2] last:border-b-0">
                        <td className="px-2.5 py-1.5 font-mono font-semibold text-[#28572b]">
                          {m[0]}
                        </td>
                        <td className="px-2.5 py-1.5 font-medium">{m[1]}</td>
                        <td className="px-2.5 py-1.5 text-[#55665c]">{m[2]}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono font-bold tabular-nums">
                          {fmtNum(m[3])}
                        </td>
                        <td className="px-2.5 py-1.5 text-[#55665c]">{m[4]}</td>
                        <td className="no-print px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              onChangeMaterials(bundle.materials.filter((_, i) => i !== idx))
                            }
                            className="cursor-pointer rounded p-1 text-[#55665c] hover:text-[#a62626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Section 3: Tổng hợp Khối lượng & Quy đổi BOQ trong tuần */}
      {(sectionView === 'all' || sectionView === 'boq') && (
        <section className="card-3d rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e5d9] pb-2.5">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#255d28]">
                <ClipboardList className="h-4 w-4 text-[#2f7d36]" />
                <span>
                  3. Tổng hợp Khối lượng BOQ thực hiện tuần {week} ({activeBoqCount} đầu mục)
                </span>
              </h3>
              <p className="text-xs text-[#55665c]">
                Tổng hợp tự động từ toàn bộ phiếu công việc ngày T2–CN, gồm phát sinh so với BOQ hợp
                đồng.
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <select
                value={boqFilter}
                onChange={(e) => setBoqFilter(e.target.value as 'active' | 'period' | 'all')}
                className="rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-semibold outline-none"
              >
                <option value="active">Chỉ đầu mục có KL tuần ({activeBoqCount})</option>
                <option value="period">Đầu mục đã có Lũy kế kỳ này ({periodBoqCount})</option>
                <option value="all">Toàn bộ bảng BOQ ({cat.boq.length})</option>
              </select>
              <button
                type="button"
                onClick={onExportCsv}
                className="btn-3d-white inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <FileDown className="h-3.5 w-3.5 text-[#255d28]" />
                <span>CSV BOQ</span>
              </button>
              <button
                type="button"
                onClick={onOpenBoqTab}
                className="btn-3d-white inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold text-[#255d28]"
              >
                <ClipboardList className="h-3.5 w-3.5 text-[#2f7d36]" />
                <span>Mở bảng BOQ đầy đủ</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
            <table className="w-full border-collapse bg-white text-xs">
              <thead>
                <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                  <th className="px-2.5 py-2.5">STT</th>
                  <th className="min-w-[220px] px-2.5 py-2.5">Đầu mục BOQ</th>
                  <th className="px-2.5 py-2.5">ĐV</th>
                  <th className="px-2.5 py-2.5 text-right">KL HĐ</th>
                  <th className="px-2.5 py-2.5 text-right">Phát sinh</th>
                  <th className="px-2.5 py-2.5 text-right">KL sau ĐC</th>
                  {DAY_LABELS.map((d) => (
                    <th key={d} className="px-2 py-2.5 text-right">
                      {d}
                    </th>
                  ))}
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">KL tuần</th>
                  <th
                    className="px-2.5 py-2.5 text-right whitespace-nowrap text-[#0c5c7c]"
                    title="Tổng khối lượng các báo cáo ngày ghi nhận từ đầu kỳ đến cuối tuần đang xem"
                  >
                    Lũy kế kỳ này
                  </th>
                  <th
                    className="px-2.5 py-2.5 text-right whitespace-nowrap"
                    title="Tổng lũy kế = Đã thực hiện (hồ sơ) + Lũy kế kỳ này"
                  >
                    Tổng lũy kế
                  </th>
                  <th className="px-2.5 py-2.5 text-right whitespace-nowrap">% Sau ĐC</th>
                </tr>
              </thead>
              <tbody>
                {boqRows.length === 0 ? (
                  <tr>
                    <td colSpan={17} className="px-3 py-6 text-center text-[#55665c]">
                      Tuần {week} chưa ghi nhận khối lượng BOQ nào từ Báo cáo ngày.
                    </td>
                  </tr>
                ) : (
                  boqRows.map((l) => {
                    const w = ag.wk[String(l.r)] || 0;
                    const periodCum = ag.cum[String(l.r)] || 0;
                    const base = (l.prev || 0) + (l.cur || 0);
                    const cum = base + periodCum;
                    const vq = Number(l.varQty) || 0;
                    const adjHd = Math.max(0, (l.hd || 0) + vq);
                    const d = ag.days[String(l.r)] || [0, 0, 0, 0, 0, 0, 0];
                    const pct = adjHd > 0 ? (cum / adjHd) * 100 : 0;

                    return (
                      <tr key={l.r} className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                        <td className="px-2.5 py-2 font-mono whitespace-nowrap">{l.stt}</td>
                        <td className="px-2.5 py-2 font-semibold text-[#17211b]">{l.name}</td>
                        <td className="px-2.5 py-2 text-[#55665c]">{l.unit}</td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {fmtNum(l.hd)}
                        </td>
                        <td
                          className={`px-2.5 py-2 text-right font-mono tabular-nums ${
                            vq > 0 ? 'font-bold text-[#b45309]' : vq < 0 ? 'font-bold text-[#15803d]' : 'text-[#55665c]'
                          }`}
                        >
                          {vq !== 0 ? `${vq > 0 ? '+' : ''}${fmtNum(vq)}` : '—'}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums">
                          {fmtNum(adjHd)}
                        </td>
                        {d.map((val, i) => (
                          <td
                            key={i}
                            className="px-2 py-2 text-right font-mono tabular-nums text-[#55665c]"
                          >
                            {val ? fmtNum(val) : ''}
                          </td>
                        ))}
                        <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-[#255d28]">
                          {fmtNum(w)}
                        </td>
                        <td className="bg-[#f4fafe] px-2.5 py-2 text-right font-mono font-extrabold tabular-nums text-[#0c5c7c]">
                          {fmtNum(periodCum)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums">
                          {fmtNum(cum)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                          {fmtNum(pct, 1)}%
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Section 4: Nghiệm thu ngày, Ảnh chụp & Vướng mắc trong tuần */}
      {(sectionView === 'all' || sectionView === 'qa') && (
        <section className="card-3d rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e5d9] pb-2.5">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#255d28]">
                <CheckCircle2 className="h-4 w-4 text-[#2f7d36]" />
                <span>
                  4. Nghiệm thu hoàn thành, Hình ảnh &amp; Vướng mắc từ Báo cáo ngày ({summary.acceptances.length} mục NT)
                </span>
              </h3>
              <p className="text-xs text-[#55665c]">
                Tổng hợp toàn bộ biên bản nghiệm thu, hình ảnh và tồn tại được ghi nhận trong 7 ngày
                qua.
              </p>
            </div>
            {summary.acceptances.length > 0 && (
              <button
                type="button"
                onClick={() => onSyncAcceptancesToWeeklyQa(summary.acceptances)}
                className="btn-3d-amber no-print inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Đưa tất cả vào Tab Nghiệm thu</span>
              </button>
            )}
          </div>

          {summary.acceptances.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cfdcd3] bg-[#f9fbfa] p-4 text-xs text-[#55665c]">
              Chưa có mục nghiệm thu nào được ghi trong Báo cáo ngày tuần {week}.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
              <table className="w-full border-collapse bg-white text-xs">
                <thead>
                  <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                    <th className="px-2.5 py-2">Ngày</th>
                    <th className="px-2.5 py-2">Công việc hoàn thành</th>
                    <th className="px-2.5 py-2">Vị trí / Lý trình</th>
                    <th className="px-2.5 py-2">Khối lượng NT</th>
                    <th className="px-2.5 py-2">TVGS / Giờ</th>
                    <th className="px-2.5 py-2">Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.acceptances.map(({ date: accDate, item }) => (
                    <tr key={item.id} className="border-b border-[#dfe7e2] last:border-b-0">
                      <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                        {fmtDateVn(accDate)}
                      </td>
                      <td className="px-2.5 py-2 font-semibold text-[#17211b]">
                        {item.workName}
                      </td>
                      <td className="px-2.5 py-2 text-[#55665c]">{item.location || '—'}</td>
                      <td className="px-2.5 py-2">{item.completedQty || '—'}</td>
                      <td className="px-2.5 py-2 text-[#55665c]">
                        {[item.acceptanceTime, item.tvgsPerson].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="px-2.5 py-2 font-bold whitespace-nowrap">
                        <span
                          className={
                            item.result === 'Đạt - Nghiệm thu'
                              ? 'text-[#15803d]'
                              : item.result === 'Chưa đạt - Làm lại'
                                ? 'text-[#dc2626]'
                                : 'text-[#b45309]'
                          }
                        >
                          {item.result}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {summary.issueNotes.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-[#dfe7e2] pt-3">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#55665c]">
                Tổng hợp vướng mắc &amp; kiến nghị theo ngày
              </h4>
              {summary.issueNotes.map((n, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-[#dfe7e2] bg-[#f9fbfa] px-3 py-2 text-xs text-[#17211b]"
                >
                  <span className="font-mono font-bold text-[#255d28]">{fmtDateVn(n.date)}</span>
                  {n.engineerName ? ` · KS: ${n.engineerName}` : ''}:{' '}
                  {[n.weatherNote, n.siteIssueNote].filter(Boolean).join(' — ')}
                </div>
              ))}
            </div>
          )}

          {summary.photos.length > 0 && (
            <div className="mt-4 border-t border-[#dfe7e2] pt-3">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#55665c]">
                <Camera className="h-3.5 w-3.5 text-[#2f7d36]" />
                <span>Hình ảnh hiện trường ghi nhận từ Báo cáo ngày ({summary.photos.length} ảnh)</span>
              </h4>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
                {summary.photos.map(({ date: pDate, item }) => (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-[#dfe7e2] bg-[#f9fbfa]"
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.caption || 'Ảnh công trường'}
                      className="h-24 w-full object-cover"
                    />
                    <div className="px-2 py-1.5 text-[10px]">
                      <div className="font-mono font-bold text-[#255d28]">
                        {fmtDateVn(pDate)}
                      </div>
                      <div className="truncate text-[#55665c]">
                        {item.location || item.caption || 'Hiện trường'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
