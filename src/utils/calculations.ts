import { CATALOG } from '../data/catalogData';
import type {
  AggregateResult,
  BoqItem,
  ComputedBoqRow,
  CongCalcOverride,
  CongSegment,
  HogaItem,
  LaborTuple,
  Project,
  ProjectCatalog,
  ProjectSchedule,
  SafetyReport,
  WeekBundle,
} from '../types';

export const STORAGE_KEY = 'hxh_multi_project_report_v2';
export const DEFAULT_WEEK = '2026-48';

// Thông số cống BTCT theo đường kính (lấy từ công thức sheet 12.1 / 12.2)
export const CS: Record<
  400 | 600 | 800 | 1000 | 1200,
  {
    od: number;
    N: number;
    w: number;
    gm: number;
    mn: number;
    mnArea: number;
    vg: number;
    vgt: number;
  }
> = {
  400: {
    od: 0.53,
    N: 0.265,
    w: 1.05,
    gm: 0.097,
    mn: 0.9,
    mnArea: 0.9 * 0.9 - Math.pow((0.53 + 0.65) / 4, 2) * 3.14,
    vg: 1.66,
    vgt: 0.07,
  },
  600: {
    od: 0.76,
    N: 0.3,
    w: 1.13,
    gm: 0.128,
    mn: 1.2,
    mnArea: 1.2 * 1.2 - Math.pow((0.9 + 0.76) / 4, 2) * 3.14,
    vg: 3.14 * 0.76,
    vgt: 0.08,
  },
  800: {
    od: 0.96,
    N: 0.3,
    w: 1.32,
    gm: 0.174,
    mn: 1.4,
    mnArea: 1.4 * 1.4 - Math.pow((1.13 + 0.96) / 4, 2) * 3.14,
    vg: 3.14 * 0.96,
    vgt: 0.095,
  },
  1000: {
    od: 1.22,
    N: 0.36,
    w: 1.53,
    gm: 0.265,
    mn: 1.6,
    mnArea: 1.6 * 1.6 - Math.pow((1.38 + 1.22) / 4, 2) * 3.14,
    vg: 3.83,
    vgt: 0.095,
  },
  1200: {
    od: 1.48,
    N: 0.39,
    w: 1.76,
    gm: 0.342,
    mn: 1.9,
    mnArea: 1.9 * 1.9 - Math.pow((1.74 + 1.48) / 4, 2) * 3.14,
    vg: 4.65,
    vgt: 0.13,
  },
};

export const DAO_MAY = 0.9; // 90% đào máy, 10% đào thủ công (theo sheet 12.1 / 12.3)
export const DOT_COG = 2.5; // chiều dài 1 đốt cống (m)
export const WEEK0 = Date.UTC(2026, 10, 30); // tuần "2026-48" bắt đầu thứ Hai 30/11/2026
export const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
export const DAY_NAMES = [
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
  'Chủ nhật',
] as const;

export function getDefaultSafety(): SafetyReport {
  return {
    rating: 'Đạt',
    workSummary:
      'Đầy đủ bảo hộ cá nhân, rào chắn cảnh báo khu vực đào/đắp và phân luồng vận chuyển vật tư.',
    ppeCompliancePct: 100,
    incidentCount: 0,
    inspectionNote: 'Kiểm tra thiết bị nâng, cáp cẩu và hố đào sâu đầu ca sáng hằng ngày.',
    proposals: [
      {
        id: 'prop_default_1',
        title: 'Phối hợp nghiệm thu kịp thời các phân đoạn hoàn thiện để đẩy nhanh tiến độ bàn giao mặt bằng.',
        priority: 'Cao',
        assignee: 'Ban QLDA & TVGS',
        deadline: 'Trong tuần',
        status: 'Đang đề xuất',
        note: 'Ưu tiên nghiệm thu lớp đắp K98 và tuyến cống hoàn thiện để chuyển giai đoạn tiếp theo.',
      },
    ],
  };
}

export function addDaysYmd(dateStr: string, days: number): string {
  const ms = Date.parse(dateStr + 'T00:00:00Z');
  if (!Number.isFinite(ms)) return dateStr;
  return new Date(ms + days * 86400000).toISOString().slice(0, 10);
}

