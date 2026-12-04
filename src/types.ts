export interface CommandStaffMember {
  id: string;
  fullName: string;
  role: string;
}

export interface MaterialPreset {
  id: string;
  code: string;
  materialName: string;
  unit: string;
  defaultInQty: number;
  defaultUsedQty: number;
  defaultSupplierNote: string;
}

export interface ProjectCostConfig {
  laborRatePerDay: number;
  doPricePerLiter: number;
  gasPricePerLiter: number;
  elecPricePerKwh: number;
  materialUnitPrices: Record<string, number>;
  updatedAtIso?: string;
}

export interface ProjectMeta {
  congtrinh: string;
  hangmuc: string;
  diadiem: string;
  cdt: string;
  tvgs: string;
  nhathau: string;
  hopdong: string;
  ngayky: string;
  commandStaffDefaults?: CommandStaffMember[];
  materialPresets?: MaterialPreset[];
  costConfig?: ProjectCostConfig;
}

export interface BoqItem {
  r: number;
  stt: string;
  name: string;
  unit: string;
  hd: number;
  prev: number;
  cur: number;
  s1: string | null;
  s2: string | null;
  s3: string | null;
  unitPrice?: number;
  varQty?: number;
  varAmountDirect?: number;
  varNote?: string;
  isVariationItem?: boolean;
}

export type ScheduleStatus =
  | 'Đúng tiến độ'
  | 'Vượt tiến độ'
  | 'Chậm tiến độ'
  | 'Đang gia hạn tiến độ';

export interface ScheduleMilestone {
  id: string;
  name: string;
  plannedStart: string;
  plannedEnd: string;
  extendedEnd: string;
  progressPct: number;
  note: string;
}

export interface ScheduleExtensionRecord {
  id: string;
  decisionNo: string;
  extensionDays: number;
  newEndDate: string;
  status: 'Đang trình duyệt' | 'Đã phê duyệt' | 'Đề xuất';
  reason: string;
}

export interface ProjectSchedule {
  startDate: string;
  contractEndDate: string;
  extendedEndDate: string;
  extensionDays: number;
  actualProgressPct: number | null;
  status: ScheduleStatus;
  updateNote: string;
  milestones: ScheduleMilestone[];
  extensions: ScheduleExtensionRecord[];
}

export interface CongSegment {
  r: number;
  tuyen: string;
  tu: string;
  den: string;
  D: 400 | 600 | 800 | 1000 | 1200;
  zg1: number | null;
  zg2: number | null;
  zd1: number | null;
  zd2: number | null;
  zn1: number | null;
  zn2: number | null;
  yd: number;
  lt: number;
  tru: number;
  kyNay?: boolean;
}

export interface HogaItem {
  r: number;
  grp: string;
  tuyen: string;
  ten: string;
  loai: string;
  zmat: number | null;
  zday: number | null;
  H: number;
  a: number;
  b: number;
  danlot: number;
  btlot: number;
  dao: number | null;
  dap: number | null;
  bt: number | null;
  vk: number | null;
  kyNay?: boolean;
}

export interface ProjectCatalog {
  meta: ProjectMeta;
  boq: BoqItem[];
  cong: CongSegment[];
  hoga: HogaItem[];
}

export type LaborTuple = [
  dayLabel: string,
  weather: string,
  planned: number,
  actual: number,
  note: string,
];

export type MaterialTuple = [
  code: string,
  name: string,
  unit: string,
  qty: number,
  note: string,
];

export type QaStatus = 'Đạt' | 'Không đạt' | 'Đang chờ';

export type QaTuple = [
  title: string,
  status: QaStatus | string,
  note: string,
];

export type DailyEntryKind =
  | 'cong'
  | 'hoga'
  | 'thoat_nuoc_thai'
  | 'duong'
  | 'via_he'
  | 'khac';

export interface DailyEntry {
  id: string;
  date: string;
  kind: DailyEntryKind;
  title: string;
  q: Record<string, number>;
  note?: string;
}

export type FuelType = 'Dầu DO' | 'Xăng' | 'Điện' | 'Không dùng';

