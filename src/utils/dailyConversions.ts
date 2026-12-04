import type {
  AiParsedFieldTask,
  BoqItem,
  CommandStaffMember,
  ComputedBoqRow,
  CongCalcOverride,
  DailyAcceptanceItem,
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
  ProjectCostConfig,
} from '../types';
import {
  computeBoqVariationStats,
  congRows,
  DAO_MAY,
  DAY_LABELS,
  DAY_NAMES,
  dayIndex,
  diffDaysYmd,
  dmy,
  findLine,
  fmtNum,
  gaRows,
  getCat,
  getProjectSchedule,
  getWeekBundle,
  reCong,
  todayStr,
  WEEK0,
  weekRange,
  weekStartMs,
  ymd,
} from './calculations';

export const WEATHER_OPTIONS = [
  'Nắng ráo',
  'Nắng nhẹ / Ít mây',
  'Nắng nóng',
  'Âm u / Nhiều mây',
  'Mưa nhỏ rải rác',
  'Mưa vừa / Gián đoạn nhẹ',
  'Mưa to / Tạm ngưng thi công',
] as const;

export const COMMAND_ROLE_SUGGESTIONS = [
  'Chỉ huy trưởng công trường',
  'Chỉ huy phó công trường',
  'Kỹ thuật trưởng',
  'Kỹ sư hiện trường',
  'Kỹ sư QA/QC - Nghiệm thu',
  'Kỹ sư trắc đạc',
  'Cán bộ An toàn lao động (HSE)',
  'Thủ kho / Vật tư',
] as const;

export const DEFAULT_COMMAND_STAFF: CommandStaffMember[] = [
  {
    id: 'cmd_1',
    fullName: '',
    role: 'Chỉ huy trưởng công trường',
  },
  {
    id: 'cmd_2',
    fullName: '',
    role: 'Chỉ huy phó / Kỹ thuật trưởng',
  },
  {
    id: 'cmd_3',
    fullName: '',
    role: 'Kỹ sư hiện trường',
  },
  {
    id: 'cmd_4',
    fullName: '',
    role: 'Cán bộ An toàn lao động (HSE)',
  },
];

export const DEFAULT_CREW_PRESETS: LaborCrewPreset[] = [
  {
    id: 'preset_crew_1',
    crewName: 'Ban chỉ huy, Kỹ sư hiện trường & An toàn',
    defaultPlanned: 3,
    defaultWorkContent: 'Điều phối thi công, kiểm tra cao độ, trắc đạc & ATLĐ',
  },
  {
    id: 'preset_crew_2',
    crewName: 'Tổ thi công cống & hố ga thoát nước',
    defaultPlanned: 12,
    defaultWorkContent: 'Đào móng, lót đá dăm, lắp đặt cống & mối nối',
  },
  {
    id: 'preset_crew_3',
    crewName: 'Tổ thi công nền đường, bó vỉa & vỉa hè',
    defaultPlanned: 15,
    defaultWorkContent: 'Đắp cát K98, rải cấp phối đá dăm, lu lèn & hoàn thiện',
  },
];

export const DEFAULT_EQUIPMENT_PRESETS: EquipmentPreset[] = [
  {
    id: 'preset_eq_1',
    machineName: 'Máy đào bánh xích 0.5 – 0.8 m³',
    defaultCount: 1,
    defaultShiftsOrHours: 1,
    unitTime: 'ca',
    fuelType: 'Dầu DO',
    defaultFuelPerUnit: 85,
    defaultNote: 'Đào hố móng cống, hố ga & bốc xúc đất',
  },
  {
    id: 'preset_eq_2',
    machineName: 'Xe lu rung 12 – 16 Tấn',
    defaultCount: 1,
    defaultShiftsOrHours: 1,
    unitTime: 'ca',
    fuelType: 'Dầu DO',
    defaultFuelPerUnit: 70,
    defaultNote: 'Lu lèn đắp cát nền đường & cấp phối đá dăm',
  },
  {
    id: 'preset_eq_3',
    machineName: 'Máy đầm cóc / đầm bàn',
    defaultCount: 2,
    defaultShiftsOrHours: 1,
    unitTime: 'ca',
    fuelType: 'Xăng',
    defaultFuelPerUnit: 8,
    defaultNote: 'Đầm cát hoàn trả hai bên hông cống K95',
  },
  {
    id: 'preset_eq_4',
    machineName: 'Máy ủi bánh xích D41 / D50',
    defaultCount: 1,
    defaultShiftsOrHours: 1,
    unitTime: 'ca',
    fuelType: 'Dầu DO',
    defaultFuelPerUnit: 95,
    defaultNote: 'San gạt mặt bằng & đắp nền đường',
  },
  {
    id: 'preset_eq_5',
    machineName: 'Xe cẩu tự hành 5 – 8 Tấn (cẩu cống)',
    defaultCount: 1,
    defaultShiftsOrHours: 1,
    unitTime: 'ca',
    fuelType: 'Dầu DO',
    defaultFuelPerUnit: 55,
    defaultNote: 'Cẩu hạ ống cống, tấm đan & hố ga',
  },
  {
    id: 'preset_eq_6',
    machineName: 'Xe ben vận chuyển đất / cát 15 Tấn',
    defaultCount: 1,
    defaultShiftsOrHours: 1,
    unitTime: 'ca',
    fuelType: 'Dầu DO',
    defaultFuelPerUnit: 65,
    defaultNote: 'Vận chuyển cát đắp, đá dăm & đất thừa',
  },
  {
    id: 'preset_eq_7',
    machineName: 'Máy trộn / đầm dùi bê tông',
    defaultCount: 1,
    defaultShiftsOrHours: 4,
    unitTime: 'giờ',
    fuelType: 'Điện',
    defaultFuelPerUnit: 12,
    defaultNote: 'Trộn & đầm bê tông lót, thành hố ga',
  },
  {
    id: 'preset_eq_8',
    machineName: 'Máy bơm nước hố móng',
    defaultCount: 1,
    defaultShiftsOrHours: 4,
    unitTime: 'giờ',
    fuelType: 'Xăng',
    defaultFuelPerUnit: 10,
    defaultNote: 'Bơm tiêu thoát nước hố móng',
  },
  {
    id: 'preset_eq_9',
    machineName: 'Máy phát điện công trường',
    defaultCount: 1,
    defaultShiftsOrHours: 4,
    unitTime: 'giờ',
    fuelType: 'Dầu DO',
    defaultFuelPerUnit: 28,
    defaultNote: 'Cấp điện công trường & thiết bị cầm tay',
  },
];

export const MACHINE_PRESETS: {
  name: string;
  fuelType: FuelType;
  unitTime: 'ca' | 'giờ';
  defaultFuelPerShift: number;
}[] = DEFAULT_EQUIPMENT_PRESETS.map((p) => ({
  name: p.machineName,
  fuelType: p.fuelType,
  unitTime: p.unitTime,
  defaultFuelPerShift: p.defaultFuelPerUnit,
}));

export function getProjectCrewPresets(project: Project): LaborCrewPreset[] {
  if (Array.isArray(project.crewPresets) && project.crewPresets.length > 0) {
    return project.crewPresets.map((c) => ({ ...c }));
  }
  return DEFAULT_CREW_PRESETS.map((c) => ({ ...c }));
}

export function getProjectCommandStaffDefaults(project: Project): CommandStaffMember[] {
  const saved = project.meta?.commandStaffDefaults;
  if (Array.isArray(saved) && saved.length > 0) {
    return saved.map((c) => ({ ...c }));
  }
  return DEFAULT_COMMAND_STAFF.map((c) => ({ ...c }));
}