export function diffDaysYmd(startStr: string, endStr: string): number {
  const a = Date.parse(startStr + 'T00:00:00Z');
  const b = Date.parse(endStr + 'T00:00:00Z');
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86400000);
}

export function getDefaultSchedule(p?: Project): ProjectSchedule {
  const startDate = '2026-09-01';
  const contractEndDate = '2026-12-31';
  return {
    startDate,
    contractEndDate,
    extendedEndDate: contractEndDate,
    extensionDays: 0,
    actualProgressPct: null,
    status: 'Đúng tiến độ',
    updateNote: p ? `Theo dõi tiến độ thi công ${p.name} theo hợp đồng.` : '',
    milestones: [
      {
        id: 'ms_1',
        name: 'Hệ thống thoát nước mưa & Hố ga',
        plannedStart: '2026-09-01',
        plannedEnd: '2026-11-20',
        extendedEnd: '2026-11-20',
        progressPct: 68,
        note: 'Thi công cuốn chiếu theo tuyến',
      },
      {
        id: 'ms_2',
        name: 'Hệ thống thoát nước thải',
        plannedStart: '2026-09-15',
        plannedEnd: '2026-12-05',
        extendedEnd: '2026-12-05',
        progressPct: 55,
        note: 'Lắp đặt ống uPVC và hố ga',
      },
      {
        id: 'ms_3',
        name: 'Nền, mặt đường giao thông & Vỉa hè',
        plannedStart: '2026-10-15',
        plannedEnd: '2026-12-31',
        extendedEnd: '2026-12-31',
        progressPct: 35,
        note: 'Đắp cát K98, rải CPĐD & hoàn thiện',
      },
    ],
    extensions: [],
  };
}

export function getProjectSchedule(p: Project): ProjectSchedule {
  return p.schedule ?? getDefaultSchedule(p);
}

export function fmtVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '0 đ';
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

export function getBoqItemVariationAmount(item: BoqItem): number {
  if (item.varAmountDirect !== undefined && item.varAmountDirect !== null && item.varAmountDirect !== 0) {
    return Number(item.varAmountDirect) || 0;
  }
  const vq = Number(item.varQty) || 0;
  const up = Number(item.unitPrice) || 0;
  return vq * up;
}

export function getBoqItemContractAmount(item: BoqItem): number {
  return (Number(item.hd) || 0) * (Number(item.unitPrice) || 0);
}

export function computeBoqVariationStats(boq: BoqItem[]) {
  let contractTotal = 0;
  let variationTotal = 0;
  let increasedCount = 0;
  let decreasedCount = 0;
  let extraItemCount = 0;

  boq.forEach((item) => {
    contractTotal += getBoqItemContractAmount(item);
    const va = getBoqItemVariationAmount(item);
    variationTotal += va;
    const vq = Number(item.varQty) || 0;
    if (item.isVariationItem) {
      extraItemCount++;
    } else if (vq > 0 || va > 0) {
      increasedCount++;
    } else if (vq < 0 || va < 0) {
      decreasedCount++;
    }
  });

  return {
    contractTotal,
    variationTotal,
    adjustedTotal: contractTotal + variationTotal,
    changedCount: increasedCount + decreasedCount + extraItemCount,
    increasedCount,
    decreasedCount,
    extraItemCount,
  };
}

export function getCat(p: Project): ProjectCatalog {
  const base = p.code ? CATALOG[p.code] : undefined;
  return {
    meta: p.meta ?? base?.meta ?? {
      congtrinh: p.name,
      hangmuc: p.scope,
      diadiem: '',
      cdt: '',
      tvgs: '',
      nhathau: 'Công ty TNHH Hà Xanh House',
      hopdong: '',
      ngayky: '',
    },
    boq: p.boq && p.boq.length > 0 ? p.boq : base?.boq ?? [],
    cong: p.cong && p.cong.length > 0 ? p.cong : base?.cong ?? [],
    hoga: p.hoga && p.hoga.length > 0 ? p.hoga : base?.hoga ?? [],
  };
}

export function fmtNum(n: number | null | undefined, dec = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '0';
  return Number(n).toLocaleString('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: dec,
  });
}

export function weekStartMs(w: string): number {
  const n = Number(String(w).split('-')[1]) || 48;
  return WEEK0 + (n - 48) * 7 * 86400000;
}