export interface DailyLaborCrew {
  id: string;
  crewName: string;
  planned: number;
  actual: number;
  workContent: string;
}

export interface DailyEquipmentLog {
  id: string;
  machineName: string;
  count: number;
  shiftsOrHours: number;
  unitTime: 'ca' | 'giờ';
  fuelType: FuelType;
  fuelUsed: number;
  fuelRefilled: number;
  note: string;
}

export interface DailyMaterialLog {
  id: string;
  code: string;
  materialName: string;
  unit: string;
  inQty: number;
  usedQty: number;
  supplierOrNote: string;
}

export interface LaborCrewPreset {
  id: string;
  crewName: string;
  defaultPlanned: number;
  defaultWorkContent: string;
}

export interface EquipmentPreset {
  id: string;
  machineName: string;
  defaultCount: number;
  defaultShiftsOrHours: number;
  unitTime: 'ca' | 'giờ';
  fuelType: FuelType;
  defaultFuelPerUnit: number;
  defaultNote: string;
}

export interface RestoreSnapshotMeta {
  id: string;
  createdAtIso: string;
  createdBy: string;
  reason: string;
  syncCounter: number;
  projectCount: number;
  activeProjectName: string;
  week: string;
  source: 'cloud' | 'local';
}

export interface LocalRestoreSnapshot extends RestoreSnapshotMeta {
  state: AppState;
}

export interface DailyPhotoItem {
  id: string;
  dataUrl: string;
  caption: string;
  location: string;
  takenAt: string;
  source: 'camera' | 'album';
  syncedToWeekly?: boolean;
}

export type DailyAcceptanceResult =
  | 'Đạt - Nghiệm thu'
  | 'Đạt có điều kiện'
  | 'Chưa đạt - Làm lại'
  | 'Đang chờ TVGS';

export interface DailyAcceptanceItem {
  id: string;
  workName: string;
  location: string;
  completedQty: string;
  acceptanceTime: string;
  tvgsPerson: string;
  result: DailyAcceptanceResult;
  note: string;
  syncedToWeeklyQa?: boolean;
}

export interface DailyLogSheet {
  date: string;
  weatherMorning: string;
  weatherAfternoon: string;
  temperature: string;
  weatherNote: string;
  crews: DailyLaborCrew[];
  commandStaff?: CommandStaffMember[];
  equipment: DailyEquipmentLog[];
  materials?: DailyMaterialLog[];
  photos?: DailyPhotoItem[];
  acceptances?: DailyAcceptanceItem[];
  siteIssueNote: string;
  engineerName: string;
}

export type SafetyRating = 'Đạt' | 'Cảnh báo' | 'Không đạt';
export type ProposalPriority = 'Cao' | 'Trung bình' | 'Thấp';
export type ProposalStatus = 'Đang đề xuất' | 'Đang xử lý' | 'Đã giải quyết';

export interface ProposalItem {
  id: string;
  title: string;
  priority: ProposalPriority;
  assignee: string;
  deadline: string;
  status: ProposalStatus;
  note: string;
}

export interface SafetyReport {
  rating: SafetyRating;
  workSummary: string;
  ppeCompliancePct: number;
  incidentCount: number;
  inspectionNote: string;
  proposals: ProposalItem[];
}

export interface WeekBundle {
  labor: LaborTuple[];
  materials: MaterialTuple[];
  qa: QaTuple[];
  photos: string[];
  photoData: (string | null)[];
  safety: SafetyReport;
}

export interface Project {
  id: string;
  code: string | null;
  name: string;
  scope: string;
  meta?: ProjectMeta;
  schedule?: ProjectSchedule;
  labor: LaborTuple[];
  materials: MaterialTuple[];
  boq?: BoqItem[];
  cong?: CongSegment[];
  hoga?: HogaItem[];
  qa: QaTuple[];
  photos: string[];
  photoData: (string | null)[];
  entries: DailyEntry[];
  dailyLogs?: Record<string, DailyLogSheet>;
  safety?: SafetyReport;
  weekData?: Record<string, WeekBundle>;
  crewPresets?: LaborCrewPreset[];
  equipmentPresets?: EquipmentPreset[];
}

