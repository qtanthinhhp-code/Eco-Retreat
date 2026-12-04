import React, { useEffect, useState } from 'react';
import { CalendarClock, Check, Plus, Trash2, X } from 'lucide-react';
import type {
  ProjectSchedule,
  ScheduleExtensionRecord,
  ScheduleMilestone,
  ScheduleStatus,
} from '../../types';
import { addDaysYmd, diffDaysYmd, fmtDateVn, todayStr } from '../../utils/calculations';

interface ScheduleModalProps {
  open: boolean;
  projectName: string;
  schedule: ProjectSchedule;
  boqComputedPct: number;
  onSave: (next: ProjectSchedule) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const STATUS_OPTIONS: ScheduleStatus[] = [
  'Đúng tiến độ',
  'Vượt tiến độ',
  'Chậm tiến độ',
  'Đang gia hạn tiến độ',
];

export const ScheduleModal: React.FC<ScheduleModalProps> = ({
  open,
  projectName,
  schedule,
  boqComputedPct,
  onSave,
  onClose,
  onToast,
}) => {
  const [draft, setDraft] = useState<ProjectSchedule>(schedule);

  // New extension quick form
  const [extNo, setExtNo] = useState('');
  const [extDays, setExtDays] = useState('15');
  const [extStatus, setExtStatus] = useState<ScheduleExtensionRecord['status']>('Đề xuất');
  const [extReason, setExtReason] = useState('');

  // New milestone quick form
  const [msName, setMsName] = useState('');
  const [msStart, setMsStart] = useState(schedule.startDate);
  const [msEnd, setMsEnd] = useState(schedule.contractEndDate);
  const [msPct, setMsPct] = useState('0');

  useEffect(() => {
    if (open) {
      setDraft(JSON.parse(JSON.stringify(schedule)) as ProjectSchedule);
      setMsStart(schedule.startDate);
      setMsEnd(schedule.contractEndDate);
    }
  }, [open, schedule]);

  if (!open) return null;

  const contractDays = Math.max(0, diffDaysYmd(draft.startDate, draft.contractEndDate));
  const today = todayStr();
  const elapsedDays = Math.max(0, diffDaysYmd(draft.startDate, today));
  const remainingToExtended = diffDaysYmd(today, draft.extendedEndDate);
  const effectivePct =
    draft.actualProgressPct !== null ? draft.actualProgressPct : Number(boqComputedPct.toFixed(1));

  const handleAddExtension = () => {
    const days = Math.max(1, Math.round(Number(extDays) || 0));
    const totalExtDays = (Number(draft.extensionDays) || 0) + days;
    const baseEnd = draft.contractEndDate || today;
    const newEnd = addDaysYmd(baseEnd, totalExtDays);

    const record: ScheduleExtensionRecord = {
      id: `ext_${Date.now()}`,
      decisionNo: extNo.trim() || `PLGH-${String(draft.extensions.length + 1).padStart(2, '0')}`,
      extensionDays: days,
      newEndDate: newEnd,
      status: extStatus,
      reason: extReason.trim() || 'Mưa kéo dài / Vướng mặt bằng / Phát sinh khối lượng ngoài HĐ',
    };

    setDraft((cur) => ({
      ...cur,
      extensionDays: totalExtDays,
      extendedEndDate: newEnd,
      status: cur.status === 'Đúng tiến độ' ? 'Đang gia hạn tiến độ' : cur.status,
      extensions: [...cur.extensions, record],
    }));
    setExtNo('');
    setExtReason('');
    onToast(`Đã thêm đợt gia hạn +${days} ngày (HT mới: ${fmtDateVn(newEnd)}).`);
  };

  const handleRemoveExtension = (id: string) => {
    setDraft((cur) => {
      const nextList = cur.extensions.filter((x) => x.id !== id);
      const summedDays = nextList.reduce((s, x) => s + (Number(x.extensionDays) || 0), 0);
      const newEnd = addDaysYmd(cur.contractEndDate, summedDays);
      return {
        ...cur,
        extensions: nextList,
        extensionDays: summedDays,
        extendedEndDate: newEnd,
      };
    });
  };

  const handleAddMilestone = () => {
    const trimmed = msName.trim();
    if (!trimmed) {
      onToast('Vui lòng nhập tên hạng mục tiến độ.');
      return;
    }
    const item: ScheduleMilestone = {
      id: `ms_${Date.now()}`,
      name: trimmed,
      plannedStart: msStart || draft.startDate,
      plannedEnd: msEnd || draft.contractEndDate,
      extendedEnd: msEnd || draft.extendedEndDate,
      progressPct: Math.min(100, Math.max(0, Number(msPct) || 0)),
      note: '',
    };
    setDraft((cur) => ({
      ...cur,
      milestones: [...cur.milestones, item],
    }));
    setMsName('');
    setMsPct('0');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-3d max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl p-4 shadow-2xl sm:rounded-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-[#c4d8ca] sm:hidden" />

        <div className="mb-4 flex items-center justify-between border-b border-[#d5e5d9] pb-3">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-5 w-5 text-[#255d28]" />
            <div>
              <h3 className="text-base font-extrabold text-[#255d28]">
                Cập nhật tiến độ &amp; Gia hạn tiến độ hợp đồng
              </h3>
              <p className="text-xs text-[#4d6154]">{projectName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tiến độ"
            className="btn-3d-slate flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="card-3d-sub rounded-xl p-3">
              <div className="text-[11px] font-semibold text-[#4d6154]">Thời gian HĐ gốc</div>
              <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#17211b]">
                {contractDays} ngày
              </div>
              <div className="text-[11px] text-[#55665c]">Đã trôi qua: {elapsedDays} ngày</div>
            </div>
            <div className="card-3d-sub rounded-xl p-3">
              <div className="text-[11px] font-semibold text-[#4d6154]">Tổng gia hạn</div>
              <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#b46c0a]">
                +{draft.extensionDays} ngày
              </div>
              <div className="text-[11px] text-[#55665c]">{draft.extensions.length} đợt phụ lục</div>
            </div>
            <div className="card-3d-sub rounded-xl p-3">
              <div className="text-[11px] font-semibold text-[#4d6154]">Hạn hoàn thành mới</div>
              <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#255d28]">
                {fmtDateVn(draft.extendedEndDate)}
              </div>
              <div className="text-[11px] text-[#55665c]">
                {remainingToExtended >= 0
                  ? `Còn ${remainingToExtended} ngày`
                  : `Quá hạn ${Math.abs(remainingToExtended)} ngày`}
              </div>
            </div>
            <div className="card-3d-sub rounded-xl p-3">
              <div className="text-[11px] font-semibold text-[#4d6154]">Tiến độ thực tế</div>
              <div className="mt-0.5 font-mono text-base font-extrabold tabular-nums text-[#095c7d]">
                {effectivePct}%
              </div>
              <div className="text-[11px] text-[#55665c]">
                BOQ hiện tại: {boqComputedPct.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Core Dates & Status */}
          <div className="card-3d-sub rounded-2xl p-3.5 sm:p-4">
            <h4 className="mb-3 text-sm font-bold text-[#255d28]">
              1. Mốc thời gian hợp đồng &amp; Trạng thái tiến độ chung
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Ngày khởi công
                </label>
                <input
                  type="date"
                  value={draft.startDate}
                  onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                  className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-[#3b7a3e] sm:min-h-0"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Ngày HT theo HĐ
                </label>
                <input
                  type="date"
                  value={draft.contractEndDate}
                  onChange={(e) => {
                    const nextContractEnd = e.target.value;
                    setDraft({
                      ...draft,
                      contractEndDate: nextContractEnd,
                      extendedEndDate: addDaysYmd(nextContractEnd, draft.extensionDays),
                    });
                  }}
                  className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-[#3b7a3e] sm:min-h-0"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#b46c0a]">
                  Số ngày gia hạn (+/-)
                </label>
                <input
                  type="number"
                  value={draft.extensionDays}
                  onChange={(e) => {
                    const days = Number(e.target.value) || 0;
                    setDraft({
                      ...draft,
                      extensionDays: days,
                      extendedEndDate: addDaysYmd(draft.contractEndDate, days),
                    });
                  }}
                  className="min-h-[42px] w-full rounded-lg border border-[#e49f24] bg-white px-2.5 py-1.5 text-right font-mono text-sm font-bold tabular-nums outline-none sm:min-h-0"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#255d28]">
                  Ngày HT sau gia hạn
                </label>
                <input
                  type="date"
                  value={draft.extendedEndDate}
                  onChange={(e) => {
                    const nextExt = e.target.value;
                    setDraft({
                      ...draft,
                      extendedEndDate: nextExt,
                      extensionDays: diffDaysYmd(draft.contractEndDate, nextExt),
                    });
                  }}
                  className="min-h-[42px] w-full rounded-lg border border-[#3b7a3e] bg-white px-2.5 py-1.5 font-mono text-xs font-bold outline-none sm:min-h-0"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  % Tiến độ thực tế
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  placeholder={`BOQ: ${boqComputedPct.toFixed(1)}`}
                  value={draft.actualProgressPct ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      actualProgressPct:
                        e.target.value.trim() === '' ? null : Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm font-bold tabular-nums outline-none focus:border-[#3b7a3e] sm:min-h-0"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Trạng thái tiến độ
                </label>
                <select
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value as ScheduleStatus })}
                  className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-bold outline-none focus:border-[#3b7a3e] sm:min-h-0"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Nhận xét / Điều chỉnh biện pháp đẩy nhanh tiến độ
              </label>
              <input
                type="text"
                value={draft.updateNote}
                onChange={(e) => setDraft({ ...draft, updateNote: e.target.value })}
                placeholder="VD: Bổ sung thêm 1 mũi thi công cống & tăng ca ban đêm hoàn thành trước 31/12..."
                className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-sm outline-none focus:border-[#3b7a3e] sm:min-h-0"
              />
            </div>
          </div>

          {/* Schedule Extensions Section */}
          <div className="card-3d-sub rounded-2xl p-3.5 sm:p-4">
            <h4 className="mb-2.5 text-sm font-bold text-[#255d28]">
              2. Đề xuất / Phụ lục gia hạn tiến độ
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <input
                  type="text"
                  value={extNo}
                  onChange={(e) => setExtNo(e.target.value)}
                  placeholder={`Số văn bản (VD: PLGH-${draft.extensions.length + 1})`}
                  className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs outline-none sm:min-h-0"
                />
              </div>
              <div className="sm:col-span-2">
                <input
                  type="number"
                  min={1}
                  value={extDays}
                  onChange={(e) => setExtDays(e.target.value)}
                  placeholder="Số ngày"
                  className="min-h-[42px] w-full rounded-lg border border-[#e49f24] bg-white px-2.5 py-1.5 text-right font-mono text-xs font-bold tabular-nums outline-none sm:min-h-0"
                />
              </div>
              <div className="sm:col-span-2">
                <select
                  value={extStatus}
                  onChange={(e) =>
                    setExtStatus(e.target.value as ScheduleExtensionRecord['status'])
                  }
                  className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 py-1.5 text-xs font-semibold outline-none sm:min-h-0"
                >
                  <option value="Đề xuất">Đề xuất</option>
                  <option value="Đang trình duyệt">Đang trình duyệt</option>
                  <option value="Đã phê duyệt">Đã phê duyệt</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <input
                  type="text"
                  value={extReason}
                  onChange={(e) => setExtReason(e.target.value)}
                  placeholder="Lý do gia hạn (mưa bão, bàn giao mặt bằng...)"
                  className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs outline-none sm:min-h-0"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddExtension}
                  className="btn-3d-amber inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold sm:min-h-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm gia hạn</span>
                </button>
              </div>
            </div>

            {draft.extensions.length > 0 && (
              <div className="mt-3 space-y-2">
                {draft.extensions.map((ext) => (
                  <div
                    key={ext.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d5e5d9] bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 font-bold text-[#17211b]">
                        <span className="font-mono text-[#255d28]">{ext.decisionNo}</span>
                        <span>· +{ext.extensionDays} ngày</span>
                        <span>· Hạn mới: {fmtDateVn(ext.newEndDate)}</span>
                        <span className="text-[#b46c0a]">· {ext.status}</span>
                      </div>
                      <div className="mt-0.5 text-[#55665c]">{ext.reason}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveExtension(ext.id)}
                      aria-label="Xóa gia hạn"
                      className="btn-3d-rose cursor-pointer rounded-lg p-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Milestones Progress */}
          <div className="card-3d-sub rounded-2xl p-3.5 sm:p-4">
            <h4 className="mb-2.5 text-sm font-bold text-[#255d28]">
              3. Tiến độ chi tiết các hạng mục chính
            </h4>

            <div className="space-y-2.5">
              {draft.milestones.map((ms) => (
                <div
                  key={ms.id}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[#d5e5d9] bg-white p-2.5 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      value={ms.name}
                      onChange={(e) =>
                        setDraft((cur) => ({
                          ...cur,
                          milestones: cur.milestones.map((m) =>
                            m.id === ms.id ? { ...m, name: e.target.value } : m
                          ),
                        }))
                      }
                      className="w-full rounded border border-[#dfe7e2] px-2 py-1 text-xs font-bold text-[#17211b]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:col-span-4">
                    <input
                      type="date"
                      value={ms.plannedEnd}
                      title="Hạn HĐ"
                      onChange={(e) =>
                        setDraft((cur) => ({
                          ...cur,
                          milestones: cur.milestones.map((m) =>
                            m.id === ms.id ? { ...m, plannedEnd: e.target.value } : m
                          ),
                        }))
                      }
                      className="w-full rounded border border-[#dfe7e2] px-1.5 py-1 font-mono text-[11px]"
                    />
                    <input
                      type="date"
                      value={ms.extendedEnd}
                      title="Hạn điều chỉnh / gia hạn"
                      onChange={(e) =>
                        setDraft((cur) => ({
                          ...cur,
                          milestones: cur.milestones.map((m) =>
                            m.id === ms.id ? { ...m, extendedEnd: e.target.value } : m
                          ),
                        }))
                      }
                      className="w-full rounded border border-[#3b7a3e]/50 px-1.5 py-1 font-mono text-[11px] font-semibold text-[#255d28]"
                    />
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={ms.progressPct}
                      onChange={(e) =>
                        setDraft((cur) => ({
                          ...cur,
                          milestones: cur.milestones.map((m) =>
                            m.id === ms.id ? { ...m, progressPct: Number(e.target.value) || 0 } : m
                          ),
                        }))
                      }
                      className="flex-1 accent-[#2f7d36]"
                    />
                    <span className="w-11 text-right font-mono text-xs font-extrabold tabular-nums text-[#255d28]">
                      {ms.progressPct}%
                    </span>
                  </div>
                  <div className="flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((cur) => ({
                          ...cur,
                          milestones: cur.milestones.filter((m) => m.id !== ms.id),
                        }))
                      }
                      aria-label="Xóa mốc tiến độ"
                      className="btn-3d-rose cursor-pointer rounded-lg p-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-dashed border-[#c7dbcd] pt-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <input
                  type="text"
                  value={msName}
                  onChange={(e) => setMsName(e.target.value)}
                  placeholder="Thêm hạng mục / giai đoạn mới..."
                  className="min-h-[40px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs outline-none sm:min-h-0"
                />
              </div>
              <div className="sm:col-span-3">
                <input
                  type="date"
                  value={msEnd}
                  onChange={(e) => setMsEnd(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 py-1.5 font-mono text-xs outline-none sm:min-h-0"
                />
              </div>
              <div className="sm:col-span-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={msPct}
                  onChange={(e) => setMsPct(e.target.value)}
                  placeholder="% HT"
                  className="min-h-[40px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-xs outline-none sm:min-h-0"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="btn-3d-teal inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold sm:min-h-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm mốc</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#d5e5d9] pt-3 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="btn-3d-slate min-h-[44px] cursor-pointer rounded-xl px-4 py-2 text-sm font-bold sm:min-h-0"
            >
              Đóng
            </button>
            <button
              type="submit"
              className="btn-3d-green inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-bold sm:min-h-0"
            >
              <Check className="h-4 w-4" />
              <span>Lưu cập nhật tiến độ &amp; gia hạn</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
