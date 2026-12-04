import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Check, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type {
  BoqItem,
  ComputedBoqRow,
  CongCalcOverride,
  CongSegment,
  DailyEntry,
  DailyEntryKind,
  HogaItem,
  Project,
} from '../../types';
import {
  congRows,
  DOT_COG,
  fmtNum,
  gaRows,
  getCat,
} from '../../utils/calculations';
import {
  buildCongRowsFromParams,
  calcRoadPackageRows,
  calcSewerGaRows,
  calcSewerPipeRows,
  calcSidewalkPackageRows,
  type CongDiameter,
  getAvailableCongDiameters,
  getDefaultCongOverrideByD,
  getRoadPackageOptions,
  getSewerPipeOptions,
  getSidewalkPackageOptions,
} from '../../utils/dailyConversions';

interface DailyWorkEntryBuilderProps {
  project: Project;
  date: string;
  initialBoqRowR?: number | null;
  onAddEntry: (entry: Omit<DailyEntry, 'id'>) => void;
  onToast: (msg: string) => void;
}

const WORK_GROUPS: { id: DailyEntryKind; label: string }[] = [
  { id: 'cong', label: 'Lắp đặt cống thoát nước' },
  { id: 'hoga', label: 'Hố ga thoát nước mưa' },
  { id: 'thoat_nuoc_thai', label: 'Thoát nước thải' },
  { id: 'duong', label: 'Kết cấu đường giao thông' },
  { id: 'via_he', label: 'Vỉa hè & Bó vỉa' },
  { id: 'khac', label: 'Đầu mục BOQ khác' },
];