export const DEFAULT_MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: 'preset_mat_1',
    code: 'VT-01',
    materialName: 'Cát đen san lấp / hoàn trả K95–K98',
    unit: 'm3',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Tập kết bãi công trường',
  },
  {
    id: 'preset_mat_2',
    code: 'VT-02',
    materialName: 'Đá dăm cấp phối Dmax 25 (CPĐD loại I/II)',
    unit: 'm3',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Thi công lớp móng đường',
  },
  {
    id: 'preset_mat_3',
    code: 'VT-03',
    materialName: 'Đá 1×2 / Đá dăm lót móng cống & hố ga',
    unit: 'm3',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Đệm móng cống, hố ga',
  },
  {
    id: 'preset_mat_4',
    code: 'VT-04',
    materialName: 'Bê tông thương phẩm M250 / M300 / M100',
    unit: 'm3',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Đổ bê tông hố ga, gối cống, bó vỉa',
  },
  {
    id: 'preset_mat_5',
    code: 'VT-05',
    materialName: 'Xi măng PCB40 / Vữa xây trát',
    unit: 'tấn',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Bảo quản kho bãi chống ẩm',
  },
  {
    id: 'preset_mat_6',
    code: 'VT-06',
    materialName: 'Thép xây dựng các loại (D6–D22)',
    unit: 'kg',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Gia công cốt thép hố ga, nắp đan',
  },
  {
    id: 'preset_mat_7',
    code: 'VT-07',
    materialName: 'Ống cống BTCT đúc sẵn (D400–D1200)',
    unit: 'đốt',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Kèm gioăng cao su & chứng chỉ xuất xưởng',
  },
  {
    id: 'preset_mat_8',
    code: 'VT-08',
    materialName: 'Ống nhựa uPVC / HDPE thoát nước thải',
    unit: 'm',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Tập kết theo tuyến thi công',
  },
  {
    id: 'preset_mat_9',
    code: 'VT-09',
    materialName: 'Bó vỉa bê tông đúc sẵn / Gạch block vỉa hè',
    unit: 'viên',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Hoàn thiện vỉa hè & bó vỉa',
  },
  {
    id: 'preset_mat_10',
    code: 'VT-10',
    materialName: 'Bê tông nhựa nóng / Nhựa dính bám',
    unit: 'tấn',
    defaultInQty: 0,
    defaultUsedQty: 0,
    defaultSupplierNote: 'Thảm mặt đường giao thông',
  },
];

export function getProjectMaterialPresets(project: Project): MaterialPreset[] {
  const saved = project.meta?.materialPresets;
  if (Array.isArray(saved) && saved.length > 0) {
    return saved.map((m) => ({ ...m }));
  }
  return DEFAULT_MATERIAL_PRESETS.map((m) => ({ ...m }));
}

export function getProjectEquipmentPresets(project: Project): EquipmentPreset[] {
  if (Array.isArray(project.equipmentPresets) && project.equipmentPresets.length > 0) {
    return project.equipmentPresets.map((e) => ({ ...e }));
  }
  return DEFAULT_EQUIPMENT_PRESETS.map((e) => ({ ...e }));
}

export const CONG_DIAMETERS = [400, 600, 800, 1000, 1200] as const;
export type CongDiameter = (typeof CONG_DIAMETERS)[number];

export function createDefaultCrews(plannedTotal: number, actualTotal: number, note: string): DailyLaborCrew[] {
  const safePlanned = Math.max(0, Math.round(plannedTotal));
  const safeActual = Math.max(0, Math.round(actualTotal));
  if (safePlanned === 0 && safeActual === 0) {
    return [
      {
        id: 'crew_1',
        crewName: 'Ban chỉ huy & Trực công trường',
        planned: 0,
        actual: 0,
        workContent: note || 'Trực bảo vệ & kiểm tra an toàn công trường',
      },
    ];
  }
  const techP = Math.min(4, Math.max(2, Math.round(safePlanned * 0.1)));
  const techA = Math.min(techP, safeActual);
  const remP = Math.max(0, safePlanned - techP);
  const remA = Math.max(0, safeActual - techA);
  const drainP = Math.round(remP * 0.45);
  const drainA = Math.round(remA * 0.45);
  const roadP = Math.max(0, remP - drainP);
  const roadA = Math.max(0, remA - drainA);

  return [
    {
      id: 'crew_1',
      crewName: 'Ban chỉ huy, Kỹ sư hiện trường & An toàn',
      planned: techP,
      actual: techA,
      workContent: 'Điều phối thi công, kiểm tra cao độ, trắc đạc & ATLĐ',
    },
    {
      id: 'crew_2',
      crewName: 'Tổ thi công cống & hố ga thoát nước',
      planned: drainP,
      actual: drainA,
      workContent: note || 'Đào móng, lót đá dăm, lắp đặt cống & mối nối',
    },
    {
      id: 'crew_3',
      crewName: 'Tổ thi công nền đường, bó vỉa & vỉa hè',
      planned: roadP,
      actual: roadA,
      workContent: 'Đắp cát K98, rải cấp phối đá dăm, lu lèn & hoàn thiện',
    },
  ];
}

export function createDefaultEquipment(): DailyEquipmentLog[] {
  return [
    {
      id: 'eq_1',
      machineName: 'Máy đào bánh xích 0.5 – 0.8 m³',
      count: 1,
      shiftsOrHours: 1,
      unitTime: 'ca',
      fuelType: 'Dầu DO',
      fuelUsed: 80,
      fuelRefilled: 100,
      note: 'Đào hố móng cống, hố ga & bốc xúc đất',
    },
    {
      id: 'eq_2',
      machineName: 'Xe lu rung 12 – 16 Tấn',
      count: 1,
      shiftsOrHours: 1,
      unitTime: 'ca',
      fuelType: 'Dầu DO',
      fuelUsed: 65,
      fuelRefilled: 0,
      note: 'Lu lèn đắp cát nền đường & cấp phối đá dăm',
    },
    {
      id: 'eq_3',
      machineName: 'Máy đầm cóc / đầm bàn',
      count: 2,
      shiftsOrHours: 1,
      unitTime: 'ca',
      fuelType: 'Xăng',
      fuelUsed: 14,
      fuelRefilled: 20,
      note: 'Đầm cát hoàn trả hai bên hông cống K95',
    },
  ];
}

export function getDailyLog(project: Project, week: string, date: string): DailyLogSheet {
  const existing = project.dailyLogs?.[date];
  if (existing) {
    return {
      ...existing,
      commandStaff:
        existing.commandStaff !== undefined
          ? existing.commandStaff
          : getProjectCommandStaffDefaults(project),
      materials: existing.materials ?? [],
      photos: existing.photos ?? [],
      acceptances: existing.acceptances ?? [],
    };
  }
  const bundle = getWeekBundle(project, week);
  const idx = dayIndex(date, week);
  const laborRow = idx >= 0 && idx < bundle.labor.length ? bundle.labor[idx] : undefined;
  const baseWeather = laborRow?.[1] || 'Nắng ráo';
  const morningWeather = baseWeather.includes('/')
    ? baseWeather.split('/')[0].trim()
    : baseWeather;
  const afternoonWeather = baseWeather.includes('/')
    ? baseWeather.split('/')[1].trim()
    : baseWeather;

  const hasCustomCrews =
    Array.isArray(project.crewPresets) && project.crewPresets.length > 0;
  const crews: DailyLaborCrew[] = hasCustomCrews
    ? project.crewPresets!.map((p, i) => ({
        id: `crew_${i + 1}`,
        crewName: p.crewName,
        planned: Math.max(0, Math.round(Number(p.defaultPlanned) || 0)),
        actual: Math.max(0, Math.round(Number(p.defaultPlanned) || 0)),
        workContent: p.defaultWorkContent || String(laborRow?.[4] ?? ''),
      }))
    : createDefaultCrews(
        Number(laborRow?.[2] ?? 30),
        Number(laborRow?.[3] ?? 28),
        String(laborRow?.[4] ?? '')
      );

  const hasCustomEquipment =
    Array.isArray(project.equipmentPresets) && project.equipmentPresets.length > 0;
  const equipment: DailyEquipmentLog[] = hasCustomEquipment
    ? project.equipmentPresets!.slice(0, 3).map((p, i) => {
        const cnt = Math.max(0, Number(p.defaultCount) || 1);
        const dur = Math.max(0, Number(p.defaultShiftsOrHours) || 1);
        const fuel =
          p.fuelType === 'Không dùng'
            ? 0
            : Number((cnt * dur * (Number(p.defaultFuelPerUnit) || 0)).toFixed(1));
        return {
          id: `eq_${i + 1}`,
          machineName: p.machineName,
          count: cnt,
          shiftsOrHours: dur,
          unitTime: p.unitTime,
          fuelType: p.fuelType,
          fuelUsed: fuel,
          fuelRefilled: 0,
          note: p.defaultNote || '',
        };
      })
    : createDefaultEquipment();

  const materials: DailyMaterialLog[] = (project.meta?.materialPresets || [])
    .filter((m) => (Number(m.defaultInQty) || 0) > 0 || (Number(m.defaultUsedQty) || 0) > 0)
    .map((m, i) => ({
      id: `mat_${i + 1}`,
      code: m.code,
      materialName: m.materialName,
      unit: m.unit,
      inQty: Math.max(0, Number(m.defaultInQty) || 0),
      usedQty: Math.max(0, Number(m.defaultUsedQty) || 0),
      supplierOrNote: m.defaultSupplierNote || '',
    }));

  return {
    date,
    weatherMorning: morningWeather,
    weatherAfternoon: afternoonWeather,
    temperature: '27°C – 34°C',
    weatherNote: '',
    crews,
    commandStaff: getProjectCommandStaffDefaults(project),
    equipment,
    materials,
    photos: [],
    acceptances: [],
    siteIssueNote: '',
    engineerName: 'Kỹ sư hiện trường',
  };
}

