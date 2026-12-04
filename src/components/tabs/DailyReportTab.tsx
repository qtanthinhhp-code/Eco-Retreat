import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Minus,
  Package,
  Pencil,
  Plus,
  Printer,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  CommandStaffMember,
  DailyAcceptanceItem,
  DailyAcceptanceResult,
  DailyEntry,
  DailyEntryKind,
  DailyEquipmentLog,
  DailyLaborCrew,
  DailyLogSheet,
  DailyMaterialLog,
  DailyPhotoItem,
  EquipmentPreset,
  FuelType,
  LaborCrewPreset,
  MaterialPreset,
  Project,
} from '../../types';
import {
  DAY_LABELS,
  dmy,
  fmtDateVn,
  fmtNum,
  getCat,
  todayStr,
  weekRange,
  weekStartMs,
  ymd,
} from '../../utils/calculations';
import {
  COMMAND_ROLE_SUGGESTIONS,
  getDailyLog,
  getProjectCommandStaffDefaults,
  getProjectCrewPresets,
  getProjectEquipmentPresets,
  getProjectMaterialPresets,
  WEATHER_OPTIONS,
} from '../../utils/dailyConversions';
import { DailyWorkEntryBuilder } from './DailyWorkEntryBuilder';
import { DailyPhotosSection } from './DailyPhotosSection';
import { InputPresetsModal } from '../modals/InputPresetsModal';
import {
  DailySmartImportModal,
  type SmartApplyPayload,
} from '../modals/DailySmartImportModal';

interface DailyReportTabProps {
  project: Project;
  week: string;
  initialDate?: string | null;
  initialBoqRowR?: number | null;
  onDateChange?: (date: string) => void;
  onSaveDailyLog: (date: string, log: DailyLogSheet) => void;
  onUpdateProjectPresets: (
    crewPresets: LaborCrewPreset[],
    equipmentPresets: EquipmentPreset[],
    commandStaffDefaults: CommandStaffMember[],
    materialPresets: MaterialPreset[]
  ) => void;
  onAddEntry: (entry: Omit<DailyEntry, 'id'>) => void;
  onUpdateEntry: (id: string, patch: Partial<DailyEntry>) => void;
  onDeleteEntry: (id: string) => void;
  onSyncPhotoToWeekly: (photo: DailyPhotoItem, dateStr: string) => void;
  onSyncAcceptanceToWeekly: (item: DailyAcceptanceItem, dateStr: string) => void;
  onPrintReport: () => void;
  onExportDailyExcel: (date: string) => void;
  onToast: (msg: string) => void;
}

const KIND_LABELS: Record<DailyEntryKind, string> = {
  cong: 'Lắp đặt cống',
  hoga: 'Hố ga',
  thoat_nuoc_thai: 'Thoát nước thải',
  duong: 'Đường giao thông',
  via_he: 'Vỉa hè & Bó vỉa',
  khac: 'BOQ khác',
};

