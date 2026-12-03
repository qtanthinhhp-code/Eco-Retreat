import React, { useEffect, useState } from 'react';
import {
  Check,
  HardHat,
  Package,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import type {
  CommandStaffMember,
  EquipmentPreset,
  FuelType,
  LaborCrewPreset,
  MaterialPreset,
} from '../../types';
import {
  COMMAND_ROLE_SUGGESTIONS,
  DEFAULT_COMMAND_STAFF,
  DEFAULT_CREW_PRESETS,
  DEFAULT_EQUIPMENT_PRESETS,
  DEFAULT_MATERIAL_PRESETS,
} from '../../utils/dailyConversions';

interface InputPresetsModalProps {
  open: boolean;
  initialTab: 'crew' | 'equipment' | 'materials';
  projectName: string;
  crewPresets: LaborCrewPreset[];
  commandStaffDefaults: CommandStaffMember[];
  equipmentPresets: EquipmentPreset[];
  materialPresets: MaterialPreset[];
  onSavePresets: (
    nextCrews: LaborCrewPreset[],
    nextEquipment: EquipmentPreset[],
    nextCommandStaff: CommandStaffMember[],
    nextMaterials: MaterialPreset[],
    applyToCurrentDay: boolean,
    activeTab: 'crew' | 'equipment' | 'materials'
  ) => void;
  onClose: () => void;
}

export const InputPresetsModal: React.FC<InputPresetsModalProps> = ({
  open,
  initialTab,
  projectName,
  crewPresets,
  commandStaffDefaults,
  equipmentPresets,
  materialPresets,
  onSavePresets,
  onClose,
}) => {
  const [tab, setTab] = useState<'crew' | 'equipment' | 'materials'>(initialTab);
  const [crews, setCrews] = useState<LaborCrewPreset[]>(() =>
    crewPresets.map((c) => ({ ...c }))
  );
  const [commandStaff, setCommandStaff] = useState<CommandStaffMember[]>(() =>
    commandStaffDefaults.map((m) => ({ ...m }))
  );
  const [equipment, setEquipment] = useState<EquipmentPreset[]>(() =>
    equipmentPresets.map((e) => ({ ...e }))
  );
  const [materials, setMaterials] = useState<MaterialPreset[]>(() =>
    materialPresets.map((m) => ({ ...m }))
  );

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setCrews(crewPresets.map((c) => ({ ...c })));
      setCommandStaff(commandStaffDefaults.map((m) => ({ ...m })));
      setEquipment(equipmentPresets.map((e) => ({ ...e })));
      setMaterials(materialPresets.map((m) => ({ ...m })));
    }
  }, [open, initialTab, crewPresets, commandStaffDefaults, equipmentPresets, materialPresets]);

  if (!open) return null;

  const handleAddCommandMember = () => {
    setCommandStaff((prev) => [
      ...prev,
      {
        id: `cmd_${Date.now()}`,
        fullName: '',
        role: 'Kỹ sư hiện trường',
      },
    ]);
  };

  const handleAddCrewPreset = () => {
    setCrews((prev) => [
      ...prev,
      {
        id: `preset_crew_${Date.now()}`,
        crewName: 'Tổ thi công mới',
        defaultPlanned: 8,
        defaultWorkContent: '',
      },
    ]);
  };

  const handleAddEquipmentPreset = () => {
    setEquipment((prev) => [
      ...prev,
      {
        id: `preset_eq_${Date.now()}`,
        machineName: 'Máy / Thiết bị công trường mới',
        defaultCount: 1,
        defaultShiftsOrHours: 1,
        unitTime: 'ca',
        fuelType: 'Dầu DO',
        defaultFuelPerUnit: 50,
        defaultNote: '',
      },
    ]);
  };

  const handleAddMaterialPreset = () => {
    setMaterials((prev) => [
      ...prev,
      {
        id: `preset_mat_${Date.now()}`,
        code: `VT-${String(prev.length + 1).padStart(2, '0')}`,
        materialName: 'Vật tư công trường mới',
        unit: 'm3',
        defaultInQty: 0,
        defaultUsedQty: 0,
        defaultSupplierNote: '',
      },
    ]);
  };

  const handleResetDefaults = () => {
    if (tab === 'crew') {
      setCrews(DEFAULT_CREW_PRESETS.map((c) => ({ ...c })));
      setCommandStaff(DEFAULT_COMMAND_STAFF.map((m) => ({ ...m })));
    } else if (tab === 'equipment') {
      setEquipment(DEFAULT_EQUIPMENT_PRESETS.map((e) => ({ ...e })));
    } else {
      setMaterials(DEFAULT_MATERIAL_PRESETS.map((m) => ({ ...m })));
    }
  };

  const handleSave = (applyToCurrentDay: boolean) => {
    const cleanCrews = crews
      .map((c, idx) => ({
        ...c,
        id: c.id || `preset_crew_${idx + 1}`,
        crewName: c.crewName.trim() || `Tổ thi công #${idx + 1}`,
        defaultPlanned: Math.max(0, Math.round(Number(c.defaultPlanned) || 0)),
        defaultWorkContent: c.defaultWorkContent.trim(),
      }))
      .slice(0, 50);

    const cleanCommandStaff = commandStaff
      .map((m, idx) => ({
        id: m.id || `cmd_${idx + 1}`,
        fullName: m.fullName.trim(),
        role: m.role.trim() || 'Kỹ sư hiện trường',
      }))
      .slice(0, 30);

    const cleanEquipment = equipment
      .map((e, idx) => ({
        ...e,
        id: e.id || `preset_eq_${idx + 1}`,
        machineName: e.machineName.trim() || `Máy thi công #${idx + 1}`,
        defaultCount: Math.max(0, Number(e.defaultCount) || 1),
        defaultShiftsOrHours: Math.max(0, Number(e.defaultShiftsOrHours) || 1),
        defaultFuelPerUnit:
          e.fuelType === 'Không dùng'
            ? 0
            : Math.max(0, Number(e.defaultFuelPerUnit) || 0),
        defaultNote: e.defaultNote.trim(),
      }))
      .slice(0, 50);

    const cleanMaterials = materials
      .map((m, idx) => ({
        id: m.id || `preset_mat_${idx + 1}`,
        code: m.code.trim() || `VT-${String(idx + 1).padStart(2, '0')}`,
        materialName: m.materialName.trim() || `Vật tư #${idx + 1}`,
        unit: m.unit.trim() || 'm3',
        defaultInQty: Math.max(0, Number(m.defaultInQty) || 0),
        defaultUsedQty: Math.max(0, Number(m.defaultUsedQty) || 0),
        defaultSupplierNote: m.defaultSupplierNote.trim(),
      }))
      .slice(0, 80);

    onSavePresets(
      cleanCrews.length > 0 ? cleanCrews : DEFAULT_CREW_PRESETS.map((c) => ({ ...c })),
      cleanEquipment.length > 0
        ? cleanEquipment
        : DEFAULT_EQUIPMENT_PRESETS.map((e) => ({ ...e })),
      cleanCommandStaff,
      cleanMaterials.length > 0
        ? cleanMaterials
        : DEFAULT_MATERIAL_PRESETS.map((m) => ({ ...m })),
      applyToCurrentDay,
      tab
    );
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-[#dfe7e2] bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#cfdcd3] sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#dfe7e2] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Settings2 className="h-5 w-5 text-[#255d28]" />
            <div>
              <h3 className="text-base font-extrabold text-[#17211b]">
                Chỉnh sửa danh mục đầu vào Nhân công, Máy móc &amp; Vật tư
              </h3>
              <p className="text-xs text-[#55665c]">
                {projectName} · Thiết lập sẵn tổ đội, thiết bị &amp; vật tư trước khi chọn trong Báo cáo ngày
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chỉnh sửa đầu vào"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#55665c] hover:bg-[#eef3f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] bg-[#f7faf8] px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('crew')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold ${
                tab === 'crew' ? 'btn-3d-amber' : 'btn-3d-white text-[#17211b]'
              }`}
            >
              <HardHat className="h-4 w-4" />
              <span>Nhân công đầu vào ({crews.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('equipment')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold ${
                tab === 'equipment' ? 'btn-3d-amber' : 'btn-3d-white text-[#17211b]'
              }`}
            >
              <Wrench className="h-4 w-4" />
              <span>Máy móc đầu vào ({equipment.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('materials')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold ${
                tab === 'materials' ? 'btn-3d-amber' : 'btn-3d-white text-[#17211b]'
              }`}
            >
              <Package className="h-4 w-4" />
              <span>Vật tư đầu vào ({materials.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs font-semibold text-[#55665c] hover:bg-[#eef3f0]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Khôi phục mẫu</span>
            </button>
            <button
              type="button"
              onClick={
                tab === 'crew'
                  ? handleAddCrewPreset
                  : tab === 'equipment'
                    ? handleAddEquipmentPreset
                    : handleAddMaterialPreset
              }
              className="btn-3d-green inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {tab === 'crew'
                  ? 'Thêm tổ mới'
                  : tab === 'equipment'
                    ? 'Thêm máy mới'
                    : 'Thêm vật tư mới'}
              </span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tab === 'crew' ? (
            <div className="space-y-5">
              {/* Ban chỉ huy mặc định */}
              <div className="rounded-xl border border-[#cde0d3] bg-[#f4f9f5] p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#255d28]" />
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#255d28]">
                        Ban chỉ huy công trường đầu vào ({commandStaff.length})
                      </h4>
                      <p className="text-[11px] text-[#55665c]">
                        Nhập sẵn họ tên &amp; chức vụ Ban chỉ huy để tự động điền vào Báo cáo ngày
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCommandMember}
                    className="btn-3d-white inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-[#255d28]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Thêm cán bộ BCH</span>
                  </button>
                </div>

                <datalist id="hxh-presets-command-roles">
                  {COMMAND_ROLE_SUGGESTIONS.map((role) => (
                    <option key={role} value={role} />
                  ))}
                </datalist>

                <div className="space-y-2">
                  {commandStaff.map((member, idx) => (
                    <div
                      key={member.id}
                      className="grid grid-cols-1 gap-2 rounded-lg border border-[#dfe7e2] bg-white p-2.5 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="sm:col-span-5">
                        <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                          Họ và tên #{idx + 1}
                        </label>
                        <input
                          type="text"
                          value={member.fullName}
                          onChange={(e) =>
                            setCommandStaff((prev) =>
                              prev.map((row) =>
                                row.id === member.id ? { ...row, fullName: e.target.value } : row
                              )
                            )
                          }
                          placeholder="VD: Nguyễn Văn A"
                          className="min-h-[36px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                          Chức vụ
                        </label>
                        <input
                          type="text"
                          list="hxh-presets-command-roles"
                          value={member.role}
                          onChange={(e) =>
                            setCommandStaff((prev) =>
                              prev.map((row) =>
                                row.id === member.id ? { ...row, role: e.target.value } : row
                              )
                            )
                          }
                          placeholder="VD: Chỉ huy trưởng công trường"
                          className="min-h-[36px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none focus:border-[#3b7a3e]"
                        />
                      </div>
                      <div className="flex justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() =>
                            setCommandStaff((prev) => prev.filter((row) => row.id !== member.id))
                          }
                          title="Xóa cán bộ Ban chỉ huy"
                          className="flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626] hover:bg-[#fdecec]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {commandStaff.length === 0 && (
                    <div className="rounded-lg border border-dashed border-[#cfdcd3] bg-white p-3 text-center text-xs text-[#55665c]">
                      Chưa có cán bộ Ban chỉ huy nào. Nhấn &quot;Thêm cán bộ BCH&quot; để nhập mới.
                    </div>
                  )}
                </div>
              </div>

              {/* Tổ đội nhân công */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#55665c]">
                  Tổ / Đội nhân công đầu vào ({crews.length})
                </h4>
                {crews.map((c, idx) => (
                  <div
                    key={c.id}
                    className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#dfe7e2] bg-[#fafcfb] p-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Tên tổ / đội nhân công #{idx + 1}
                      </label>
                      <input
                        type="text"
                        value={c.crewName}
                        onChange={(e) =>
                          setCrews((prev) =>
                            prev.map((row) =>
                              row.id === c.id ? { ...row, crewName: e.target.value } : row
                            )
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Quân KH mặc định
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={c.defaultPlanned}
                        onChange={(e) =>
                          setCrews((prev) =>
                            prev.map((row) =>
                              row.id === c.id
                                ? { ...row, defaultPlanned: Number(e.target.value) || 0 }
                                : row
                            )
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-right font-mono text-xs font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Nội dung phụ trách mặc định
                      </label>
                      <input
                        type="text"
                        value={c.defaultWorkContent}
                        onChange={(e) =>
                          setCrews((prev) =>
                            prev.map((row) =>
                              row.id === c.id ? { ...row, defaultWorkContent: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Hạng mục / khu vực..."
                        className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      {crews.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setCrews((prev) => prev.filter((row) => row.id !== c.id))}
                          title="Xóa tổ mẫu"
                          className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626] hover:bg-[#fdecec]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'equipment' ? (
            <div className="space-y-3">
              {equipment.map((eq, idx) => (
                <div
                  key={eq.id}
                  className="space-y-2.5 rounded-xl border border-[#dfe7e2] bg-[#fafcfb] p-3"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end">
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Tên máy / Thiết bị #{idx + 1}
                      </label>
                      <input
                        type="text"
                        value={eq.machineName}
                        onChange={(e) =>
                          setEquipment((prev) =>
                            prev.map((row) =>
                              row.id === eq.id ? { ...row, machineName: e.target.value } : row
                            )
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs font-bold outline-none focus:border-[#3b7a3e]"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:col-span-4">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                          SL mặc định
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={eq.defaultCount}
                          onChange={(e) =>
                            setEquipment((prev) =>
                              prev.map((row) =>
                                row.id === eq.id
                                  ? { ...row, defaultCount: Number(e.target.value) || 0 }
                                  : row
                              )
                            )
                          }
                          className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-right font-mono text-xs font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                          Thời lượng
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={eq.defaultShiftsOrHours}
                          onChange={(e) =>
                            setEquipment((prev) =>
                              prev.map((row) =>
                                row.id === eq.id
                                  ? { ...row, defaultShiftsOrHours: Number(e.target.value) || 0 }
                                  : row
                              )
                            )
                          }
                          className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-right font-mono text-xs tabular-nums outline-none focus:border-[#3b7a3e]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                          Đơn vị
                        </label>
                        <select
                          value={eq.unitTime}
                          onChange={(e) =>
                            setEquipment((prev) =>
                              prev.map((row) =>
                                row.id === eq.id
                                  ? { ...row, unitTime: e.target.value as 'ca' | 'giờ' }
                                  : row
                              )
                            )
                          }
                          className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-xs outline-none focus:border-[#3b7a3e]"
                        >
                          <option value="ca">ca</option>
                          <option value="giờ">giờ</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:col-span-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                          Nhiên liệu
                        </label>
                        <select
                          value={eq.fuelType}
                          onChange={(e) =>
                            setEquipment((prev) =>
                              prev.map((row) =>
                                row.id === eq.id
                                  ? { ...row, fuelType: e.target.value as FuelType }
                                  : row
                              )
                            )
                          }
                          className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                        >
                          <option value="Dầu DO">Dầu DO</option>
                          <option value="Xăng">Xăng</option>
                          <option value="Điện">Điện</option>
                          <option value="Không dùng">Không dùng</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#92400e]">
                          Định mức/{eq.unitTime}
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={eq.fuelType === 'Không dùng'}
                          value={eq.defaultFuelPerUnit}
                          onChange={(e) =>
                            setEquipment((prev) =>
                              prev.map((row) =>
                                row.id === eq.id
                                  ? { ...row, defaultFuelPerUnit: Number(e.target.value) || 0 }
                                  : row
                              )
                            )
                          }
                          className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-right font-mono text-xs font-bold tabular-nums text-[#92400e] outline-none disabled:bg-[#f0f3f1]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={eq.defaultNote}
                      onChange={(e) =>
                        setEquipment((prev) =>
                          prev.map((row) =>
                            row.id === eq.id ? { ...row, defaultNote: e.target.value } : row
                          )
                        )
                      }
                      placeholder="Ghi chú hạng mục phục vụ mặc định..."
                      className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none focus:border-[#3b7a3e]"
                    />
                    {equipment.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEquipment((prev) => prev.filter((row) => row.id !== eq.id))
                        }
                        title="Xóa máy mẫu"
                        className="flex h-[36px] w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626] hover:bg-[#fdecec]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-[#cde0d3] bg-[#f4f9f5] px-3.5 py-2.5 text-xs text-[#3b4e42]">
                Thiết lập sẵn danh mục vật tư công trình (cát, đá, bê tông, xi măng, thép, cống, ống
                nhựa...). Nếu nhập <strong>SL nhập / dùng mặc định &gt; 0</strong>, khi mở ngày mới
                hoặc bấm <em>Lưu &amp; Áp dụng</em> sẽ tự nạp sẵn vào mục Vật tư trong ngày.
              </div>
              {materials.map((mat, idx) => (
                <div
                  key={mat.id}
                  className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#dfe7e2] bg-[#fafcfb] p-3 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                      Mã VT #{idx + 1}
                    </label>
                    <input
                      type="text"
                      value={mat.code}
                      onChange={(e) =>
                        setMaterials((prev) =>
                          prev.map((row) =>
                            row.id === mat.id ? { ...row, code: e.target.value } : row
                          )
                        )
                      }
                      className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 font-mono text-xs font-bold outline-none focus:border-[#3b7a3e]"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                      Tên vật tư / Quy cách
                    </label>
                    <input
                      type="text"
                      value={mat.materialName}
                      onChange={(e) =>
                        setMaterials((prev) =>
                          prev.map((row) =>
                            row.id === mat.id ? { ...row, materialName: e.target.value } : row
                          )
                        )
                      }
                      className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:col-span-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Đơn vị
                      </label>
                      <input
                        type="text"
                        value={mat.unit}
                        onChange={(e) =>
                          setMaterials((prev) =>
                            prev.map((row) =>
                              row.id === mat.id ? { ...row, unit: e.target.value } : row
                            )
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#255d28]">
                        Nhập MĐ
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={mat.defaultInQty}
                        onChange={(e) =>
                          setMaterials((prev) =>
                            prev.map((row) =>
                              row.id === mat.id
                                ? { ...row, defaultInQty: Number(e.target.value) || 0 }
                                : row
                            )
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-right font-mono text-xs font-bold tabular-nums text-[#255d28] outline-none focus:border-[#3b7a3e]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#92400e]">
                        Dùng MĐ
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={mat.defaultUsedQty}
                        onChange={(e) =>
                          setMaterials((prev) =>
                            prev.map((row) =>
                              row.id === mat.id
                                ? { ...row, defaultUsedQty: Number(e.target.value) || 0 }
                                : row
                            )
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-right font-mono text-xs font-bold tabular-nums text-[#92400e] outline-none focus:border-[#3b7a3e]"
                      />
                    </div>
                  </div>
                  <div className="flex items-end gap-2 sm:col-span-3">
                    <div className="min-w-0 flex-1">
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        NCC / Ghi chú mặc định
                      </label>
                      <input
                        type="text"
                        value={mat.defaultSupplierNote}
                        onChange={(e) =>
                          setMaterials((prev) =>
                            prev.map((row) =>
                              row.id === mat.id
                                ? { ...row, defaultSupplierNote: e.target.value }
                                : row
                            )
                          )
                        }
                        placeholder="Nguồn cấp / vị trí..."
                        className="min-h-[38px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </div>
                    {materials.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setMaterials((prev) => prev.filter((row) => row.id !== mat.id))
                        }
                        title="Xóa vật tư mẫu"
                        className="flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626] hover:bg-[#fdecec]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#dfe7e2] bg-white px-5 py-3 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] cursor-pointer rounded-xl border border-[#cfdcd3] bg-[#f9fbfa] px-4 py-2 text-xs font-semibold text-[#17211b] hover:bg-[#eef3f0]"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            className="btn-3d-white inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-[#255d28]"
          >
            <Check className="h-4 w-4" />
            <span>Lưu danh mục đầu vào</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            className="btn-3d-green inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <Check className="h-4 w-4" />
            <span>Lưu &amp; Áp dụng cho ngày đang mở</span>
          </button>
        </div>
      </div>
    </div>
  );
};