export function getAvailableCongDiameters(project: Project): CongDiameter[] {
  const cat = getCat(project);
  const found = CONG_DIAMETERS.filter((d) =>
    cat.boq.some((l) => reCong(d).test(l.s2 || '') || reCong(d).test(l.name))
  );
  return found.length > 0 ? found : [...CONG_DIAMETERS];
}

export function getDefaultCongOverrideByD(D: CongDiameter, lengthM: number, truM: number): CongCalcOverride {
  const depthByD: Record<CongDiameter, number> = {
    400: 1.3,
    600: 1.55,
    800: 1.8,
    1000: 2.1,
    1200: 2.4,
  };
  const depth = depthByD[D];
  return {
    lt: lengthM,
    tru: truM,
    zg1: 2.0,
    zg2: 2.0,
    zn1: 2.0,
    zn2: 2.0,
    zd1: Number((2.0 - depth).toFixed(2)),
    zd2: Number((2.0 - depth).toFixed(2)),
  };
}

export function buildCongRowsFromParams(
  project: Project,
  D: CongDiameter,
  tuyen: string,
  tu: string,
  den: string,
  override: CongCalcOverride,
  yd = 0.4
): ComputedBoqRow[] {
  return congRows(
    project,
    {
      r: 0,
      tuyen: tuyen || 'Tuyến công trường',
      tu: tu || 'Ga đầu',
      den: den || 'Ga cuối',
      D,
      zg1: override.zg1,
      zg2: override.zg2,
      zd1: override.zd1,
      zd2: override.zd2,
      zn1: override.zn1,
      zn2: override.zn2,
      yd,
      lt: override.lt,
      tru: override.tru,
    },
    override
  );
}

// ===== NHÓM THOÁT NƯỚC THẢI =====
export function getSewerPipeOptions(project: Project): BoqItem[] {
  const cat = getCat(project);
  return cat.boq.filter(
    (l) =>
      /THOÁT NƯỚC THẢI/i.test(l.s1 || '') &&
      /(Cống|Ống).*(uPVC|HDPE)/i.test(l.name) &&
      l.unit.toLowerCase() === 'm'
  );
}

export function calcSewerPipeRows(
  project: Project,
  pipeItem: BoqItem | null,
  lengthM: number,
  trenchWidthM: number,
  excavationDepthM: number,
  sandLayerTopM = 0.3
): ComputedBoqRow[] {
  const cat = getCat(project);
  const s2Re = /Cống thoát nước thải/i;
  const L = (re: RegExp) => findLine(cat, s2Re, re);

  const L_pipe = Math.max(0, lengthM);
  const B = Math.max(0.3, trenchWidthM);
  const H = Math.max(0.2, excavationDepthM);
  // Hình thang taluy 1:0.3 cho rãnh ống uPVC
  const topB = B + H * 0.3 * 2;
  const dao = L_pipe * H * ((B + topB) / 2);
  const daoMay = dao * DAO_MAY;
  const daoTc = dao * (1 - DAO_MAY);
  const pipeOd = /315/.test(pipeItem?.name || '') ? 0.315 : 0.2;
  const pipeVol = L_pipe * Math.PI * Math.pow(pipeOd / 2, 2);
  const fillDepth = Math.min(H, Math.max(0.2, H - sandLayerTopM));
  const topFillB = B + fillDepth * 0.3 * 2;
  const dap = Math.max(0, L_pipe * fillDepth * ((B + topFillB) / 2) - pipeVol);
  const vc = Math.max(0, dao - dap);

  return [
    {
      ln: pipeItem,
      v: L_pipe,
      txt: `Chiều dài ống đặt thực tế = ${fmtNum(L_pipe)} m`,
      label: pipeItem?.name || 'Cống uPVC thoát nước thải',
      u: 'm',
    },
    {
      ln: L(/đào bằng máy/i),
      v: daoMay,
      txt: `Đào rãnh (${fmtNum(L_pipe)} × ${fmtNum(H)} × TB ${fmtNum((B + topB) / 2)}) × 90%`,
      label: 'Đào rãnh ống bằng máy (90%)',
      u: 'm3',
    },
    {
      ln: L(/đào thủ công/i),
      v: daoTc,
      txt: `Đào rãnh ${fmtNum(dao)} m³ × 10%`,
      label: 'Đào rãnh ống thủ công (10%)',
      u: 'm3',
    },
    {
      ln: L(/Đắp cát đen/i),
      v: dap,
      txt: `Đắp cát K95 hoàn trả rãnh − thể tích ống (${fmtNum(pipeVol)} m³)`,
      label: 'Đắp cát đen K95',
      u: 'm3',
    },
    {
      ln: L(/Vận chuyển đất/i),
      v: vc,
      txt: `Đào − đắp = ${fmtNum(dao)} − ${fmtNum(dap)}`,
      label: 'Vận chuyển đất thừa tập kết',
      u: 'm3',
    },
  ];
}

export function calcSewerGaRows(
  project: Project,
  gaCount: number,
  innerA: number,
  innerB: number,
  depthH: number,
  stages: {
    earth: boolean;
    bedding: boolean;
    body: boolean;
    backfill: boolean;
    cover: boolean;
  }
): ComputedBoqRow[] {
  const cat = getCat(project);
  const s2Re = /HỐ GA THOÁT NƯỚC THẢI/i;
  const L = (re: RegExp) => findLine(cat, s2Re, re);

  const N = Math.max(0, gaCount);
  const a = Math.max(0.5, innerA);
  const b = Math.max(0.5, innerB);
  const H = Math.max(0.6, depthH);
  const wall = 0.2;
  const outA = a + wall * 2;
  const outB = b + wall * 2;
  const baseW = outA + 0.4;
  const baseL = outB + 0.4;

  const daoOne = baseW * baseL * (H + 0.25) * 1.15;
  const danLotOne = baseW * baseL * 0.15;
  const btLotOne = baseW * baseL * 0.1;
  const btBodyOne = (outA * outB - a * b) * H + outA * outB * 0.25;
  const vkOne = ((a + b) * 2 + (outA + outB) * 2) * H;
  const steelRatioLine = L(/^Cốt thép hố ga/i);
  const btBoqLine = L(/^Bê tông hố ga/i);
  const steelPerM3 =
    steelRatioLine && btBoqLine && btBoqLine.hd > 0
      ? steelRatioLine.hd / btBoqLine.hd
      : 140;
  const dapOne = Math.max(0, daoOne - outA * outB * H - danLotOne - btLotOne);

  const rows: ComputedBoqRow[] = [];
  if (stages.earth) {
    const daoTotal = daoOne * N;
    rows.push(
      {
        ln: L(/đào bằng máy/i),
        v: daoTotal * DAO_MAY,
        txt: `${N} ga × ${fmtNum(daoOne)} m³ × 90%`,
        label: 'Đào hố ga bằng máy (90%)',
        u: 'm3',
      },
      {
        ln: L(/đào thủ công/i),
        v: daoTotal * (1 - DAO_MAY),
        txt: `${N} ga × ${fmtNum(daoOne)} m³ × 10%`,
        label: 'Đào hố ga thủ công (10%)',
        u: 'm3',
      },
      {
        ln: L(/Vận chuyển đất/i),
        v: Math.max(0, daoTotal - (stages.backfill ? dapOne * N : 0)),
        txt: `Đất đào thừa vận chuyển nội bộ`,
        label: 'Vận chuyển đất tập kết',
        u: 'm3',
      }
    );
  }
  if (stages.bedding) {
    rows.push(
      {
        ln: L(/^Đá dăm lót/i),
        v: danLotOne * N,
        txt: `${N} ga × (${fmtNum(baseW)}×${fmtNum(baseL)}×0,15)`,
        label: 'Đá dăm lót móng',
        u: 'm3',
      },
      {
        ln: L(/^Bê tông lót M100/i),
        v: btLotOne * N,
        txt: `${N} ga × (${fmtNum(baseW)}×${fmtNum(baseL)}×0,10)`,
        label: 'Bê tông lót M100#',
        u: 'm3',
      }
    );
  }
  if (stages.body) {
    const btTotal = btBodyOne * N;
    rows.push(
      {
        ln: btBoqLine,
        v: btTotal,
        txt: `${N} ga × ${fmtNum(btBodyOne)} m³ (đáy + thành + tấm đan)`,
        label: 'Bê tông hố ga M250#',
        u: 'm3',
      },
      {
        ln: L(/^Ván khuôn hố ga/i),
        v: vkOne * N,
        txt: `${N} ga × ${fmtNum(vkOne)} m²`,
        label: 'Ván khuôn hố ga',
        u: 'm2',
      },
      {
        ln: steelRatioLine,
        v: btTotal * steelPerM3,
        txt: `${fmtNum(btTotal)} m³ × ${fmtNum(steelPerM3, 1)} kg/m³ (theo tỷ lệ BOQ)`,
        label: 'Cốt thép hố ga',
        u: 'kg',
      }
    );
  }
  if (stages.backfill) {
    rows.push({
      ln: L(/Đắp cát đen.*K95/i),
      v: dapOne * N,
      txt: `${N} ga × ${fmtNum(dapOne)} m³ hoàn trả K95`,
      label: 'Đắp cát đen K95',
      u: 'm3',
    });
  }
  if (stages.cover) {
    rows.push({
      ln: L(/Nắp ga thoát nước thải/i),
      v: N,
      txt: `${N} nắp ga 780×780×70mm`,
      label: 'Nắp ga thoát nước thải',
      u: 'cái',
    });
  }
  return rows;
}