export const DailyReportTab: React.FC<DailyReportTabProps> = ({
  project,
  week,
  initialDate,
  initialBoqRowR,
  onDateChange,
  onSaveDailyLog,
  onUpdateProjectPresets,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onSyncPhotoToWeekly,
  onSyncAcceptanceToWeekly,
  onPrintReport,
  onExportDailyExcel,
  onToast,
}) => {
  const cat = useMemo(() => getCat(project), [project]);
  const crewPresets = useMemo(() => getProjectCrewPresets(project), [project]);
  const commandStaffDefaults = useMemo(
    () => getProjectCommandStaffDefaults(project),
    [project]
  );
  const equipmentPresets = useMemo(() => getProjectEquipmentPresets(project), [project]);
  const materialPresets = useMemo(() => getProjectMaterialPresets(project), [project]);
  const photosSectionRef = useRef<HTMLElement | null>(null);
  const [showPhotoSection, setShowPhotoSection] = useState(true);
  const [mobileFocus, setMobileFocus] = useState<
    'all' | 'crew' | 'fuel' | 'materials' | 'boq' | 'accept' | 'photo'
  >('all');
  const [presetsModalTab, setPresetsModalTab] = useState<
    'crew' | 'equipment' | 'materials' | null
  >(null);
  const [smartImportOpen, setSmartImportOpen] = useState(false);

  const [date, setDate] = useState<string>(() => {
    if (initialDate) return initialDate;
    const [a, b] = weekRange(week);
    const t = todayStr();
    return t >= a && t <= b ? t : a;
  });

  useEffect(() => {
    const [a, b] = weekRange(week);
    const t = todayStr();
    setDate(t >= a && t <= b ? t : a);
  }, [week]);

  useEffect(() => {
    if (initialDate) {
      setDate(initialDate);
    }
  }, [initialDate]);

  useEffect(() => {
    onDateChange?.(date);
  }, [date, onDateChange]);

  const log = useMemo(() => getDailyLog(project, week, date), [project, week, date]);
  const commandStaff = log.commandStaff ?? [];
  const namedCommandCount = useMemo(
    () => commandStaff.filter((m) => m.fullName.trim()).length,
    [commandStaff]
  );
  const chiefCommanderName = useMemo(() => {
    const chief = commandStaff.find(
      (m) => /chỉ huy trưởng/i.test(m.role) && m.fullName.trim()
    );
    return chief?.fullName.trim() || '';
  }, [commandStaff]);
  const dailyMaterials = log.materials ?? [];
  const dailyPhotos = log.photos ?? [];
  const dailyAcceptances = log.acceptances ?? [];

  const [crewPresetIdx, setCrewPresetIdx] = useState<string>('0');
  const [presetIdx, setPresetIdx] = useState<string>('0');
  const [matPresetIdx, setMatPresetIdx] = useState<string>('0');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editEntryTitle, setEditEntryTitle] = useState('');
  const [boqSectionScope, setBoqSectionScope] = useState<'today' | 'period'>('today');

  const weekDayOptions = useMemo(() => {
    const start = weekStartMs(week);
    const entryCounts: Record<string, number> = {};
    (project.entries || []).forEach((e) => {
      entryCounts[e.date] = (entryCounts[e.date] || 0) + 1;
    });
    return DAY_LABELS.map((label, idx) => {
      const ms = start + idx * 86400000;
      const dateStr = ymd(ms);
      return {
        label,
        shortDate: dmy(ms),
        dateStr,
        entryCount: entryCounts[dateStr] || 0,
        hasLog: Boolean(project.dailyLogs?.[dateStr]),
      };
    });
  }, [week, project.entries, project.dailyLogs]);

  const updateLog = (updater: (cur: DailyLogSheet) => DailyLogSheet) => {
    const next = updater(log);
    onSaveDailyLog(date, next);
  };

  // Totals
  const totalPlanned = useMemo(
    () => log.crews.reduce((s, c) => s + (Number(c.planned) || 0), 0),
    [log.crews]
  );
  const totalActual = useMemo(
    () => log.crews.reduce((s, c) => s + (Number(c.actual) || 0), 0),
    [log.crews]
  );

  const fuelSummary = useMemo(() => {
    let doUsed = 0;
    let doRefill = 0;
    let gasUsed = 0;
    let gasRefill = 0;
    let elecUsed = 0;
    let totalMachines = 0;
    let totalShifts = 0;

    log.equipment.forEach((eq) => {
      totalMachines += Number(eq.count) || 0;
      if (eq.unitTime === 'ca') {
        totalShifts += (Number(eq.count) || 0) * (Number(eq.shiftsOrHours) || 0);
      }
      if (eq.fuelType === 'Dầu DO') {
        doUsed += Number(eq.fuelUsed) || 0;
        doRefill += Number(eq.fuelRefilled) || 0;
      } else if (eq.fuelType === 'Xăng') {
        gasUsed += Number(eq.fuelUsed) || 0;
        gasRefill += Number(eq.fuelRefilled) || 0;
      } else if (eq.fuelType === 'Điện') {
        elecUsed += Number(eq.fuelUsed) || 0;
      }
    });

    return { doUsed, doRefill, gasUsed, gasRefill, elecUsed, totalMachines, totalShifts };
  }, [log.equipment]);

  const materialSummary = useMemo(() => {
    let inTotal = 0;
    let usedTotal = 0;
    dailyMaterials.forEach((m) => {
      inTotal += Number(m.inQty) || 0;
      usedTotal += Number(m.usedQty) || 0;
    });
    return {
      count: dailyMaterials.length,
      inTotal,
      usedTotal,
    };
  }, [dailyMaterials]);

  const dailyEntries = useMemo(
    () => (project.entries || []).filter((e) => e.date === date),
    [project.entries, date]
  );

  // Aggregate daily BOQ conversion totals on this date + live cumulative "Lũy kế kỳ này" up to this date
  const { dailyBoqSummary, periodBoqSummary, periodCumByR } = useMemo(() => {
    const totalsToday: Record<string, number> = {};
    const totalsUpToDate: Record<string, number> = {};
    (project.entries || []).forEach((e) => {
      if (!e.date || e.date > date) return;
      const isToday = e.date === date;
      Object.entries(e.q || {}).forEach(([rKey, val]) => {
        const v = Number(val) || 0;
        totalsUpToDate[rKey] = (totalsUpToDate[rKey] || 0) + v;
        if (isToday) {
          totalsToday[rKey] = (totalsToday[rKey] || 0) + v;
        }
      });
    });

    const buildRows = (sourceMap: Record<string, number>) =>
      cat.boq
        .filter((item) => (sourceMap[String(item.r)] || 0) > 0)
        .map((item) => {
          const key = String(item.r);
          const qty = totalsToday[key] || 0;
          const periodCum = totalsUpToDate[key] || 0;
          const base = (item.prev || 0) + (item.cur || 0);
          const totalCum = base + periodCum;
          const adjHd = Math.max(0, (item.hd || 0) + (Number(item.varQty) || 0));
          const pct = adjHd > 0 ? (totalCum / adjHd) * 100 : 0;
          return { item, qty, periodCum, totalCum, base, adjHd, pct };
        });

    return {
      dailyBoqSummary: buildRows(totalsToday),
      periodBoqSummary: buildRows(totalsUpToDate),
      periodCumByR: totalsUpToDate,
    };
  }, [project.entries, date, cat.boq]);

  const activeSection6Rows =
    boqSectionScope === 'period' ? periodBoqSummary : dailyBoqSummary;

  const handleCopyPreviousDay = () => {
    const ms = Date.parse(date + 'T00:00:00Z');
    if (!Number.isFinite(ms)) return;
    const prevDate = ymd(ms - 86400000);
    const prevLog = getDailyLog(project, week, prevDate);
    updateLog((cur) => ({
      ...cur,
      commandStaff: (prevLog.commandStaff || []).map((m, idx) => ({
        ...m,
        id: `cmd_${Date.now()}_${idx}`,
      })),
      crews: prevLog.crews.map((c, idx) => ({
        ...c,
        id: `crew_${Date.now()}_${idx}`,
      })),
      equipment: prevLog.equipment.map((eq, idx) => ({
        ...eq,
        id: `eq_${Date.now()}_${idx}`,
      })),
      materials: (prevLog.materials || []).map((m, idx) => ({
        ...m,
        id: `mat_${Date.now()}_${idx}`,
      })),
    }));
    onToast(`Đã sao chép Ban chỉ huy, nhân công, máy & vật tư từ ngày ${fmtDateVn(prevDate)}.`);
  };

  const handleAddCommandMember = () => {
    const nextMember: CommandStaffMember = {
      id: `cmd_${Date.now()}`,
      fullName: '',
      role: 'Kỹ sư hiện trường',
    };
    updateLog((cur) => ({
      ...cur,
      commandStaff: [...(cur.commandStaff || []), nextMember],
    }));
  };

  const handleApplyDefaultCommandStaff = () => {
    updateLog((cur) => ({
      ...cur,
      commandStaff: commandStaffDefaults.map((m, idx) => ({
        ...m,
        id: `cmd_${Date.now()}_${idx}`,
      })),
    }));
    onToast('Đã nạp danh sách Ban chỉ huy đầu vào vào ngày đang mở.');
  };

  const handleAddPresetCrew = () => {
    const idx = Math.min(Math.max(0, Number(crewPresetIdx) || 0), crewPresets.length - 1);
    const preset = crewPresets[idx] ?? crewPresets[0];
    if (!preset) {
      handleAddCrew();
      return;
    }
    const newCrew: DailyLaborCrew = {
      id: `crew_${Date.now()}`,
      crewName: preset.crewName,
      planned: preset.defaultPlanned,
      actual: preset.defaultPlanned,
      workContent: preset.defaultWorkContent,
    };
    updateLog((cur) => ({ ...cur, crews: [...cur.crews, newCrew] }));
    onToast(`Đã thêm tổ "${preset.crewName}" vào báo cáo ngày.`);
  };

  const handleAddCrew = () => {
    const newCrew: DailyLaborCrew = {
      id: `crew_${Date.now()}`,
      crewName: 'Tổ thi công bổ sung',
      planned: 6,
      actual: 6,
      workContent: '',
    };
    updateLog((cur) => ({ ...cur, crews: [...cur.crews, newCrew] }));
  };

  const handleAddPresetMachine = () => {
    const idx = Math.min(Math.max(0, Number(presetIdx) || 0), equipmentPresets.length - 1);
    const preset = equipmentPresets[idx] ?? equipmentPresets[0];
    if (!preset) {
      handleAddCustomMachine();
      return;
    }
    const fuelTotal =
      preset.fuelType === 'Không dùng'
        ? 0
        : Number(
            (preset.defaultCount * preset.defaultShiftsOrHours * preset.defaultFuelPerUnit).toFixed(1)
          );
    const newEq: DailyEquipmentLog = {
      id: `eq_${Date.now()}`,
      machineName: preset.machineName,
      count: preset.defaultCount,
      shiftsOrHours: preset.defaultShiftsOrHours,
      unitTime: preset.unitTime,
      fuelType: preset.fuelType,
      fuelUsed: fuelTotal,
      fuelRefilled: 0,
      note: preset.defaultNote,
    };
    updateLog((cur) => ({ ...cur, equipment: [...cur.equipment, newEq] }));
    onToast(`Đã thêm "${preset.machineName}" vào danh sách máy ngày.`);
  };

  const handleAddCustomMachine = () => {
    const newEq: DailyEquipmentLog = {
      id: `eq_${Date.now()}`,
      machineName: 'Thiết bị / Máy thi công mới',
      count: 1,
      shiftsOrHours: 1,
      unitTime: 'ca',
      fuelType: 'Dầu DO',
      fuelUsed: 0,
      fuelRefilled: 0,
      note: '',
    };
    updateLog((cur) => ({ ...cur, equipment: [...cur.equipment, newEq] }));
  };

  const handleAddPresetMaterial = () => {
    const idx = Math.min(Math.max(0, Number(matPresetIdx) || 0), materialPresets.length - 1);
    const preset = materialPresets[idx] ?? materialPresets[0];
    if (!preset) {
      handleAddCustomMaterial();
      return;
    }
    const newMat: DailyMaterialLog = {
      id: `mat_${Date.now()}`,
      code: preset.code || `VT-${String(dailyMaterials.length + 1).padStart(2, '0')}`,
      materialName: preset.materialName,
      unit: preset.unit || 'm3',
      inQty: preset.defaultInQty || 0,
      usedQty: preset.defaultUsedQty || 0,
      supplierOrNote: preset.defaultSupplierNote || '',
    };
    updateLog((cur) => ({ ...cur, materials: [...(cur.materials || []), newMat] }));
    onToast(`Đã thêm vật tư "${preset.materialName}" vào báo cáo ngày.`);
  };

  const handleAddCustomMaterial = () => {
    const nextNum = String(dailyMaterials.length + 1).padStart(2, '0');
    const newMat: DailyMaterialLog = {
      id: `mat_${Date.now()}`,
      code: `VT-${nextNum}`,
      materialName: 'Vật tư thi công mới',
      unit: 'm3',
      inQty: 0,
      usedQty: 0,
      supplierOrNote: '',
    };
    updateLog((cur) => ({ ...cur, materials: [...(cur.materials || []), newMat] }));
  };

  const handleGenerateAcceptancesFromEntries = () => {
    if (dailyEntries.length === 0) {
      onToast('Chưa có phiếu công việc hoàn thành trong ngày để lấy tự động.');
      return;
    }
    const existingNames = new Set(
      dailyAcceptances.map((a) => a.workName.trim().toLowerCase())
    );
    const added: DailyAcceptanceItem[] = [];
    dailyEntries.forEach((entry, idx) => {
      const workTitle = entry.title.trim();
      if (!workTitle || existingNames.has(workTitle.toLowerCase())) return;
      const boqHighlights = Object.entries(entry.q || {})
        .slice(0, 2)
        .map(([rKey, val]) => {
          const item = cat.boq.find((b) => String(b.r) === rKey);
          return item ? `${fmtNum(val)} ${item.unit} ${item.name}` : null;
        })
        .filter(Boolean)
        .join('; ');
      added.push({
        id: `acc_${Date.now()}_${idx}`,
        workName: workTitle,
        location: '',
        completedQty: boqHighlights || `${Object.keys(entry.q || {}).length} đầu mục BOQ`,
        acceptanceTime: '16:30',
        tvgsPerson: cat.meta.tvgs || '',
        result: 'Đạt - Nghiệm thu',
        note: '',
      });
    });
    if (added.length === 0) {
      onToast('Tất cả công việc trong ngày đã có trong bảng nghiệm thu.');
      return;
    }
    updateLog((cur) => ({
      ...cur,
      acceptances: [...(cur.acceptances || []), ...added],
    }));
    onToast(`Đã thêm ${added.length} công việc hoàn thành vào phiếu nghiệm thu ngày.`);
  };

  const handleAddManualAcceptance = () => {
    const newItem: DailyAcceptanceItem = {
      id: `acc_${Date.now()}`,
      workName: 'Công tác thi công hoàn thành',
      location: '',
      completedQty: '',
      acceptanceTime: '16:30',
      tvgsPerson: cat.meta.tvgs || '',
      result: 'Đạt - Nghiệm thu',
      note: '',
    };
    updateLog((cur) => ({
      ...cur,
      acceptances: [...(cur.acceptances || []), newItem],
    }));
  };

  const handleForwardAcceptanceToWeekly = (ac: DailyAcceptanceItem) => {
    updateLog((cur) => ({
      ...cur,
      acceptances: (cur.acceptances || []).map((item) =>
        item.id === ac.id ? { ...item, syncedToWeeklyQa: true } : item
      ),
    }));
    onSyncAcceptanceToWeekly(ac, date);
  };

  return (
    <div className="space-y-4">
      {/* Formal Print Header (only visible when printing PDF / WiFi Printer) */}
      <div className="hidden border-b-2 border-[#28572b] pb-3 print:block">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src="/apple-touch-icon.png" alt="Hà Xanh House" className="h-12 w-12 object-contain" />
            <div>
              <div className="text-base font-extrabold text-[#28572b]">
                CÔNG TY TNHH HÀ XANH HOUSE
              </div>
              <div className="text-xs text-[#4a5a50]">
                {cat.meta.congtrinh || project.name} · Hợp đồng: {cat.meta.hopdong || '—'}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-base font-bold uppercase text-[#17211b]">
              PHIẾU BÁO CÁO NGÀY CÔNG TRƯỜNG
            </div>
            <div className="font-mono text-xs text-[#4a5a50]">
              Ngày {fmtDateVn(date)} · Tuần {week}
            </div>
          </div>
        </div>
      </div>

      {/* Header & Day Switcher */}
      <section className="card-3d rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#d5e5d9] pb-3.5">
          <div>
            <h2 className="text-base font-extrabold text-[#255d28]">
              Nhật ký &amp; Báo cáo hằng ngày công trường (Kỹ sư hiện trường)
            </h2>
            <p className="mt-0.5 text-xs text-[#4d6154]">
              {project.name} · Ngày {fmtDateVn(date)} · Nhân lực TT/KH:{' '}
              <span className="font-mono font-bold text-[#255d28]">
                {totalActual}/{totalPlanned}
              </span>{' '}
              người · Dầu DO:{' '}
              <span className="font-mono font-bold text-[#17211b]">
                {fmtNum(fuelSummary.doUsed, 1)} L
              </span>{' '}
              · Xăng:{' '}
              <span className="font-mono font-bold text-[#17211b]">
                {fmtNum(fuelSummary.gasUsed, 1)} L
              </span>{' '}
              · Vật tư:{' '}
              <span className="font-mono font-bold text-[#255d28]">
                {dailyMaterials.length}
              </span>{' '}
              loại · Khối lượng BOQ quy đổi:{' '}
              <span className="font-mono font-bold text-[#255d28]">
                {dailyBoqSummary.length}
              </span>{' '}
              · Nghiệm thu:{' '}
              <span className="font-mono font-bold text-[#255d28]">
                {dailyAcceptances.filter((a) => a.result === 'Đạt - Nghiệm thu').length}/
                {dailyAcceptances.length}
              </span>{' '}
              mục · Hình chụp:{' '}
              <span className="font-mono font-bold text-[#255d28]">
                {dailyPhotos.length}
              </span>{' '}
              ảnh
            </p>
          </div>

          <div className="no-print flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => setSmartImportOpen(true)}
              className="btn-3d-blue inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-bold sm:min-h-0 sm:flex-none sm:rounded-lg"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Nhập Ảnh / PDF / Zalo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileFocus('photo');
                setShowPhotoSection(true);
                window.setTimeout(() => {
                  photosSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                }, 40);
              }}
              className="btn-3d-amber inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold sm:min-h-0 sm:flex-none sm:rounded-lg"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Chụp ảnh ({dailyPhotos.length})</span>
            </button>
            <button
              type="button"
              onClick={handleCopyPreviousDay}
              className="btn-3d-white inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold sm:min-h-0 sm:rounded-lg"
            >
              <Copy className="h-3.5 w-3.5 text-[#286429]" />
              <span className="sm:hidden">Chép hôm qua</span>
              <span className="hidden sm:inline">Chép nhân công &amp; máy hôm qua</span>
            </button>
            <button
              type="button"
              onClick={() => onExportDailyExcel(date)}
              className="btn-3d-white inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold text-[#255d28] sm:min-h-0 sm:flex-none sm:rounded-lg"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#2f7d36]" />
              <span>Xuất Excel ngày</span>
            </button>
            <button
              type="button"
              onClick={onPrintReport}
              className="btn-3d-green inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-bold sm:min-h-0 sm:flex-none sm:rounded-lg"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>In PDF / Máy in WiFi</span>
            </button>
          </div>
        </div>

        {/* Day switcher row: horizontal snap scroller on mobile, full grid on desktop */}
        <div className="no-print mt-3 space-y-2.5 md:mt-3.5 md:flex md:flex-wrap md:items-center md:gap-2 md:space-y-0">
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-1 snap-x md:flex-wrap md:overflow-visible md:pb-0">
            {weekDayOptions.map((opt) => {
              const active = date === opt.dateStr;
              return (
                <button
                  key={opt.dateStr}
                  type="button"
                  onClick={() => setDate(opt.dateStr)}
                  className={`inline-flex min-h-[42px] shrink-0 snap-start cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold sm:min-h-0 sm:rounded-lg sm:px-2.5 ${
                    active ? 'btn-3d-amber' : 'btn-3d-white text-[#4d6154]'
                  }`}
                >
                  <span>
                    {opt.label} ({opt.shortDate})
                  </span>
                  {opt.entryCount > 0 && (
                    <span className="font-mono text-[11px] font-bold text-[#255d28]">
                      · {opt.entryCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 md:ml-auto">
            <button
              type="button"
              onClick={() => setDate(todayStr())}
              className="btn-3d-white min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold text-[#255d28] md:min-h-0 md:rounded-lg md:px-2.5"
            >
              Hôm nay
            </button>
            <input
              type="date"
              aria-label="Chọn ngày báo cáo"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[40px] flex-1 rounded-xl border border-[#bdd2c3] bg-white px-2.5 py-1.5 font-mono text-xs font-semibold shadow-2xs outline-none focus:border-[#3c8635] md:min-h-0 md:flex-none md:rounded-lg"
            />
          </div>
        </div>

        {/* Mobile Quick-Focus Mode Bar: Jump directly to field step on smartphones */}
        <div className="no-print mt-3 border-t border-[#e5efe7] pt-2.5 md:hidden">
          <div className="mb-1.5 text-[11px] font-semibold text-[#4d6154]">
            Chọn nhanh phần cần nhập trên điện thoại
          </div>
          <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-0.5">
            {[
              { id: 'all' as const, label: 'Tất cả' },
              { id: 'crew' as const, label: 'Thời tiết & Quân' },
              { id: 'fuel' as const, label: 'Máy & Dầu' },
              { id: 'materials' as const, label: `Vật tư (${dailyMaterials.length})` },
              { id: 'boq' as const, label: 'Khối lượng BOQ' },
              { id: 'accept' as const, label: `Nghiệm thu (${dailyAcceptances.length})` },
              { id: 'photo' as const, label: `Ảnh (${dailyPhotos.length})` },
            ].map((item) => {
              const active = mobileFocus === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMobileFocus(item.id)}
                  className={`min-h-[38px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 text-xs font-bold ${
                    active ? 'btn-3d-green' : 'btn-3d-white text-[#17211b]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 1: Thời tiết & Kỹ sư hiện trường */}
      <section
        className={`${
          mobileFocus === 'all' || mobileFocus === 'crew' ? 'block' : 'hidden md:block print:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] pb-2.5">
          <h3 className="text-sm font-bold text-[#28572b]">
            1. Thời tiết & Điều kiện thi công ngày {fmtDateVn(date)}
          </h3>
          <span className="text-xs text-[#55665c]">
            Tự động đồng bộ vào bảng Thời tiết & Nhân lực tuần {week}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Thời tiết buổi sáng
            </label>
            <select
              value={log.weatherMorning}
              onChange={(e) =>
                updateLog((cur) => ({ ...cur, weatherMorning: e.target.value }))
              }
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            >
              {!WEATHER_OPTIONS.includes(log.weatherMorning as (typeof WEATHER_OPTIONS)[number]) && (
                <option value={log.weatherMorning}>{log.weatherMorning}</option>
              )}
              {WEATHER_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Thời tiết buổi chiều
            </label>
            <select
              value={log.weatherAfternoon}
              onChange={(e) =>
                updateLog((cur) => ({ ...cur, weatherAfternoon: e.target.value }))
              }
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            >
              {!WEATHER_OPTIONS.includes(
                log.weatherAfternoon as (typeof WEATHER_OPTIONS)[number]
              ) && <option value={log.weatherAfternoon}>{log.weatherAfternoon}</option>}
              {WEATHER_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Nhiệt độ / Gió
            </label>
            <input
              type="text"
              value={log.temperature}
              onChange={(e) =>
                updateLog((cur) => ({ ...cur, temperature: e.target.value }))
              }
              placeholder="VD: 27°C – 34°C"
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Kỹ sư hiện trường lập báo cáo
            </label>
            <input
              type="text"
              value={log.engineerName}
              onChange={(e) =>
                updateLog((cur) => ({ ...cur, engineerName: e.target.value }))
              }
              placeholder="Họ tên kỹ sư..."
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Ảnh hưởng tiến độ do thời tiết
            </label>
            <input
              type="text"
              value={log.weatherNote}
              onChange={(e) =>
                updateLog((cur) => ({ ...cur, weatherNote: e.target.value }))
              }
              placeholder="VD: Không ảnh hưởng / Ngưng 1h chiều..."
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>
        </div>
      </section>

      {/* Section 2: Ban chỉ huy & Nhân công chi tiết theo tổ/đội */}
      <section
        className={`${
          mobileFocus === 'all' || mobileFocus === 'crew' ? 'block' : 'hidden md:block print:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#28572b]">
              2. Ban chỉ huy &amp; Nhân công hiện trường theo tổ / đội
            </h3>
            <p className="text-xs text-[#55665c]">
              Ban chỉ huy: <span className="font-mono font-bold text-[#28572b]">{namedCommandCount}/{commandStaff.length}</span> cán bộ · Tổng quân số KH:{' '}
              <span className="font-mono font-bold">{totalPlanned}</span> người · Thực tế:{' '}
              <span className="font-mono font-bold text-[#28572b]">{totalActual}</span> người
            </p>
          </div>
          <div className="no-print flex w-full flex-wrap items-center gap-2 md:w-auto">
            <select
              aria-label="Chọn nhanh tổ nhân công từ danh mục đầu vào"
              value={
                Number(crewPresetIdx) < crewPresets.length ? crewPresetIdx : '0'
              }
              onChange={(e) => setCrewPresetIdx(e.target.value)}
              className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#3b7a3e] md:min-h-0 md:flex-none md:rounded-lg"
            >
              {crewPresets.map((c, i) => (
                <option key={c.id} value={String(i)}>
                  {c.crewName} ({c.defaultPlanned} người)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddPresetCrew}
              className="btn-3d-green inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold md:min-h-0 md:rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm tổ</span>
            </button>
            <button
              type="button"
              onClick={() => setPresetsModalTab('crew')}
              className="btn-3d-white inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#28572b] md:min-h-0 md:rounded-lg"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Chỉnh sửa đầu vào</span>
            </button>
            <button
              type="button"
              onClick={handleAddCrew}
              className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#28572b] hover:bg-[#eef3f0] md:min-h-0 md:rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tự nhập</span>
            </button>
          </div>
        </div>

        {/* Sub-section 2A: Ban chỉ huy công trường (Họ tên & Chức vụ) */}
        <div className="mb-4 rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] p-3">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-[#255d28]" />
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#255d28]">
                Ban chỉ huy công trường trực tiếp ngày {fmtDateVn(date)}
              </span>
            </div>
            <div className="no-print flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleApplyDefaultCommandStaff}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#28572b] hover:bg-[#eef3f0]"
              >
                <span>Nạp từ đầu vào</span>
              </button>
              <button
                type="button"
                onClick={handleAddCommandMember}
                className="btn-3d-white inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#255d28]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm cán bộ BCH</span>
              </button>
            </div>
          </div>

          <datalist id="hxh-daily-command-roles">
            {COMMAND_ROLE_SUGGESTIONS.map((role) => (
              <option key={role} value={role} />
            ))}
          </datalist>

          {commandStaff.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#cfdcd3] bg-white p-3 text-center text-xs text-[#55665c]">
              Chưa nhập danh sách Ban chỉ huy trong ngày. Nhấn &quot;Thêm cán bộ BCH&quot; hoặc &quot;Nạp từ đầu vào&quot;.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-2 md:hidden">
                {commandStaff.map((member, idx) => (
                  <div
                    key={`mob_cmd_${member.id}`}
                    className="space-y-2 rounded-lg border border-[#dfe7e2] bg-white p-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#55665c]">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={member.fullName}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            commandStaff: (cur.commandStaff || []).map((row) =>
                              row.id === member.id ? { ...row, fullName: e.target.value } : row
                            ),
                          }))
                        }
                        placeholder="Họ và tên cán bộ..."
                        className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm font-semibold outline-none focus:border-[#3b7a3e]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateLog((cur) => ({
                            ...cur,
                            commandStaff: (cur.commandStaff || []).filter(
                              (row) => row.id !== member.id
                            ),
                          }))
                        }
                        title="Xóa cán bộ"
                        className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      list="hxh-daily-command-roles"
                      value={member.role}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          commandStaff: (cur.commandStaff || []).map((row) =>
                            row.id === member.id ? { ...row, role: e.target.value } : row
                          ),
                        }))
                      }
                      placeholder="Chức vụ (VD: Chỉ huy trưởng, Kỹ thuật trưởng...)"
                      className="min-h-[40px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none focus:border-[#3b7a3e]"
                    />
                  </div>
                ))}
              </div>

              {/* Desktop / Print table */}
              <div className="hidden overflow-x-auto rounded-lg border border-[#dfe7e2] md:block print:block">
                <table className="w-full border-collapse bg-white text-xs">
                  <thead>
                    <tr className="border-b border-[#dfe7e2] bg-[#eef5f0] text-left font-bold text-[#17211b]">
                      <th className="w-12 px-2.5 py-2 text-center">STT</th>
                      <th className="min-w-[220px] px-2.5 py-2">Họ và tên cán bộ Ban chỉ huy</th>
                      <th className="min-w-[240px] px-2.5 py-2">Chức vụ / Nhiệm vụ</th>
                      <th className="no-print w-12 px-2 py-2 text-center">Xóa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commandStaff.map((member, idx) => (
                      <tr key={member.id} className="border-b border-[#dfe7e2] last:border-b-0">
                        <td className="px-2.5 py-1.5 text-center font-mono text-[#55665c]">
                          {idx + 1}
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            value={member.fullName}
                            onChange={(e) =>
                              updateLog((cur) => ({
                                ...cur,
                                commandStaff: (cur.commandStaff || []).map((row) =>
                                  row.id === member.id ? { ...row, fullName: e.target.value } : row
                                ),
                              }))
                            }
                            placeholder="Nhập họ và tên..."
                            className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            list="hxh-daily-command-roles"
                            value={member.role}
                            onChange={(e) =>
                              updateLog((cur) => ({
                                ...cur,
                                commandStaff: (cur.commandStaff || []).map((row) =>
                                  row.id === member.id ? { ...row, role: e.target.value } : row
                                ),
                              }))
                            }
                            placeholder="Chọn hoặc nhập chức vụ..."
                            className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                          />
                        </td>
                        <td className="no-print px-2 py-1.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              updateLog((cur) => ({
                                ...cur,
                                commandStaff: (cur.commandStaff || []).filter(
                                  (row) => row.id !== member.id
                                ),
                              }))
                            }
                            title="Xóa cán bộ Ban chỉ huy"
                            className="cursor-pointer rounded p-1.5 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Mobile Field Crew Cards with +/- Thumb Steppers */}
        <div className="space-y-2.5 md:hidden">
          {log.crews.map((crew, idx) => (
            <div
              key={`mob_${crew.id}`}
              className="rounded-xl border border-[#dfe7e2] bg-[#fafcfb] p-3"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#55665c]">
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  value={crew.crewName}
                  onChange={(e) =>
                    updateLog((cur) => ({
                      ...cur,
                      crews: cur.crews.map((c) =>
                        c.id === crew.id ? { ...c, crewName: e.target.value } : c
                      ),
                    }))
                  }
                  className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm font-semibold outline-none focus:border-[#3b7a3e]"
                />
                {log.crews.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateLog((cur) => ({
                        ...cur,
                        crews: cur.crews.filter((c) => c.id !== crew.id),
                      }))
                    }
                    title="Xóa tổ nhân công"
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                    Kế hoạch (người)
                  </label>
                  <div className="flex items-center overflow-hidden rounded-xl border border-[#cfdcd3] bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, planned: Math.max(0, c.planned - 1) } : c
                          ),
                        }))
                      }
                      aria-label="Giảm kế hoạch"
                      className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center bg-[#f4f6f5] text-[#17211b] active:bg-[#dfe7e2]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={crew.planned}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, planned: Number(e.target.value) || 0 } : c
                          ),
                        }))
                      }
                      className="h-11 min-w-0 flex-1 border-x border-[#eef3f0] bg-white px-1 text-center font-mono text-base font-bold tabular-nums outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, planned: c.planned + 1 } : c
                          ),
                        }))
                      }
                      aria-label="Tăng kế hoạch"
                      className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center bg-[#f4f6f5] text-[#17211b] active:bg-[#dfe7e2]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#28572b]">
                    Thực tế (người)
                  </label>
                  <div className="flex items-center overflow-hidden rounded-xl border border-[#3b7a3e]/60 bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, actual: Math.max(0, c.actual - 1) } : c
                          ),
                        }))
                      }
                      aria-label="Giảm thực tế"
                      className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center bg-[#eef5ef] text-[#28572b] active:bg-[#d7eadb]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={crew.actual}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, actual: Number(e.target.value) || 0 } : c
                          ),
                        }))
                      }
                      className="h-11 min-w-0 flex-1 border-x border-[#eef3f0] bg-white px-1 text-center font-mono text-base font-bold tabular-nums text-[#28572b] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, actual: c.actual + 1 } : c
                          ),
                        }))
                      }
                      aria-label="Tăng thực tế"
                      className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center bg-[#eef5ef] text-[#28572b] active:bg-[#d7eadb]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <input
                type="text"
                value={crew.workContent}
                onChange={(e) =>
                  updateLog((cur) => ({
                    ...cur,
                    crews: cur.crews.map((c) =>
                      c.id === crew.id ? { ...c, workContent: e.target.value } : c
                    ),
                  }))
                }
                placeholder="Khu vực / hạng mục thực hiện..."
                className="mt-2.5 min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm outline-none focus:border-[#3b7a3e]"
              />
            </div>
          ))}
        </div>

        <div className="hidden overflow-x-auto rounded-lg border border-[#dfe7e2] md:block">
          <table className="w-full border-collapse bg-white text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                <th className="w-10 px-2.5 py-2.5 text-center">STT</th>
                <th className="min-w-[200px] px-2.5 py-2.5">Tổ / Nhóm nhân công</th>
                <th className="w-28 px-2.5 py-2.5 text-right">Kế hoạch</th>
                <th className="w-28 px-2.5 py-2.5 text-right">Thực tế</th>
                <th className="min-w-[240px] px-2.5 py-2.5">Nội dung công việc phụ trách</th>
                <th className="no-print w-12 px-2 py-2.5 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {log.crews.map((crew, idx) => (
                <tr key={crew.id} className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                  <td className="px-2.5 py-2 text-center font-mono text-xs text-[#55665c]">
                    {idx + 1}
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={crew.crewName}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, crewName: e.target.value } : c
                          ),
                        }))
                      }
                      className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs sm:text-sm font-medium outline-none focus:border-[#3b7a3e]"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      min={0}
                      value={crew.planned}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, planned: Number(e.target.value) || 0 } : c
                          ),
                        }))
                      }
                      className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-right font-mono text-xs sm:text-sm tabular-nums outline-none focus:border-[#3b7a3e]"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      min={0}
                      value={crew.actual}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, actual: Number(e.target.value) || 0 } : c
                          ),
                        }))
                      }
                      className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-right font-mono text-xs sm:text-sm font-bold tabular-nums text-[#28572b] outline-none focus:border-[#3b7a3e]"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={crew.workContent}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          crews: cur.crews.map((c) =>
                            c.id === crew.id ? { ...c, workContent: e.target.value } : c
                          ),
                        }))
                      }
                      placeholder="Khu vực / hạng mục thực hiện..."
                      className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs sm:text-sm outline-none focus:border-[#3b7a3e]"
                    />
                  </td>
                  <td className="no-print px-2 py-1.5 text-center">
                    {log.crews.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateLog((cur) => ({
                            ...cur,
                            crews: cur.crews.filter((c) => c.id !== crew.id),
                          }))
                        }
                        title="Xóa tổ nhân công"
                        className="cursor-pointer rounded p-1.5 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#f0f5f2] font-bold text-[#17211b]">
                <td colSpan={2} className="px-3 py-2 text-right text-xs uppercase tracking-wide">
                  Tổng nhân công trong ngày
                </td>
                <td className="px-2.5 py-2 text-right font-mono tabular-nums">{totalPlanned}</td>
                <td className="px-2.5 py-2 text-right font-mono tabular-nums text-[#28572b]">
                  {totalActual}
                </td>
                <td colSpan={2} className="px-2.5 py-2 text-xs font-medium text-[#55665c]">
                  {totalPlanned > 0
                    ? `Đạt ${fmtNum((totalActual / totalPlanned) * 100, 1)}% kế hoạch ngày`
                    : ''}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Section 3: Máy thi công & Nhiên liệu cho từng loại máy */}
      <section
        className={`${
          mobileFocus === 'all' || mobileFocus === 'fuel' ? 'block' : 'hidden md:block print:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#28572b]">
              3. Máy thi công & Nhiên liệu tiêu thụ trong ngày
            </h3>
            <p className="text-xs text-[#55665c]">
              Tổng số thiết bị:{' '}
              <span className="font-mono font-bold text-[#17211b]">
                {fuelSummary.totalMachines}
              </span>{' '}
              máy · Dầu DO tiêu thụ:{' '}
              <span className="font-mono font-bold text-[#92400e]">
                {fmtNum(fuelSummary.doUsed, 1)} L
              </span>{' '}
              (cấp mới {fmtNum(fuelSummary.doRefill, 1)} L) · Xăng:{' '}
              <span className="font-mono font-bold text-[#28572b]">
                {fmtNum(fuelSummary.gasUsed, 1)} L
              </span>{' '}
              · Điện:{' '}
              <span className="font-mono font-bold text-[#075985]">
                {fmtNum(fuelSummary.elecUsed, 1)} kWh
              </span>
            </p>
          </div>

          <div className="no-print flex w-full flex-wrap items-center gap-2 md:w-auto">
            <select
              aria-label="Chọn nhanh loại máy thi công"
              value={Number(presetIdx) < equipmentPresets.length ? presetIdx : '0'}
              onChange={(e) => setPresetIdx(e.target.value)}
              className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#3b7a3e] md:min-h-0 md:flex-none md:rounded-lg"
            >
              {equipmentPresets.map((m, i) => (
                <option key={m.id} value={String(i)}>
                  {m.machineName} ({m.fuelType})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddPresetMachine}
              className="btn-3d-green inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold md:min-h-0 md:rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm máy</span>
            </button>
            <button
              type="button"
              onClick={() => setPresetsModalTab('equipment')}
              className="btn-3d-white inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#28572b] md:min-h-0 md:rounded-lg"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Chỉnh sửa đầu vào</span>
            </button>
            <button
              type="button"
              onClick={handleAddCustomMachine}
              className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#28572b] hover:bg-[#eef3f0] md:min-h-0 md:rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tự nhập</span>
            </button>
          </div>
        </div>

        {/* Mobile Stacked Machine & Fuel Cards */}
        <div className="space-y-2.5 md:hidden">
          {log.equipment.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cfdcd3] bg-[#fafcfb] p-4 text-center text-xs text-[#55665c]">
              Chưa có máy thi công trong ngày {fmtDateVn(date)}. Chọn máy mẫu ở trên và bấm &quot;Thêm máy&quot;.
            </div>
          ) : (
            log.equipment.map((eq) => {
              const totalTime = (Number(eq.count) || 0) * (Number(eq.shiftsOrHours) || 0);
              const rate = totalTime > 0 ? (Number(eq.fuelUsed) || 0) / totalTime : 0;
              const fuelUnit =
                eq.fuelType === 'Điện' ? 'kWh' : eq.fuelType === 'Không dùng' ? '' : 'Lít';

              return (
                <div
                  key={`mob_eq_${eq.id}`}
                  className="space-y-2.5 rounded-xl border border-[#dfe7e2] bg-[#fafcfb] p-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={eq.machineName}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          equipment: cur.equipment.map((item) =>
                            item.id === eq.id ? { ...item, machineName: e.target.value } : item
                          ),
                        }))
                      }
                      className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm font-bold outline-none focus:border-[#3b7a3e]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateLog((cur) => ({
                          ...cur,
                          equipment: cur.equipment.filter((item) => item.id !== eq.id),
                        }))
                      }
                      title="Xóa máy"
                      className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Số máy
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={eq.count}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            equipment: cur.equipment.map((item) =>
                              item.id === eq.id ? { ...item, count: Number(e.target.value) || 0 } : item
                            ),
                          }))
                        }
                        className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-right font-mono text-base font-bold tabular-nums outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Thời lượng
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        value={eq.shiftsOrHours}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            equipment: cur.equipment.map((item) =>
                              item.id === eq.id
                                ? { ...item, shiftsOrHours: Number(e.target.value) || 0 }
                                : item
                            ),
                          }))
                        }
                        className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-right font-mono text-base tabular-nums outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Đơn vị
                      </label>
                      <select
                        value={eq.unitTime}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            equipment: cur.equipment.map((item) =>
                              item.id === eq.id
                                ? { ...item, unitTime: e.target.value as 'ca' | 'giờ' }
                                : item
                            ),
                          }))
                        }
                        className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-sm outline-none"
                      >
                        <option value="ca">ca</option>
                        <option value="giờ">giờ</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Nhiên liệu
                      </label>
                      <select
                        value={eq.fuelType}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            equipment: cur.equipment.map((item) =>
                              item.id === eq.id ? { ...item, fuelType: e.target.value as FuelType } : item
                            ),
                          }))
                        }
                        className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-xs font-semibold outline-none"
                      >
                        <option value="Dầu DO">Dầu DO</option>
                        <option value="Xăng">Xăng</option>
                        <option value="Điện">Điện</option>
                        <option value="Không dùng">Không dùng</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#92400e]">
                        Tiêu thụ ({fuelUnit || '—'})
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        disabled={eq.fuelType === 'Không dùng'}
                        value={eq.fuelUsed}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            equipment: cur.equipment.map((item) =>
                              item.id === eq.id
                                ? { ...item, fuelUsed: Number(e.target.value) || 0 }
                                : item
                            ),
                          }))
                        }
                        className="min-h-[42px] w-full rounded-lg border border-[#b46c0a]/50 bg-white px-2 text-right font-mono text-base font-bold tabular-nums text-[#92400e] outline-none disabled:bg-[#f0f3f1]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                        Cấp mới
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        disabled={eq.fuelType === 'Không dùng'}
                        value={eq.fuelRefilled}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            equipment: cur.equipment.map((item) =>
                              item.id === eq.id
                                ? { ...item, fuelRefilled: Number(e.target.value) || 0 }
                                : item
                            ),
                          }))
                        }
                        className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2 text-right font-mono text-base tabular-nums outline-none disabled:bg-[#f0f3f1]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={eq.note}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          equipment: cur.equipment.map((item) =>
                            item.id === eq.id ? { ...item, note: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Vị trí / hạng mục phục vụ..."
                      className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm outline-none"
                    />
                    {eq.fuelType !== 'Không dùng' && (
                      <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#55665c]">
                        {fmtNum(rate, 1)} {fuelUnit}/{eq.unitTime}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden overflow-x-auto rounded-lg border border-[#dfe7e2] md:block">
          <table className="w-full border-collapse bg-white text-xs">
            <thead>
              <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                <th className="min-w-[190px] px-2.5 py-2.5">Loại máy / Thiết bị</th>
                <th className="w-16 px-2 py-2.5 text-right">SL</th>
                <th className="w-20 px-2 py-2.5 text-right">Thời lượng</th>
                <th className="w-20 px-2 py-2.5">ĐV</th>
                <th className="w-28 px-2 py-2.5">Nhiên liệu</th>
                <th className="w-24 px-2 py-2.5 text-right">Tiêu thụ</th>
                <th className="w-24 px-2 py-2.5 text-right">Cấp mới</th>
                <th className="w-24 px-2 py-2.5 text-right">Định mức</th>
                <th className="min-w-[160px] px-2.5 py-2.5">Vị trí / Ghi chú</th>
                <th className="no-print w-10 px-2 py-2.5 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {log.equipment.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-3 py-5 text-center text-[#55665c]">
                    Chưa có máy thi công trong ngày {fmtDateVn(date)}. Nhấn nút "Thêm máy mẫu" phía
                    trên để ghi nhận.
                  </td>
                </tr>
              ) : (
                log.equipment.map((eq) => {
                  const totalTime = (Number(eq.count) || 0) * (Number(eq.shiftsOrHours) || 0);
                  const rate = totalTime > 0 ? (Number(eq.fuelUsed) || 0) / totalTime : 0;
                  const fuelUnit =
                    eq.fuelType === 'Điện'
                      ? 'kWh'
                      : eq.fuelType === 'Không dùng'
                        ? ''
                        : 'Lít';

                  return (
                    <tr key={eq.id} className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          value={eq.machineName}
                          onChange={(e) =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.map((item) =>
                                item.id === eq.id ? { ...item, machineName: e.target.value } : item
                              ),
                            }))
                          }
                          className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={eq.count}
                          onChange={(e) =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.map((item) =>
                                item.id === eq.id
                                  ? { ...item, count: Number(e.target.value) || 0 }
                                  : item
                              ),
                            }))
                          }
                          className="w-full rounded border border-[#dfe7e2] px-1.5 py-1.5 text-right font-mono text-xs tabular-nums outline-none focus:border-[#3b7a3e]"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={eq.shiftsOrHours}
                          onChange={(e) =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.map((item) =>
                                item.id === eq.id
                                  ? { ...item, shiftsOrHours: Number(e.target.value) || 0 }
                                  : item
                              ),
                            }))
                          }
                          className="w-full rounded border border-[#dfe7e2] px-1.5 py-1.5 text-right font-mono text-xs tabular-nums outline-none focus:border-[#3b7a3e]"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <select
                          value={eq.unitTime}
                          onChange={(e) =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.map((item) =>
                                item.id === eq.id
                                  ? { ...item, unitTime: e.target.value as 'ca' | 'giờ' }
                                  : item
                              ),
                            }))
                          }
                          className="w-full rounded border border-[#dfe7e2] bg-white px-1.5 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                        >
                          <option value="ca">ca</option>
                          <option value="giờ">giờ</option>
                        </select>
                      </td>
                      <td className="px-1.5 py-1.5">
                        <select
                          value={eq.fuelType}
                          onChange={(e) =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.map((item) =>
                                item.id === eq.id
                                  ? { ...item, fuelType: e.target.value as FuelType }
                                  : item
                              ),
                            }))
                          }
                          className="w-full rounded border border-[#dfe7e2] bg-white px-1.5 py-1.5 text-xs font-medium outline-none focus:border-[#3b7a3e]"
                        >
                          <option value="Dầu DO">Dầu DO</option>
                          <option value="Xăng">Xăng</option>
                          <option value="Điện">Điện</option>
                          <option value="Không dùng">Không dùng</option>
                        </select>
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={eq.fuelType === 'Không dùng'}
                          value={eq.fuelUsed}
                          onChange={(e) =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.map((item) =>
                                item.id === eq.id
                                  ? { ...item, fuelUsed: Number(e.target.value) || 0 }
                                  : item
                              ),
                            }))
                          }
                          className="w-full rounded border border-[#dfe7e2] px-1.5 py-1.5 text-right font-mono text-xs font-bold tabular-nums text-[#92400e] outline-none focus:border-[#3b7a3e] disabled:bg-[#f4f7f5]"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={eq.fuelType === 'Không dùng'}
                          value={eq.fuelRefilled}
                          onChange={(e) =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.map((item) =>
                                item.id === eq.id
                                  ? { ...item, fuelRefilled: Number(e.target.value) || 0 }
                                  : item
                              ),
                            }))
                          }
                          className="w-full rounded border border-[#dfe7e2] px-1.5 py-1.5 text-right font-mono text-xs tabular-nums outline-none focus:border-[#3b7a3e] disabled:bg-[#f4f7f5]"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#55665c]">
                        {eq.fuelType === 'Không dùng'
                          ? '—'
                          : `${fmtNum(rate, 1)} ${fuelUnit}/${eq.unitTime}`}
                      </td>
                      <td className="px-1.5 py-1.5">
                        <input
                          type="text"
                          value={eq.note}
                          onChange={(e) =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.map((item) =>
                                item.id === eq.id ? { ...item, note: e.target.value } : item
                              ),
                            }))
                          }
                          placeholder="Hạng mục phục vụ..."
                          className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                        />
                      </td>
                      <td className="no-print px-1.5 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            updateLog((cur) => ({
                              ...cur,
                              equipment: cur.equipment.filter((item) => item.id !== eq.id),
                            }))
                          }
                          title="Xóa máy"
                          className="cursor-pointer rounded p-1.5 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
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
      </section>

      {/* Section 4: Vật tư nhập & sử dụng trong ngày */}
      <section
        className={`${
          mobileFocus === 'all' || mobileFocus === 'materials'
            ? 'block'
            : 'hidden md:block print:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#28572b]">
              <Package className="h-4 w-4 text-[#2f7d36]" />
              <span>4. Vật tư nhập &amp; sử dụng trong ngày ({materialSummary.count} loại)</span>
            </h3>
            <p className="text-xs text-[#55665c]">
              Tổng nhập trong ngày:{' '}
              <span className="font-mono font-bold text-[#28572b]">
                {fmtNum(materialSummary.inTotal)}
              </span>{' '}
              · Tổng sử dụng trong ngày:{' '}
              <span className="font-mono font-bold text-[#92400e]">
                {fmtNum(materialSummary.usedTotal)}
              </span>{' '}
              · Tự động cộng vào tổng hợp Báo cáo tuần &amp; file Excel ngày/tuần.
            </p>
          </div>

          <div className="no-print flex w-full flex-wrap items-center gap-2 md:w-auto">
            <select
              aria-label="Chọn nhanh vật tư đầu vào"
              value={Number(matPresetIdx) < materialPresets.length ? matPresetIdx : '0'}
              onChange={(e) => setMatPresetIdx(e.target.value)}
              className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#3b7a3e] md:min-h-0 md:flex-none md:rounded-lg"
            >
              {materialPresets.map((m, i) => (
                <option key={m.id} value={String(i)}>
                  {m.code} — {m.materialName} ({m.unit})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddPresetMaterial}
              className="btn-3d-green inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold md:min-h-0 md:rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm vật tư</span>
            </button>
            <button
              type="button"
              onClick={() => setPresetsModalTab('materials')}
              className="btn-3d-white inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#28572b] md:min-h-0 md:rounded-lg"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Chỉnh sửa đầu vào</span>
            </button>
            <button
              type="button"
              onClick={handleAddCustomMaterial}
              className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#28572b] hover:bg-[#eef3f0] md:min-h-0 md:rounded-lg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tự nhập</span>
            </button>
          </div>
        </div>

        {/* Mobile Stacked Material Cards */}
        <div className="space-y-2.5 md:hidden">
          {dailyMaterials.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cfdcd3] bg-[#fafcfb] p-4 text-center text-xs text-[#55665c]">
              Chưa có vật tư nhập / sử dụng trong ngày {fmtDateVn(date)}. Chọn vật tư ở trên và bấm
              &quot;Thêm vật tư&quot; hoặc &quot;Tự nhập&quot;.
            </div>
          ) : (
            dailyMaterials.map((mat) => (
              <div
                key={`mob_mat_${mat.id}`}
                className="space-y-2.5 rounded-xl border border-[#dfe7e2] bg-[#fafcfb] p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={mat.code}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        materials: (cur.materials || []).map((item) =>
                          item.id === mat.id ? { ...item, code: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Mã VT"
                    className="min-h-[42px] w-20 shrink-0 rounded-lg border border-[#cfdcd3] bg-white px-2 font-mono text-xs font-bold text-[#28572b] outline-none focus:border-[#3b7a3e]"
                  />
                  <input
                    type="text"
                    value={mat.materialName}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        materials: (cur.materials || []).map((item) =>
                          item.id === mat.id ? { ...item, materialName: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Tên vật tư / Quy cách..."
                    className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm font-bold outline-none focus:border-[#3b7a3e]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateLog((cur) => ({
                        ...cur,
                        materials: (cur.materials || []).filter((item) => item.id !== mat.id),
                      }))
                    }
                    title="Xóa vật tư"
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#55665c]">
                      Đơn vị
                    </label>
                    <input
                      type="text"
                      value={mat.unit}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          materials: (cur.materials || []).map((item) =>
                            item.id === mat.id ? { ...item, unit: e.target.value } : item
                          ),
                        }))
                      }
                      className="min-h-[42px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#28572b]">
                      Nhập về ngày
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={mat.inQty}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          materials: (cur.materials || []).map((item) =>
                            item.id === mat.id
                              ? { ...item, inQty: Number(e.target.value) || 0 }
                              : item
                          ),
                        }))
                      }
                      className="min-h-[42px] w-full rounded-lg border border-[#3b7a3e]/50 bg-white px-2 text-right font-mono text-base font-bold tabular-nums text-[#28572b] outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#92400e]">
                      Sử dụng ngày
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={mat.usedQty}
                      onChange={(e) =>
                        updateLog((cur) => ({
                          ...cur,
                          materials: (cur.materials || []).map((item) =>
                            item.id === mat.id
                              ? { ...item, usedQty: Number(e.target.value) || 0 }
                              : item
                          ),
                        }))
                      }
                      className="min-h-[42px] w-full rounded-lg border border-[#b46c0a]/50 bg-white px-2 text-right font-mono text-base font-bold tabular-nums text-[#92400e] outline-none"
                    />
                  </div>
                </div>

                <input
                  type="text"
                  value={mat.supplierOrNote}
                  onChange={(e) =>
                    updateLog((cur) => ({
                      ...cur,
                      materials: (cur.materials || []).map((item) =>
                        item.id === mat.id ? { ...item, supplierOrNote: e.target.value } : item
                      ),
                    }))
                  }
                  placeholder="Nhà cung cấp / Chứng chỉ / Vị trí cấp..."
                  className="min-h-[40px] w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm outline-none"
                />
              </div>
            ))
          )}
        </div>

        {/* Desktop & Print Table for Daily Materials */}
        <div className="hidden overflow-x-auto rounded-lg border border-[#dfe7e2] md:block print:block">
          <table className="w-full border-collapse bg-white text-xs">
            <thead>
              <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                <th className="w-10 px-2 py-2.5 text-center">STT</th>
                <th className="w-24 px-2 py-2.5">Mã VT</th>
                <th className="min-w-[220px] px-2.5 py-2.5">Tên vật tư / Quy cách</th>
                <th className="w-20 px-2 py-2.5">ĐV</th>
                <th className="w-28 px-2 py-2.5 text-right">Nhập về ngày</th>
                <th className="w-28 px-2 py-2.5 text-right">Sử dụng ngày</th>
                <th className="min-w-[180px] px-2.5 py-2.5">Nguồn cấp / Ghi chú</th>
                <th className="no-print w-10 px-2 py-2.5 text-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              {dailyMaterials.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-5 text-center text-[#55665c]">
                    Chưa ghi nhận vật tư nhập hoặc sử dụng trong ngày {fmtDateVn(date)}. Chọn vật tư
                    đầu vào ở trên và bấm &quot;Thêm vật tư&quot; hoặc &quot;Tự nhập&quot;.
                  </td>
                </tr>
              ) : (
                dailyMaterials.map((mat, idx) => (
                  <tr key={mat.id} className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                    <td className="px-2 py-2 text-center font-mono text-[#55665c]">{idx + 1}</td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="text"
                        value={mat.code}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            materials: (cur.materials || []).map((item) =>
                              item.id === mat.id ? { ...item, code: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 font-mono text-xs font-semibold text-[#28572b] outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="text"
                        value={mat.materialName}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            materials: (cur.materials || []).map((item) =>
                              item.id === mat.id ? { ...item, materialName: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="text"
                        value={mat.unit}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            materials: (cur.materials || []).map((item) =>
                              item.id === mat.id ? { ...item, unit: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={mat.inQty}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            materials: (cur.materials || []).map((item) =>
                              item.id === mat.id
                                ? { ...item, inQty: Number(e.target.value) || 0 }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-right font-mono text-xs font-bold tabular-nums text-[#28572b] outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={mat.usedQty}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            materials: (cur.materials || []).map((item) =>
                              item.id === mat.id
                                ? { ...item, usedQty: Number(e.target.value) || 0 }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-right font-mono text-xs font-bold tabular-nums text-[#92400e] outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <input
                        type="text"
                        value={mat.supplierOrNote}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            materials: (cur.materials || []).map((item) =>
                              item.id === mat.id
                                ? { ...item, supplierOrNote: e.target.value }
                                : item
                            ),
                          }))
                        }
                        placeholder="NCC / Chứng chỉ / Hạng mục..."
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="no-print px-1.5 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          updateLog((cur) => ({
                            ...cur,
                            materials: (cur.materials || []).filter((item) => item.id !== mat.id),
                          }))
                        }
                        title="Xóa vật tư"
                        className="cursor-pointer rounded p-1.5 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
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
      </section>

      {/* Section 5: Nhập khối lượng hiện trường & Tự động quy đổi BOQ */}
      <section
        className={`no-print ${
          mobileFocus === 'all' || mobileFocus === 'boq' ? 'block' : 'hidden md:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <div className="mb-3 border-b border-[#d5e5d9] pb-2.5">
          <h3 className="text-sm font-bold text-[#255d28]">
            5. Nhập khối lượng hiện trường &amp; Quy đổi chi tiết đầu mục BOQ ngày {fmtDateVn(date)}
          </h3>
          <p className="text-xs text-[#55665c]">
            Chọn nhóm công việc, nhập lý trình / đoạn / kích thước thực tế — hệ thống tự quy đổi sang
            từng đầu mục BOQ (đào, đắp, mối nối, gioăng, bê tông, cấp phối...) và cộng thẳng vào báo
            cáo tuần.
          </p>
        </div>

        <DailyWorkEntryBuilder
          project={project}
          date={date}
          initialBoqRowR={initialBoqRowR}
          onAddEntry={onAddEntry}
          onToast={onToast}
        />
      </section>

      {/* Section 6: Nhật ký công việc & Bảng tổng hợp quy đổi BOQ trong ngày */}
      <section
        className={`${
          mobileFocus === 'all' || mobileFocus === 'boq' ? 'block' : 'hidden md:block print:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <h3 className="mb-3 text-sm font-bold text-[#28572b]">
          6. Tổng hợp công việc & Khối lượng BOQ thực hiện ngày {fmtDateVn(date)}
        </h3>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Logged entries list */}
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#55665c]">
              Phiếu công việc đã ghi ({dailyEntries.length})
            </h4>
            {dailyEntries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#cfdcd3] bg-[#f9fbfa] p-4 text-xs text-[#55665c]">
                Chưa có khối lượng công việc nào được ghi nhận cho ngày {fmtDateVn(date)}. Hãy chọn
                nhóm công việc ở Mục 5 để ghi nhận.
              </div>
            ) : (
              <div className="space-y-2">
                {dailyEntries.map((entry) => {
                  const isEditing = editingEntryId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#dfe7e2] bg-[#fafcfb] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-[#28572b]">
                          {KIND_LABELS[entry.kind] || 'Công tác'} ·{' '}
                          <span className="font-mono text-[#55665c]">
                            {Object.keys(entry.q || {}).length} đầu mục BOQ
                          </span>
                        </div>
                        {isEditing ? (
                          <input
                            type="text"
                            value={editEntryTitle}
                            onChange={(e) => setEditEntryTitle(e.target.value)}
                            className="mt-1 w-full rounded border border-[#3b7a3e] bg-white px-2 py-1 text-xs"
                          />
                        ) : (
                          <div className="mt-0.5 font-medium text-[#17211b]">{entry.title}</div>
                        )}
                      </div>

                      <div className="no-print flex shrink-0 items-center gap-1">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateEntry(entry.id, {
                                  title: editEntryTitle.trim() || entry.title,
                                });
                                setEditingEntryId(null);
                              }}
                              className="cursor-pointer rounded bg-[#2f7d36] p-1 text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEntryId(null)}
                              className="cursor-pointer rounded border border-[#cfdcd3] bg-white p-1 text-[#55665c]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEntryId(entry.id);
                                setEditEntryTitle(entry.title);
                              }}
                              title="Sửa mô tả"
                              className="cursor-pointer rounded p-1 text-[#55665c] hover:bg-[#eef3f0] hover:text-[#28572b]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteEntry(entry.id)}
                              title="Xóa phiếu"
                              className="cursor-pointer rounded p-1 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Aggregated BOQ breakdown for this single day + auto-running Lũy kế kỳ này */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#55665c]">
                  Tổng hợp BOQ trong ngày &amp; Lũy kế kỳ này ({activeSection6Rows.length} mục)
                </h4>
                <p className="text-[11px] text-[#55665c]">
                  Cột <strong className="text-[#117ba4]">Lũy kế kỳ này</strong> tự động cộng dồn từ
                  các báo cáo ngày đến {fmtDateVn(date)} ngay khi nhập liệu.
                </p>
              </div>
              <div className="no-print inline-flex rounded-lg border border-[#cfdcd3] bg-[#f4f8f5] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setBoqSectionScope('today')}
                  className={`cursor-pointer rounded-md px-2 py-1 transition ${
                    boqSectionScope === 'today'
                      ? 'bg-white font-bold text-[#255d28] shadow-xs'
                      : 'text-[#55665c] hover:text-[#17211b]'
                  }`}
                >
                  Trong ngày ({dailyBoqSummary.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBoqSectionScope('period')}
                  className={`cursor-pointer rounded-md px-2 py-1 transition ${
                    boqSectionScope === 'period'
                      ? 'bg-white font-bold text-[#117ba4] shadow-xs'
                      : 'text-[#55665c] hover:text-[#17211b]'
                  }`}
                >
                  Cả kỳ ({periodBoqSummary.length})
                </button>
              </div>
            </div>

            <div className="max-h-[380px] overflow-auto rounded-lg border border-[#dfe7e2]">
              <table className="w-full border-collapse bg-white text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                    <th className="px-2.5 py-2">STT</th>
                    <th className="min-w-[160px] px-2.5 py-2">Đầu mục BOQ</th>
                    <th className="px-2 py-2">ĐV</th>
                    <th className="px-2.5 py-2 text-right whitespace-nowrap">KL ngày</th>
                    <th
                      className="px-2.5 py-2 text-right whitespace-nowrap text-[#0c5c7c]"
                      title="Tổng khối lượng các báo cáo ngày ghi nhận từ đầu kỳ đến hết ngày đang mở"
                    >
                      Lũy kế kỳ này
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {activeSection6Rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-5 text-center text-[#55665c]">
                        {boqSectionScope === 'today'
                          ? `Chưa phát sinh khối lượng BOQ trong ngày ${fmtDateVn(date)}.`
                          : `Chưa phát sinh khối lượng BOQ nào từ đầu kỳ đến ngày ${fmtDateVn(date)}.`}
                        {boqSectionScope === 'today' && periodBoqSummary.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setBoqSectionScope('period')}
                            className="ml-1.5 cursor-pointer font-bold text-[#117ba4] underline"
                          >
                            Xem {periodBoqSummary.length} mục đã có Lũy kế kỳ này
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    activeSection6Rows.map(({ item, qty, periodCum, base, totalCum, adjHd, pct }) => {
                      const fallbackCum = periodCum || periodCumByR[String(item.r)] || 0;
                      return (
                        <tr key={item.r} className="border-b border-[#dfe7e2] last:border-b-0 hover:bg-[#f9fbfa]">
                          <td className="px-2.5 py-2 font-mono whitespace-nowrap">{item.stt}</td>
                          <td className="px-2.5 py-2 font-medium text-[#17211b]">
                            <div>{item.name}</div>
                            {adjHd > 0 && (
                              <div className="mt-0.5 text-[10px] text-[#55665c]">
                                KH sau ĐC: <span className="font-mono">{fmtNum(adjHd)}</span> {item.unit}
                                {' · '}
                                Đạt <span className="font-mono font-semibold text-[#255d28]">{fmtNum(pct, 1)}%</span>
                                {base > 0 && (
                                  <>
                                    {' · '}Tổng LK: <span className="font-mono">{fmtNum(totalCum)}</span>
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-2 whitespace-nowrap text-[#55665c]">{item.unit}</td>
                          <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums whitespace-nowrap text-[#28572b]">
                            {qty > 0 ? fmtNum(qty) : '—'}
                          </td>
                          <td className="bg-[#f4fafe] px-2.5 py-2 text-right font-mono font-extrabold tabular-nums whitespace-nowrap text-[#0c5c7c]">
                            {fmtNum(fallbackCum)}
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
      </section>

      {/* Section 7: Nghiệm thu công việc hoàn thành trong ngày */}
      <section
        className={`${
          mobileFocus === 'all' || mobileFocus === 'accept' ? 'block' : 'hidden md:block print:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e5d9] pb-2.5">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#255d28]">
              <CheckCircle2 className="h-4 w-4 text-[#2f7d36]" />
              <span>
                7. Nghiệm thu công việc hoàn thành ngày {fmtDateVn(date)} ({dailyAcceptances.length} mục)
              </span>
            </h3>
            <p className="text-xs text-[#55665c]">
              Ghi nhận kết quả nghiệm thu nội bộ / TVGS các hạng mục hoàn thành trong ngày và đẩy nhanh
              vào bảng Nghiệm thu tuần.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateAcceptancesFromEntries}
              className="btn-3d-amber inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold sm:min-h-0"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Lấy từ phiếu KL ngày ({dailyEntries.length})</span>
            </button>
            <button
              type="button"
              onClick={handleAddManualAcceptance}
              className="btn-3d-green inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold sm:min-h-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm mục nghiệm thu</span>
            </button>
          </div>
        </div>

        {/* Mobile Stacked Cards for Acceptance */}
        <div className="space-y-3 md:hidden">
          {dailyAcceptances.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cfdcd3] bg-[#f9fbfa] p-4 text-center text-xs text-[#55665c]">
              Chưa có hạng mục nghiệm thu trong ngày. Nhấn &quot;Lấy từ phiếu KL ngày&quot; hoặc
              &quot;Thêm mục nghiệm thu&quot;.
            </div>
          ) : (
            dailyAcceptances.map((ac) => (
              <div
                key={ac.id}
                className="space-y-2.5 rounded-xl border border-[#dfe7e2] bg-[#fafcfb] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <input
                    type="text"
                    value={ac.workName}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        acceptances: (cur.acceptances || []).map((item) =>
                          item.id === ac.id ? { ...item, workName: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Tên công việc hoàn thành..."
                    className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-sm font-bold text-[#17211b] outline-none focus:border-[#3b7a3e]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateLog((cur) => ({
                        ...cur,
                        acceptances: (cur.acceptances || []).filter((item) => item.id !== ac.id),
                      }))
                    }
                    title="Xóa mục nghiệm thu"
                    className="no-print flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#f5c2c2] bg-white text-[#a62626]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={ac.location}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        acceptances: (cur.acceptances || []).map((item) =>
                          item.id === ac.id ? { ...item, location: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Vị trí / Lý trình..."
                    className="min-h-[40px] rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none focus:border-[#3b7a3e]"
                  />
                  <input
                    type="text"
                    value={ac.completedQty}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        acceptances: (cur.acceptances || []).map((item) =>
                          item.id === ac.id ? { ...item, completedQty: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Khối lượng NT..."
                    className="min-h-[40px] rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none focus:border-[#3b7a3e]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={ac.result}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        acceptances: (cur.acceptances || []).map((item) =>
                          item.id === ac.id
                            ? { ...item, result: e.target.value as DailyAcceptanceResult }
                            : item
                        ),
                      }))
                    }
                    className="min-h-[40px] rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs font-bold outline-none focus:border-[#3b7a3e]"
                  >
                    <option value="Đạt - Nghiệm thu">Đạt - Nghiệm thu</option>
                    <option value="Đạt có điều kiện">Đạt có điều kiện</option>
                    <option value="Đang chờ TVGS">Đang chờ TVGS</option>
                    <option value="Chưa đạt - Làm lại">Chưa đạt - Làm lại</option>
                  </select>
                  <input
                    type="text"
                    value={ac.tvgsPerson}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        acceptances: (cur.acceptances || []).map((item) =>
                          item.id === ac.id ? { ...item, tvgsPerson: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Cán bộ TVGS / KCS..."
                    className="min-h-[40px] rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none focus:border-[#3b7a3e]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={ac.acceptanceTime}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        acceptances: (cur.acceptances || []).map((item) =>
                          item.id === ac.id ? { ...item, acceptanceTime: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Giờ NT"
                    className="min-h-[38px] w-20 rounded-lg border border-[#cfdcd3] bg-white px-2 font-mono text-xs outline-none"
                  />
                  <input
                    type="text"
                    value={ac.note}
                    onChange={(e) =>
                      updateLog((cur) => ({
                        ...cur,
                        acceptances: (cur.acceptances || []).map((item) =>
                          item.id === ac.id ? { ...item, note: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Ghi chú biên bản / hồ sơ..."
                    className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 text-xs outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleForwardAcceptanceToWeekly(ac)}
                  className={`no-print flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold ${
                    ac.syncedToWeeklyQa
                      ? 'border border-[#b7dec1] bg-[#e7f5ea] text-[#1f6e33]'
                      : 'btn-3d-white text-[#255d28]'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {ac.syncedToWeeklyQa
                      ? 'Đã đưa vào Nghiệm thu tuần (Cập nhật lại)'
                      : 'Đưa vào bảng Nghiệm thu tuần'}
                  </span>
                </button>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table for Acceptance */}
        <div className="hidden overflow-x-auto rounded-lg border border-[#dfe7e2] md:block">
          <table className="w-full border-collapse bg-white text-xs">
            <thead>
              <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                <th className="w-10 px-2.5 py-2.5 text-center">STT</th>
                <th className="min-w-[210px] px-2.5 py-2.5">Công việc hoàn thành</th>
                <th className="min-w-[140px] px-2.5 py-2.5">Vị trí / Lý trình</th>
                <th className="min-w-[140px] px-2.5 py-2.5">Khối lượng NT</th>
                <th className="w-20 px-2 py-2.5">Giờ NT</th>
                <th className="min-w-[130px] px-2.5 py-2.5">TVGS / KCS</th>
                <th className="w-40 px-2 py-2.5">Kết quả</th>
                <th className="min-w-[140px] px-2.5 py-2.5">Ghi chú</th>
                <th className="no-print w-28 px-2 py-2.5 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {dailyAcceptances.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-5 text-center text-[#55665c]">
                    Chưa có mục nghiệm thu công việc hoàn thành trong ngày {fmtDateVn(date)}. Nhấn
                    &quot;Lấy từ phiếu KL ngày&quot; hoặc &quot;Thêm mục nghiệm thu&quot;.
                  </td>
                </tr>
              ) : (
                dailyAcceptances.map((ac, idx) => (
                  <tr key={ac.id} className="border-b border-[#dfe7e2] hover:bg-[#f9fbfa]">
                    <td className="px-2 py-2 text-center font-mono">{idx + 1}</td>
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={ac.workName}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            acceptances: (cur.acceptances || []).map((item) =>
                              item.id === ac.id ? { ...item, workName: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs font-semibold outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={ac.location}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            acceptances: (cur.acceptances || []).map((item) =>
                              item.id === ac.id ? { ...item, location: e.target.value } : item
                            ),
                          }))
                        }
                        placeholder="Hố ga / Lý trình..."
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={ac.completedQty}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            acceptances: (cur.acceptances || []).map((item) =>
                              item.id === ac.id ? { ...item, completedQty: e.target.value } : item
                            ),
                          }))
                        }
                        placeholder="KL hoàn thành..."
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={ac.acceptanceTime}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            acceptances: (cur.acceptances || []).map((item) =>
                              item.id === ac.id
                                ? { ...item, acceptanceTime: e.target.value }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded border border-[#dfe7e2] px-1.5 py-1.5 font-mono text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={ac.tvgsPerson}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            acceptances: (cur.acceptances || []).map((item) =>
                              item.id === ac.id ? { ...item, tvgsPerson: e.target.value } : item
                            ),
                          }))
                        }
                        placeholder="TVGS / KCS..."
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <select
                        value={ac.result}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            acceptances: (cur.acceptances || []).map((item) =>
                              item.id === ac.id
                                ? { ...item, result: e.target.value as DailyAcceptanceResult }
                                : item
                            ),
                          }))
                        }
                        className={`w-full rounded border px-1.5 py-1.5 text-xs font-bold outline-none ${
                          ac.result === 'Đạt - Nghiệm thu'
                            ? 'border-[#b7dec1] bg-[#e7f5ea] text-[#1f6e33]'
                            : ac.result === 'Chưa đạt - Làm lại'
                              ? 'border-[#f5c2c2] bg-[#fdecec] text-[#a62626]'
                              : 'border-[#f4d186] bg-[#fff8e8] text-[#92400e]'
                        }`}
                      >
                        <option value="Đạt - Nghiệm thu">Đạt - Nghiệm thu</option>
                        <option value="Đạt có điều kiện">Đạt có điều kiện</option>
                        <option value="Đang chờ TVGS">Đang chờ TVGS</option>
                        <option value="Chưa đạt - Làm lại">Chưa đạt - Làm lại</option>
                      </select>
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={ac.note}
                        onChange={(e) =>
                          updateLog((cur) => ({
                            ...cur,
                            acceptances: (cur.acceptances || []).map((item) =>
                              item.id === ac.id ? { ...item, note: e.target.value } : item
                            ),
                          }))
                        }
                        placeholder="Số BB / Ghi chú..."
                        className="w-full rounded border border-[#dfe7e2] px-2 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                      />
                    </td>
                    <td className="no-print px-2 py-1.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleForwardAcceptanceToWeekly(ac)}
                          title="Đưa vào bảng Nghiệm thu tuần"
                          className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-bold ${
                            ac.syncedToWeeklyQa
                              ? 'border border-[#b7dec1] bg-[#e7f5ea] text-[#1f6e33]'
                              : 'border border-[#cfdcd3] bg-white text-[#255d28] hover:bg-[#eef3f0]'
                          }`}
                        >
                          <Send className="h-3 w-3" />
                          <span>{ac.syncedToWeeklyQa ? 'Đã gửi' : 'NT tuần'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateLog((cur) => ({
                              ...cur,
                              acceptances: (cur.acceptances || []).filter(
                                (item) => item.id !== ac.id
                              ),
                            }))
                          }
                          title="Xóa"
                          className="cursor-pointer rounded p-1 text-[#55665c] hover:bg-[#fdecec] hover:text-[#a62626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 8: Hình chụp công trình (Camera & Album) */}
      <section
        ref={photosSectionRef}
        className={`${
          mobileFocus === 'all' || mobileFocus === 'photo' ? 'block' : 'hidden md:block print:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e5d9] pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#255d28]">
              8. Hình chụp công trình hiện trường ngày {fmtDateVn(date)} ({dailyPhotos.length} ảnh)
            </h3>
            <p className="text-xs text-[#55665c]">
              Chụp ảnh trực tiếp từ camera hiện trường hoặc tải ảnh từ album thiết bị, ghi chú lý
              trình và đồng bộ sang mục Hình ảnh tuần.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPhotoSection((v) => !v)}
            className="btn-3d-white no-print cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-[#255d28]"
          >
            {showPhotoSection ? 'Thu gọn mục ảnh' : 'Mở mục nhập ảnh'}
          </button>
        </div>

        {showPhotoSection && (
          <DailyPhotosSection
            date={date}
            photos={dailyPhotos}
            onChangePhotos={(nextPhotos) =>
              updateLog((cur) => ({ ...cur, photos: nextPhotos }))
            }
            onSyncPhotoToWeekly={(photo) => onSyncPhotoToWeekly(photo, date)}
            onToast={onToast}
          />
        )}
      </section>

      {/* Section 9: Ghi chú tồn tại / vướng mắc hiện trường */}
      <section
        className={`${
          mobileFocus === 'all' ? 'block' : 'hidden md:block print:block'
        } card-3d rounded-2xl p-4 sm:p-5`}
      >
        <h3 className="mb-2 text-sm font-bold text-[#255d28]">
          9. Tồn tại, vướng mắc &amp; Kiến nghị hiện trường trong ngày
        </h3>
        <textarea
          rows={3}
          value={log.siteIssueNote}
          onChange={(e) =>
            updateLog((cur) => ({ ...cur, siteIssueNote: e.target.value }))
          }
          placeholder="Ghi nhận vật tư về công trường, vướng mắc mặt bằng/hạ tầng ngầm, kết quả nghiệm thu nội bộ hoặc đề xuất cho ngày mai..."
          className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
        />
      </section>

      {/* Formal Print Signature Footer */}
      <div className="hidden grid-cols-2 gap-8 pt-6 text-center text-xs print:grid">
        <div>
          <div className="font-bold uppercase text-[#17211b]">Kỹ sư hiện trường lập phiếu</div>
          <div className="mt-1 italic text-[#55665c]">(Ký và ghi rõ họ tên)</div>
          <div className="mt-14 font-semibold text-[#17211b]">
            {log.engineerName || '........................................'}
          </div>
        </div>
        <div>
          <div className="font-bold uppercase text-[#17211b]">Chỉ huy trưởng công trường</div>
          <div className="mt-1 italic text-[#55665c]">(Xác nhận &amp; Phê duyệt)</div>
          <div className="mt-14 font-semibold text-[#17211b]">
            {chiefCommanderName || '........................................'}
          </div>
        </div>
      </div>
      <InputPresetsModal
        open={presetsModalTab !== null}
        initialTab={presetsModalTab || 'crew'}
        projectName={project.name}
        crewPresets={crewPresets}
        commandStaffDefaults={commandStaffDefaults}
        equipmentPresets={equipmentPresets}
        materialPresets={materialPresets}
        onSavePresets={(
          nextCrews,
          nextEquipment,
          nextCommandStaff,
          nextMaterials,
          applyToCurrentDay,
          activeTab
        ) => {
          onUpdateProjectPresets(nextCrews, nextEquipment, nextCommandStaff, nextMaterials);
          if (applyToCurrentDay) {
            updateLog((cur) => ({
              ...cur,
              ...(activeTab === 'crew'
                ? {
                    commandStaff: nextCommandStaff.map((m, idx) => ({
                      ...m,
                      id: `cmd_${Date.now()}_${idx}`,
                    })),
                    crews: nextCrews.map((c, idx) => ({
                      id: `crew_${Date.now()}_${idx}`,
                      crewName: c.crewName,
                      planned: c.defaultPlanned,
                      actual: c.defaultPlanned,
                      workContent: c.defaultWorkContent,
                    })),
                  }
                : {}),
              ...(activeTab === 'equipment'
                ? {
                    equipment: nextEquipment.slice(0, 5).map((eq, idx) => ({
                      id: `eq_${Date.now()}_${idx}`,
                      machineName: eq.machineName,
                      count: eq.defaultCount,
                      shiftsOrHours: eq.defaultShiftsOrHours,
                      unitTime: eq.unitTime,
                      fuelType: eq.fuelType,
                      fuelUsed:
                        eq.fuelType === 'Không dùng'
                          ? 0
                          : Number(
                              (
                                eq.defaultCount *
                                eq.defaultShiftsOrHours *
                                eq.defaultFuelPerUnit
                              ).toFixed(1)
                            ),
                      fuelRefilled: 0,
                      note: eq.defaultNote,
                    })),
                  }
                : {}),
              ...(activeTab === 'materials'
                ? {
                    materials: nextMaterials.map((mat, idx) => ({
                      id: `mat_${Date.now()}_${idx}`,
                      code: mat.code,
                      materialName: mat.materialName,
                      unit: mat.unit,
                      inQty: Number(mat.defaultInQty) || 0,
                      usedQty: Number(mat.defaultUsedQty) || 0,
                      supplierOrNote: mat.defaultSupplierNote || '',
                    })),
                  }
                : {}),
            }));
            const tabLabel =
              activeTab === 'materials'
                ? 'Vật tư'
                : activeTab === 'equipment'
                  ? 'Máy móc'
                  : 'Ban chỉ huy & Nhân công';
            onToast(`Đã lưu danh mục đầu vào & áp dụng ${tabLabel} cho ngày ${fmtDateVn(date)}.`);
          } else {
            onToast('Đã lưu danh mục đầu vào Ban chỉ huy, Nhân công, Máy móc & Vật tư.');
          }
        }}
        onClose={() => setPresetsModalTab(null)}
      />

      <DailySmartImportModal
        open={smartImportOpen}
        project={project}
        projectName={project.name}
        currentDate={date}
        boq={cat.boq}
        crewPresets={crewPresets}
        equipmentPresets={equipmentPresets}
        materialPresets={materialPresets}
        onToast={onToast}
        onClose={() => setSmartImportOpen(false)}
        onApply={(payload: SmartApplyPayload) => {
          const {
            targetDate,
            applyMode,
            parsed,
            editedCrews,
            editedEquipment,
            editedMaterials,
            convertedTasks,
            sections,
            boqWorks,
            attachedImages,
          } = payload;
          const baseLog = targetDate === date ? log : getDailyLog(project, week, targetDate);
          const now = Date.now();
          const validBoqSet = new Set(cat.boq.map((b) => b.r));

          const selectedConverted = sections.boqWorks
            ? convertedTasks.filter((t) => t.selected)
            : [];
          const matchedConverted = selectedConverted.filter(
            (t) => Object.keys(t.q).length > 0
          );
          const unmatchedTaskNotes = selectedConverted
            .filter((t) => Object.keys(t.q).length === 0)
            .map((t) => `- ${t.title}${t.note ? ` (${t.note})` : ''}`);

          const matchedBoqWorks = sections.boqWorks
            ? boqWorks.filter((w) => w.boqRowR > 0 && validBoqSet.has(w.boqRowR) && w.qty > 0)
            : [];
          const unmatchedWorkNotes = sections.boqWorks
            ? boqWorks
                .filter((w) => !w.boqRowR || !validBoqSet.has(w.boqRowR))
                .map((w) => `- ${w.title}${w.qty > 0 ? `: ${fmtNum(w.qty, 2)} ${w.unit}` : ''}`)
            : [];

          const allUnmatched = [...unmatchedTaskNotes, ...unmatchedWorkNotes];

          let nextIssueNote = baseLog.siteIssueNote || '';
          if (sections.weatherAndMeta && parsed.siteIssueNote.trim()) {
            nextIssueNote =
              applyMode === 'replace' || !nextIssueNote.trim()
                ? parsed.siteIssueNote.trim()
                : `${nextIssueNote.trim()}\n${parsed.siteIssueNote.trim()}`;
          } else if (applyMode === 'replace' && sections.weatherAndMeta) {
            nextIssueNote = '';
          }
          if (allUnmatched.length > 0) {
            const extraBlock = `Công việc bổ sung (từ Ảnh/PDF/Zalo):\n${allUnmatched.join('\n')}`;
            nextIssueNote = nextIssueNote.trim()
              ? `${nextIssueNote.trim()}\n${extraBlock}`
              : extraBlock;
          }

          const nextCommandStaff =
            sections.commandStaff && parsed.commandStaff.length > 0
              ? [
                  ...(applyMode === 'append' ? baseLog.commandStaff || [] : []),
                  ...parsed.commandStaff.map((m, idx) => ({
                    id: `cmd_${now}_${idx}`,
                    fullName: m.fullName,
                    role: m.role,
                  })),
                ]
              : baseLog.commandStaff;

          const nextCrews = sections.crews
            ? [
                ...(applyMode === 'append' ? baseLog.crews : []),
                ...editedCrews.map((c, idx) => ({
                  id: `crew_${now}_${idx}`,
                  crewName: c.crewName,
                  planned: c.planned,
                  actual: c.actual,
                  workContent: c.workContent,
                })),
              ]
            : baseLog.crews;

          const nextEquipment = sections.equipment
            ? [
                ...(applyMode === 'append' ? baseLog.equipment : []),
                ...editedEquipment.map((eq, idx) => ({
                  id: `eq_${now}_${idx}`,
                  machineName: eq.machineName,
                  count: eq.count,
                  shiftsOrHours: eq.shiftsOrHours,
                  unitTime: eq.unitTime,
                  fuelType: eq.fuelType,
                  fuelUsed: eq.fuelUsed,
                  fuelRefilled: eq.fuelRefilled,
                  note: eq.note,
                })),
              ]
            : baseLog.equipment;

          const nextMaterials = sections.materials
            ? [
                ...(applyMode === 'append' ? baseLog.materials || [] : []),
                ...editedMaterials.map((m, idx) => ({
                  id: `mat_${now}_${idx}`,
                  code: m.code,
                  materialName: m.materialName,
                  unit: m.unit,
                  inQty: m.inQty,
                  usedQty: m.usedQty,
                  supplierOrNote: m.supplierOrNote,
                })),
              ]
            : baseLog.materials;

          const nextAcceptances =
            sections.acceptances && parsed.acceptances.length > 0
              ? [
                  ...(applyMode === 'append' ? baseLog.acceptances || [] : []),
                  ...parsed.acceptances.map((a, idx) => ({
                    id: `acc_${now}_${idx}`,
                    workName: a.workName,
                    location: a.location,
                    completedQty: a.completedQty,
                    acceptanceTime: a.acceptanceTime,
                    tvgsPerson: a.tvgsPerson || cat.meta.tvgs || '',
                    result: a.result,
                    note: a.note,
                  })),
                ]
              : baseLog.acceptances;

          const timeLabel = new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          });
          const nextPhotos =
            sections.attachImages && attachedImages.length > 0
              ? [
                  ...(baseLog.photos || []),
                  ...attachedImages.map((img, idx) => ({
                    id: `ph_${now}_${idx}`,
                    dataUrl: img.dataUrl,
                    caption: img.name || 'Tài liệu / Sổ tay hiện trường',
                    location: project.name,
                    takenAt: timeLabel,
                    source: 'album' as const,
                  })),
                ]
              : baseLog.photos;

          const nextLog: DailyLogSheet = {
            ...baseLog,
            date: targetDate,
            weatherMorning:
              sections.weatherAndMeta && parsed.weatherMorning
                ? parsed.weatherMorning
                : baseLog.weatherMorning,
            weatherAfternoon:
              sections.weatherAndMeta && parsed.weatherAfternoon
                ? parsed.weatherAfternoon
                : baseLog.weatherAfternoon,
            temperature:
              sections.weatherAndMeta && parsed.temperature
                ? parsed.temperature
                : baseLog.temperature,
            weatherNote:
              sections.weatherAndMeta && parsed.weatherNote
                ? parsed.weatherNote
                : baseLog.weatherNote,
            engineerName:
              sections.weatherAndMeta && parsed.engineerName
                ? parsed.engineerName
                : baseLog.engineerName,
            siteIssueNote: nextIssueNote,
            commandStaff: nextCommandStaff,
            crews: nextCrews,
            equipment: nextEquipment,
            materials: nextMaterials,
            acceptances: nextAcceptances,
            photos: nextPhotos,
          };

          onSaveDailyLog(targetDate, nextLog);

          matchedConverted.forEach((ct) => {
            onAddEntry({
              date: targetDate,
              kind: ct.entryKind,
              title: ct.title,
              q: ct.q,
              note: ct.conversionLabel,
            });
          });

          matchedBoqWorks.forEach((w) => {
            onAddEntry({
              date: targetDate,
              kind: 'khac',
              title: w.title || w.boqName || 'Công việc từ Ảnh / PDF / Zalo',
              q: { [String(w.boqRowR)]: w.qty },
              note: w.note || 'Tự động trích xuất từ Ảnh / PDF / Zalo',
            });
          });

          if (targetDate !== date) {
            setDate(targetDate);
          }

          onToast(
            `Đã điền chính xác dữ liệu & quy đổi BOQ vào Báo cáo ngày ${fmtDateVn(targetDate)}.`
          );
        }}
      />
    </div>
  );
};
