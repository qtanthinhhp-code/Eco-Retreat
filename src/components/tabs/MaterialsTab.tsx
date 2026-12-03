import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { MaterialTuple } from '../../types';
import { fmtNum } from '../../utils/calculations';

interface MaterialsTabProps {
  week: string;
  rows: MaterialTuple[];
  onChangeRows: (next: MaterialTuple[]) => void;
  onToast: (msg: string) => void;
}

const UNIT_PRESETS = ['m3', 'm2', 'm', 'tấn', 'kg', 'đốt', 'cái', 'ca máy', 'chuyến', 'lít', 'bộ'];

export const MaterialsTab: React.FC<MaterialsTabProps> = ({
  week,
  rows,
  onChangeRows,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'VT' | 'MM'>('all');

  const [newCode, setNewCode] = useState('');
  const [newKind, setNewKind] = useState<'VT' | 'MM'>('VT');
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('m3');
  const [newQty, setNewQty] = useState('');
  const [newNote, setNewNote] = useState('');

  const nextAutoCode = useMemo(() => {
    const prefix = newKind === 'VT' ? 'VT-' : 'MM-';
    const existing = rows.filter((r) => r[0].toUpperCase().startsWith(prefix)).length;
    return `${prefix}${String(existing + 1).padStart(2, '0')}`;
  }, [rows, newKind]);

  const indexedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => {
        if (kindFilter === 'VT' && !row[0].toUpperCase().startsWith('VT')) return false;
        if (kindFilter === 'MM' && !row[0].toUpperCase().startsWith('MM')) return false;
        if (!q) return true;
        return `${row[0]} ${row[1]} ${row[2]} ${row[4]}`.toLowerCase().includes(q);
      });
  }, [rows, search, kindFilter]);

  const updateCell = <K extends 0 | 1 | 2 | 3 | 4>(
    idx: number,
    col: K,
    val: MaterialTuple[K]
  ) => {
    const next = rows.map((r, i) => {
      if (i !== idx) return r;
      const copy: MaterialTuple = [...r] as MaterialTuple;
      copy[col] = val;
      return copy;
    });
    onChangeRows(next);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) {
      onToast('Vui lòng nhập tên vật tư hoặc thiết bị.');
      return;
    }
    const item: MaterialTuple = [
      newCode.trim() || nextAutoCode,
      trimmedName,
      newUnit.trim() || 'cái',
      Number(newQty) || 0,
      newNote.trim() || 'Đang sử dụng tại công trường',
    ];
    onChangeRows([...rows, item]);
    setNewCode('');
    setNewName('');
    setNewQty('');
    setNewNote('');
    onToast(`Đã thêm ${item[0]} — ${item[1]}`);
  };

  const handleDelete = (idx: number) => {
    const removed = rows[idx];
    onChangeRows(rows.filter((_, i) => i !== idx));
    if (removed) onToast(`Đã xóa ${removed[0]} — ${removed[1]}`);
  };

  return (
    <div className="space-y-4">
      {/* Add material/equipment form */}
      <form
        onSubmit={handleAdd}
        className="card-3d no-print rounded-2xl p-4 sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#28572b]">
            Thêm vật tư hoặc máy móc thiết bị ({week})
          </h2>
          <div className="flex gap-1.5">
            {(['VT', 'MM'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setNewKind(k);
                  if (k === 'MM' && newUnit === 'm3') setNewUnit('ca máy');
                  if (k === 'VT' && newUnit === 'ca máy') setNewUnit('m3');
                }}
                className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-semibold ${
                  newKind === k
                    ? 'border-[#28572b] bg-[#e7f5ea] text-[#1f6e33]'
                    : 'border-[#dfe7e2] bg-[#fafcfb] text-[#55665c]'
                }`}
              >
                {k === 'VT' ? 'Vật tư (VT)' : 'Máy móc (MM)'}
              </button>
            ))}
          </div>
        </div>

        <datalist id="hxh-unit-presets">
          {UNIT_PRESETS.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Mã</label>
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder={nextAutoCode}
              className="w-full rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 font-mono text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Tên vật tư / thiết bị
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={
                newKind === 'VT'
                  ? 'VD: Bê tông thương phẩm M250, Đá dăm 4x6...'
                  : 'VD: Xe đào bánh xích 0.7m3, Máy thủy bình...'
              }
              className="w-full rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Đơn vị</label>
            <input
              type="text"
              list="hxh-unit-presets"
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              className="w-full rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">KL / SL tuần</label>
            <input
              type="number"
              step="any"
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-right font-mono text-sm tabular-nums outline-none focus:border-[#3b7a3e]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">Ghi chú</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Vị trí tập kết, tình trạng..."
                className="w-full rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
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

      {/* Editable table */}
      <div className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#28572b]">
            Bảng theo dõi Vật tư & Máy móc ({indexedRows.length})
          </h2>

          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#55665c]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã hoặc tên..."
                className="w-48 rounded-lg border border-[#cfdcd3] py-1.5 pr-2.5 pl-8 text-xs outline-none focus:border-[#3b7a3e]"
              />
            </div>
            <div className="flex overflow-hidden rounded-lg border border-[#cfdcd3]">
              {[
                { id: 'all' as const, label: 'Tất cả' },
                { id: 'VT' as const, label: 'Vật tư' },
                { id: 'MM' as const, label: 'Máy móc' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setKindFilter(btn.id)}
                  className={`cursor-pointer px-2.5 py-1.5 text-xs font-semibold ${
                    kindFilter === btn.id
                      ? 'bg-[#28572b] text-white'
                      : 'bg-white text-[#55665c] hover:bg-[#eef3f0]'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
          <table className="w-full border-collapse bg-white text-sm">
            <thead>
              <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left text-xs font-bold text-[#17211b]">
                <th className="px-3 py-2.5">Mã</th>
                <th className="px-3 py-2.5">Tên vật tư / thiết bị</th>
                <th className="px-3 py-2.5">Đơn vị</th>
                <th className="px-3 py-2.5 text-right">Khối lượng / SL tuần</th>
                <th className="px-3 py-2.5">Ghi chú</th>
                <th className="no-print px-2 py-2.5 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {indexedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-xs text-[#55665c]">
                    Chưa có vật tư hoặc thiết bị phù hợp. Hãy sử dụng biểu mẫu phía trên để thêm mới.
                  </td>
                </tr>
              ) : (
                indexedRows.map(({ row, idx }) => (
                  <tr key={idx} className="border-b border-[#dfe7e2] last:border-b-0 hover:bg-[#f9fbfa]">
                    <td className="px-2.5 py-2">
                      <input
                        type="text"
                        value={row[0]}
                        onChange={(e) => updateCell(idx, 0, e.target.value)}
                        className="w-20 rounded-md border border-[#dfe7e2] bg-white px-2 py-1 font-mono text-xs font-semibold text-[#28572b] outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        type="text"
                        value={row[1]}
                        onChange={(e) => updateCell(idx, 1, e.target.value)}
                        className="w-full min-w-[200px] rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-xs font-medium text-[#17211b] outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        type="text"
                        list="hxh-unit-presets"
                        value={row[2]}
                        onChange={(e) => updateCell(idx, 2, e.target.value)}
                        className="w-20 rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <input
                        type="number"
                        step="any"
                        value={row[3]}
                        title={`Hiện tại: ${fmtNum(row[3])}`}
                        onChange={(e) => updateCell(idx, 3, Number(e.target.value) || 0)}
                        className="w-28 rounded-md border border-[#3b7a3e]/40 bg-[#fafcfb] px-2 py-1 text-right font-mono text-xs font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        type="text"
                        value={row[4]}
                        onChange={(e) => updateCell(idx, 4, e.target.value)}
                        className="w-full min-w-[210px] rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-xs text-[#55665c] outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="no-print px-2 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleDelete(idx)}
                        title="Xóa dòng"
                        className="cursor-pointer rounded p-1 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