// ===== NHÓM ĐƯỜNG GIAO THÔNG =====
export interface RoadPackageOption {
  key: string;
  label: string;
  items: BoqItem[];
}

export function getRoadPackageOptions(project: Project): RoadPackageOption[] {
  const cat = getCat(project);
  const roadItems = cat.boq.filter(
    (l) => /ĐƯỜNG GIAO THÔNG/i.test(l.s1 || '') && !/vỉa hè/i.test(l.s2 || '')
  );
  if (roadItems.length === 0) return [];

  const groups: Record<string, BoqItem[]> = {};
  roadItems.forEach((item) => {
    const key = item.s3 || 'Nền đường đắp cát K98';
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });

  // Đưa đắp cát nền đường vào gói tổng hợp hoặc giữ theo từng s3
  return Object.keys(groups).map((k) => ({
    key: k,
    label: k,
    items: groups[k],
  }));
}

function parseLayerThicknessMeters(name: string, defaultM: number): number {
  const m = name.match(/dày\s*(\d+(?:[.,]\d+)?)\s*cm/i);
  if (m) {
    return Number(m[1].replace(',', '.')) / 100;
  }
  return defaultM;
}

export function calcRoadPackageRows(
  pkg: RoadPackageOption | null,
  selectedBoqRs: number[],
  lengthM: number,
  widthM: number,
  sandThicknessM: number
): ComputedBoqRow[] {
  if (!pkg) return [];
  const L = Math.max(0, lengthM);
  const W = Math.max(0, widthM);
  const area = L * W;
  const rows: ComputedBoqRow[] = [];

  pkg.items.forEach((item) => {
    if (!selectedBoqRs.includes(item.r)) return;
    const u = item.unit.toLowerCase();
    if (u === 'm2') {
      rows.push({
        ln: item,
        v: area,
        txt: `Dài ${fmtNum(L)} m × Rộng ${fmtNum(W)} m`,
        label: item.name,
        u: item.unit,
      });
    } else if (u === 'm3') {
      const h = /đắp cát/i.test(item.name)
        ? Math.max(0, sandThicknessM)
        : parseLayerThicknessMeters(item.name, 0.15);
      rows.push({
        ln: item,
        v: area * h,
        txt: `Dài ${fmtNum(L)} m × Rộng ${fmtNum(W)} m × Dày ${fmtNum(h, 2)} m`,
        label: item.name,
        u: item.unit,
      });
    } else if (u === 'm') {
      rows.push({
        ln: item,
        v: L,
        txt: `Chiều dài thực tế = ${fmtNum(L)} m`,
        label: item.name,
        u: item.unit,
      });
    } else {
      rows.push({
        ln: item,
        v: area,
        txt: `Tính theo diện tích ${fmtNum(L)} × ${fmtNum(W)}`,
        label: item.name,
        u: item.unit,
      });
    }
  });

  return rows;
}

// ===== NHÓM VỈA HÈ & BÓ VỈA =====
export interface SidewalkPackageOption {
  key: string;
  label: string;
  isLinear: boolean; // Bó vỉa tính theo md, Vỉa hè tính theo m2
  primaryItem: BoqItem;
  items: BoqItem[];
}

export function getSidewalkPackageOptions(project: Project): SidewalkPackageOption[] {
  const cat = getCat(project);
  const items = cat.boq.filter(
    (l) => /ĐƯỜNG GIAO THÔNG/i.test(l.s1 || '') && /vỉa hè/i.test(l.s2 || '')
  );
  if (items.length === 0) return [];

  const groups: Record<string, BoqItem[]> = {};
  items.forEach((it) => {
    const key = it.s3 || 'Kết cấu vỉa hè';
    if (!groups[key]) groups[key] = [];
    groups[key].push(it);
  });

  return Object.keys(groups).map((key) => {
    const list = groups[key];
    const isLinear = /bó vỉa|bó hè/i.test(key);
    const primaryItem =
      list.find((x) => x.unit.toLowerCase() === (isLinear ? 'm' : 'm2')) ||
      list[0];
    return {
      key,
      label: key,
      isLinear,
      primaryItem,
      items: list,
    };
  });
}

export function calcSidewalkPackageRows(
  pkg: SidewalkPackageOption | null,
  lengthM: number,
  widthM: number
): ComputedBoqRow[] {
  if (!pkg) return [];
  const L = Math.max(0, lengthM);
  const W = Math.max(0, widthM);
  const baseQty = pkg.isLinear ? L : L * W;
  const refHd = pkg.primaryItem.hd > 0 ? pkg.primaryItem.hd : 1;
  const hasLinearPrimaryM = !pkg.isLinear || pkg.primaryItem.unit.toLowerCase() === 'm';

  return pkg.items.map((item) => {
    if (!hasLinearPrimaryM) {
      const ratioFromPrimary = item.hd > 0 ? item.hd / refHd : 1;
      const baseM3PerM = /bê tông lót/i.test(pkg.primaryItem.name) ? 0.025 : 0.04;
      return {
        ln: item,
        v: L * baseM3PerM * ratioFromPrimary,
        txt: `${fmtNum(L)} md × ${fmtNum(baseM3PerM, 3)} m³/md × hệ số BOQ (${fmtNum(ratioFromPrimary, 2)})`,
        label: item.name,
        u: item.unit,
      };
    }

    if (item.r === pkg.primaryItem.r) {
      return {
        ln: item,
        v: baseQty,
        txt: pkg.isLinear
          ? `Chiều dài thực tế = ${fmtNum(L)} md`
          : `Dài ${fmtNum(L)} m × Rộng ${fmtNum(W)} m = ${fmtNum(baseQty)} m²`,
        label: item.name,
        u: item.unit,
      };
    }

    const ratioFromBoq = item.hd > 0 ? item.hd / refHd : 0;
    const computed = baseQty * ratioFromBoq;
    const formulaTxt = `${fmtNum(baseQty)} ${pkg.primaryItem.unit} × hệ số BOQ (${fmtNum(ratioFromBoq, 4)})`;

    return {
      ln: item,
      v: computed,
      txt: formulaTxt,
      label: item.name,
      u: item.unit,
    };
  });
}

// ===== TỔNG HỢP BÁO CÁO TUẦN TỪ BÁO CÁO NGÀY =====
export interface WeeklyDailyDaySummary {
  idx: number;
  dayLabel: string;
  dayName: string;
  dateStr: string;
  shortDate: string;
  hasSavedLog: boolean;
  weather: string;
  temperature: string;
  weatherNote: string;
  planned: number;
  actual: number;
  workContent: string;
  machineCount: number;
  doUsed: number;
  gasUsed: number;
  elecUsed: number;
  entryCount: number;
  acceptanceTotal: number;
  acceptancePassed: number;
  photoCount: number;
  siteIssueNote: string;
  engineerName: string;
}

export interface WeeklyEquipmentAggregate {
  key: string;
  machineName: string;
  unitTime: 'ca' | 'giờ';
  fuelType: FuelType;
  daysWorked: number;
  maxCountPerDay: number;
  totalTimeUnits: number;
  totalFuelUsed: number;
  totalFuelRefilled: number;
  notes: string[];
}

export interface WeeklyMaterialAggregate {
  key: string;
  code: string;
  materialName: string;
  unit: string;
  daysCount: number;
  totalInQty: number;
  totalUsedQty: number;
  notes: string[];
}

