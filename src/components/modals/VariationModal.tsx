import React, { useMemo, useState } from 'react';
import { Check, Coins, Plus, RotateCcw, Search, X } from 'lucide-react';
import type { BoqItem } from '../../types';
import {
  computeBoqVariationStats,
  fmtNum,
  fmtVnd,
  getBoqItemVariationAmount,
} from '../../utils/calculations';

interface VariationModalProps {
  open: boolean;
  projectName: string;
  boq: BoqItem[];
  onUpdateBoqItem: (r: number, patch: Partial<BoqItem>) => void;
  onAddVariationBoqItem: (item: Omit<BoqItem, 'r'>) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const VariationModal: React.FC<VariationModalProps> = ({
  open,
  projectName,
  boq,
  onUpdateBoqItem,
  onAddVariationBoqItem,
  onClose,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'changed' | 'inc' | 'dec' | 'extra'>('all');
  const [showAddExtra, setShowAddExtra] = useState(false);

  // Add outside-contract variation item form
  const [exStt, setExStt] = useState('');
  const [exGroup, setExGroup] = useState('PHÁT SINH NGOÀI HỢP ĐỒNG');
  const [exName, setExName] = useState('');
  const [exUnit, setExUnit] = useState('m3');
  const [exQty, setExQty] = useState('0');
  const [exPrice, setExPrice] = useState('0');
  const [exNote, setExNote] = useState('');

  const stats = useMemo(() => computeBoqVariationStats(boq), [boq]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return boq.filter((item) => {
      const vq = Number(item.varQty) || 0;
      const va = getBoqItemVariationAmount(item);
      if (filter === 'changed' && vq === 0 && va === 0 && !item.isVariationItem) return false;
      if (filter === 'inc' && !(vq > 0 || va > 0)) return false;
      if (filter === 'dec' && !(vq < 0 || va < 0)) return false;
      if (filter === 'extra' && !item.isVariationItem) return false;
      if (q) {
        const hay = `${item.stt} ${item.name} ${item.s1 ?? ''} ${item.s2 ?? ''} ${item.varNote ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [boq, filter, search]);

  if (!open) return null;

  const handleAddExtraSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = exName.trim();
    if (!trimmed) {
      onToast('Vui lòng nhập tên công việc phát sinh mới.');
      return;
    }
    const qty = Number(exQty) || 0;
    const price = Number(exPrice) || 0;
    onAddVariationBoqItem({
      stt: exStt.trim() || `PS.${stats.extraItemCount + 1}`,
      name: trimmed,
      unit: exUnit.trim() || 'đv',
      hd: 0,
      prev: 0,
      cur: 0,
      s1: exGroup.trim() || 'PHÁT SINH NGOÀI HỢP ĐỒNG',
      s2: null,
      s3: null,
      unitPrice: price,
      varQty: qty,
      varNote: exNote.trim() || 'Phát sinh bổ sung ngoài BOQ hợp đồng',
      isVariationItem: true,
    });
    setExStt('');
    setExName('');
    setExQty('0');
    setExPrice('0');
    setExNote('');
    setShowAddExtra(false);
    onToast('Đã thêm đầu mục phát sinh ngoài BOQ hợp đồng.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-3d max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-t-3xl p-4 shadow-2xl sm:rounded-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-[#c4d8ca] sm:hidden" />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e5d9] pb-3">
          <div className="flex items-center gap-2.5">
            <Coins className="h-5 w-5 text-[#b46c0a]" />
            <div>
              <h3 className="text-base font-extrabold text-[#255d28]">
                Cập nhật giá trị &amp; khối lượng phát sinh so với BOQ hợp đồng
              </h3>
              <p className="text-xs text-[#4d6154]">{projectName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddExtra((v) => !v)}
              className="btn-3d-amber inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddExtra ? 'Đóng biểu mẫu' : 'Thêm mục phát sinh ngoài HĐ'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#55665c] hover:bg-[#eef3f0]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="card-3d-sub rounded-xl p-3">
            <div className="text-[11px] font-semibold text-[#4d6154]">Giá trị BOQ Hợp đồng</div>
            <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#17211b] sm:text-base">
              {fmtVnd(stats.contractTotal)}
            </div>
          </div>
          <div className="card-3d-sub rounded-xl p-3">
            <div className="text-[11px] font-semibold text-[#4d6154]">Giá trị phát sinh (+/-)</div>
            <div
              className={`mt-0.5 font-mono text-sm font-extrabold tabular-nums sm:text-base ${
                stats.variationTotal >= 0 ? 'text-[#b46c0a]' : 'text-[#095c7d]'
              }`}
            >
              {stats.variationTotal > 0 ? '+' : ''}
              {fmtVnd(stats.variationTotal)}
            </div>
          </div>
          <div className="card-3d-sub rounded-xl p-3">
            <div className="text-[11px] font-semibold text-[#4d6154]">Giá trị sau điều chỉnh</div>
            <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#255d28] sm:text-base">
              {fmtVnd(stats.adjustedTotal)}
            </div>
          </div>
          <div className="card-3d-sub rounded-xl p-3">
            <div className="text-[11px] font-semibold text-[#4d6154]">Số mục có phát sinh</div>
            <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#255d28] sm:text-base">
              {stats.changedCount} mục
            </div>
            <div className="text-[11px] text-[#55665c]">
              Tăng {stats.increasedCount} · Giảm {stats.decreasedCount} · Mới {stats.extraItemCount}
            </div>
          </div>
        </div>

        {/* Form to add extra outside-contract variation item */}
        {showAddExtra && (
          <form
            onSubmit={handleAddExtraSubmit}
            className="card-3d-sub mb-4 rounded-2xl p-3.5 sm:p-4"
          >
            <h4 className="mb-2.5 text-sm font-bold text-[#255d28]">
              Bổ sung đầu mục công việc phát sinh mới ngoài BOQ hợp đồng gốc
            </h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">STT PS</label>
                <input
                  type="text"
                  value={exStt}
                  onChange={(e) => setExStt(e.target.value)}
                  placeholder={`PS.${stats.extraItemCount + 1}`}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 font-mono text-sm"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">Nhóm hạng mục</label>
                <input
                  type="text"
                  value={exGroup}
                  onChange={(e) => setExGroup(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
              <div className="sm:col-span-6">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Tên công việc phát sinh <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  type="text"
                  value={exName}
                  onChange={(e) => setExName(e.target.value)}
                  placeholder="VD: Gia cố cọc cừ tràm hố móng đường A11..."
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">Đơn vị</label>
                <input
                  type="text"
                  value={exUnit}
                  onChange={(e) => setExUnit(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#255d28]">KL Phát sinh</label>
                <input
                  type="number"
                  step="any"
                  value={exQty}
                  onChange={(e) => setExQty(e.target.value)}
                  className="w-full rounded-lg border border-[#3b7a3e] bg-white px-2.5 py-1.5 text-right font-mono text-sm font-bold tabular-nums"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-[#b46c0a]">Đơn giá (VNĐ)</label>
                <input
                  type="number"
                  step="any"
                  value={exPrice}
                  onChange={(e) => setExPrice(e.target.value)}
                  className="w-full rounded-lg border border-[#e49f24] bg-white px-2.5 py-1.5 text-right font-mono text-sm font-bold tabular-nums"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Lý do / Biên bản hiện trường phát sinh
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={exNote}
                    onChange={(e) => setExNote(e.target.value)}
                    placeholder="VD: BBPS số 02/2026 ngày..."
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm"
                  />
                  <button
                    type="submit"
                    className="btn-3d-green shrink-0 cursor-pointer rounded-xl px-4 py-1.5 text-xs font-bold"
                  >
                    Thêm vào BOQ
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Filter & Search Bar */}
        <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#55665c]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm đầu mục BOQ (cống, ga, cát, biên bản PS...)"
              className="w-full rounded-xl border border-[#cfdcd3] bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="scrollbar-none flex gap-1 overflow-x-auto pb-0.5">
            {[
              { id: 'all' as const, label: `Tất cả (${boq.length})` },
              { id: 'changed' as const, label: `Có phát sinh (${stats.changedCount})` },
              { id: 'inc' as const, label: `PS Tăng (${stats.increasedCount})` },
              { id: 'dec' as const, label: `PS Giảm (${stats.decreasedCount})` },
              { id: 'extra' as const, label: `Ngoài HĐ (${stats.extraItemCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold ${
                  filter === f.id ? 'btn-3d-green' : 'btn-3d-white text-[#17211b]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Editable Variation Cards */}
        <div className="space-y-2.5 md:hidden">
          {filteredItems.map((item) => {
            const vq = Number(item.varQty) || 0;
            const adjQty = Math.max(0, (item.hd || 0) + vq);
            const varAmt = getBoqItemVariationAmount(item);
            return (
              <div key={`mob_var_${item.r}`} className="card-3d-sub rounded-xl p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#255d28]">STT {item.stt}</span>{' '}
                    <span className="text-xs font-bold text-[#17211b]">{item.name}</span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-[#55665c]">
                    {item.unit}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[11px] text-[#55665c]">KL HĐ</div>
                    <div className="font-mono font-bold tabular-nums">{fmtNum(item.hd)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#55665c]">Sau ĐC</div>
                    <div className="font-mono font-bold tabular-nums text-[#255d28]">
                      {fmtNum(adjQty)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#55665c]">GT phát sinh</div>
                    <div className="font-mono font-bold tabular-nums text-[#b46c0a]">
                      {fmtVnd(varAmt)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[11px] font-semibold text-[#255d28]">
                      KL Phát sinh (+/-)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={item.varQty ?? 0}
                      onChange={(e) =>
                        onUpdateBoqItem(item.r, { varQty: Number(e.target.value) || 0 })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-[#3b7a3e] bg-white px-2 text-right font-mono text-sm font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-semibold text-[#b46c0a]">
                      Đơn giá (VNĐ)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={item.unitPrice ?? 0}
                      onChange={(e) =>
                        onUpdateBoqItem(item.r, { unitPrice: Number(e.target.value) || 0 })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-[#e49f24] bg-white px-2 text-right font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={item.varNote ?? ''}
                  onChange={(e) => onUpdateBoqItem(item.r, { varNote: e.target.value })}
                  placeholder="Biên bản / Lý do phát sinh..."
                  className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs"
                />
              </div>
            );
          })}
        </div>

        {/* Desktop Editable Variation Table */}
        <div className="hidden max-h-[52vh] overflow-auto rounded-xl border border-[#dfe7e2] md:block">
          <table className="w-full border-collapse bg-white text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                <th className="px-2.5 py-2.5">STT</th>
                <th className="min-w-[210px] px-2.5 py-2.5">Đầu mục BOQ</th>
                <th className="px-2 py-2.5">ĐV</th>
                <th className="px-2 py-2.5 text-right">KL HĐ</th>
                <th className="w-28 px-2 py-2.5 text-right">KL Phát sinh (+/-)</th>
                <th className="px-2 py-2.5 text-right">KL Sau ĐC</th>
                <th className="w-32 px-2 py-2.5 text-right">Đơn giá (VNĐ)</th>
                <th className="w-36 px-2 py-2.5 text-right">GT Phát sinh (VNĐ)</th>
                <th className="min-w-[160px] px-2 py-2.5">Lý do / Biên bản PS</th>
                <th className="w-10 px-2 py-2.5 text-center">Đặt lại</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const vq = Number(item.varQty) || 0;
                const up = Number(item.unitPrice) || 0;
                const adjQty = Math.max(0, (item.hd || 0) + vq);
                const autoAmt = vq * up;
                const displayAmt =
                  item.varAmountDirect !== undefined && item.varAmountDirect !== null && item.varAmountDirect !== 0
                    ? item.varAmountDirect
                    : autoAmt;

                return (
                  <tr
                    key={item.r}
                    className={`border-b border-[#dfe7e2] last:border-b-0 ${
                      vq !== 0 || displayAmt !== 0 || item.isVariationItem
                        ? 'bg-[#fffdf6]'
                        : 'hover:bg-[#f9fbfa]'
                    }`}
                  >
                    <td className="px-2.5 py-2 font-mono">{item.stt}</td>
                    <td className="px-2.5 py-2">
                      <div className="font-semibold text-[#17211b]">{item.name}</div>
                      {item.s2 && <div className="text-[11px] text-[#55665c]">{item.s2}</div>}
                    </td>
                    <td className="px-2 py-2 text-[#55665c]">{item.unit}</td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">{fmtNum(item.hd)}</td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="number"
                        step="any"
                        value={item.varQty ?? 0}
                        onChange={(e) =>
                          onUpdateBoqItem(item.r, {
                            varQty: Number(e.target.value) || 0,
                            varAmountDirect: undefined,
                          })
                        }
                        className="w-full rounded border border-[#3b7a3e]/60 bg-white px-2 py-1 text-right font-mono text-xs font-bold tabular-nums text-[#255d28] outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-bold tabular-nums text-[#17211b]">
                      {fmtNum(adjQty)}
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={item.unitPrice ?? 0}
                        onChange={(e) =>
                          onUpdateBoqItem(item.r, { unitPrice: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded border border-[#cfdcd3] bg-white px-2 py-1 text-right font-mono text-xs tabular-nums outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="number"
                        step="any"
                        value={displayAmt}
                        title="Tự tính = KL PS × Đơn giá (hoặc nhập thẳng GT phát sinh)"
                        onChange={(e) =>
                          onUpdateBoqItem(item.r, {
                            varAmountDirect: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full rounded border border-[#e49f24]/70 bg-white px-2 py-1 text-right font-mono text-xs font-bold tabular-nums text-[#b46c0a] outline-none focus:border-[#b46c0a]"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="text"
                        value={item.varNote ?? ''}
                        onChange={(e) => onUpdateBoqItem(item.r, { varNote: e.target.value })}
                        placeholder="Số BB / Lý do..."
                        className="w-full rounded border border-[#dfe7e2] bg-white px-2 py-1 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-1.5 py-1.5 text-center">
                      {(vq !== 0 || displayAmt !== 0 || item.varNote) && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBoqItem(item.r, {
                              varQty: 0,
                              varAmountDirect: undefined,
                              varNote: '',
                            })
                          }
                          title="Đặt lại phát sinh về 0"
                          className="cursor-pointer rounded p-1 text-[#55665c] hover:bg-[#eef3f0] hover:text-[#17211b]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#d5e5d9] pt-3 pb-safe">
          <p className="text-xs text-[#55665c]">
            Mọi thay đổi phát sinh tự động lưu và cập nhật ngay vào bảng BOQ, Báo cáo tuần, Excel &amp; CSV.
          </p>
          <button
            type="button"
            onClick={() => {
              onToast('Đã cập nhật giá trị & khối lượng phát sinh BOQ.');
              onClose();
            }}
            className="btn-3d-green inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-bold sm:min-h-0"
          >
            <Check className="h-4 w-4" />
            <span>Hoàn tất cập nhật phát sinh</span>
          </button>
        </div>
      </div>
    </div>
  );
};
