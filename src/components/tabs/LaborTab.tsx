import React from 'react';
import { CopyCheck, Plus, Sun, Trash2 } from 'lucide-react';
import type { LaborTuple } from '../../types';
import { fmtNum } from '../../utils/calculations';

interface LaborTabProps {
  week: string;
  rows: LaborTuple[];
  onChangeRows: (next: LaborTuple[]) => void;
  onToast: (msg: string) => void;
}

const WEATHER_PRESETS = [
  'Nắng ráo',
  'Nắng nhẹ / Ít mây',
  'Nắng / Có gió',
  'Mưa rào nhẹ sáng / Nắng chiều',
  'Mưa nhẹ trưa / Nắng chiều',
  'Mưa lớn / Ngưng thi công ngoài trời',
  'Nghỉ / Trực bảo vệ',
];

export const LaborTab: React.FC<LaborTabProps> = ({
  week,
  rows,
  onChangeRows,
  onToast,
}) => {
  const totalKH = rows.reduce((sum, r) => sum + (Number(r[2]) || 0), 0);
  const totalTT = rows.reduce((sum, r) => sum + (Number(r[3]) || 0), 0);
  const pct = totalKH > 0 ? (totalTT / totalKH) * 100 : 0;

  const updateCell = <K extends 0 | 1 | 2 | 3 | 4>(
    idx: number,
    col: K,
    val: LaborTuple[K]
  ) => {
    const next = rows.map((r, i) => {
      if (i !== idx) return r;
      const copy: LaborTuple = [...r] as LaborTuple;
      copy[col] = val;
      return copy;
    });
    onChangeRows(next);
  };

  const handleSyncPlannedToActual = () => {
    onChangeRows(rows.map((r) => [r[0], r[1], r[2], r[2], r[4]]));
    onToast('Đã đồng bộ Công nhân thực tế (TT) bằng Công nhân kế hoạch (KH).');
  };

  const handleSetSunnyWeek = () => {
    onChangeRows(
      rows.map((r, idx) => [
        r[0],
        idx === 6 ? 'Nghỉ / Trực bảo vệ' : 'Nắng ráo',
        r[2],
        r[3],
        r[4],
      ])
    );
    onToast('Đã cập nhật thời tiết tuần T2–T7 nắng ráo.');
  };

  const handleAddRow = () => {
    onChangeRows([...rows, ['Ca bổ sung / Tăng ca', 'Nắng ráo', 10, 10, 'Thi công tăng ca tối']]);
    onToast('Đã thêm dòng nhân lực bổ sung.');
  };

  const handleRemoveRow = (idx: number) => {
    if (rows.length <= 1) {
      onToast('Cần giữ ít nhất 1 dòng trong bảng.');
      return;
    }
    onChangeRows(rows.filter((_, i) => i !== idx));
  };

  return (
    <div className="card-3d rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#28572b]">
            Thời tiết & Nhân lực theo ngày trong tuần ({week})
          </h2>
          <p className="text-xs text-[#55665c]">
            Nhập trực tiếp điều kiện thời tiết, quân số kế hoạch (KH), thực tế (TT) và phân công tổ đội.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncPlannedToActual}
            className="btn-3d-white inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
          >
            <CopyCheck className="h-3.5 w-3.5 text-[#28572b]" />
            <span>Gán TT = KH</span>
          </button>
          <button
            type="button"
            onClick={handleSetSunnyWeek}
            className="btn-3d-white inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
          >
            <Sun className="h-3.5 w-3.5 text-[#d97706]" />
            <span>Tuần nắng ráo</span>
          </button>
          <button
            type="button"
            onClick={handleAddRow}
            className="btn-3d-green inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm ca / dòng</span>
          </button>
        </div>
      </div>

      <datalist id="hxh-weather-presets">
        {WEATHER_PRESETS.map((w) => (
          <option key={w} value={w} />
        ))}
      </datalist>

      <div className="overflow-x-auto rounded-lg border border-[#dfe7e2]">
        <table className="w-full border-collapse bg-white text-sm">
          <thead>
            <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left text-xs font-bold text-[#17211b]">
              <th className="px-3 py-2.5">Ngày</th>
              <th className="px-3 py-2.5">Thời tiết sáng / chiều</th>
              <th className="px-3 py-2.5 text-right">Công nhân KH</th>
              <th className="px-3 py-2.5 text-right">Công nhân TT</th>
              <th className="px-3 py-2.5">Ghi chú tổ đội</th>
              <th className="no-print px-2 py-2.5 text-center">Xóa</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={idx} className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                <td className="px-2.5 py-2">
                  <input
                    type="text"
                    value={row[0]}
                    onChange={(e) => updateCell(idx, 0, e.target.value)}
                    className="w-36 rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-xs font-semibold text-[#17211b] outline-none focus:border-[#3b7a3e]"
                  />
                </td>
                <td className="px-2.5 py-2">
                  <input
                    type="text"
                    list="hxh-weather-presets"
                    value={row[1]}
                    onChange={(e) => updateCell(idx, 1, e.target.value)}
                    className="w-56 rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-xs text-[#17211b] outline-none focus:border-[#3b7a3e]"
                  />
                </td>
                <td className="px-2.5 py-2 text-right">
                  <input
                    type="number"
                    min={0}
                    value={row[2]}
                    onChange={(e) => updateCell(idx, 2, Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-right font-mono text-xs tabular-nums outline-none focus:border-[#3b7a3e]"
                  />
                </td>
                <td className="px-2.5 py-2 text-right">
                  <input
                    type="number"
                    min={0}
                    value={row[3]}
                    onChange={(e) => updateCell(idx, 3, Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 rounded-md border border-[#3b7a3e]/40 bg-[#fafcfb] px-2 py-1 text-right font-mono text-xs font-bold tabular-nums text-[#28572b] outline-none focus:border-[#3b7a3e]"
                  />
                </td>
                <td className="px-2.5 py-2">
                  <input
                    type="text"
                    value={row[4]}
                    onChange={(e) => updateCell(idx, 4, e.target.value)}
                    placeholder="Nội dung công việc & tổ đội..."
                    className="w-full min-w-[240px] rounded-md border border-[#dfe7e2] bg-white px-2 py-1 text-xs text-[#17211b] outline-none focus:border-[#3b7a3e]"
                  />
                </td>
                <td className="no-print px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(idx)}
                    title="Xóa dòng"
                    className="cursor-pointer rounded p-1 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-[#f0f5f2] text-xs font-bold text-[#17211b]">
              <td colSpan={2} className="px-3 py-2.5">
                Tổng lượt công nhân trong tuần ({rows.length} dòng)
              </td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                {fmtNum(totalKH, 0)}
              </td>
              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#28572b]">
                {fmtNum(totalTT, 0)}
              </td>
              <td colSpan={2} className="px-3 py-2.5 text-[#55665c]">
                Đạt{' '}
                <span className="font-mono font-bold text-[#28572b]">{fmtNum(pct, 1)}%</span> so với
                kế hoạch
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