export interface WeeklyFromDailySummary {
  startStr: string;
  endStr: string;
  savedDayCount: number;
  totalEntries: number;
  totalPlanned: number;
  totalActual: number;
  days: WeeklyDailyDaySummary[];
  fuelTotals: {
    doUsed: number;
    doRefill: number;
    gasUsed: number;
    gasRefill: number;
    elecUsed: number;
    totalMachineShifts: number;
    totalMachineHours: number;
  };
  equipmentSummary: WeeklyEquipmentAggregate[];
  materialsSummary: WeeklyMaterialAggregate[];
  acceptances: { date: string; item: DailyAcceptanceItem }[];
  photos: { date: string; item: DailyPhotoItem }[];
  issueNotes: { date: string; weatherNote: string; siteIssueNote: string; engineerName: string }[];
}

export function aggregateWeeklyFromDaily(project: Project, week: string): WeeklyFromDailySummary {
  const [startStr, endStr] = weekRange(week);
  const startMs = weekStartMs(week);
  const bundle = getWeekBundle(project, week);
  const entries = project.entries || [];

  const eqMap = new Map<
    string,
    {
      machineName: string;
      unitTime: 'ca' | 'giờ';
      fuelType: FuelType;
      daySet: Set<string>;
      maxCountPerDay: number;
      totalTimeUnits: number;
      totalFuelUsed: number;
      totalFuelRefilled: number;
      notes: Set<string>;
    }
  >();

  const matMap = new Map<
    string,
    {
      code: string;
      materialName: string;
      unit: string;
      daySet: Set<string>;
      totalInQty: number;
      totalUsedQty: number;
      notes: Set<string>;
    }
  >();

  let doUsedTotal = 0;
  let doRefillTotal = 0;
  let gasUsedTotal = 0;
  let gasRefillTotal = 0;
  let elecUsedTotal = 0;
  let totalMachineShifts = 0;
  let totalMachineHours = 0;
  let savedDayCount = 0;
  let totalEntries = 0;
  let totalPlanned = 0;
  let totalActual = 0;

  const acceptances: { date: string; item: DailyAcceptanceItem }[] = [];
  const photos: { date: string; item: DailyPhotoItem }[] = [];
  const issueNotes: {
    date: string;
    weatherNote: string;
    siteIssueNote: string;
    engineerName: string;
  }[] = [];

  const days: WeeklyDailyDaySummary[] = DAY_LABELS.map((dayLabel, idx) => {
    const ms = startMs + idx * 86400000;
    const dateStr = ymd(ms);
    const shortDate = dmy(ms);
    const saved = project.dailyLogs?.[dateStr];
    const fallbackLabor = bundle.labor[idx];
    const dayEntries = entries.filter((e) => e.date === dateStr);
    totalEntries += dayEntries.length;

    let weather = String(fallbackLabor?.[1] || 'Nắng ráo');
    let temperature = '';
    let weatherNote = '';
    let planned = Number(fallbackLabor?.[2]) || 0;
    let actual = Number(fallbackLabor?.[3]) || 0;
    let workContent = String(fallbackLabor?.[4] || '');
    let machineCount = 0;
    let dayDo = 0;
    let dayGas = 0;
    let dayElec = 0;
    let accTotal = 0;
    let accPassed = 0;
    let photoCount = 0;
    let siteIssueNote = '';
    let engineerName = '';

    if (saved) {
      savedDayCount++;
      weather =
        saved.weatherMorning === saved.weatherAfternoon
          ? saved.weatherMorning
          : `${saved.weatherMorning} / ${saved.weatherAfternoon}`;
      temperature = saved.temperature || '';
      weatherNote = saved.weatherNote || '';
      planned = saved.crews.reduce((s, c) => s + (Number(c.planned) || 0), 0);
      actual = saved.crews.reduce((s, c) => s + (Number(c.actual) || 0), 0);
      const crewSummary = saved.crews
        .map((c) => c.workContent.trim())
        .filter(Boolean)
        .slice(0, 2)
        .join('; ');
      if (crewSummary) workContent = crewSummary;
      siteIssueNote = saved.siteIssueNote || '';
      engineerName = saved.engineerName || '';

      (saved.equipment || []).forEach((eq) => {
        const cnt = Number(eq.count) || 0;
        const dur = Number(eq.shiftsOrHours) || 0;
        const used = Number(eq.fuelUsed) || 0;
        const refill = Number(eq.fuelRefilled) || 0;
        const timeUnits = cnt * dur;
        machineCount += cnt;
        if (eq.unitTime === 'ca') {
          totalMachineShifts += timeUnits;
        } else {
          totalMachineHours += timeUnits;
        }
        if (eq.fuelType === 'Dầu DO') {
          dayDo += used;
          doUsedTotal += used;
          doRefillTotal += refill;
        } else if (eq.fuelType === 'Xăng') {
          dayGas += used;
          gasUsedTotal += used;
          gasRefillTotal += refill;
        } else if (eq.fuelType === 'Điện') {
          dayElec += used;
          elecUsedTotal += used;
        }

        const key = `${eq.machineName.trim().toLowerCase()}|${eq.unitTime}|${eq.fuelType}`;
        const cur = eqMap.get(key);
        if (cur) {
          cur.daySet.add(dateStr);
          cur.maxCountPerDay = Math.max(cur.maxCountPerDay, cnt);
          cur.totalTimeUnits += timeUnits;
          cur.totalFuelUsed += used;
          cur.totalFuelRefilled += refill;
          if (eq.note.trim()) cur.notes.add(eq.note.trim());
        } else {
          eqMap.set(key, {
            machineName: eq.machineName.trim() || 'Máy thi công',
            unitTime: eq.unitTime,
            fuelType: eq.fuelType,
            daySet: new Set([dateStr]),
            maxCountPerDay: cnt,
            totalTimeUnits: timeUnits,
            totalFuelUsed: used,
            totalFuelRefilled: refill,
            notes: new Set(eq.note.trim() ? [eq.note.trim()] : []),
          });
        }
      });

      (saved.materials || []).forEach((mat) => {
        const name = (mat.materialName || '').trim();
        if (!name) return;
        const inQ = Number(mat.inQty) || 0;
        const usedQ = Number(mat.usedQty) || 0;
        const unit = (mat.unit || 'm3').trim();
        const key = `${name.toLowerCase()}|${unit.toLowerCase()}`;
        const cur = matMap.get(key);
        if (cur) {
          cur.daySet.add(dateStr);
          cur.totalInQty += inQ;
          cur.totalUsedQty += usedQ;
          if ((mat.supplierOrNote || '').trim()) cur.notes.add(mat.supplierOrNote.trim());
        } else {
          matMap.set(key, {
            code: (mat.code || 'VT').trim(),
            materialName: name,
            unit,
            daySet: new Set([dateStr]),
            totalInQty: inQ,
            totalUsedQty: usedQ,
            notes: new Set(
              (mat.supplierOrNote || '').trim() ? [mat.supplierOrNote.trim()] : []
            ),
          });
        }
      });

      const accList = saved.acceptances || [];
      accTotal = accList.length;
      accPassed = accList.filter(
        (a) => a.result === 'Đạt - Nghiệm thu' || a.result === 'Đạt có điều kiện'
      ).length;
      accList.forEach((item) => acceptances.push({ date: dateStr, item }));

      const photoList = saved.photos || [];
      photoCount = photoList.length;
      photoList.forEach((item) => photos.push({ date: dateStr, item }));

      if (weatherNote.trim() || siteIssueNote.trim()) {
        issueNotes.push({
          date: dateStr,
          weatherNote: weatherNote.trim(),
          siteIssueNote: siteIssueNote.trim(),
          engineerName,
        });
      }
    }

    if (dayEntries.length > 0 && !workContent) {
      workContent = dayEntries.map((e) => e.title).slice(0, 2).join('; ');
    }

    totalPlanned += planned;
    totalActual += actual;

    return {
      idx,
      dayLabel,
      dayName: DAY_NAMES[idx],
      dateStr,
      shortDate,
      hasSavedLog: Boolean(saved),
      weather,
      temperature,
      weatherNote,
      planned,
      actual,
      workContent,
      machineCount,
      doUsed: dayDo,
      gasUsed: dayGas,
      elecUsed: dayElec,
      entryCount: dayEntries.length,
      acceptanceTotal: accTotal,
      acceptancePassed: accPassed,
      photoCount,
      siteIssueNote,
      engineerName,
    };
  });

  const equipmentSummary: WeeklyEquipmentAggregate[] = Array.from(eqMap.entries()).map(
    ([key, val]) => ({
      key,
      machineName: val.machineName,
      unitTime: val.unitTime,
      fuelType: val.fuelType,
      daysWorked: val.daySet.size,
      maxCountPerDay: val.maxCountPerDay,
      totalTimeUnits: val.totalTimeUnits,
      totalFuelUsed: val.totalFuelUsed,
      totalFuelRefilled: val.totalFuelRefilled,
      notes: Array.from(val.notes),
    })
  );

  const materialsSummary: WeeklyMaterialAggregate[] = Array.from(matMap.entries()).map(
    ([key, val]) => ({
      key,
      code: val.code,
      materialName: val.materialName,
      unit: val.unit,
      daysCount: val.daySet.size,
      totalInQty: val.totalInQty,
      totalUsedQty: val.totalUsedQty,
      notes: Array.from(val.notes),
    })
  );

  return {
    startStr,
    endStr,
    savedDayCount,
    totalEntries,
    totalPlanned,
    totalActual,
    days,
    fuelTotals: {
      doUsed: doUsedTotal,
      doRefill: doRefillTotal,
      gasUsed: gasUsedTotal,
      gasRefill: gasRefillTotal,
      elecUsed: elecUsedTotal,
      totalMachineShifts,
      totalMachineHours,
    },
    equipmentSummary,
    materialsSummary,
    acceptances,
    photos,
    issueNotes,
  };
}

