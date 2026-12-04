import React, { useMemo, useState } from 'react';
import {
  Check,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { BoqItem, Project } from '../../types';
import {
  aggregate,
  computeBoqVariationStats,
  DAY_LABELS,
  fmtDateVn,
  fmtNum,
  fmtVnd,
  getBoqItemVariationAmount,
  getCat,
} from '../../utils/calculations';

interface BoqTabProps {
  project: Project;
  week: string;
  onOpenDaily: (boqRowR?: number) => void;
  onOpenVariationModal: () => void;
  onOpenScheduleBoqImport: () => void;
  onAddBoqItem: (item: Omit<BoqItem, 'r'>) => void;
  onUpdateBoqItem: (r: number, patch: Partial<BoqItem>) => void;
  onDeleteBoqItem: (r: number) => void;
  onToast: (msg: string) => void;
}

export const BoqTab: React.FC<BoqTabProps> = ({
  project,
  week,
  onOpenDaily,
  onOpenVariationModal,
  onOpenScheduleBoqImport,
  onAddBoqItem,
  onUpdateBoqItem,
  onDeleteBoqItem,
  onToast,
}) => {
  const cat = useMemo(() => getCat(project), [project]);
  const ag = useMemo(() => aggregate(project, week), [project, week]);
  const varStats = useMemo(() => computeBoqVariationStats(cat.boq), [cat.boq]);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add BOQ form state
  const [newStt, setNewStt] = useState('');
  const [newS1, setNewS1] = useState('HẠNG MỤC BỔ SUNG');
  const [newS2, setNewS2] = useState('');
  const [newS3, setNewS3] = useState('');
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('m3');
  const [newHd, setNewHd] = useState('100');
  const [newPrev, setNewPrev] = useState('0');

  // Inline row editing (for hd & prev)
  const [editingRowR, setEditingRowR] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editHd, setEditHd] = useState('');
  const [editBase, setEditBase] = useState('');

  const sections = useMemo(
    () => [...new Set(cat.boq.map((l) => l.s1).filter((s): s is string => Boolean(s)))],
    [cat.boq]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cat.boq.filter((l) => {
      const w = ag.wk[String(l.r)] || 0;
      const vq = Number(l.varQty) || 0;
      const va = getBoqItemVariationAmount(l);
      if (filter === 'active' && !w) return false;
      if (filter === 'variation' && !l.isVariationItem && vq === 0 && va === 0) return false;
      if (filter !== 'all' && filter !== 'active' && filter !== 'variation' && (l.s1 || '') !== filter)
        return false;
      if (q) {
        const hay = `${l.stt} ${l.name} ${l.s1 ?? ''} ${l.s2 ?? ''} ${l.s3 ?? ''} ${l.varNote ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cat.boq, ag.wk, filter, search]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      onToast('Vui lòng nhập tên đầu mục BOQ.');
      return;
    }
    onAddBoqItem({
      stt: newStt.trim() || String(cat.boq.length + 1),
      name: trimmed,
      unit: newUnit.trim() || 'đv',
      hd: Number(newHd) || 0,
      prev: Number(newPrev) || 0,
      cur: 0,
      s1: newS1.trim() || null,
      s2: newS2.trim() || null,
      s3: newS3.trim() || null,
    });
    setNewStt('');
    setNewName('');
    setNewHd('100');
    setNewPrev('0');
    setShowAddForm(false);
    onToast('Đã thêm đầu mục BOQ mới vào dự án.');
  };

  const startEditRow = (l: BoqItem) => {
    setEditingRowR(l.r);
    setEditName(l.name);
    setEditUnit(l.unit);
    setEditHd(String(l.hd));
    setEditBase(String((l.prev || 0) + (l.cur || 0)));
  };

  const saveEditRow = (r: number) => {
    onUpdateBoqItem(r, {
      name: editName.trim() || 'Đầu mục BOQ',
      unit: editUnit.trim() || 'đv',
      hd: Number(editHd) || 0,
      prev: Number(editBase) || 0,
      cur: 0,
    });
    setEditingRowR(null);
    onToast('Đã cập nhật thông số đầu mục BOQ.');
  };

  let lastHead = '';

  return (
    <div className="space-y-4">
      {/* Compact BOQ Actions Bar */}
      <div className="card-3d no-print rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#255d28]">
              Khối lượng &amp; Quy đổi BOQ hợp đồng
            </h2>
            <p className="text-xs text-[#55665c]">
              {varStats.changedCount} đầu mục biến động · Phát sinh ròng:{' '}
              <strong className="font-mono text-[#17211b]">
                {varStats.variationTotal > 0 ? '+' : ''}
                {fmtVnd(varStats.variationTotal)}
              </strong>{' '}
              · Giá trị sau điều chỉnh:{' '}
              <strong className="font-mono text-[#255d28]">
                {fmtVnd(varStats.adjustedTotal)}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenScheduleBoqImport}
              className="btn-3d-blue inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>AI Nhập Excel / PDF Tiến độ</span>
            </button>
            <button
              type="button"
              onClick={onOpenVariationModal}
              className="btn-3d-amber inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Cập nhật phát sinh BOQ</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="btn-3d-white inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-[#28572b]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddForm ? 'Đóng biểu mẫu BOQ' : 'Thêm đầu mục BOQ mới'}</span>
            </button>
          </div>
        </div>

        {/* Add custom BOQ line item form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="mt-4 rounded-xl border border-[#cfdcd3] bg-[#f9fbfa] p-4"
          >
            <h3 className="mb-3 text-sm font-bold text-[#28572b]">
              Thêm đầu mục mới vào bảng BOQ hợp đồng
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">STT</label>
                <input
                  type="text"
                  value={newStt}
                  onChange={(e) => setNewStt(e.target.value)}
                  placeholder={String(cat.boq.length + 1)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 font-mono text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Nhóm chính (s1)
                </label>
                <input
                  type="text"
                  value={newS1}
                  onChange={(e) => setNewS1(e.target.value)}
                  placeholder="VD: ĐƯỜNG GIAO THÔNG"
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Nhóm phụ (s2)
                </label>
                <input
                  type="text"
                  value={newS2}
                  onChange={(e) => setNewS2(e.target.value)}
                  placeholder="VD: Tuyến đường nội khu"
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Chi tiết kết cấu (s3)
                </label>
                <input
                  type="text"
                  value={newS3}
                  onChange={(e) => setNewS3(e.target.value)}
                  placeholder="Tùy chọn..."
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-6">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Tên đầu mục BOQ <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="VD: Bê tông nhựa nóng hạt mịn C12.5 dày 5cm"
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">Đơn vị</label>
                <input
                  type="text"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  KL hợp đồng
                </label>
                <input
                  type="number"
                  step="any"
                  value={newHd}
                  onChange={(e) => setNewHd(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Đã TH (hồ sơ)
                </label>
                <input
                  type="number"
                  step="any"
                  value={newPrev}
                  onChange={(e) => setNewPrev(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums outline-none focus:border-[#3b7a3e]"
                />
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="cursor-pointer rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#17211b]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="btn-3d-green cursor-pointer rounded-xl px-4 py-1.5 text-xs font-bold"
              >
                Lưu đầu mục BOQ
              </button>
            </div>
          </form>
        )}
      </div>

      {/* BOQ Table Card */}
      <div className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#28572b]">
              Bảng theo dõi khối lượng theo đầu mục BOQ hợp đồng
            </h2>
            <p className="text-xs text-[#55665c]">
              Tuần <span className="font-mono font-semibold">{week}</span>: {fmtDateVn(ag.a)} →{' '}
              {fmtDateVn(ag.b)} · Hiển thị{' '}
              <strong className="font-mono">{visibleItems.length}</strong> /{' '}
              <span className="font-mono">{cat.boq.length}</span> đầu mục
            </p>
          </div>
        </div>

        <div className="no-print mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#55665c]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm đầu mục (cống, hố ga, bê tông…)"
              className="w-full rounded-lg border border-[#cfdcd3] py-2 pr-3 pl-9 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
          >
            <option value="all">Tất cả đầu mục ({cat.boq.length})</option>
            <option value="active">Chỉ dòng có KL trong tuần</option>
            <option value="variation">
              Chỉ dòng có phát sinh so với BOQ HĐ ({varStats.changedCount})
            </option>
            {sections.map((s) => (
              <option key={s} value={s}>
                Nhóm: {s}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
          <table className="w-full border-collapse bg-white text-xs">
            <thead>
              <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                <th className="px-2.5 py-2.5">STT</th>
                <th className="px-2.5 py-2.5">Đầu mục BOQ</th>
                <th className="px-2.5 py-2.5">ĐV</th>
                <th className="px-2.5 py-2.5 text-right">KL hợp đồng</th>
                <th className="px-2.5 py-2.5 text-right">Phát sinh (+/-)</th>
                <th className="px-2.5 py-2.5 text-right">KL sau ĐC</th>
                <th className="px-2.5 py-2.5 text-right">GT phát sinh</th>
                <th className="px-2.5 py-2.5 text-right">Đã TH (hồ sơ)</th>
                {DAY_LABELS.map((d) => (
                  <th key={d} className="px-2 py-2.5 text-right">
                    {d}
                  </th>
                ))}
                <th className="px-2.5 py-2.5 text-right">KL tuần</th>
                <th className="px-2.5 py-2.5 text-right">Lũy kế</th>
                <th className="px-2.5 py-2.5 text-right">% Sau ĐC</th>
                <th className="no-print px-2 py-2.5 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={19} className="px-3 py-6 text-center text-[#55665c]">
                    Không có đầu mục phù hợp với điều kiện lọc.
                  </td>
                </tr>
              ) : (
                visibleItems.map((l) => {
                  const head = [l.s1, l.s2].filter(Boolean).join(' › ');
                  const showGroupRow = head !== '' && head !== lastHead;
                  if (head !== '') lastHead = head;

                  const w = ag.wk[String(l.r)] || 0;
                  const base = (l.prev || 0) + (l.cur || 0);
                  const cum = base + (ag.cum[String(l.r)] || 0);
                  const vq = Number(l.varQty) || 0;
                  const adjHd = Math.max(0, (l.hd || 0) + vq);
                  const varAmt = getBoqItemVariationAmount(l);
                  const pct = adjHd > 0 ? (cum / adjHd) * 100 : 0;
                  const d = ag.days[String(l.r)] || [0, 0, 0, 0, 0, 0, 0];
                  const isEditing = editingRowR === l.r;

                  return (
                    <React.Fragment key={l.r}>
                      {showGroupRow && (
                        <tr className="border-b border-[#dfe7e2] bg-[#e7f0ea] font-bold text-[#28572b]">
                          <td colSpan={19} className="px-2.5 py-1.5">
                            {head}
                          </td>
                        </tr>
                      )}
                      <tr className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                        <td className="px-2.5 py-2 font-mono whitespace-nowrap">{l.stt}</td>
                        <td className="min-w-[240px] px-2.5 py-2">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full rounded border border-[#3b7a3e] px-2 py-1 text-xs"
                            />
                          ) : (
                            <>
                              {l.isVariationItem && (
                                <span className="mr-1.5 inline-block rounded bg-[#e0f2fe] px-1.5 py-0.5 text-[10px] font-bold text-[#075985]">
                                  Ngoài HĐ
                                </span>
                              )}
                              {l.s3 && <span className="text-[#55665c]">{l.s3} · </span>}
                              <span className="font-semibold text-[#17211b]">{l.name}</span>
                              {l.varNote && (
                                <div className="mt-0.5 text-[10px] font-medium text-[#92400e]">
                                  PS: {l.varNote}
                                </div>
                              )}
                            </>
                          )}
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap text-[#55665c]">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editUnit}
                              onChange={(e) => setEditUnit(e.target.value)}
                              className="w-14 rounded border border-[#3b7a3e] px-1.5 py-1 text-xs"
                            />
                          ) : (
                            l.unit
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="number"
                              step="any"
                              value={editHd}
                              onChange={(e) => setEditHd(e.target.value)}
                              className="w-24 rounded border border-[#3b7a3e] px-1.5 py-1 text-right font-mono text-xs"
                            />
                          ) : (
                            fmtNum(l.hd)
                          )}
                        </td>
                        <td
                          className={`px-2.5 py-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            vq > 0 ? 'text-[#b45309]' : vq < 0 ? 'text-[#15803d]' : 'text-[#55665c]'
                          }`}
                        >
                          {vq !== 0 ? `${vq > 0 ? '+' : ''}${fmtNum(vq)}` : '—'}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#17211b]">
                          {fmtNum(adjHd)}
                        </td>
                        <td
                          className={`px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap ${
                            varAmt > 0
                              ? 'font-bold text-[#b45309]'
                              : varAmt < 0
                                ? 'font-bold text-[#15803d]'
                                : 'text-[#55665c]'
                          }`}
                        >
                          {varAmt !== 0 ? `${varAmt > 0 ? '+' : ''}${fmtVnd(varAmt)}` : '—'}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="number"
                              step="any"
                              value={editBase}
                              onChange={(e) => setEditBase(e.target.value)}
                              className="w-24 rounded border border-[#3b7a3e] px-1.5 py-1 text-right font-mono text-xs"
                            />
                          ) : (
                            fmtNum(base)
                          )}
                        </td>
                        {d.map((v, i) => (
                          <td
                            key={i}
                            className="px-2 py-2 text-right font-mono tabular-nums whitespace-nowrap text-[#55665c]"
                          >
                            {v ? fmtNum(v) : ''}
                          </td>
                        ))}
                        <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums whitespace-nowrap text-[#28572b]">
                          {w ? fmtNum(w) : ''}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {fmtNum(cum)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {fmtNum(pct, 1)}%
                        </td>
                        <td className="no-print px-2 py-2 text-center whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => saveEditRow(l.r)}
                                title="Lưu"
                                className="cursor-pointer rounded bg-[#2f7d36] p-1 text-white"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRowR(null)}
                                title="Hủy"
                                className="cursor-pointer rounded border border-[#cfdcd3] bg-white p-1 text-[#55665c]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenDaily(l.r)}
                                title="Nhập báo cáo ngày cho đầu mục này"
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#b46c0a]/40 bg-[#fff8e8] px-1.5 py-0.5 text-[11px] font-semibold text-[#92400e] hover:bg-[#fef3c7]"
                              >
                                <Plus className="h-3 w-3" />
                                <span>Ngày</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditRow(l)}
                                title="Chỉnh sửa đầu mục"
                                className="cursor-pointer rounded p-1 text-[#55665c] hover:bg-[#eef3f0] hover:text-[#28572b]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              {cat.boq.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteBoqItem(l.r)}
                                  title="Xóa đầu mục"
                                  className="cursor-pointer rounded p-1 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    </React.Fragment>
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
