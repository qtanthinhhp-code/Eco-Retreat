import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { QaStatus, QaTuple } from '../../types';

interface QaTabProps {
  week: string;
  rows: QaTuple[];
  onChangeRows: (next: QaTuple[]) => void;
  onToast: (msg: string) => void;
}

const QA_STATUS_OPTIONS: QaStatus[] = ['Đạt', 'Không đạt', 'Đang chờ'];

export const QaTab: React.FC<QaTabProps> = ({
  week,
  rows,
  onChangeRows,
  onToast,
}) => {
  const [filter, setFilter] = useState<'all' | QaStatus>('all');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<QaStatus>('Đạt');
  const [note, setNote] = useState('');

  const counts = useMemo(() => {
    return {
      ok: rows.filter((r) => r[1] === 'Đạt').length,
      fail: rows.filter((r) => r[1] === 'Không đạt').length,
      pending: rows.filter((r) => r[1] === 'Đang chờ').length,
    };
  }, [rows]);

  const indexedRows = useMemo(
    () =>
      rows
        .map((row, idx) => ({ row, idx }))
        .filter(({ row }) => filter === 'all' || row[1] === filter),
    [rows, filter]
  );

  const updateCell = <K extends 0 | 1 | 2>(idx: number, col: K, val: QaTuple[K]) => {
    const next = rows.map((r, i) => {
      if (i !== idx) return r;
      const copy: QaTuple = [...r] as QaTuple;
      copy[col] = val;
      return copy;
    });
    onChangeRows(next);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      onToast('Vui lòng nhập tên hạng mục hoặc biên bản nghiệm thu.');
      return;
    }
    onChangeRows([
      ...rows,
      [trimmed, status, note.trim() || (status === 'Đạt' ? 'Đạt yêu cầu kỹ thuật' : 'Đang theo dõi')],
    ]);
    setTitle('');
    setNote('');
    onToast('Đã thêm hồ sơ nghiệm thu / thí nghiệm.');
  };

  const handleDelete = (idx: number) => {
    onChangeRows(rows.filter((_, i) => i !== idx));
    onToast('Đã xóa mục nghiệm thu.');
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleAdd}
        className="card-3d no-print rounded-2xl p-4 sm:p-5"
      >
        <h2 className="mb-3 text-base font-bold text-[#28572b]">
          Thêm hạng mục nghiệm thu, thí nghiệm & hồ sơ ({week})
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Hạng mục / Biên bản / Hồ sơ
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Nghiệm thu cốt thép & ván khuôn hố ga D600..."
              className="w-full rounded-lg border border-[#cfdcd3] px-3 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Kết quả</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as QaStatus)}
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            >
              {QA_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Ghi chú / Lý do
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Kết quả thí nghiệm, hồ sơ kèm theo hoặc hướng khắc phục..."
                className="w-full rounded-lg border border-[#cfdcd3] px-3 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
              />
              <button
                type="submit"
                className="btn-3d-green inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-bold"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      <div className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#28572b]">
              Nghiệm thu, Thí nghiệm & Hồ sơ ({rows.length})
            </h2>
            <p className="text-xs text-[#55665c]">
              Đạt: <strong className="font-mono text-[#16a34a]">{counts.ok}</strong> · Không đạt:{' '}
              <strong className="font-mono text-[#dc2626]">{counts.fail}</strong> · Đang chờ:{' '}
              <strong className="font-mono text-[#d97706]">{counts.pending}</strong>
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-1.5">
            {(['all', 'Đạt', 'Không đạt', 'Đang chờ'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                  filter === st
                    ? st === 'Không đạt'
                      ? 'btn-3d-red'
                      : st === 'Đang chờ'
                        ? 'btn-3d-amber'
                        : 'btn-3d-green'
                    : 'btn-3d-white'
                }`}
              >
                {st === 'all' ? 'Tất cả' : st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
          <table className="w-full border-collapse bg-white text-sm">
            <thead>
              <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left text-xs font-bold text-[#17211b]">
                <th className="px-3 py-2.5">Hạng mục / Biên bản / Hồ sơ</th>
                <th className="px-3 py-2.5">Kết quả</th>
                <th className="px-3 py-2.5">Ghi chú / Lý do</th>
                <th className="no-print px-2 py-2.5 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {indexedRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-xs text-[#55665c]">
                    Chưa có bản ghi nghiệm thu nào phù hợp.
                  </td>
                </tr>
              ) : (
                indexedRows.map(({ row, idx }) => {
                  const statusColor =
                    row[1] === 'Đạt'
                      ? 'bg-[#e7f5ea] text-[#1f6e33] border-[#bfe3c6]'
                      : row[1] === 'Không đạt'
                        ? 'bg-[#fdecec] text-[#a62626] border-[#f5c2c2]'
                        : 'bg-[#fef3c7] text-[#92400e] border-[#f5d08a]';

                  return (
                    <tr key={idx} className="border-b border-[#dfe7e2] last:border-b-0 hover:bg-[#f9fbfa]">
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={row[0]}
                          onChange={(e) => updateCell(idx, 0, e.target.value)}
                          className="w-full min-w-[240px] rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-xs font-medium text-[#17211b] outline-none focus:border-[#3b7a3e]"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <select
                          value={row[1]}
                          onChange={(e) => updateCell(idx, 1, e.target.value as QaStatus)}
                          className={`rounded-md border px-2 py-1 text-xs font-bold outline-none ${statusColor}`}
                        >
                          {QA_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} className="bg-white text-[#17211b]">
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={row[2]}
                          onChange={(e) => updateCell(idx, 2, e.target.value)}
                          className="w-full min-w-[240px] rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-xs text-[#55665c] outline-none focus:border-[#3b7a3e]"
                        />
                      </td>
                      <td className="no-print px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(idx)}
                          title="Xóa bản ghi"
                          className="btn-3d-rose cursor-pointer rounded-md p-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