// ===== TỔNG HỢP LŨY KẾ ĐẾN NGÀY HIỆN TẠI (TỔNG QUAN) =====
export const DEFAULT_MATERIAL_UNIT_PRICES: Record<string, number> = {
  'VT-01': 185000,
  'VT-02': 360000,
  'VT-03': 380000,
  'VT-04': 1350000,
  'VT-05': 1650000,
  'VT-06': 16500,
  'VT-07': 2800000,
  'VT-08': 220000,
  'VT-09': 28000,
  'VT-10': 1550000,
};

export const DEFAULT_PROJECT_COST_CONFIG: ProjectCostConfig = {
  laborRatePerDay: 450000,
  doPricePerLiter: 21500,
  gasPricePerLiter: 23000,
  elecPricePerKwh: 3000,
  materialUnitPrices: { ...DEFAULT_MATERIAL_UNIT_PRICES },
};

export function resolveMaterialPriceKey(code?: string, materialName?: string): string {
  const cleanCode = (code || '').trim().toUpperCase();
  if (cleanCode) return cleanCode;
  return (materialName || '').trim().toLowerCase();
}

export function getProjectCostConfig(project: Project): ProjectCostConfig {
  const saved = project.meta?.costConfig;
  const presets = getProjectMaterialPresets(project);
  const basePrices: Record<string, number> = { ...DEFAULT_MATERIAL_UNIT_PRICES };

  presets.forEach((p) => {
    const k = resolveMaterialPriceKey(p.code, p.materialName);
    if (k && basePrices[k] === undefined) {
      basePrices[k] = 0;
    }
  });

  if (saved?.materialUnitPrices) {
    Object.entries(saved.materialUnitPrices).forEach(([k, val]) => {
      const num = Number(val);
      if (Number.isFinite(num) && num >= 0) {
        basePrices[k] = num;
      }
    });
  }

  return {
    laborRatePerDay:
      saved && Number.isFinite(Number(saved.laborRatePerDay))
        ? Math.max(0, Number(saved.laborRatePerDay))
        : DEFAULT_PROJECT_COST_CONFIG.laborRatePerDay,
    doPricePerLiter:
      saved && Number.isFinite(Number(saved.doPricePerLiter))
        ? Math.max(0, Number(saved.doPricePerLiter))
        : DEFAULT_PROJECT_COST_CONFIG.doPricePerLiter,
    gasPricePerLiter:
      saved && Number.isFinite(Number(saved.gasPricePerLiter))
        ? Math.max(0, Number(saved.gasPricePerLiter))
        : DEFAULT_PROJECT_COST_CONFIG.gasPricePerLiter,
    elecPricePerKwh:
      saved && Number.isFinite(Number(saved.elecPricePerKwh))
        ? Math.max(0, Number(saved.elecPricePerKwh))
        : DEFAULT_PROJECT_COST_CONFIG.elecPricePerKwh,
    materialUnitPrices: basePrices,
    updatedAtIso: saved?.updatedAtIso,
  };
}

function weekBucketFromDate(dateStr: string): string {
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  if (!Number.isFinite(ms)) return '2026-48';
  const offsetWeeks = Math.floor((ms - WEEK0) / (7 * 86400000));
  return `2026-${48 + offsetWeeks}`;
}

export interface ToDateMaterialCostItem {
  key: string;
  code: string;
  materialName: string;
  unit: string;
  daysCount: number;
  totalInQty: number;
  totalUsedQty: number;
  unitPrice: number;
  totalInCostVnd: number;
}

export interface ProjectToDateSummary {
  cutoffDate: string;
  elapsedCalendarDays: number;
  elapsedWeeksCount: number;
  reportedDaysCount: number;
  dailyLogDaysCount: number;
  reportedWeeksCount: number;
  laborDaysCount: number;
  laborWeeksCount: number;
  laborActualManDays: number;
  laborPlannedManDays: number;
  laborCostVnd: number;
  machineDaysCount: number;
  machineWeeksCount: number;
  totalMachineCountSum: number;
  totalMachineShifts: number;
  totalMachineHours: number;
  doUsedTotal: number;
  gasUsedTotal: number;
  elecUsedTotal: number;
  doCostVnd: number;
  gasCostVnd: number;
  elecCostVnd: number;
  fuelCostVnd: number;
  materialDaysCount: number;
  materialWeeksCount: number;
  materialItems: ToDateMaterialCostItem[];
  materialCostVnd: number;
  totalExecutionCostVnd: number;
  boqEstimatedPaymentVnd: number;
  boqContractTotalVnd: number;
  boqAdjustedTotalVnd: number;
  boqVariationTotalVnd: number;
  boqDoneItemCount: number;
  boqPricedItemCount: number;
  boqDoneAndPricedCount: number;
  boqTotalItemCount: number;
  costConfig: ProjectCostConfig;
}