export interface RawSeedProject {
  id: string;
  name: string;
  scope: string;
  labor: LaborTuple[];
  materials: MaterialTuple[];
  qa: [string, string, string][];
  photos: string[];
}

export interface AppState {
  activeProjectId: string;
  week: string;
  projects: Project[];
}

export type TabId = 't1' | 'daily' | 'weekly' | 't4' | 't5' | 't6' | 't7';

export interface CongCalcOverride {
  lt: number;
  tru: number;
  zg1: number;
  zg2: number;
  zd1: number;
  zd2: number;
  zn1: number;
  zn2: number;
}

export interface ComputedBoqRow {
  ln: BoqItem | null;
  v: number;
  txt: string;
  label: string;
  u: string;
  info?: boolean;
}

export interface AggregateResult {
  wk: Record<string, number>;
  days: Record<string, number[]>;
  cum: Record<string, number>;
  inWeek: DailyEntry[];
  a: string;
  b: string;
}

export interface AiParsedBoqWork {
  title: string;
  boqRowR: number;
  boqName: string;
  unit: string;
  qty: number;
  note: string;
}

export type AiFieldTaskKind =
  | 'cong'
  | 'hoga'
  | 'thoat_nuoc_thai_ong'
  | 'thoat_nuoc_thai_ga'
  | 'duong'
  | 'via_he'
  | 'khac';

export interface AiParsedFieldTask {
  kind: AiFieldTaskKind;
  title: string;
  diameterMm: number;
  segmentsOrCount: number;
  pieceLengthM: number;
  lengthM: number;
  widthM: number;
  thicknessM: number;
  areaM2: number;
  directQty: number;
  boqRowR: number;
  unit: string;
  tuyenHint: string;
  note: string;
}

export interface AiParsedDailyReport {
  detectedDate: string;
  weatherMorning: string;
  weatherAfternoon: string;
  temperature: string;
  weatherNote: string;
  engineerName: string;
  siteIssueNote: string;
  confidenceNote: string;
  commandStaff: { fullName: string; role: string }[];
  crews: {
    crewName: string;
    planned: number;
    actual: number;
    workContent: string;
  }[];
  equipment: {
    machineName: string;
    count: number;
    shiftsOrHours: number;
    unitTime: 'ca' | 'giờ';
    fuelType: FuelType;
    fuelUsed: number;
    fuelRefilled: number;
    note: string;
  }[];
  materials: {
    code: string;
    materialName: string;
    unit: string;
    inQty: number;
    usedQty: number;
    supplierOrNote: string;
  }[];
  fieldTasks: AiParsedFieldTask[];
  boqWorks: AiParsedBoqWork[];
  acceptances: {
    workName: string;
    location: string;
    completedQty: string;
    acceptanceTime: string;
    tvgsPerson: string;
    result: DailyAcceptanceResult;
    note: string;
  }[];
}

export interface AiScheduleBoqUpdateItem {
  boqRowR: number;
  stt: string;
  workName: string;
  unit: string;
  contractQty: number | null;
  variationQty: number | null;
  unitPrice: number | null;
  completedQty: number | null;
  completionPct: number | null;
  note: string;
  isNewItem: boolean;
  s1: string;
  s2: string;
}

export interface AiParsedScheduleMilestone {
  name: string;
  plannedStart: string;
  plannedEnd: string;
  extendedEnd: string;
  progressPct: number;
  note: string;
}

export interface AiParsedScheduleBoq {
  asOfDate: string;
  confidenceNote: string;
  scheduleSummary: {
    startDate: string;
    contractEndDate: string;
    extendedEndDate: string;
    extensionDays: number | null;
    actualProgressPct: number | null;
    status: ScheduleStatus | '';
    updateNote: string;
  };
  milestones: AiParsedScheduleMilestone[];
  boqUpdates: AiScheduleBoqUpdateItem[];
  fieldTasks: AiParsedFieldTask[];
}
