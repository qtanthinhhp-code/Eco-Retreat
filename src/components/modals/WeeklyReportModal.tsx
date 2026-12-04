import React, { useMemo, useState } from 'react';
import { BarChart3, FileDown, FileSpreadsheet, Printer, X } from 'lucide-react';
import type { Project } from '../../types';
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

interface WeeklyReportModalProps {
  open: boolean;
  project: Project;
  week: string;
  onSelectWeek: (week: string) => void;
  onExportCsv: () => void;
  onExportWeeklyExcel: () => void;
  onClose: () => void;
}

export const WeeklyReportModal: React.FC<WeeklyReportModalProps> = ({
  open,
  project,
  week,
  onSelectWeek,
  onExportCsv,
  onExportWeeklyExcel,
  onClose,
}) => {
  const [view, setView] = useState<'sum' | 'detail' | 'log'>('sum');
  const [filter, setFilter] = useState<'active' | 'period' | 'all'>('active');

  const cat = useMemo(() => getCat(project), [project]);
  const ag = useMemo(() => aggregate(project, week), [project, week]);
  const bundle = useMemo(() => getWeekBundle(project, week), [project, week]);
  const schedule = useMemo(() => getProjectSchedule(project), [project]);
  const varStats = useMemo(() => computeBoqVariationStats(cat.boq), [cat.boq]);
  const weekOptions = useMemo(() => buildWeekOptions(), []);

  const lines = useMemo(
    () =>
      cat.boq.filter((l) => {
        if (filter === 'all') return true;
        if (filter === 'period') return (ag.cum[String(l.r)] || 0) > 0;
        return (ag.wk[String(l.r)] || 0) > 0;
      }),
    [cat.boq, filter, ag.wk, ag.cum]
  );

  const nActive = useMemo(
    () => cat.boq.filter((l) => (ag.wk[String(l.r)] || 0) > 0).length,
    [cat.boq, ag.wk]
  );

  const dailySummary = useMemo(
    () => aggregateWeeklyFromDaily(project, week),
    [project, week]
  );
  const laborTotal = dailySummary.totalActual;
  const weeklyFuel = dailySummary.fuelTotals;

  if (!open) return null;

  const handlePrintWeekly = () => {
    document.body.classList.add('print-weekly');
    const cleanup = () => document.body.classList.remove('print-weekly');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
  };

  const sortedEntries = ag.inWeek.slice().sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div
      id="weeklyModalBackdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        id="weeklyModalCard"
        className="card-3d max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print mb-4 flex items-center justify-between border-b border-[#dfe7e2] pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#28572b]" />
            <h3 className="text-base font-bold text-[#28572b]">Báo cáo tuần công trường</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-[#55665c] hover:bg-[#eef3f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="no-print mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Tuần báo cáo</label>
            <select
              value={week}
              onChange={(e) => onSelectWeek(e.target.value)}
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#3b7a3e]"
            >
              {weekOptions.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Kiểu hiển thị</label>
            <select
              value={view}
              onChange={(e) => setView(e.target.value as 'sum' | 'detail' | 'log')}
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            >
              <option value="sum">Tổng hợp theo đầu mục</option>
              <option value="detail">Chi tiết theo ngày (T2–CN)</option>
              <option value="log">Nhật ký hạng mục thi công</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Lọc đầu mục</label>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as 'active' | 'period' | 'all')}
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            >
              <option value="active">Chỉ đầu mục có KL trong tuần</option>
              <option value="period">Đầu mục đã có Lũy kế kỳ này</option>
              <option value="all">Tất cả đầu mục</option>
            </select>
          </div>
        </div>

        <div className="mb-3 space-y-1">
          <div className="text-sm font-bold text-[#17211b]">
            Dự án: <span className="text-[#28572b]">{project.name}</span>
          </div>
          <div className="text-xs text-[#55665c]">
            Tuần báo cáo: <span className="font-mono font-semibold">{week}</span> ({fmtDateVn(ag.a)} →{' '}
            {fmtDateVn(ag.b)}) · Nhà thầu: {cat.meta.nhathau || 'Công ty TNHH Hà Xanh House'}
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-2.5">
          <div className="rounded-lg border border-[#dfe7e2] bg-[#f0f5f2] px-3 py-1.5 text-xs">
            Hạng mục ghi nhận: <strong className="font-mono text-[#28572b]">{ag.inWeek.length}</strong>
          </div>
          <div className="rounded-lg border border-[#dfe7e2] bg-[#f0f5f2] px-3 py-1.5 text-xs">
            Đầu mục BOQ có KL: <strong className="font-mono text-[#28572b]">{nActive}</strong>
          </div>
          <div className="rounded-lg border border-[#dfe7e2] bg-[#f0f5f2] px-3 py-1.5 text-xs">
            Tổng công nhân thực tế:{' '}
            <strong className="font-mono text-[#28572b]">{fmtNum(laborTotal, 0)}</strong>
          </div>
          {(weeklyFuel.doUsed > 0 || weeklyFuel.gasUsed > 0) && (
            <div className="rounded-lg border border-[#dfe7e2] bg-[#f0f5f2] px-3 py-1.5 text-xs">
              Nhiên liệu tuần: Dầu DO{' '}
              <strong className="font-mono text-[#92400e]">{fmtNum(weeklyFuel.doUsed, 1)} L</strong>
              {weeklyFuel.gasUsed > 0 && (
                <>
                  {' '}· Xăng{' '}
                  <strong className="font-mono text-[#28572b]">
                    {fmtNum(weeklyFuel.gasUsed, 1)} L
                  </strong>
                </>
              )}
            </div>
          )}
          <div className="rounded-lg border border-[#f4d186] bg-[#fffaf0] px-3 py-1.5 text-xs">
            Tiến độ:{' '}
            <strong className="text-[#92400e]">{schedule.status}</strong>
            {schedule.extensionDays > 0 && (
              <span className="ml-1 font-mono text-[11px] font-bold text-[#b45309]">
                (Gia hạn +{schedule.extensionDays}đ → {fmtDateVn(schedule.extendedEndDate)})
              </span>
            )}
          </div>
          {varStats.changedCount > 0 && (
            <div className="rounded-lg border border-[#bae6fd] bg-[#f0f9ff] px-3 py-1.5 text-xs">
              Phát sinh BOQ: <strong className="font-mono text-[#075985]">{varStats.changedCount}</strong> mục (
              <strong className="font-mono text-[#075985]">
                {varStats.variationTotal > 0 ? '+' : ''}
                {fmtVnd(varStats.variationTotal)}
              </strong>
              )
            </div>
          )}
        </div>

        {view === 'log' ? (
          sortedEntries.length === 0 ? (
            <div className="rounded-lg border border-[#dfe7e2] bg-[#f9fbfa] p-6 text-center text-sm text-[#55665c]">
              Chưa có hạng mục nào được ghi nhận trong tuần này.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
              <table className="w-full border-collapse bg-white text-xs">
                <thead>
                  <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                    <th className="px-3 py-2">Ngày</th>
                    <th className="px-3 py-2">Hạng mục thi công</th>
                    <th className="px-3 py-2">Khối lượng ghi nhận</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedEntries.map((e) => (
                    <tr key={e.id} className="border-b border-[#dfe7e2] last:border-b-0">
                      <td className="px-3 py-2 font-mono whitespace-nowrap">
                        {fmtDateVn(e.date)}
                      </td>
                      <td className="px-3 py-2 font-medium text-[#17211b]">{e.title}</td>
                      <td className="px-3 py-2">
                        {Object.keys(e.q).map((k) => {
                          const l = cat.boq.find((x) => String(x.r) === k);
                          if (!l) return null;
                          return (
                            <div key={k} className="py-0.5">
                              {l.name}:{' '}
                              <strong className="font-mono tabular-nums">
                                {fmtNum(e.q[k])}
                              </strong>{' '}
                              {l.unit}
                            </div>
                          );
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
            <table className="w-full border-collapse bg-white text-xs">
              <thead>
                <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                  <th className="px-2.5 py-2">STT</th>
                  <th className="px-2.5 py-2">Đầu mục BOQ</th>
                  <th className="px-2.5 py-2">ĐV</th>
                  <th className="px-2.5 py-2 text-right">KL hợp đồng</th>
                  <th className="px-2.5 py-2 text-right">Phát sinh</th>
                  <th className="px-2.5 py-2 text-right">KL sau ĐC</th>
                  {view === 'detail' &&
                    DAY_LABELS.map((d) => (
                      <th key={d} className="px-2 py-2 text-right">
                        {d}
                      </th>
                    ))}
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">KL tuần</th>
                  <th
                    className="px-2.5 py-2 text-right whitespace-nowrap text-[#0c5c7c]"
                    title="Tổng khối lượng từ các báo cáo ngày đến cuối tuần"
                  >
                    Lũy kế kỳ này
                  </th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">Tổng lũy kế</th>
                  <th className="px-2.5 py-2 text-right whitespace-nowrap">% Sau ĐC</th>
                </tr>
              </thead>
              <tbody>
                {lines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={view === 'detail' ? 17 : 10}
                      className="px-3 py-6 text-center text-[#55665c]"
                    >
                      Không có dòng phù hợp trong tuần này.
                    </td>
                  </tr>
                ) : (
                  lines.map((l) => {
                    const w = ag.wk[String(l.r)] || 0;
                    const periodCum = ag.cum[String(l.r)] || 0;
                    const base = (l.prev || 0) + (l.cur || 0);
                    const cum = base + periodCum;
                    const vq = Number(l.varQty) || 0;
                    const adjHd = Math.max(0, (l.hd || 0) + vq);
                    const d = ag.days[String(l.r)] || [0, 0, 0, 0, 0, 0, 0];
                    const pct = adjHd > 0 ? (cum / adjHd) * 100 : 0;

                    return (
                      <tr key={l.r} className="border-b border-[#dfe7e2] last:border-b-0 hover:bg-[#f9fbfa]">
                        <td className="px-2.5 py-2 font-mono">{l.stt}</td>
                        <td className="min-w-[220px] px-2.5 py-2">
                          <div className="font-semibold text-[#17211b]">{l.name}</div>
                          {(l.s2 || l.s3) && (
                            <div className="text-[11px] text-[#55665c]">
                              {[l.s2, l.s3].filter(Boolean).join(' › ')}
                            </div>
                          )}
                        </td>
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
                        {view === 'detail' &&
                          d.map((val, idx) => (
                            <td
                              key={idx}
                              className="px-2 py-2 text-right font-mono tabular-nums text-[#55665c]"
                            >
                              {val ? fmtNum(val) : ''}
                            </td>
                          ))}
                        <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-[#28572b]">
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
        )}

        <div className="no-print mt-4 flex flex-wrap justify-end gap-2 border-t border-[#d5e5d9] pt-3 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="btn-3d-white min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold sm:min-h-0 sm:rounded-lg"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="btn-3d-white inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold sm:min-h-0 sm:rounded-lg"
          >
            <FileDown className="h-4 w-4 text-[#28572b]" />
            <span>Xuất CSV BOQ</span>
          </button>
          <button
            type="button"
            onClick={onExportWeeklyExcel}
            className="btn-3d-amber inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold sm:min-h-0 sm:rounded-lg"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Xuất Excel tuần (.xls)</span>
          </button>
          <button
            type="button"
            onClick={handlePrintWeekly}
            className="btn-3d-green inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold sm:min-h-0 sm:rounded-lg"
          >
            <Printer className="h-4 w-4" />
            <span>In PDF / Máy in WiFi (Tuần)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