export function computeProjectToDateSummary(
  project: Project,
  referenceDate?: string
): ProjectToDateSummary {
  const cutoffDate = referenceDate || todayStr();
  const cat = getCat(project);
  const schedule = getProjectSchedule(project);
  const costConfig = getProjectCostConfig(project);

  const elapsedCalendarDays =
    schedule.startDate && cutoffDate >= schedule.startDate
      ? Math.max(1, diffDaysYmd(schedule.startDate, cutoffDate) + 1)
      : 0;
  const elapsedWeeksCount =
    elapsedCalendarDays > 0 ? Math.max(1, Math.ceil(elapsedCalendarDays / 7)) : 0;

  const reportedDaySet = new Set<string>();
  const reportedWeekSet = new Set<string>();
  const laborDaySet = new Set<string>();
  const laborWeekSet = new Set<string>();
  const machineDaySet = new Set<string>();
  const machineWeekSet = new Set<string>();
  const materialDaySet = new Set<string>();
  const materialWeekSet = new Set<string>();

  let dailyLogDaysCount = 0;
  let laborActualManDays = 0;
  let laborPlannedManDays = 0;
  let totalMachineCountSum = 0;
  let totalMachineShifts = 0;
  let totalMachineHours = 0;
  let doUsedTotal = 0;
  let gasUsedTotal = 0;
  let elecUsedTotal = 0;

  const matAggMap = new Map<
    string,
    {
      priceKey: string;
      code: string;
      materialName: string;
      unit: string;
      daySet: Set<string>;
      totalInQty: number;
      totalUsedQty: number;
    }
  >();

  Object.entries(project.dailyLogs || {}).forEach(([dateStr, sheet]) => {
    if (!dateStr || dateStr > cutoffDate || !sheet) return;
    const wk = weekBucketFromDate(dateStr);
    dailyLogDaysCount++;
    reportedDaySet.add(dateStr);
    reportedWeekSet.add(wk);

    const dayPlanned = (sheet.crews || []).reduce((s, c) => s + (Number(c.planned) || 0), 0);
    const dayActual = (sheet.crews || []).reduce((s, c) => s + (Number(c.actual) || 0), 0);
    laborPlannedManDays += dayPlanned;
    laborActualManDays += dayActual;
    if (dayActual > 0 || dayPlanned > 0) {
      laborDaySet.add(dateStr);
      laborWeekSet.add(wk);
    }

    let dayHasMachine = false;
    (sheet.equipment || []).forEach((eq) => {
      const cnt = Number(eq.count) || 0;
      const dur = Number(eq.shiftsOrHours) || 0;
      const used = Number(eq.fuelUsed) || 0;
      if (cnt > 0 || dur > 0 || used > 0) {
        dayHasMachine = true;
      }
      totalMachineCountSum += cnt;
      if (eq.unitTime === 'ca') {
        totalMachineShifts += cnt * dur;
      } else {
        totalMachineHours += cnt * dur;
      }
      if (eq.fuelType === 'Dầu DO') {
        doUsedTotal += used;
      } else if (eq.fuelType === 'Xăng') {
        gasUsedTotal += used;
      } else if (eq.fuelType === 'Điện') {
        elecUsedTotal += used;
      }
    });
    if (dayHasMachine) {
      machineDaySet.add(dateStr);
      machineWeekSet.add(wk);
    }

    let dayHasMaterial = false;
    (sheet.materials || []).forEach((mat) => {
      const name = (mat.materialName || '').trim();
      if (!name) return;
      const inQ = Number(mat.inQty) || 0;
      const usedQ = Number(mat.usedQty) || 0;
      if (inQ <= 0 && usedQ <= 0) return;
      dayHasMaterial = true;
      const code = (mat.code || 'VT').trim();
      const unit = (mat.unit || 'm3').trim();
      const priceKey = resolveMaterialPriceKey(code, name);
      const aggKey = `${priceKey}|${unit.toLowerCase()}`;
      const existing = matAggMap.get(aggKey);
      if (existing) {
        existing.daySet.add(dateStr);
        existing.totalInQty += inQ;
        existing.totalUsedQty += usedQ;
      } else {
        matAggMap.set(aggKey, {
          priceKey,
          code,
          materialName: name,
          unit,
          daySet: new Set([dateStr]),
          totalInQty: inQ,
          totalUsedQty: usedQ,
        });
      }
    });
    if (dayHasMaterial) {
      materialDaySet.add(dateStr);
      materialWeekSet.add(wk);
    }
  });

  // Scan entries up to cutoffDate for reported days + BOQ cumulative quantity
  const boqEntryCumMap: Record<string, number> = {};
  (project.entries || []).forEach((entry) => {
    if (!entry.date || entry.date > cutoffDate) return;
    reportedDaySet.add(entry.date);
    reportedWeekSet.add(weekBucketFromDate(entry.date));
    Object.entries(entry.q || {}).forEach(([k, val]) => {
      boqEntryCumMap[k] = (boqEntryCumMap[k] || 0) + (Number(val) || 0);
    });
  });

  const materialItems: ToDateMaterialCostItem[] = Array.from(matAggMap.entries()).map(
    ([key, item]) => {
      const fallbackNameKey = item.materialName.trim().toLowerCase();
      const unitPrice =
        costConfig.materialUnitPrices[item.priceKey] ??
        costConfig.materialUnitPrices[fallbackNameKey] ??
        0;
      return {
        key,
        code: item.code,
        materialName: item.materialName,
        unit: item.unit,
        daysCount: item.daySet.size,
        totalInQty: item.totalInQty,
        totalUsedQty: item.totalUsedQty,
        unitPrice,
        totalInCostVnd: item.totalInQty * unitPrice,
      };
    }
  );

  const laborCostVnd = laborActualManDays * costConfig.laborRatePerDay;
  const doCostVnd = doUsedTotal * costConfig.doPricePerLiter;
  const gasCostVnd = gasUsedTotal * costConfig.gasPricePerLiter;
  const elecCostVnd = elecUsedTotal * costConfig.elecPricePerKwh;
  const fuelCostVnd = doCostVnd + gasCostVnd + elecCostVnd;
  const materialCostVnd = materialItems.reduce((s, m) => s + m.totalInCostVnd, 0);
  const totalExecutionCostVnd = laborCostVnd + fuelCostVnd + materialCostVnd;

  let boqEstimatedPaymentVnd = 0;
  let boqDoneItemCount = 0;
  let boqPricedItemCount = 0;
  let boqDoneAndPricedCount = 0;

  cat.boq.forEach((item) => {
    const qtyDone =
      (Number(item.prev) || 0) +
      (Number(item.cur) || 0) +
      (boqEntryCumMap[String(item.r)] || 0);
    const up = Number(item.unitPrice) || 0;
    if (qtyDone > 0) boqDoneItemCount++;
    if (up > 0) boqPricedItemCount++;
    if (qtyDone > 0 && up > 0) boqDoneAndPricedCount++;
    boqEstimatedPaymentVnd += qtyDone * up;
  });

  const varStats = computeBoqVariationStats(cat.boq);

  return {
    cutoffDate,
    elapsedCalendarDays,
    elapsedWeeksCount,
    reportedDaysCount: reportedDaySet.size,
    dailyLogDaysCount,
    reportedWeeksCount: reportedWeekSet.size,
    laborDaysCount: laborDaySet.size,
    laborWeeksCount: laborWeekSet.size,
    laborActualManDays,
    laborPlannedManDays,
    laborCostVnd,
    machineDaysCount: machineDaySet.size,
    machineWeeksCount: machineWeekSet.size,
    totalMachineCountSum,
    totalMachineShifts,
    totalMachineHours,
    doUsedTotal,
    gasUsedTotal,
    elecUsedTotal,
    doCostVnd,
    gasCostVnd,
    elecCostVnd,
    fuelCostVnd,
    materialDaysCount: materialDaySet.size,
    materialWeeksCount: materialWeekSet.size,
    materialItems,
    materialCostVnd,
    totalExecutionCostVnd,
    boqEstimatedPaymentVnd,
    boqContractTotalVnd: varStats.contractTotal,
    boqAdjustedTotalVnd: varStats.adjustedTotal,
    boqVariationTotalVnd: varStats.variationTotal,
    boqDoneItemCount,
    boqPricedItemCount,
    boqDoneAndPricedCount,
    boqTotalItemCount: cat.boq.length,
    costConfig,
  };
}

// ===== QUY ĐỔI TỰ ĐỘNG BÁO CÁO ĐƠN GIẢN CỦA KỸ SƯ SANG BOQ CHI TIẾT =====
export interface ConvertedAiFieldTaskResult {
  entryKind: DailyEntryKind;
  title: string;
  note: string;
  conversionLabel: string;
  rows: ComputedBoqRow[];
  q: Record<string, number>;
}

function snapCongDiameter(mm: number): CongDiameter {
  if (mm <= 0) return 600;
  let best: CongDiameter = 400;
  let bestDiff = Infinity;
  for (const d of CONG_DIAMETERS) {
    const diff = Math.abs(d - mm);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = d;
    }
  }
  return best;
}

function scoreKeywordMatch(haystack: string, needle: string): number {
  const tokens = needle
    .toLowerCase()
    .split(/[^a-z0-9àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]+/i)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;
  const low = haystack.toLowerCase();
  let score = 0;
  tokens.forEach((t) => {
    if (low.includes(t)) score++;
  });
  return score;
}

