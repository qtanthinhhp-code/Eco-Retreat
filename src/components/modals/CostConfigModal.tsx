import React, { useEffect, useMemo, useState } from 'react';
import { Check, Coins, Fuel, Hammer, Package, RotateCcw, X } from 'lucide-react';
import type { Project, ProjectCostConfig } from '../../types';
import { fmtVnd } from '../../utils/calculations';
import {
  DEFAULT_MATERIAL_UNIT_PRICES,
  DEFAULT_PROJECT_COST_CONFIG,
  getProjectCostConfig,
  getProjectMaterialPresets,
  resolveMaterialPriceKey,
  type ToDateMaterialCostItem,
} from '../../utils/dailyConversions';

interface CostConfigModalProps {
  open: boolean;
  project: Project;
  loggedMaterials: ToDateMaterialCostItem[];
  onSave: (nextConfig: ProjectCostConfig) => void;
  onClose: () => void;
}

interface EditableMaterialPriceRow {
  key: string;
  code: string;
  materialName: string;
  unit: string;
}

export const CostConfigModal: React.FC<CostConfigModalProps> = ({
  open,
  project,
  loggedMaterials,
  onSave,
  onClose,
}) => {
  const currentConfig = useMemo(() => getProjectCostConfig(project), [project]);

  const materialRows = useMemo<EditableMaterialPriceRow[]>(() => {
    const map = new Map<string, EditableMaterialPriceRow>();
    getProjectMaterialPresets(project).forEach((m) => {
      const key = resolveMaterialPriceKey(m.code, m.materialName);
      if (!key) return;
      map.set(key, {
        key,
        code: m.code || 'VT',
        materialName: m.materialName,
        unit: m.unit || 'm3',
      });
    });
    loggedMaterials.forEach((m) => {
      const key = resolveMaterialPriceKey(m.code, m.materialName);
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, {
          key,
          code: m.code || 'VT',
          materialName: m.materialName,
          unit: m.unit || 'm3',
        });
      }
    });
    return Array.from(map.values());
  }, [project, loggedMaterials]);

  const [laborRate, setLaborRate] = useState(String(currentConfig.laborRatePerDay));
  const [doPrice, setDoPrice] = useState(String(currentConfig.doPricePerLiter));
  const [gasPrice, setGasPrice] = useState(String(currentConfig.gasPricePerLiter));
  const [elecPrice, setElecPrice] = useState(String(currentConfig.elecPricePerKwh));
  const [matPrices, setMatPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setLaborRate(String(currentConfig.laborRatePerDay));
    setDoPrice(String(currentConfig.doPricePerLiter));
    setGasPrice(String(currentConfig.gasPricePerLiter));
    setElecPrice(String(currentConfig.elecPricePerKwh));
    const nextMats: Record<string, string> = {};
    materialRows.forEach((row) => {
      const fallbackNameKey = row.materialName.trim().toLowerCase();
      const val =
        currentConfig.materialUnitPrices[row.key] ??
        currentConfig.materialUnitPrices[fallbackNameKey] ??
        0;
      nextMats[row.key] = String(val);
    });
    setMatPrices(nextMats);
  }, [open, currentConfig, materialRows]);

  if (!open) return null;

  const handleResetDefaults = () => {
    setLaborRate(String(DEFAULT_PROJECT_COST_CONFIG.laborRatePerDay));
    setDoPrice(String(DEFAULT_PROJECT_COST_CONFIG.doPricePerLiter));
    setGasPrice(String(DEFAULT_PROJECT_COST_CONFIG.gasPricePerLiter));
    setElecPrice(String(DEFAULT_PROJECT_COST_CONFIG.elecPricePerKwh));
    const resetMats: Record<string, string> = {};
    materialRows.forEach((row) => {
      resetMats[row.key] = String(DEFAULT_MATERIAL_UNIT_PRICES[row.key] ?? 0);
    });
    setMatPrices(resetMats);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextMaterialUnitPrices: Record<string, number> = {
      ...currentConfig.materialUnitPrices,
    };
    Object.entries(matPrices).forEach(([key, val]) => {
      const num = Number(val);
      nextMaterialUnitPrices[key] = Number.isFinite(num) && num >= 0 ? num : 0;
    });

    onSave({
      laborRatePerDay: Math.max(0, Number(laborRate) || 0),
      doPricePerLiter: Math.max(0, Number(doPrice) || 0),
      gasPricePerLiter: Math.max(0, Number(gasPrice) || 0),
      elecPricePerKwh: Math.max(0, Number(elecPrice) || 0),
      materialUnitPrices: nextMaterialUnitPrices,
      updatedAtIso: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-3d max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl p-4 shadow-2xl sm:rounded-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-[#c4d8ca] sm:hidden" />

        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#dfe7e2] pb-3">
          <div className="flex items-center gap-2.5">
            <Coins className="h-5 w-5 text-[#255d28]" />
            <div>
              <h3 className="text-base font-extrabold text-[#17211b]">
                Đơn giá chi phí nhân công, nhiên liệu &amp; vật tư
              </h3>
              <p className="text-xs text-[#55665c]">
                Dùng để tính tổng giá trị thực hiện đến thời điểm hiện tại cho {project.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#55665c] hover:bg-[#eef3f0]"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Nhân công & Nhiên liệu */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-3.5">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#255d28]">
                <Hammer className="h-3.5 w-3.5" />
                <span>Đơn giá nhân công bình quân</span>
              </div>
              <label className="mb-1 block text-xs text-[#55665c]">
                Đơn giá 1 ngày công (VNĐ / công)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={laborRate}
                onChange={(e) => setLaborRate(e.target.value)}
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 font-mono text-sm font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
              />
              <div className="mt-1 font-mono text-[11px] text-[#55665c]">
                Hiển thị: {fmtVnd(Number(laborRate) || 0)} / công
              </div>
            </div>

            <div className="rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-3.5">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#92400e]">
                <Fuel className="h-3.5 w-3.5" />
                <span>Đơn giá nhiên liệu &amp; điện năng</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                    Dầu DO (đ/L)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={doPrice}
                    onChange={(e) => setDoPrice(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 font-mono text-xs font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                    Xăng (đ/L)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={gasPrice}
                    onChange={(e) => setGasPrice(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 font-mono text-xs font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                    Điện (đ/kWh)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={elecPrice}
                    onChange={(e) => setElecPrice(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 font-mono text-xs font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Đơn giá vật tư nhập kho */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#255d28]">
                <Package className="h-3.5 w-3.5" />
                <span>Đơn giá vật tư nhập công trường (VNĐ / đơn vị)</span>
              </div>
              <span className="text-[11px] text-[#55665c]">
                {materialRows.length} chủng loại vật tư
              </span>
            </div>

            <div className="max-h-[300px] overflow-y-auto rounded-xl border border-[#dfe7e2]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[#f4f8f5] text-[11px] font-bold text-[#4d6154]">
                  <tr className="border-b border-[#dfe7e2]">
                    <th className="px-3 py-2">Mã</th>
                    <th className="px-3 py-2">Tên vật tư</th>
                    <th className="px-3 py-2 text-center">ĐVT</th>
                    <th className="px-3 py-2 text-right">Đơn giá nhập (VNĐ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebf1ed] bg-white">
                  {materialRows.map((row) => (
                    <tr key={row.key} className="hover:bg-[#f9fbfa]">
                      <td className="px-3 py-2 font-mono font-bold text-[#255d28]">{row.code}</td>
                      <td className="px-3 py-2 font-medium text-[#17211b]">{row.materialName}</td>
                      <td className="px-3 py-2 text-center text-[#55665c]">{row.unit}</td>
                      <td className="px-3 py-1.5 text-right">
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={matPrices[row.key] ?? '0'}
                          onChange={(e) =>
                            setMatPrices((prev) => ({ ...prev, [row.key]: e.target.value }))
                          }
                          className="w-32 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-xs font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe7e2] pt-3">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#dfe7e2] bg-[#f9fbfa] px-3 py-2 text-xs font-semibold text-[#4d6154] hover:bg-[#eef3f0]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Đặt lại đơn giá tham khảo</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] cursor-pointer whitespace-nowrap rounded-lg border border-[#cfdcd3] bg-white px-4 py-2 text-xs font-semibold text-[#55665c] hover:bg-[#eef3f0]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="btn-3d-green inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-bold"
              >
                <Check className="h-4 w-4" />
                <span>Lưu đơn giá áp dụng</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