export function ymd(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function dmy(ms: number): string {
  const d = new Date(ms);
  return (
    String(d.getUTCDate()).padStart(2, '0') +
    '/' +
    String(d.getUTCMonth() + 1).padStart(2, '0')
  );
}

export function fmtDateVn(dateStr: string): string {
  if (!dateStr) return '';
  return dateStr.split('-').reverse().join('/');
}

export function weekRange(w: string): [string, string] {
  const a = weekStartMs(w);
  return [ymd(a), ymd(a + 6 * 86400000)];
}

export function dayIndex(dateStr: string, week: string): number {
  return Math.round(
    (Date.parse(dateStr + 'T00:00:00Z') - weekStartMs(week)) / 86400000
  );
}

export function todayStr(): string {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

export function weekLabel(w: string): string {
  const a = weekStartMs(w);
  return `Tuần ${w} (${dmy(a)} - ${dmy(a + 6 * 86400000)}/${new Date(a).getUTCFullYear()})`;
}

export function buildWeekOptions(): { value: string; label: string }[] {
  const opts: { value: string; label: string }[] = [];
  for (let n = 52; n >= 44; n--) {
    const val = `2026-${n}`;
    opts.push({ value: val, label: weekLabel(val) });
  }
  return opts;
}

export function buildDefaultLaborForWeek(week: string): LaborTuple[] {
  const start = weekStartMs(week);
  return DAY_NAMES.map((day, idx) => {
    const label = `${day} (${dmy(start + idx * 86400000)})`;
    if (idx === 6) {
      return [label, 'Nghỉ / Trực bảo vệ', 6, 6, 'Trực an ninh công trường'];
    }
    if (idx === 5) {
      return [label, 'Nắng nhẹ', 24, 24, 'Vệ sinh công trường & tập kết vật tư'];
    }
    return [label, 'Nắng ráo', 30, 30, 'Thi công theo kế hoạch tuần'];
  });
}

export function getWeekBundle(project: Project, week: string): WeekBundle {
  if (week === DEFAULT_WEEK) {
    return {
      labor: project.labor || buildDefaultLaborForWeek(week),
      materials: project.materials || [],
      qa: project.qa || [],
      photos: project.photos || [],
      photoData: project.photoData || [],
      safety: project.safety || getDefaultSafety(),
    };
  }
  const existing = project.weekData?.[week];
  if (existing) {
    return {
      labor: existing.labor || buildDefaultLaborForWeek(week),
      materials: existing.materials || [],
      qa: existing.qa || [],
      photos: existing.photos || [],
      photoData: existing.photoData || [],
      safety: existing.safety || getDefaultSafety(),
    };
  }
  return {
    labor: buildDefaultLaborForWeek(week),
    materials: [],
    qa: [],
    photos: ['Ảnh hiện trường thi công đầu tuần'],
    photoData: [null],
    safety: getDefaultSafety(),
  };
}

export function findLine(
  cat: ProjectCatalog,
  s2re: RegExp,
  nameRe: RegExp
): BoqItem | null {
  return cat.boq.find((l) => s2re.test(l.s2 || '') && nameRe.test(l.name)) || null;
}

export const reCong = (D: number): RegExp =>
  new RegExp('Cống tròn BTCT D' + D + '(?!\\d)', 'i');
export const reGa = (D: number): RegExp =>
  new RegExp('Hố ga D' + D + '(?!\\d)', 'i');

export function calcCong(seg: CongSegment, o: CongCalcOverride) {
  const s = CS[seg.D];
  const lt = o.lt;
  const tru = o.tru;
  const J = Math.max(0, lt - tru); // chiều dài cống (đã trừ hố ga chiếm chỗ)
  const K = Math.max(0, J - 0.3); // chiều dài đào đắp
  const nMoi = Math.floor(J / DOT_COG); // số mối nối = số gioăng
  const nDe = Math.floor((J / DOT_COG) * 5); // 5 đế cống / đốt 2,5 m
  const P = (o.zn1 - o.zd1 + o.zn2 - o.zd2) / 2 + s.N; // chiều sâu đào TB
  const Q = s.w + P * 0.75 * 2;
  const dao = K * P * ((s.w + Q) / 2);
  const Y = (o.zg1 + o.zg2) / 2 - seg.yd;
  const Z = Y - (o.zd1 + o.zd2) / 2 + s.N;
  const AB = s.w + Z * 2 * 0.75;
  const AC = K * Z * ((s.w + AB) / 2);
  const S = K * s.w * 0.1; // đá dăm 4x6 lót móng
  const U = nDe * s.gm; // gối cống chiếm chỗ
  const V =
    (s.mn * s.mn * 0.3 - Math.pow(s.od / 2, 2) * 3.14 * 0.3) *
    Math.max(0, Math.ceil(K / DOT_COG - 1)); // mối nối chiếm chỗ
  const W = K * Math.pow(s.od / 2, 2) * 3.14; // thể tích cống chiếm chỗ
  const dap = Math.max(0, AC - (S + U + V + W));
  const btMoi = nMoi * s.mnArea * 0.3;
  const vkMoi = nMoi * s.mnArea * 2 + nMoi * 0.3 * s.mn * 2;
  const vua = nMoi * s.vg * s.vgt * s.vgt * 0.5;
  const dotNguyen = Math.floor(J / DOT_COG);
  const du = J - dotNguyen * DOT_COG;
  return {
    J,
    K,
    nMoi,
    nDe,
    dotNguyen,
    du,
    dao,
    dap,
    S,
    btMoi,
    vkMoi,
    vua,
    P,
    Z,
    daMay: dao * DAO_MAY,
    daoTC: dao * (1 - DAO_MAY),
    vc: Math.max(0, dao - dap),
    danLot: S,
  };
}

export function congRows(
  p: Project,
  seg: CongSegment,
  o: CongCalcOverride
): ComputedBoqRow[] {
  const cat = getCat(p);
  const c = calcCong(seg, o);
  const s2 = reCong(seg.D);
  const D = seg.D;
  const L = (re: RegExp) => findLine(cat, s2, re);
  const fx = fmtNum;
  return [
    {
      ln: L(/^Cống tròn BTCT/i),
      v: c.J,
      txt: `Chiều dài cống = ${fx(o.lt)} − ${fx(o.tru)} (hố ga chiếm chỗ)`,
      label: `Cống tròn BTCT D${D}`,
      u: 'm',
    },
    {
      ln: null,
      v: c.dotNguyen + (c.du > 0.05 ? 1 : 0),
      txt:
        `${c.dotNguyen} đốt nguyên ${DOT_COG} m` +
        (c.du > 0.05 ? ` + 1 đốt cắt ${fx(c.du)} m` : ''),
      label: 'Số đốt cống (tham khảo)',
      u: 'đốt',
      info: true,
    },
    {
      ln: L(/^Đế cống|^Đế cống/i),
      v: c.nDe,
      txt: `⌊${fx(c.J)} ÷ ${DOT_COG} × 5⌋ (5 đế cho mỗi đốt ${DOT_COG} m)`,
      label: `Đế cống D${D}`,
      u: 'cái',
    },
    {
      ln: L(/^Gioăng/i),
      v: c.nMoi,
      txt: `⌊${fx(c.J)} ÷ ${DOT_COG}⌋ mối nối, mỗi mối 1 gioăng`,
      label: `Gioăng cao su D${D}`,
      u: 'cái',
    },
    {
      ln: L(/^Đá dăm lót/i),
      v: c.danLot,
      txt: `${fx(c.K)} × ${fx(CS[D].w)} × 0,1`,
      label: 'Đá dăm lót móng',
      u: 'm3',
    },
    {
      ln: L(/^Bê tông mối nối cống/i),
      v: c.btMoi,
      txt: `${c.nMoi} mối × ${fx(CS[D].mnArea, 4)} m² × 0,3 m`,
      label: 'Bê tông mối nối cống M200#',
      u: 'm3',
    },
    {
      ln: L(/^Ván khuôn mối nối/i),
      v: c.vkMoi,
      txt: `${c.nMoi} mối × (mặt hông ${fx(CS[D].mnArea, 4)}×2 + mặt đứng 0,3×${CS[D].mn}×2)`,
      label: 'Ván khuôn mối nối cống',
      u: 'm2',
    },
    {
      ln: L(/^Vữa/i),
      v: c.vua,
      txt: `${c.nMoi} mối × ${fx(CS[D].vg, 3)} × ${CS[D].vgt}² × 0,5`,
      label: 'Vữa XM M100#',
      u: 'm3',
    },
    {
      ln: L(/đào bằng máy/i),
      v: c.daMay,
      txt: `Đào ${fx(c.dao)} m³ × 90%`,
      label: 'Đào móng bằng máy',
      u: 'm3',
    },
    {
      ln: L(/đào thủ công/i),
      v: c.daoTC,
      txt: `Đào ${fx(c.dao)} m³ × 10%`,
      label: 'Đào móng thủ công',
      u: 'm3',
    },
    {
      ln: L(/Đắp cát đen/i),
      v: c.dap,
      txt: 'Đắp trả = thể tích đắp − (đá dăm + gối cống + mối nối + thân cống chiếm chỗ)',
      label: 'Đắp cát đen K95',
      u: 'm3',
    },
    {
      ln: L(/Vận chuyển đất/i),
      v: c.vc,
      txt: `Đào − đắp = ${fx(c.dao)} − ${fx(c.dap)}`,
      label: 'Vận chuyển đất tập kết',
      u: 'm3',
    },
  ];
}

export function gaRatio(p: Project, D: number): number {
  const cat = getCat(p);
  const s2 = reGa(D);
  const t = findLine(cat, s2, /^Cốt thép hố ga/i);
  const b = findLine(cat, s2, /^Bê tông hố ga/i);
  return t && b && b.hd > 0 ? t.hd / b.hd : 0;
}

export function gaRows(
  p: Project,
  g: HogaItem,
  customSteelKg?: number | null
): ComputedBoqRow[] {
  const cat = getCat(p);
  const diameter = Number(g.grp.replace('D', '')) || 400;
  const s2 = reGa(diameter);
  const fx = fmtNum;
  const L = (re: RegExp) => findLine(cat, s2, re);
  const ratio = gaRatio(p, diameter);
  const daoMay = (g.dao || 0) * DAO_MAY;
  const daoTC = (g.dao || 0) * (1 - DAO_MAY);
  const dap = g.dap || 0;
  const estimatedSteel = (g.bt || 0) * ratio;
  const finalSteel =
    customSteelKg !== undefined && customSteelKg !== null && Number.isFinite(customSteelKg)
      ? customSteelKg
      : estimatedSteel;

  return [
    {
      ln: L(/^Đá dăm lót/i),
      v: g.danlot,
      txt: `(${fx(g.a)}+0,2) × (${fx(g.b)}+0,2) × 0,15`,
      label: 'Đá dăm lót móng',
      u: 'm3',
    },
    {
      ln: L(/^Bê tông lót/i),
      v: g.btlot,
      txt: `(${fx(g.a)}+0,2) × (${fx(g.b)}+0,2) × 0,1`,
      label: 'Bê tông lót M100#',
      u: 'm3',
    },
    {
      ln: L(/đào bằng máy/i),
      v: daoMay,
      txt: `Đào hố móng ${fx(g.dao)} m³ × 90%`,
      label: 'Đào móng bằng máy',
      u: 'm3',
    },
    {
      ln: L(/đào thủ công/i),
      v: daoTC,
      txt: `Đào hố móng ${fx(g.dao)} m³ × 10%`,
      label: 'Đào móng thủ công',
      u: 'm3',
    },
    {
      ln: L(/Đắp cát đen/i),
      v: dap,
      txt: 'Thể tích đắp − phần hố ga chiếm chỗ',
      label: 'Đắp cát đen K95',
      u: 'm3',
    },
    {
      ln: L(/Vận chuyển đất/i),
      v: Math.max(0, (g.dao || 0) - dap),
      txt: `Đào − đắp = ${fx(g.dao)} − ${fx(dap)}`,
      label: 'Vận chuyển đất tập kết',
      u: 'm3',
    },
    {
      ln: L(/^Bê tông hố ga/i),
      v: g.bt || 0,
      txt: 'Đáy + thành + tấm đan − lỗ cống (sheet 12.4)',
      label: 'Bê tông hố ga M250# (gồm tấm đan)',
      u: 'm3',
    },
    {
      ln: L(/^Ván khuôn hố ga/i),
      v: g.vk || 0,
      txt: 'Ván khuôn đáy + thành + tấm đan − lỗ cống (sheet 12.4)',
      label: 'Ván khuôn hố ga',
      u: 'm2',
    },
    {
      ln: L(/^Cốt thép hố ga/i),
      v: finalSteel,
      txt:
        customSteelKg !== undefined && customSteelKg !== null
          ? `Nhập theo bảng thép chi tiết: ${fx(customSteelKg)} kg`
          : `Ước tính = BT ${fx(g.bt)} m³ × ${fx(ratio, 1)} kg/m³ (hệ số theo BOQ hợp đồng)`,
      label: 'Cốt thép hố ga',
      u: 'kg',
    },
    {
      ln: L(/nắp ga/i),
      v: 1,
      txt: '1 nắp ga gang / hố ga',
      label: 'Nắp ga gang',
      u: 'cái',
    },
  ];
}

export function aggregate(p: Project, week: string): AggregateResult {
  const [a, b] = weekRange(week);
  const wk: Record<string, number> = {};
  const days: Record<string, number[]> = {};
  const cum: Record<string, number> = {};
  const inWeek: Project['entries'] = [];

  (p.entries || []).forEach((e) => {
    const inW = e.date >= a && e.date <= b;
    const upto = e.date <= b;
    if (inW) inWeek.push(e);
    Object.keys(e.q).forEach((k) => {
      const v = Number(e.q[k]) || 0;
      if (inW) {
        wk[k] = (wk[k] || 0) + v;
        const idx = dayIndex(e.date, week);
        if (idx >= 0 && idx <= 6) {
          if (!days[k]) days[k] = [0, 0, 0, 0, 0, 0, 0];
          days[k][idx] += v;
        }
      }
      if (upto) cum[k] = (cum[k] || 0) + v;
    });
  });

  return { wk, days, cum, inWeek, a, b };
}

export function buildBoqCsvString(proj: Project, week: string): string {
  const cat = getCat(proj);
  const ag = aggregate(proj, week);
  const rows: (string | number)[][] = [
    [
      'Du an',
      'Tuan',
      'STT',
      'Nhom',
      'Dau muc BOQ',
      'DV',
      'KL hop dong',
      'KL phat sinh',
      'KL sau dieu chinh',
      'Don gia (VND)',
      'Gia tri phat sinh (VND)',
      'Da thuc hien (ho so)',
      'T2',
      'T3',
      'T4',
      'T5',
      'T6',
      'T7',
      'CN',
      'KL tuần',
      'Lũy kế kỳ này',
      'Tổng lũy kế',
      '% Sau ĐC',
    ],
  ];
  cat.boq.forEach((l) => {
    const base = (l.prev || 0) + (l.cur || 0);
    const periodCum = ag.cum[l.r] || 0;
    const cum = base + periodCum;
    const d = ag.days[l.r] || [0, 0, 0, 0, 0, 0, 0];
    const vq = Number(l.varQty) || 0;
    const adjHd = Math.max(0, (l.hd || 0) + vq);
    const varAmt = getBoqItemVariationAmount(l);
    rows.push([
      proj.name,
      week,
      l.stt,
      [l.s1, l.s2, l.s3].filter(Boolean).join(' > '),
      l.name,
      l.unit,
      l.hd,
      vq,
      adjHd,
      Number(l.unitPrice) || 0,
      varAmt,
      base.toFixed(2),
      ...d.map((v) => v.toFixed(2)),
      (ag.wk[l.r] || 0).toFixed(2),
      periodCum.toFixed(2),
      cum.toFixed(2),
      (adjHd > 0 ? (cum / adjHd) * 100 : 0).toFixed(1),
    ]);
  });
  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  return csv;
}

export function buildBoqCsvBlob(proj: Project, week: string): Blob {
  const csv = buildBoqCsvString(proj, week);
  return new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
}

export function exportBoqCsv(proj: Project, week: string) {
  const url = URL.createObjectURL(buildBoqCsvBlob(proj, week));
  const a = document.createElement('a');
  a.href = url;
  a.download = `BOQ_${proj.id}_${week}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function compressImage(
  file: File,
  maxSide = 1280,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const sc = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * sc);
        const h = Math.round(img.height * sc);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (ctx) ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = String(fr.result || '');
    };
    fr.readAsDataURL(file);
  });
}