export function convertAiFieldTaskToBoqRows(
  project: Project,
  task: AiParsedFieldTask
): ConvertedAiFieldTaskResult {
  const cat = getCat(project);
  const hint = `${task.title} ${task.tuyenHint} ${task.note}`.trim();

  const finalize = (
    entryKind: DailyEntryKind,
    conversionLabel: string,
    rawRows: ComputedBoqRow[]
  ): ConvertedAiFieldTaskResult => {
    const q: Record<string, number> = {};
    const validRows = rawRows.filter((r) => !r.info && r.ln && r.v > 0);
    validRows.forEach((r) => {
      if (!r.ln) return;
      const key = String(r.ln.r);
      q[key] = (q[key] || 0) + Number(r.v.toFixed(3));
    });
    return {
      entryKind,
      title: task.title || conversionLabel,
      note: task.note || conversionLabel,
      conversionLabel,
      rows: validRows,
      q,
    };
  };

  if (task.kind === 'cong') {
    const D = snapCongDiameter(task.diameterMm);
    const pieceLen = task.pieceLengthM > 0 ? task.pieceLengthM : 2.5;
    const netLen =
      task.lengthM > 0
        ? task.lengthM
        : task.segmentsOrCount > 0
          ? task.segmentsOrCount * pieceLen
          : task.directQty > 0
            ? task.directQty
            : 0;
    if (netLen > 0) {
      const candidates = cat.cong.filter((s) => s.D === D);
      let matchedSeg = candidates[0];
      if (candidates.length > 1 && task.tuyenHint) {
        let bestScore = -1;
        candidates.forEach((s) => {
          const sc = scoreKeywordMatch(`${s.tuyen} ${s.tu} ${s.den}`, task.tuyenHint);
          if (sc > bestScore) {
            bestScore = sc;
            matchedSeg = s;
          }
        });
      }
      const baseOvr = getDefaultCongOverrideByD(D, netLen, 0);
      const ovr: CongCalcOverride = matchedSeg
        ? {
            lt: netLen,
            tru: 0,
            zg1: matchedSeg.zg1 ?? baseOvr.zg1,
            zg2: matchedSeg.zg2 ?? baseOvr.zg2,
            zd1: matchedSeg.zd1 ?? baseOvr.zd1,
            zd2: matchedSeg.zd2 ?? baseOvr.zd2,
            zn1: matchedSeg.zn1 ?? baseOvr.zn1,
            zn2: matchedSeg.zn2 ?? baseOvr.zn2,
          }
        : baseOvr;
      const rows = matchedSeg
        ? congRows(project, matchedSeg, ovr)
        : buildCongRowsFromParams(
            project,
            D,
            task.tuyenHint || 'Tuyến công trường',
            'Ga đầu',
            'Ga cuối',
            ovr
          );
      return finalize(
        'cong',
        `Quy đổi cống tròn BTCT D${D} (${fmtNum(netLen, 2)} m)`,
        rows
      );
    }
  }

  if (task.kind === 'hoga') {
    const count = Math.max(
      0,
      task.segmentsOrCount > 0 ? task.segmentsOrCount : task.directQty || 1
    );
    if (count > 0 && cat.hoga.length > 0) {
      const targetGrp = task.diameterMm > 0 ? `D${snapCongDiameter(task.diameterMm)}` : '';
      const pool =
        targetGrp && cat.hoga.some((h) => h.grp === targetGrp)
          ? cat.hoga.filter((h) => h.grp === targetGrp)
          : cat.hoga;
      let matchedGa = pool[0];
      if (pool.length > 1 && hint) {
        let bestScore = -1;
        pool.forEach((h) => {
          const sc = scoreKeywordMatch(`${h.grp} ${h.tuyen} ${h.ten} ${h.loai}`, hint);
          if (sc > bestScore) {
            bestScore = sc;
            matchedGa = h;
          }
        });
      }
      if (matchedGa) {
        const scaledRows = gaRows(project, matchedGa).map((r) => ({
          ...r,
          v: r.v * count,
          txt: count > 1 ? `${fmtNum(count, 0)} ga × (${r.txt})` : r.txt,
        }));
        return finalize(
          'hoga',
          `Quy đổi ${fmtNum(count, 0)} hố ga ${matchedGa.grp} (${matchedGa.ten})`,
          scaledRows
        );
      }
    }
    if (count > 0) {
      const fallbackRows = calcSewerGaRows(project, count, 0.8, 0.8, 1.5, {
        earth: true,
        bedding: true,
        body: true,
        backfill: true,
        cover: true,
      });
      return finalize('hoga', `Quy đổi ${fmtNum(count, 0)} hố ga tiêu chuẩn`, fallbackRows);
    }
  }

  if (task.kind === 'thoat_nuoc_thai_ong') {
    const pieceLen = task.pieceLengthM > 0 ? task.pieceLengthM : 6;
    const len =
      task.lengthM > 0
        ? task.lengthM
        : task.segmentsOrCount > 0
          ? task.segmentsOrCount * pieceLen
          : task.directQty || 0;
    if (len > 0) {
      const opts = getSewerPipeOptions(project);
      let pipeItem = opts[0] ?? null;
      if (opts.length > 1) {
        const dStr = task.diameterMm > 0 ? String(Math.round(task.diameterMm)) : '';
        pipeItem =
          opts.find((o) => (dStr ? o.name.includes(dStr) : false)) ??
          opts.reduce((best, cur) =>
            scoreKeywordMatch(cur.name, hint) > scoreKeywordMatch(best.name, hint) ? cur : best
          );
      }
      const rows = calcSewerPipeRows(project, pipeItem, len, task.widthM || 0.8, 1.4);
      return finalize(
        'thoat_nuoc_thai',
        `Quy đổi ống thoát nước thải (${fmtNum(len, 2)} m)`,
        rows
      );
    }
  }

  if (task.kind === 'thoat_nuoc_thai_ga') {
    const count = Math.max(1, task.segmentsOrCount || task.directQty || 1);
    const rows = calcSewerGaRows(project, count, 0.8, 0.8, 1.6, {
      earth: true,
      bedding: true,
      body: true,
      backfill: true,
      cover: true,
    });
    return finalize('thoat_nuoc_thai', `Quy đổi ${fmtNum(count, 0)} hố ga nước thải`, rows);
  }

  if (task.kind === 'duong') {
    const pkgs = getRoadPackageOptions(project);
    if (pkgs.length > 0) {
      let matchedPkg = pkgs[0];
      let bestScore = -1;
      pkgs.forEach((p) => {
        const itemNames = p.items.map((i) => i.name).join(' ');
        const sc = scoreKeywordMatch(`${p.label} ${itemNames}`, hint);
        if (sc > bestScore) {
          bestScore = sc;
          matchedPkg = p;
        }
      });

      const hasDims = task.lengthM > 0 && task.widthM > 0;
      const area = hasDims ? task.lengthM * task.widthM : task.areaM2;

      if (area > 0) {
        const L = hasDims ? task.lengthM : area;
        const W = hasDims ? task.widthM : 1;
        const rows = calcRoadPackageRows(
          matchedPkg,
          matchedPkg.items.map((i) => i.r),
          L,
          W,
          task.thicknessM > 0 ? task.thicknessM : 0.3
        );
        return finalize(
          'duong',
          `Quy đổi đường (${matchedPkg.label} · ${fmtNum(area, 2)} m²)`,
          rows
        );
      }

      if (task.directQty > 0) {
        const bestItem =
          matchedPkg.items.reduce((best, cur) =>
            scoreKeywordMatch(cur.name, hint) > scoreKeywordMatch(best.name, hint) ? cur : best
          ) || matchedPkg.items[0];
        if (bestItem) {
          return finalize('duong', `Đường giao thông: ${bestItem.name}`, [
            {
              ln: bestItem,
              v: task.directQty,
              txt: `Khối lượng trực tiếp = ${fmtNum(task.directQty, 2)} ${bestItem.unit}`,
              label: bestItem.name,
              u: bestItem.unit,
            },
          ]);
        }
      }
    }
  }

  if (task.kind === 'via_he') {
    const pkgs = getSidewalkPackageOptions(project);
    if (pkgs.length > 0) {
      let matchedPkg = pkgs[0];
      let bestScore = -1;
      pkgs.forEach((p) => {
        const sc = scoreKeywordMatch(
          `${p.label} ${p.primaryItem.name} ${p.isLinear ? 'bó vỉa md' : 'vỉa hè lát gạch m2'}`,
          hint
        );
        if (sc > bestScore) {
          bestScore = sc;
          matchedPkg = p;
        }
      });

      let L = 0;
      let W = 1;
      if (matchedPkg.isLinear) {
        L = task.lengthM > 0 ? task.lengthM : task.directQty || task.segmentsOrCount;
      } else if (task.lengthM > 0 && task.widthM > 0) {
        L = task.lengthM;
        W = task.widthM;
      } else {
        L = task.areaM2 > 0 ? task.areaM2 : task.directQty;
        W = 1;
      }

      if (L > 0) {
        const rows = calcSidewalkPackageRows(matchedPkg, L, W);
        return finalize('via_he', `Quy đổi ${matchedPkg.label}`, rows);
      }
    }
  }

  // Fallback: match exact boqRowR or fuzzy match in cat.boq
  let matchedBoq =
    task.boqRowR > 0 ? cat.boq.find((b) => b.r === task.boqRowR) ?? null : null;
  if (!matchedBoq && hint) {
    let bestScore = 0;
    cat.boq.forEach((b) => {
      const sc = scoreKeywordMatch(`${b.s1 || ''} ${b.s2 || ''} ${b.name}`, hint);
      if (sc > bestScore) {
        bestScore = sc;
        matchedBoq = b;
      }
    });
  }
  const qty =
    task.directQty > 0
      ? task.directQty
      : task.areaM2 > 0
        ? task.areaM2
        : task.lengthM > 0
          ? task.lengthM
          : task.segmentsOrCount;

  if (matchedBoq && qty > 0) {
    return finalize('khac', `Ánh xạ BOQ: ${matchedBoq.stt} ${matchedBoq.name}`, [
      {
        ln: matchedBoq,
        v: qty,
        txt: `Khối lượng ghi nhận = ${fmtNum(qty, 2)} ${matchedBoq.unit}`,
        label: matchedBoq.name,
        u: matchedBoq.unit,
      },
    ]);
  }

  return {
    entryKind: 'khac',
    title: task.title || 'Công việc hiện trường',
    note: task.note || '',
    conversionLabel: 'Chưa khớp mục BOQ tự động (lưu vào ghi chú ngày)',
    rows: [],
    q: {},
  };
}
