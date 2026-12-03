import React, { useState } from 'react';
import { Check, Plus, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  ProposalItem,
  ProposalPriority,
  ProposalStatus,
  SafetyRating,
  SafetyReport,
} from '../../types';

interface SafetyTabProps {
  week: string;
  safety: SafetyReport;
  onChangeSafety: (next: SafetyReport) => void;
  onToast: (msg: string) => void;
}

const RATINGS: SafetyRating[] = ['Đạt', 'Cảnh báo', 'Không đạt'];
const PRIORITIES: ProposalPriority[] = ['Cao', 'Trung bình', 'Thấp'];
const STATUSES: ProposalStatus[] = ['Đang đề xuất', 'Đang xử lý', 'Đã giải quyết'];

export const SafetyTab: React.FC<SafetyTabProps> = ({
  week,
  safety,
  onChangeSafety,
  onToast,
}) => {
  const [propTitle, setPropTitle] = useState('');
  const [propPriority, setPropPriority] = useState<ProposalPriority>('Cao');
  const [propAssignee, setPropAssignee] = useState('Ban QLDA & TVGS');
  const [propDeadline, setPropDeadline] = useState('Trong tuần');
  const [propStatus, setPropStatus] = useState<ProposalStatus>('Đang đề xuất');
  const [propNote, setPropNote] = useState('');

  const updateField = <K extends keyof SafetyReport>(key: K, val: SafetyReport[K]) => {
    onChangeSafety({ ...safety, [key]: val });
  };

  const handleAddProposal = (e: React.FormEvent) => {
    e.preventDefault();
    const title = propTitle.trim();
    if (!title) {
      onToast('Vui lòng nhập nội dung đề xuất / kiến nghị.');
      return;
    }
    const newItem: ProposalItem = {
      id: 'prop_' + Date.now(),
      title,
      priority: propPriority,
      assignee: propAssignee.trim() || 'Ban chỉ huy công trường',
      deadline: propDeadline.trim() || 'Trong tuần',
      status: propStatus,
      note: propNote.trim(),
    };
    onChangeSafety({
      ...safety,
      proposals: [...safety.proposals, newItem],
    });
    setPropTitle('');
    setPropNote('');
    onToast('Đã thêm đề xuất / kiến nghị mới.');
  };

  const updateProposal = (id: string, patch: Partial<ProposalItem>) => {
    onChangeSafety({
      ...safety,
      proposals: safety.proposals.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const deleteProposal = (id: string) => {
    onChangeSafety({
      ...safety,
      proposals: safety.proposals.filter((p) => p.id !== id),
    });
    onToast('Đã xóa đề xuất.');
  };

  return (
    <div className="space-y-4">
      {/* Safety Rating & Work Summary Card */}
      <div className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] pb-3">
          <div className="flex items-center gap-2">
            {safety.rating === 'Đạt' ? (
              <ShieldCheck className="h-5 w-5 text-[#16a34a]" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-[#d97706]" />
            )}
            <div>
              <h2 className="text-base font-bold text-[#28572b]">
                An toàn lao động & Vệ sinh môi trường ({week})
              </h2>
              <p className="text-xs text-[#55665c]">
                Đánh giá tuân thủ bảo hộ, kiểm tra an toàn thiết bị và nhật ký nhắc nhở hiện trường.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {RATINGS.map((r) => {
              const active = safety.rating === r;
              const style =
                r === 'Đạt'
                  ? active
                    ? 'border-[#16a34a] bg-[#16a34a] text-white'
                    : 'border-[#dfe7e2] bg-white text-[#1f6e33] hover:bg-[#e7f5ea]'
                  : r === 'Cảnh báo'
                    ? active
                      ? 'border-[#d97706] bg-[#d97706] text-white'
                      : 'border-[#dfe7e2] bg-white text-[#92400e] hover:bg-[#fef3c7]'
                    : active
                      ? 'border-[#dc2626] bg-[#dc2626] text-white'
                      : 'border-[#dfe7e2] bg-white text-[#a62626] hover:bg-[#fdecec]';

              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => updateField('rating', r)}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold transition ${style}`}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Tuân thủ bảo hộ PPE (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={safety.ppeCompliancePct}
              onChange={(e) =>
                updateField(
                  'ppeCompliancePct',
                  Math.min(100, Math.max(0, Number(e.target.value) || 0))
                )
              }
              className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 font-mono text-sm font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Số sự cố / vi phạm tuần
            </label>
            <input
              type="number"
              min={0}
              value={safety.incidentCount}
              onChange={(e) =>
                updateField('incidentCount', Math.max(0, Number(e.target.value) || 0))
              }
              className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 font-mono text-sm font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
            />
          </div>

          <div className="sm:col-span-6">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Ghi chú kiểm tra thiết bị & hiện trường
            </label>
            <input
              type="text"
              value={safety.inspectionNote}
              onChange={(e) => updateField('inspectionNote', e.target.value)}
              placeholder="Kiểm tra cáp cẩu, giằng chống hố đào, biển báo..."
              className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>

          <div className="sm:col-span-12">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Công tác an toàn lao động đã triển khai trong tuần
            </label>
            <textarea
              rows={2}
              value={safety.workSummary}
              onChange={(e) => updateField('workSummary', e.target.value)}
              placeholder="Mô tả công tác bảo hộ, rào chắn cảnh báo, PCCC, vệ sinh môi trường..."
              className="w-full rounded-lg border border-[#cfdcd3] px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
        </div>
      </div>

      {/* Add Site Proposal Form */}
      <form
        onSubmit={handleAddProposal}
        className="card-3d no-print rounded-2xl p-4 sm:p-5"
      >
        <h2 className="mb-3 text-base font-bold text-[#28572b]">
          Thêm đề xuất / Kiến nghị hiện trường
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Nội dung đề xuất / kiến nghị
            </label>
            <input
              type="text"
              value={propTitle}
              onChange={(e) => setPropTitle(e.target.value)}
              placeholder="VD: Đề nghị CĐT bàn giao mặt bằng tuyến D400 đoạn..."
              className="w-full rounded-lg border border-[#cfdcd3] px-3 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Ưu tiên</label>
            <select
              value={propPriority}
              onChange={(e) => setPropPriority(e.target.value as ProposalPriority)}
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Đơn vị xử lý</label>
            <input
              type="text"
              value={propAssignee}
              onChange={(e) => setPropAssignee(e.target.value)}
              className="w-full rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Thời hạn</label>
            <input
              type="text"
              value={propDeadline}
              onChange={(e) => setPropDeadline(e.target.value)}
              className="w-full rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Trạng thái</label>
            <select
              value={propStatus}
              onChange={(e) => setPropStatus(e.target.value as ProposalStatus)}
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-9">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Diễn giải / Ghi chú chi tiết
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={propNote}
                onChange={(e) => setPropNote(e.target.value)}
                placeholder="Nguyên nhân, ảnh hưởng tiến độ hoặc phương án phối hợp..."
                className="w-full rounded-lg border border-[#cfdcd3] px-3 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
              />
              <button
                type="submit"
                className="btn-3d-green inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm đề xuất</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Proposals List */}
      <div className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#28572b]">
            Danh sách Đề xuất & Kiến nghị hiện trường ({safety.proposals.length})
          </h2>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#55665c]">
            <Check className="h-3.5 w-3.5 text-[#16a34a]" />
            <span>Tự động lưu</span>
          </span>
        </div>

        {safety.proposals.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#cfdcd3] bg-[#fafcfb] p-6 text-center text-xs text-[#55665c]">
            Chưa có đề xuất hoặc kiến nghị nào trong tuần này.
          </div>
        ) : (
          <div className="space-y-2.5">
            {safety.proposals.map((item) => {
              const priorityStyle =
                item.priority === 'Cao'
                  ? 'bg-[#fdecec] text-[#a62626]'
                  : item.priority === 'Trung bình'
                    ? 'bg-[#fef3c7] text-[#92400e]'
                    : 'bg-[#eef3f0] text-[#28572b]';

              const statusStyle =
                item.status === 'Đã giải quyết'
                  ? 'border-[#bfe3c6] bg-[#e7f5ea] text-[#1f6e33]'
                  : item.status === 'Đang xử lý'
                    ? 'border-[#f5d08a] bg-[#fef3c7] text-[#92400e]'
                    : 'border-[#cfdcd3] bg-white text-[#17211b]';

              return (
                <div
                  key={item.id}
                  className="card-3d-sub rounded-2xl p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${priorityStyle}`}>
                          Ưu tiên: {item.priority}
                        </span>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateProposal(item.id, { title: e.target.value })}
                          className="min-w-[260px] flex-1 rounded-md border border-[#dfe7e2] bg-white px-2.5 py-1 text-sm font-semibold text-[#17211b] outline-none focus:border-[#3b7a3e]"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          value={item.assignee}
                          onChange={(e) => updateProposal(item.id, { assignee: e.target.value })}
                          placeholder="Đơn vị xử lý"
                          className="rounded-md border border-[#dfe7e2] bg-white px-2.5 py-1 text-xs text-[#17211b] outline-none focus:border-[#3b7a3e]"
                        />
                        <input
                          type="text"
                          value={item.deadline}
                          onChange={(e) => updateProposal(item.id, { deadline: e.target.value })}
                          placeholder="Thời hạn"
                          className="rounded-md border border-[#dfe7e2] bg-white px-2.5 py-1 text-xs text-[#17211b] outline-none focus:border-[#3b7a3e]"
                        />
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => updateProposal(item.id, { note: e.target.value })}
                          placeholder="Ghi chú chi tiết..."
                          className="rounded-md border border-[#dfe7e2] bg-white px-2.5 py-1 text-xs text-[#55665c] outline-none focus:border-[#3b7a3e]"
                        />
                      </div>
                    </div>

                    <div className="no-print flex shrink-0 items-center gap-2">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          updateProposal(item.id, { status: e.target.value as ProposalStatus })
                        }
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none ${statusStyle}`}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white text-[#17211b]">
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => deleteProposal(item.id)}
                        title="Xóa đề xuất"
                        className="cursor-pointer rounded-lg border border-[#f5c2c2] bg-white p-1.5 text-[#a62626] hover:bg-[#fdecec]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