export const DailyWorkEntryBuilder: React.FC<DailyWorkEntryBuilderProps> = ({
  project,
  date,
  initialBoqRowR,
  onAddEntry,
  onToast,
}) => {
  const cat = useMemo(() => getCat(project), [project]);
  const [group, setGroup] = useState<DailyEntryKind>('cong');

  // ===== 1. LẮP ĐẶT CỐNG =====
  const availableDs = useMemo(() => getAvailableCongDiameters(project), [project]);
  const [congD, setCongD] = useState<CongDiameter>(() => availableDs[0] ?? 400);
  const [congSegId, setCongSegId] = useState<string>('custom'); // 'custom' or index in cat.cong
  const [congTuyen, setCongTuyen] = useState('Tuyến chính công trường');
  const [congTu, setCongTu] = useState('Hố ga đầu');
  const [congDen, setCongDen] = useState('Hố ga cuối');
  const [congInputMode, setCongInputMode] = useState<'segments' | 'meters'>('segments');
  const [congSegmentsCount, setCongSegmentsCount] = useState<string>('4');
  const [congPieceLen, setCongPieceLen] = useState<string>(String(DOT_COG));
  const [congOverride, setCongOverride] = useState<CongCalcOverride>(() =>
    getDefaultCongOverrideByD(400, 10, 0)
  );
  const [showCongElev, setShowCongElev] = useState(false);
  const [congNote, setCongNote] = useState('');

  // Reset available diameter when project changes
  useEffect(() => {
    if (!availableDs.includes(congD)) {
      setCongD(availableDs[0] ?? 400);
    }
  }, [availableDs, congD]);

  const matchingCatalogSegs = useMemo(
    () =>
      cat.cong
        .map((seg, idx) => ({ seg, idx }))
        .filter((x) => x.seg.D === congD),
    [cat.cong, congD]
  );

  // Sync default dimensions when user picks D or catalog segment
  const handleSelectCatalogCongSeg = (val: string) => {
    setCongSegId(val);
    if (val === 'custom') {
      const len =
        congInputMode === 'segments'
          ? (Number(congSegmentsCount) || 0) * (Number(congPieceLen) || DOT_COG)
          : congOverride.lt;
      setCongOverride(getDefaultCongOverrideByD(congD, len || 10, 0));
      return;
    }
    const found: CongSegment | undefined = cat.cong[Number(val)];
    if (found) {
      setCongTuyen(found.tuyen);
      setCongTu(found.tu);
      setCongDen(found.den);
      const net = Math.max(0, (found.lt || 0) - (found.tru || 0));
      setCongSegmentsCount(String(Number((net / DOT_COG).toFixed(2))));
      setCongInputMode('meters');
      setCongOverride({
        lt: found.lt ?? 0,
        tru: found.tru ?? 0,
        zg1: found.zg1 ?? 2.0,
        zg2: found.zg2 ?? 2.0,
        zd1: found.zd1 ?? 0.7,
        zd2: found.zd2 ?? 0.65,
        zn1: found.zn1 ?? 2.0,
        zn2: found.zn2 ?? 2.0,
      });
    }
  };

  const handleChangeCongDiameter = (d: CongDiameter) => {
    setCongD(d);
    setCongSegId('custom');
    const len =
      congInputMode === 'segments'
        ? (Number(congSegmentsCount) || 0) * (Number(congPieceLen) || DOT_COG)
        : congOverride.lt;
    setCongOverride(getDefaultCongOverrideByD(d, len || 10, congInputMode === 'segments' ? 0 : congOverride.tru));
  };

  // Recompute lt whenever segments mode changes
  useEffect(() => {
    if (congInputMode === 'segments') {
      const n = Math.max(0, Number(congSegmentsCount) || 0);
      const pLen = Math.max(0.5, Number(congPieceLen) || DOT_COG);
      const md = Number((n * pLen + (congOverride.tru || 0)).toFixed(3));
      setCongOverride((prev) => (prev.lt === md ? prev : { ...prev, lt: md }));
    }
  }, [congInputMode, congSegmentsCount, congPieceLen, congOverride.tru]);

  const rawCongRows: ComputedBoqRow[] = useMemo(() => {
    if (congSegId !== 'custom' && cat.cong[Number(congSegId)]) {
      return congRows(project, cat.cong[Number(congSegId)], congOverride);
    }
    return buildCongRowsFromParams(project, congD, congTuyen, congTu, congDen, congOverride);
  }, [project, congSegId, cat.cong, congOverride, congD, congTuyen, congTu, congDen]);

  // ===== 2. HỐ GA THOÁT NƯỚC MƯA =====
  const [gaDiameterFilter, setGaDiameterFilter] = useState<string>('all');
  const [gaIdx, setGaIdx] = useState<string>('0');
  const [gaCustomName, setGaCustomName] = useState('Hố ga G01');
  const [gaCustomTuyen, setGaCustomTuyen] = useState('Tuyến đường nội khu');
  const [gaCustomCount, setGaCustomCount] = useState('1');
  const [gaCustomSteelKg, setGaCustomSteelKg] = useState('');
  const [gaStages, setGaStages] = useState({
    earth: true,
    bedding: true,
    body: true,
    backfill: true,
    cover: true,
  });
  const [gaNote, setGaNote] = useState('');

  const filteredGas = useMemo(
    () =>
      cat.hoga
        .map((ga, idx) => ({ ga, idx }))
        .filter((x) => gaDiameterFilter === 'all' || x.ga.grp === gaDiameterFilter),
    [cat.hoga, gaDiameterFilter]
  );

  const selectedCatalogGa: HogaItem | undefined =
    gaIdx !== 'custom' ? cat.hoga[Number(gaIdx)] ?? cat.hoga[0] : undefined;

  const rawGaRows: ComputedBoqRow[] = useMemo(() => {
    if (!selectedCatalogGa) return [];
    const parsedSteel = gaCustomSteelKg.trim() === '' ? null : Number(gaCustomSteelKg);
    const base = gaRows(
      project,
      selectedCatalogGa,
      parsedSteel !== null && Number.isFinite(parsedSteel) ? parsedSteel : null
    );
    const count = Math.max(1, Number(gaCustomCount) || 1);
    return base
      .filter((r) => {
        if (!gaStages.earth && /đào|vận chuyển/i.test(r.label)) return false;
        if (!gaStages.bedding && /đá dăm|bê tông lót/i.test(r.label)) return false;
        if (!gaStages.body && /bê tông hố ga|ván khuôn|cốt thép/i.test(r.label)) return false;
        if (!gaStages.backfill && /đắp cát/i.test(r.label)) return false;
        if (!gaStages.cover && /nắp ga/i.test(r.label)) return false;
        return true;
      })
      .map((r) => ({
        ...r,
        v: r.v * count,
        txt: count > 1 ? `${count} ga × (${r.txt})` : r.txt,
      }));
  }, [project, selectedCatalogGa, gaCustomSteelKg, gaCustomCount, gaStages]);

  // ===== 3. THOÁT NƯỚC THẢI =====
  const [sewerSubMode, setSewerSubMode] = useState<'pipe' | 'ga'>('pipe');
  const sewerPipeOptions = useMemo(() => getSewerPipeOptions(project), [project]);
  const [sewerPipeR, setSewerPipeR] = useState<string>(() =>
    sewerPipeOptions[0] ? String(sewerPipeOptions[0].r) : ''
  );
  const [sewerTuyen, setSewerTuyen] = useState('Tuyến thoát nước thải');
  const [sewerTu, setSewerTu] = useState('Ga T01');
  const [sewerDen, setSewerDen] = useState('Ga T02');
  const [sewerLenMode, setSewerLenMode] = useState<'pieces' | 'meters'>('pieces');
  const [sewerPieces, setSewerPieces] = useState('5');
  const [sewerPieceLen, setSewerPieceLen] = useState('6');
  const [sewerMeters, setSewerMeters] = useState('30');
  const [sewerTrenchW, setSewerTrenchW] = useState('0.8');
  const [sewerDepthH, setSewerDepthH] = useState('1.4');
  // Sewer ga state
  const [sewerGaCount, setSewerGaCount] = useState('1');
  const [sewerGaA, setSewerGaA] = useState('0.8');
  const [sewerGaB, setSewerGaB] = useState('0.8');
  const [sewerGaH, setSewerGaH] = useState('1.6');
  const [sewerGaStages, setSewerGaStages] = useState({
    earth: true,
    bedding: true,
    body: true,
    backfill: true,
    cover: true,
  });
  const [sewerNote, setSewerNote] = useState('');

  useEffect(() => {
    if (sewerPipeOptions.length > 0 && !sewerPipeOptions.some((p) => String(p.r) === sewerPipeR)) {
      setSewerPipeR(String(sewerPipeOptions[0].r));
    }
  }, [sewerPipeOptions, sewerPipeR]);

  const effectiveSewerMeters =
    sewerLenMode === 'pieces'
      ? Math.max(0, Number(sewerPieces) || 0) * Math.max(0.5, Number(sewerPieceLen) || 6)
      : Math.max(0, Number(sewerMeters) || 0);

  const selectedSewerPipe = useMemo(
    () => sewerPipeOptions.find((x) => String(x.r) === sewerPipeR) ?? sewerPipeOptions[0] ?? null,
    [sewerPipeOptions, sewerPipeR]
  );

  const rawSewerRows = useMemo(() => {
    if (sewerSubMode === 'pipe') {
      return calcSewerPipeRows(
        project,
        selectedSewerPipe,
        effectiveSewerMeters,
        Number(sewerTrenchW) || 0.8,
        Number(sewerDepthH) || 1.4
      );
    }
    return calcSewerGaRows(
      project,
      Number(sewerGaCount) || 1,
      Number(sewerGaA) || 0.8,
      Number(sewerGaB) || 0.8,
      Number(sewerGaH) || 1.6,
      sewerGaStages
    );
  }, [
    project,
    sewerSubMode,
    selectedSewerPipe,
    effectiveSewerMeters,
    sewerTrenchW,
    sewerDepthH,
    sewerGaCount,
    sewerGaA,
    sewerGaB,
    sewerGaH,
    sewerGaStages,
  ]);

  // ===== 4. ĐƯỜNG GIAO THÔNG =====
  const roadPackages = useMemo(() => getRoadPackageOptions(project), [project]);
  const [roadPkgKey, setRoadPkgKey] = useState<string>(() => roadPackages[0]?.key || '');
  const [roadTuyen, setRoadTuyen] = useState('Đường nội khu A1');
  const [roadLyTrinh, setRoadLyTrinh] = useState('Km0+000 → Km0+050');
  const [roadLength, setRoadLength] = useState('50');
  const [roadWidth, setRoadWidth] = useState('7.5');
  const [roadSandThick, setRoadSandThick] = useState('0.5');
  const [roadSelectedRs, setRoadSelectedRs] = useState<number[]>([]);
  const [roadNote, setRoadNote] = useState('');

  useEffect(() => {
    if (roadPackages.length > 0 && !roadPackages.some((p) => p.key === roadPkgKey)) {
      setRoadPkgKey(roadPackages[0].key);
    }
  }, [roadPackages, roadPkgKey]);

  const activeRoadPkg = useMemo(
    () => roadPackages.find((p) => p.key === roadPkgKey) ?? roadPackages[0] ?? null,
    [roadPackages, roadPkgKey]
  );

  useEffect(() => {
    if (activeRoadPkg) {
      setRoadSelectedRs(activeRoadPkg.items.map((i) => i.r));
    }
  }, [activeRoadPkg]);

  const rawRoadRows = useMemo(
    () =>
      calcRoadPackageRows(
        activeRoadPkg,
        roadSelectedRs,
        Number(roadLength) || 0,
        Number(roadWidth) || 0,
        Number(roadSandThick) || 0.5
      ),
    [activeRoadPkg, roadSelectedRs, roadLength, roadWidth, roadSandThick]
  );

  // ===== 5. VỈA HÈ & BÓ VỈA =====
  const sidewalkPackages = useMemo(() => getSidewalkPackageOptions(project), [project]);
  const [sidewalkPkgKey, setSidewalkPkgKey] = useState<string>(() => sidewalkPackages[0]?.key || '');
  const [swLocation, setSwLocation] = useState('Vỉa hè đường A15, cọc C10 → C15');
  const [swLength, setSwLength] = useState('40');
  const [swWidth, setSwWidth] = useState('3.0');
  const [swNote, setSwNote] = useState('');

  useEffect(() => {
    if (sidewalkPackages.length > 0 && !sidewalkPackages.some((p) => p.key === sidewalkPkgKey)) {
      setSidewalkPkgKey(sidewalkPackages[0].key);
    }
  }, [sidewalkPackages, sidewalkPkgKey]);

  const activeSidewalkPkg = useMemo(
    () => sidewalkPackages.find((p) => p.key === sidewalkPkgKey) ?? sidewalkPackages[0] ?? null,
    [sidewalkPackages, sidewalkPkgKey]
  );

  const rawSidewalkRows = useMemo(
    () =>
      calcSidewalkPackageRows(
        activeSidewalkPkg,
        Number(swLength) || 0,
        Number(swWidth) || 0
      ),
    [activeSidewalkPkg, swLength, swWidth]
  );

  // ===== 6. ĐẦU MỤC BOQ KHÁC =====
  const [khacSearch, setKhacSearch] = useState('');
  const [khacLineR, setKhacLineR] = useState<string>('');
  const [kN, setKN] = useState('');
  const [kL, setKL] = useState('');
  const [kW, setKW] = useState('');
  const [kH, setKH] = useState('');
  const [kF, setKF] = useState('');
  const [kQ, setKQ] = useState('');
  const [kNote, setKNote] = useState('');

  useEffect(() => {
    if (initialBoqRowR != null) {
      setGroup('khac');
      setKhacSearch('');
      setKhacLineR(String(initialBoqRowR));
    }
  }, [initialBoqRowR]);

  const filteredBoqGroups = useMemo(() => {
    const q = khacSearch.trim().toLowerCase();
    const groups: Record<string, BoqItem[]> = {};
    cat.boq.forEach((l) => {
      if (q) {
        const hay = `${l.stt} ${l.name} ${l.s1 ?? ''} ${l.s2 ?? ''} ${l.s3 ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return;
      }
      const key = [l.s1, l.s2].filter(Boolean).join(' › ') || 'Đầu mục BOQ';
      if (!groups[key]) groups[key] = [];
      groups[key].push(l);
    });
    return groups;
  }, [cat.boq, khacSearch]);

  const flatBoq = useMemo(() => Object.values(filteredBoqGroups).flat(), [filteredBoqGroups]);
  const khacLine = useMemo(
    () => cat.boq.find((l) => String(l.r) === khacLineR) ?? flatBoq[0] ?? null,
    [cat.boq, khacLineR, flatBoq]
  );

  useEffect(() => {
    if (flatBoq.length > 0 && !flatBoq.some((l) => String(l.r) === khacLineR)) {
      setKhacLineR(String(flatBoq[0].r));
    }
  }, [flatBoq, khacLineR]);

  const khacCalculatedQ = useMemo(() => {
    if (kQ.trim() !== '') {
      const direct = Number(kQ);
      return Number.isFinite(direct) ? direct : 0;
    }
    const parts = [kN, kL, kW, kH, kF]
      .filter((x) => x.trim() !== '')
      .map((x) => Number(x))
      .filter((x) => Number.isFinite(x));
    return parts.length > 0 ? parts.reduce((acc, v) => acc * v, 1) : 0;
  }, [kN, kL, kW, kH, kF, kQ]);

  // Manual row override values (index -> edited string) when user adjusts auto-converted rows
  const [rowOverrides, setRowOverrides] = useState<Record<number, string>>({});
  // Collapse the detailed converted BOQ table behind a "Quy đổi" button by default for compact field entry
  const [showConversionTable, setShowConversionTable] = useState(false);

  // Clear overrides whenever underlying formula inputs change
  const activePreviewRows: ComputedBoqRow[] = useMemo(() => {
    if (group === 'cong') return rawCongRows;
    if (group === 'hoga') return rawGaRows;
    if (group === 'thoat_nuoc_thai') return rawSewerRows;
    if (group === 'duong') return rawRoadRows;
    if (group === 'via_he') return rawSidewalkRows;
    return [];
  }, [group, rawCongRows, rawGaRows, rawSewerRows, rawRoadRows, rawSidewalkRows]);

  useEffect(() => {
    setRowOverrides({});
  }, [group, activePreviewRows]);

  const finalPreviewRows = useMemo(
    () =>
      activePreviewRows.map((row, idx) => {
        const custom = rowOverrides[idx];
        if (custom !== undefined && custom.trim() !== '' && Number.isFinite(Number(custom))) {
          return { ...row, v: Number(custom) };
        }
        return row;
      }),
    [activePreviewRows, rowOverrides]
  );

  const commitRows = (
    kind: DailyEntryKind,
    title: string,
    rows: ComputedBoqRow[],
    note?: string
  ) => {
    const q: Record<string, number> = {};
    let missing = 0;
    rows.forEach((r) => {
      if (r.info || r.v <= 0) return;
      if (r.ln) {
        q[String(r.ln.r)] = (q[String(r.ln.r)] || 0) + (Number(r.v) || 0);
      } else {
        missing++;
      }
    });
    if (Object.keys(q).length === 0) {
      onToast('Chưa có khối lượng hợp lệ khớp với BOQ để ghi nhận.');
      return;
    }
    onAddEntry({ date, kind, title, q, note });
    if (missing > 0) {
      onToast(`Đã ghi nhận vào báo cáo ngày (bỏ qua ${missing} dòng chưa có trong BOQ).`);
    }
  };

  const handleSaveGroup = () => {
    if (group === 'cong') {
      const pipeLen = Math.max(0, (congOverride.lt || 0) - (congOverride.tru || 0));
      const dotText =
        congInputMode === 'segments'
          ? `${congSegmentsCount} đoạn (${fmtNum(pipeLen)} md)`
          : `${fmtNum(pipeLen)} md`;
      const noteText = congNote.trim();
      commitRows(
        'cong',
        `Cống BTCT D${congD}: ${congTuyen} (${congTu} → ${congDen}), ${dotText}${
          noteText ? ` — ${noteText}` : ''
        }`,
        finalPreviewRows,
        noteText || undefined
      );
      setCongNote('');
      return;
    }

    if (group === 'hoga') {
      if (!selectedCatalogGa) {
        onToast('Dự án chưa có danh mục hố ga thoát nước mưa.');
        return;
      }
      const cnt = Math.max(1, Number(gaCustomCount) || 1);
      const nTxt = gaNote.trim();
      commitRows(
        'hoga',
        `Hố ga ${selectedCatalogGa.grp}: ${selectedCatalogGa.ten} (${cnt} ga, ${selectedCatalogGa.tuyen})${
          nTxt ? ` — ${nTxt}` : ''
        }`,
        finalPreviewRows,
        nTxt || undefined
      );
      setGaNote('');
      return;
    }

    if (group === 'thoat_nuoc_thai') {
      const nTxt = sewerNote.trim();
      if (sewerSubMode === 'pipe') {
        commitRows(
          'thoat_nuoc_thai',
          `Thoát nước thải: ${selectedSewerPipe?.name || 'Ống uPVC'} · ${sewerTuyen} (${sewerTu} → ${sewerDen}), ${fmtNum(effectiveSewerMeters)} md${
            nTxt ? ` — ${nTxt}` : ''
          }`,
          finalPreviewRows,
          nTxt || undefined
        );
      } else {
        commitRows(
          'thoat_nuoc_thai',
          `Hố ga thoát nước thải: ${sewerGaCount} ga (${sewerGaA}×${sewerGaB}×${sewerGaH}m) · ${sewerTuyen}${
            nTxt ? ` — ${nTxt}` : ''
          }`,
          finalPreviewRows,
          nTxt || undefined
        );
      }
      setSewerNote('');
      return;
    }

    if (group === 'duong') {
      const nTxt = roadNote.trim();
      commitRows(
        'duong',
        `${activeRoadPkg?.label || 'Đường giao thông'}: ${roadTuyen} (${roadLyTrinh}), ${roadLength}×${roadWidth}m${
          nTxt ? ` — ${nTxt}` : ''
        }`,
        finalPreviewRows,
        nTxt || undefined
      );
      setRoadNote('');
      return;
    }

    if (group === 'via_he') {
      const nTxt = swNote.trim();
      const dimTxt = activeSidewalkPkg?.isLinear
        ? `${swLength} md`
        : `${swLength}×${swWidth}m`;
      commitRows(
        'via_he',
        `${activeSidewalkPkg?.label || 'Vỉa hè / Bó vỉa'}: ${swLocation} (${dimTxt})${
          nTxt ? ` — ${nTxt}` : ''
        }`,
        finalPreviewRows,
        nTxt || undefined
      );
      setSwNote('');
      return;
    }

    if (group === 'khac') {
      if (!khacLine || !khacCalculatedQ) {
        onToast('Vui lòng chọn đầu mục BOQ và nhập khối lượng > 0.');
        return;
      }
      const nTxt = kNote.trim();
      commitRows(
        'khac',
        `${khacLine.name}${nTxt ? ` — ${nTxt}` : ''}`,
        [
          {
            ln: khacLine,
            v: khacCalculatedQ,
            label: khacLine.name,
            u: khacLine.unit,
            txt: '',
          },
        ],
        nTxt || undefined
      );
      setKN('');
      setKL('');
      setKW('');
      setKH('');
      setKF('');
      setKQ('');
      setKNote('');
    }
  };

  const renderEditableConversionTable = (rows: ComputedBoqRow[]) => {
    const matchedCount = rows.filter((r) => !r.info && Boolean(r.ln) && r.v > 0).length;
    const totalCount = rows.length;
    const hasUnmatched = rows.some((r) => !r.info && !r.ln && r.v > 0);

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#cfe0d5] bg-[#f4faf6] px-3 py-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#17211b]">
            <span className="font-semibold text-[#255d28]">
              {totalCount === 0
                ? 'Chưa có thông số quy đổi BOQ'
                : `Tự động quy đổi: ${matchedCount}/${totalCount} đầu mục BOQ`}
            </span>
            {hasUnmatched && (
              <span className="text-[11px] font-semibold text-[#a62626]">
                (Có dòng chưa khớp BOQ)
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowConversionTable((prev) => !prev)}
            aria-expanded={showConversionTable}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold sm:min-h-0 sm:rounded-lg ${
              showConversionTable ? 'btn-3d-amber' : 'btn-3d-teal'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>
              {showConversionTable
                ? 'Ẩn bảng quy đổi BOQ'
                : `Quy đổi (${totalCount} mục)`}
            </span>
            {showConversionTable ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {showConversionTable && (
          <>
            {/* Mobile Stacked Conversion Cards (no horizontal panning on field phones) */}
            <div className="space-y-2 md:hidden">
              {rows.length === 0 ? (
                <div className="rounded-xl border border-[#dfe7e2] bg-white p-3.5 text-center text-xs text-[#55665c]">
                  Chưa có đầu mục quy đổi. Vui lòng kiểm tra thông số nhập phía trên.
                </div>
              ) : (
                rows.map((r, i) => (
                  <div
                    key={`mob_${r.label}_${i}`}
                    className={`card-3d-sub rounded-xl p-3 ${
                      r.info ? '!bg-[#fff8e8]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#17211b]">{r.label}</div>
                        {r.txt && <div className="mt-0.5 text-[11px] text-[#55665c]">{r.txt}</div>}
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#55665c]">
                        {r.u}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#eef3f0] pt-2">
                      <div className="min-w-0 flex-1 text-[11px]">
                        {r.info ? (
                          <span className="italic text-[#55665c]">Tham khảo hiện trường</span>
                        ) : r.ln ? (
                          <span className="line-clamp-1 text-[#17211b]">
                            <span className="font-mono font-bold text-[#28572b]">STT {r.ln.stt}</span> ·{' '}
                            {r.ln.name}
                          </span>
                        ) : (
                          <span className="font-semibold text-[#a62626]">Chưa khớp BOQ</span>
                        )}
                      </div>

                      {r.info ? (
                        <span className="font-mono text-sm font-bold tabular-nums text-[#92400e]">
                          {fmtNum(r.v)} {r.u}
                        </span>
                      ) : (
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          value={
                            rowOverrides[i] !== undefined
                              ? rowOverrides[i]
                              : Number(r.v.toFixed(3))
                          }
                          onChange={(e) =>
                            setRowOverrides((prev) => ({ ...prev, [i]: e.target.value }))
                          }
                          className="min-h-[42px] w-28 shrink-0 rounded-lg border border-[#3b7a3e]/60 bg-white px-2.5 py-1.5 text-right font-mono text-base font-bold tabular-nums text-[#28572b] outline-none focus:border-[#3b7a3e]"
                        />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop High-Density Table */}
            <div className="hidden overflow-x-auto rounded-lg border border-[#dfe7e2] md:block">
              <table className="w-full border-collapse bg-white text-xs">
                <thead>
                  <tr className="border-b border-[#dfe7e2] bg-[#f0f5f2] text-left font-bold text-[#17211b]">
                    <th className="px-2.5 py-2">Đầu mục BOQ được quy đổi</th>
                    <th className="px-2.5 py-2">Diễn giải quy đổi tự động</th>
                    <th className="px-2.5 py-2 text-right">KL quy đổi</th>
                    <th className="px-2.5 py-2">ĐV</th>
                    <th className="px-2.5 py-2">Khớp dòng BOQ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-[#55665c]">
                        Chưa có đầu mục quy đổi. Vui lòng kiểm tra thông số nhập phía trên.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r, i) => (
                      <tr
                        key={`${r.label}_${i}`}
                        className={`border-b border-[#dfe7e2] last:border-b-0 ${
                          r.info ? 'bg-[#fff8e8]' : 'hover:bg-[#f9fbfa]'
                        }`}
                      >
                        <td className="px-2.5 py-2 font-semibold text-[#17211b]">{r.label}</td>
                        <td className="min-w-[200px] px-2.5 py-2 text-[#55665c]">{r.txt}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                          {r.info ? (
                            <span className="font-bold text-[#92400e]">{fmtNum(r.v)}</span>
                          ) : (
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              value={
                                rowOverrides[i] !== undefined
                                  ? rowOverrides[i]
                                  : Number(r.v.toFixed(3))
                              }
                              onChange={(e) =>
                                setRowOverrides((prev) => ({ ...prev, [i]: e.target.value }))
                              }
                              className="w-24 rounded border border-[#cfdcd3] bg-white px-2 py-1 text-right font-mono text-xs font-bold tabular-nums text-[#28572b] outline-none focus:border-[#3b7a3e]"
                            />
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-[#55665c]">{r.u}</td>
                        <td className="min-w-[180px] px-2.5 py-2 text-[11px]">
                          {r.info ? (
                            <span className="italic text-[#55665c]">Tham khảo hiện trường</span>
                          ) : r.ln ? (
                            <span className="text-[#17211b]">
                              <span className="font-mono font-bold text-[#28572b]">STT {r.ln.stt}</span> ·{' '}
                              {r.ln.name}
                            </span>
                          ) : (
                            <span className="font-semibold text-[#a62626]">
                              Chưa khớp đầu mục BOQ dự án
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Work group segmented tabs: 2-col thumb grid on phone, wrap bar on desktop */}
      <div>
        <div className="mb-1.5 text-xs font-semibold text-[#55665c]">
          Chọn nhóm công việc thi công trong ngày
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
          {WORK_GROUPS.map((wg) => {
            const active = group === wg.id;
            return (
              <button
                key={wg.id}
                type="button"
                onClick={() => setGroup(wg.id)}
                className={`min-h-[44px] cursor-pointer rounded-xl px-2.5 py-2 text-center text-xs font-bold transition sm:min-h-0 sm:whitespace-nowrap sm:px-3.5 ${
                  active ? 'btn-3d-green' : 'btn-3d-white'
                }`}
              >
                {wg.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* GROUP 1: LẮP ĐẶT CỐNG THOÁT NƯỚC MƯA */}
      {group === 'cong' && (
        <div className="card-3d-sub space-y-3 rounded-2xl p-3.5 sm:p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                1. Loại cống BTCT trong BOQ
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableDs.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleChangeCongDiameter(d)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold ${
                      congD === d ? 'btn-3d-amber' : 'btn-3d-white'
                    }`}
                  >
                    D{d}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-8">
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                2. Chọn nhanh đoạn cống từ hồ sơ D{congD} (hoặc tự nhập lý trình bên dưới)
              </label>
              <select
                value={congSegId}
                onChange={(e) => handleSelectCatalogCongSeg(e.target.value)}
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
              >
                <option value="custom">
                  — Tự nhập tuyến & lý trình từ hố ga → hố ga (cống D{congD}) —
                </option>
                {matchingCatalogSegs.map(({ seg, idx }) => (
                  <option key={idx} value={String(idx)}>
                    {seg.tuyen} · {seg.tu} → {seg.den} (tim-tim {fmtNum(seg.lt)}m, trừ ga{' '}
                    {fmtNum(seg.tru)}m){seg.kyNay ? ' ✔ hồ sơ' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lý trình: Tuyến, Từ hố ga, Đến hố ga */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Tên tuyến / đường
              </label>
              <input
                type="text"
                value={congTuyen}
                onChange={(e) => setCongTuyen(e.target.value)}
                placeholder="VD: T11.7 - Đường A11"
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Lý trình: Từ hố ga
              </label>
              <input
                type="text"
                value={congTu}
                onChange={(e) => setCongTu(e.target.value)}
                placeholder="VD: G560"
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#3b7a3e]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Lý trình: Đến hố ga
              </label>
              <input
                type="text"
                value={congDen}
                onChange={(e) => setCongDen(e.target.value)}
                placeholder="VD: G561"
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#3b7a3e]"
              />
            </div>
          </div>

          {/* Số đoạn hoặc md */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Cách nhập khối lượng lắp đặt
              </label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setCongInputMode('segments')}
                  className={`flex-1 cursor-pointer rounded-lg px-2.5 py-2 text-xs font-bold ${
                    congInputMode === 'segments' ? 'btn-3d-green' : 'btn-3d-white'
                  }`}
                >
                  Theo số đoạn (đốt)
                </button>
                <button
                  type="button"
                  onClick={() => setCongInputMode('meters')}
                  className={`flex-1 cursor-pointer rounded-lg px-2.5 py-2 text-xs font-bold ${
                    congInputMode === 'meters' ? 'btn-3d-green' : 'btn-3d-white'
                  }`}
                >
                  Theo mét dài (md)
                </button>
              </div>
            </div>

            {congInputMode === 'segments' ? (
              <>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                    Số đoạn / đốt cống
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={congSegmentsCount}
                    onChange={(e) => setCongSegmentsCount(e.target.value)}
                    className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-3 py-2 text-right font-mono text-sm font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Dài 1 đốt (m)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={congPieceLen}
                    onChange={(e) => setCongPieceLen(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-right font-mono text-sm tabular-nums outline-none focus:border-[#3b7a3e]"
                  />
                </div>
              </>
            ) : (
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                  Chiều dài tim hố ga → hố ga (md)
                </label>
                <input
                  type="number"
                  step="any"
                  value={congOverride.lt}
                  onChange={(e) =>
                    setCongOverride({ ...congOverride, lt: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-3 py-2 text-right font-mono text-sm font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Trừ ga chiếm chỗ (m)
              </label>
              <input
                type="number"
                step="any"
                value={congOverride.tru}
                onChange={(e) =>
                  setCongOverride({ ...congOverride, tru: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-right font-mono text-sm tabular-nums outline-none focus:border-[#3b7a3e]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Chiều dài ống đặt
              </label>
              <div className="flex h-[38px] items-center justify-end rounded-lg border border-[#dfe7e2] bg-white px-3 font-mono text-sm font-bold tabular-nums text-[#28572b]">
                {fmtNum(Math.max(0, (congOverride.lt || 0) - (congOverride.tru || 0)))} m
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Ghi chú thi công đoạn cống (tùy chọn)
              </label>
              <input
                type="text"
                value={congNote}
                onChange={(e) => setCongNote(e.target.value)}
                placeholder="VD: Đã lắp đặt cống, đổ BT mối nối & lấp cát K95"
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
              />
            </div>

            <div className="flex items-end justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowCongElev((v) => !v)}
                className="btn-3d-teal inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold"
              >
                {showCongElev ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                <span>Cao độ đào/đắp thực tế (m)</span>
              </button>

              {congSegId !== 'custom' && cat.cong[Number(congSegId)] && (
                <button
                  type="button"
                  onClick={() => handleSelectCatalogCongSeg(congSegId)}
                  className="btn-3d-cream inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Khôi phục hồ sơ</span>
                </button>
              )}
            </div>
          </div>

          {showCongElev && (
            <div className="grid grid-cols-2 gap-2.5 border-t border-dashed border-[#cfdcd3] pt-3 sm:grid-cols-6">
              {[
                { key: 'zg1' as const, label: 'Mặt ga đầu' },
                { key: 'zg2' as const, label: 'Mặt ga cuối' },
                { key: 'zd1' as const, label: 'Đáy cống đầu' },
                { key: 'zd2' as const, label: 'Đáy cống cuối' },
                { key: 'zn1' as const, label: 'Tự nhiên đầu' },
                { key: 'zn2' as const, label: 'Tự nhiên cuối' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="mb-1 block text-[11px] font-medium text-[#55665c]">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={congOverride[f.key]}
                    onChange={(e) =>
                      setCongOverride({
                        ...congOverride,
                        [f.key]: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2 py-1.5 text-right font-mono text-xs tabular-nums"
                  />
                </div>
              ))}
            </div>
          )}

          {renderEditableConversionTable(finalPreviewRows)}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveGroup}
              className="btn-3d-green inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold sm:min-h-0 sm:w-auto sm:py-2"
            >
              <Check className="h-4 w-4" />
              <span>Ghi nhận khối lượng lắp đặt cống</span>
            </button>
          </div>
        </div>
      )}

      {/* GROUP 2: HỐ GA THOÁT NƯỚC MƯA */}
      {group === 'hoga' && (
        <div className="card-3d-sub space-y-3 rounded-2xl p-3.5 sm:p-4">
          {cat.hoga.length === 0 ? (
            <p className="text-sm text-[#55665c]">
              Dự án này chưa có danh mục hố ga thoát nước mưa. Vui lòng chọn nhóm{' '}
              <strong>Đầu mục BOQ khác</strong> để nhập.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Lọc theo loại ga
                  </label>
                  <select
                    value={gaDiameterFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGaDiameterFilter(val);
                      const first = cat.hoga.findIndex((g) => val === 'all' || g.grp === val);
                      if (first >= 0) setGaIdx(String(first));
                    }}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                  >
                    <option value="all">Tất cả loại ga</option>
                    {[...new Set(cat.hoga.map((g) => g.grp))].map((grp) => (
                      <option key={grp} value={grp}>
                        Hố ga {grp}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-6">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Chọn vị trí hố ga
                  </label>
                  <select
                    value={gaIdx}
                    onChange={(e) => setGaIdx(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                  >
                    {filteredGas.map(({ ga, idx }) => (
                      <option key={idx} value={String(idx)}>
                        {ga.grp} · {ga.tuyen} · {ga.ten} ({ga.loai}, H={fmtNum(ga.H)}m)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                    Số lượng ga thi công
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={gaCustomCount}
                    onChange={(e) => setGaCustomCount(e.target.value)}
                    className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-3 py-2 text-right font-mono text-sm font-bold tabular-nums outline-none focus:border-[#3b7a3e]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <div className="mb-1 text-xs font-semibold text-[#55665c]">
                    Các phần công việc hoàn thành trong ngày (tự quy đổi BOQ)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { k: 'earth' as const, label: 'Đào móng & VC đất' },
                      { k: 'bedding' as const, label: 'Đá dăm & BT lót' },
                      { k: 'body' as const, label: 'Thân ga (BT, VK, Thép)' },
                      { k: 'backfill' as const, label: 'Đắp cát hoàn trả' },
                      { k: 'cover' as const, label: 'Lắp nắp ga gang' },
                    ].map((st) => (
                      <label
                        key={st.k}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17211b]"
                      >
                        <input
                          type="checkbox"
                          checked={gaStages[st.k]}
                          onChange={(e) =>
                            setGaStages((prev) => ({ ...prev, [st.k]: e.target.checked }))
                          }
                        />
                        <span>{st.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Cốt thép thực (kg)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="Tự ước tính"
                    value={gaCustomSteelKg}
                    onChange={(e) => setGaCustomSteelKg(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-right font-mono text-sm tabular-nums outline-none focus:border-[#3b7a3e]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Ghi chú hố ga
                  </label>
                  <input
                    type="text"
                    value={gaNote}
                    onChange={(e) => setGaNote(e.target.value)}
                    placeholder="VD: Đổ BT cổ ga..."
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                  />
                </div>
              </div>

              {renderEditableConversionTable(finalPreviewRows)}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveGroup}
                  className="btn-3d-green inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold sm:min-h-0 sm:w-auto sm:py-2"
                >
                  <Check className="h-4 w-4" />
                  <span>Ghi nhận khối lượng hố ga</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* GROUP 3: HỆ THỐNG THOÁT NƯỚC THẢI */}
      {group === 'thoat_nuoc_thai' && (
        <div className="card-3d-sub space-y-3 rounded-2xl p-3.5 sm:p-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSewerSubMode('pipe')}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
                sewerSubMode === 'pipe' ? 'btn-3d-amber' : 'btn-3d-white'
              }`}
            >
              Tuyến ống uPVC D200 / D315
            </button>
            <button
              type="button"
              onClick={() => setSewerSubMode('ga')}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
                sewerSubMode === 'ga' ? 'btn-3d-amber' : 'btn-3d-white'
              }`}
            >
              Hố ga thoát nước thải
            </button>
          </div>

          {sewerSubMode === 'pipe' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Loại ống thoát nước thải trong BOQ
                </label>
                <select
                  value={sewerPipeR}
                  onChange={(e) => setSewerPipeR(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                >
                  {sewerPipeOptions.map((p) => (
                    <option key={p.r} value={String(p.r)}>
                      STT {p.stt} · {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Tuyến ống
                </label>
                <input
                  type="text"
                  value={sewerTuyen}
                  onChange={(e) => setSewerTuyen(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">Từ ga</label>
                <input
                  type="text"
                  value={sewerTu}
                  onChange={(e) => setSewerTu(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">Đến ga</label>
                <input
                  type="text"
                  value={sewerDen}
                  onChange={(e) => setSewerDen(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Nhập theo
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSewerLenMode('pieces')}
                    className={`flex-1 cursor-pointer rounded-lg px-2 py-2 text-xs font-bold ${
                      sewerLenMode === 'pieces' ? 'btn-3d-green' : 'btn-3d-white'
                    }`}
                  >
                    Số cây ống
                  </button>
                  <button
                    type="button"
                    onClick={() => setSewerLenMode('meters')}
                    className={`flex-1 cursor-pointer rounded-lg px-2 py-2 text-xs font-bold ${
                      sewerLenMode === 'meters' ? 'btn-3d-green' : 'btn-3d-white'
                    }`}
                  >
                    Mét dài (md)
                  </button>
                </div>
              </div>

              {sewerLenMode === 'pieces' ? (
                <>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                      Số cây ống
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={sewerPieces}
                      onChange={(e) => setSewerPieces(e.target.value)}
                      className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-2.5 py-2 text-right font-mono text-sm font-bold tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                      Dài 1 cây (m)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={sewerPieceLen}
                      onChange={(e) => setSewerPieceLen(e.target.value)}
                      className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-right font-mono text-sm tabular-nums"
                    />
                  </div>
                </>
              ) : (
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                    Chiều dài ống lắp đặt (md)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={sewerMeters}
                    onChange={(e) => setSewerMeters(e.target.value)}
                    className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-2.5 py-2 text-right font-mono text-sm font-bold tabular-nums"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Rộng đáy rãnh (m)
                </label>
                <input
                  type="number"
                  step="any"
                  value={sewerTrenchW}
                  onChange={(e) => setSewerTrenchW(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-right font-mono text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Sâu đào TB (m) · Tổng: {fmtNum(effectiveSewerMeters)} md
                </label>
                <input
                  type="number"
                  step="any"
                  value={sewerDepthH}
                  onChange={(e) => setSewerDepthH(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-right font-mono text-sm tabular-nums"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Tuyến / Khu vực
                  </label>
                  <input
                    type="text"
                    value={sewerTuyen}
                    onChange={(e) => setSewerTuyen(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                    Số lượng ga
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={sewerGaCount}
                    onChange={(e) => setSewerGaCount(e.target.value)}
                    className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-2.5 py-2 text-right font-mono text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Lòng ga A (m)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={sewerGaA}
                    onChange={(e) => setSewerGaA(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-right font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Lòng ga B (m)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={sewerGaB}
                    onChange={(e) => setSewerGaB(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-right font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Chiều sâu H (m)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={sewerGaH}
                    onChange={(e) => setSewerGaH(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-2 text-right font-mono text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { k: 'earth' as const, label: 'Đào móng & VC đất' },
                  { k: 'bedding' as const, label: 'Đá dăm & BT lót' },
                  { k: 'body' as const, label: 'Thân ga (BT, VK, Thép)' },
                  { k: 'backfill' as const, label: 'Đắp cát hoàn trả' },
                  { k: 'cover' as const, label: 'Nắp ga 780x780' },
                ].map((st) => (
                  <label
                    key={st.k}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17211b]"
                  >
                    <input
                      type="checkbox"
                      checked={sewerGaStages[st.k]}
                      onChange={(e) =>
                        setSewerGaStages((prev) => ({ ...prev, [st.k]: e.target.checked }))
                      }
                    />
                    <span>{st.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <input
            type="text"
            value={sewerNote}
            onChange={(e) => setSewerNote(e.target.value)}
            placeholder="Ghi chú thi công thoát nước thải (tùy chọn)..."
            className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
          />

          {renderEditableConversionTable(finalPreviewRows)}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveGroup}
              className="btn-3d-green inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold sm:min-h-0 sm:w-auto sm:py-2"
            >
              <Check className="h-4 w-4" />
              <span>Ghi nhận khối lượng thoát nước thải</span>
            </button>
          </div>
        </div>
      )}

      {/* GROUP 4: KẾT CẤU ĐƯỜNG GIAO THÔNG */}
      {group === 'duong' && (
        <div className="card-3d-sub space-y-3 rounded-2xl p-3.5 sm:p-4">
          {roadPackages.length === 0 ? (
            <p className="text-sm text-[#55665c]">
              Dự án chưa có gói kết cấu đường giao thông. Hãy dùng mục{' '}
              <strong>Đầu mục BOQ khác</strong>.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Gói kết cấu áo đường / nền đường
                  </label>
                  <select
                    value={roadPkgKey}
                    onChange={(e) => setRoadPkgKey(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                  >
                    {roadPackages.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Tên tuyến đường
                  </label>
                  <input
                    type="text"
                    value={roadTuyen}
                    onChange={(e) => setRoadTuyen(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Lý trình / Cọc
                  </label>
                  <input
                    type="text"
                    value={roadLyTrinh}
                    onChange={(e) => setRoadLyTrinh(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#3b7a3e]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                    Chiều dài thi công (m)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={roadLength}
                    onChange={(e) => setRoadLength(e.target.value)}
                    className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-3 py-2 text-right font-mono text-sm font-bold tabular-nums"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                    Bề rộng mặt đường (m)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={roadWidth}
                    onChange={(e) => setRoadWidth(e.target.value)}
                    className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-3 py-2 text-right font-mono text-sm font-bold tabular-nums"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Diện tích (L × B)
                  </label>
                  <div className="flex h-[38px] items-center justify-end rounded-lg border border-[#dfe7e2] bg-white px-3 font-mono text-sm font-bold tabular-nums text-[#28572b]">
                    {fmtNum((Number(roadLength) || 0) * (Number(roadWidth) || 0))} m²
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Chiều dày lớp cát K98 (m)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={roadSandThick}
                    onChange={(e) => setRoadSandThick(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-right font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              {activeRoadPkg && (
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-[#55665c]">
                    Chọn các lớp kết cấu thi công trong ngày
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeRoadPkg.items.map((it) => {
                      const checked = roadSelectedRs.includes(it.r);
                      return (
                        <label
                          key={it.r}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17211b]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setRoadSelectedRs((prev) =>
                                e.target.checked
                                  ? [...prev, it.r]
                                  : prev.filter((id) => id !== it.r)
                              );
                            }}
                          />
                          <span>
                            {it.name} ({it.unit})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <input
                type="text"
                value={roadNote}
                onChange={(e) => setRoadNote(e.target.value)}
                placeholder="Ghi chú thi công nền/áo đường (lu lèn đạt K98, lớp CPĐD...)..."
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
              />

              {renderEditableConversionTable(finalPreviewRows)}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveGroup}
                  className="btn-3d-green inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold sm:min-h-0 sm:w-auto sm:py-2"
                >
                  <Check className="h-4 w-4" />
                  <span>Ghi nhận khối lượng đường</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* GROUP 5: VỈA HÈ & BÓ VỈA */}
      {group === 'via_he' && (
        <div className="card-3d-sub space-y-3 rounded-2xl p-3.5 sm:p-4">
          {sidewalkPackages.length === 0 ? (
            <p className="text-sm text-[#55665c]">
              Dự án chưa có nhóm vỉa hè & bó vỉa trong BOQ. Hãy dùng mục{' '}
              <strong>Đầu mục BOQ khác</strong>.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Hạng mục bó vỉa / kết cấu vỉa hè
                  </label>
                  <select
                    value={sidewalkPkgKey}
                    onChange={(e) => setSidewalkPkgKey(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                  >
                    {sidewalkPackages.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                    Tuyến / Lý trình thi công
                  </label>
                  <input
                    type="text"
                    value={swLocation}
                    onChange={(e) => setSwLocation(e.target.value)}
                    className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
                  />
                </div>

                <div className={activeSidewalkPkg?.isLinear ? 'sm:col-span-4' : 'sm:col-span-2'}>
                  <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                    Chiều dài (md)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={swLength}
                    onChange={(e) => setSwLength(e.target.value)}
                    className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-3 py-2 text-right font-mono text-sm font-bold tabular-nums"
                  />
                </div>

                {!activeSidewalkPkg?.isLinear && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                      Bề rộng hè (m)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={swWidth}
                      onChange={(e) => setSwWidth(e.target.value)}
                      className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-3 py-2 text-right font-mono text-sm font-bold tabular-nums"
                    />
                  </div>
                )}
              </div>

              <input
                type="text"
                value={swNote}
                onChange={(e) => setSwNote(e.target.value)}
                placeholder="Ghi chú thi công bó vỉa / vỉa hè..."
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
              />

              {renderEditableConversionTable(finalPreviewRows)}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveGroup}
                  className="btn-3d-green inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold sm:min-h-0 sm:w-auto sm:py-2"
                >
                  <Check className="h-4 w-4" />
                  <span>Ghi nhận khối lượng vỉa hè / bó vỉa</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* GROUP 6: ĐẦU MỤC BOQ KHÁC */}
      {group === 'khac' && (
        <div className="card-3d-sub space-y-3 rounded-2xl p-3.5 sm:p-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Tìm nhanh đầu mục BOQ
              </label>
              <input
                type="text"
                value={khacSearch}
                onChange={(e) => setKhacSearch(e.target.value)}
                placeholder="Lọc theo tên / STT..."
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                Chọn đầu mục BOQ
              </label>
              <select
                value={khacLine ? String(khacLine.r) : ''}
                onChange={(e) => setKhacLineR(e.target.value)}
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
              >
                {Object.keys(filteredBoqGroups).map((grp) => (
                  <optgroup key={grp} label={grp}>
                    {filteredBoqGroups[grp].map((l) => (
                      <option key={l.r} value={String(l.r)}>
                        {l.stt}. {(l.s3 ? l.s3 + ' · ' : '') + l.name} ({l.unit})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">Số lượng</label>
              <input
                type="number"
                step="any"
                value={kN}
                onChange={(e) => setKN(e.target.value)}
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">Dài (m)</label>
              <input
                type="number"
                step="any"
                value={kL}
                onChange={(e) => setKL(e.target.value)}
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">Rộng (m)</label>
              <input
                type="number"
                step="any"
                value={kW}
                onChange={(e) => setKW(e.target.value)}
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">Cao/dày (m)</label>
              <input
                type="number"
                step="any"
                value={kH}
                onChange={(e) => setKH(e.target.value)}
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#55665c]">Hệ số</label>
              <input
                type="number"
                step="any"
                value={kF}
                onChange={(e) => setKF(e.target.value)}
                className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#28572b]">
                Hoặc nhập thẳng KL
              </label>
              <input
                type="number"
                step="any"
                value={kQ}
                onChange={(e) => setKQ(e.target.value)}
                placeholder="Trực tiếp"
                className="w-full rounded-lg border border-[#3b7a3e]/60 bg-white px-2.5 py-1.5 text-right font-mono text-sm font-bold tabular-nums"
              />
            </div>
          </div>

          <input
            type="text"
            value={kNote}
            onChange={(e) => setKNote(e.target.value)}
            placeholder="Vị trí / lý trình / ghi chú thi công..."
            className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#dfe7e2] bg-white px-3.5 py-2.5">
            <div className="text-sm text-[#17211b]">
              Khối lượng ghi nhận:{' '}
              <strong className="font-mono text-base tabular-nums text-[#28572b]">
                {fmtNum(khacCalculatedQ, 3)} {khacLine ? khacLine.unit : ''}
              </strong>
              {khacLine && (
                <span className="ml-3 text-xs text-[#55665c]">
                  (KL hợp đồng: <span className="font-mono">{fmtNum(khacLine.hd)}</span>{' '}
                  {khacLine.unit})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleSaveGroup}
              className="btn-3d-green inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold sm:min-h-0 sm:w-auto sm:py-2"
            >
              <Check className="h-4 w-4" />
              <span>Ghi nhận khối lượng BOQ</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
