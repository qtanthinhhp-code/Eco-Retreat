import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  Check,
  ClipboardPaste,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DrivePickedAttachment } from './GoogleDriveModal';
import type {
  AiParsedScheduleBoq,
  AiParsedScheduleMilestone,
  BoqItem,
  Project,
  ScheduleStatus,
} from '../../types';
import { fmtDateVn, fmtNum, getCat, getProjectSchedule, todayStr } from '../../utils/calculations';
import {
  convertAiFieldTaskToBoqRows,
  type ConvertedAiFieldTaskResult,
} from '../../utils/dailyConversions';

export interface ScheduleAttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
  kindLabel: string;
}

export interface EditableScheduleBoqRow {
  id: string;
  selected: boolean;
  boqRowR: number; // 0 = create new BOQ item
  isNewItem: boolean;
  stt: string;
  workName: string;
  unit: string;
  s1: string;
  s2: string;
  contractQty: number | null;
  variationQty: number | null;
  unitPrice: number | null;
  targetCompletedQty: number;
  completionPct: number;
  note: string;
}

export interface ScheduleBoqApplyPayload {
  asOfDate: string;
  boqUpdateMode: 'sync_cumulative' | 'delta_entry';
  applyBoq: boolean;
  applySchedule: boolean;
  boqRows: EditableScheduleBoqRow[];
  convertedTasks: (ConvertedAiFieldTaskResult & { selected: boolean })[];
  schedulePatch: {
    startDate: string;
    contractEndDate: string;
    extendedEndDate: string;
    extensionDays: number | null;
    actualProgressPct: number | null;
    status: ScheduleStatus | '';
    updateNote: string;
  };
  milestones: AiParsedScheduleMilestone[];
}

interface ScheduleBoqImportModalProps {
  open: boolean;
  project: Project;
  externalAttachment?: DrivePickedAttachment | null;
  onConsumeExternalAttachment?: () => void;
  onOpenDrivePicker?: () => void;
  onApply: (payload: ScheduleBoqApplyPayload) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function readFileAsBase64(file: File): Promise<{ dataUrl: string; base64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const idx = dataUrl.indexOf(',');
      resolve({
        dataUrl,
        base64: idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl,
      });
    };
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ScheduleBoqImportModal: React.FC<ScheduleBoqImportModalProps> = ({
  open,
  project,
  externalAttachment = null,
  onConsumeExternalAttachment,
  onOpenDrivePicker,
  onApply,
  onClose,
  onToast,
}) => {
  const cat = useMemo(() => getCat(project), [project]);
  const schedule = useMemo(() => getProjectSchedule(project), [project]);

  // Cumulative daily entry qty per BOQ r (all recorded entries on project)
  const entryCumByR = useMemo(() => {
    const map: Record<string, number> = {};
    (project.entries || []).forEach((e) => {
      Object.entries(e.q || {}).forEach(([k, v]) => {
        map[k] = (map[k] || 0) + (Number(v) || 0);
      });
    });
    return map;
  }, [project.entries]);

  const boqByR = useMemo(() => {
    const map = new Map<number, BoqItem>();
    cat.boq.forEach((b) => map.set(b.r, b));
    return map;
  }, [cat.boq]);

  const [rawText, setRawText] = useState('');
  const [attachments, setAttachments] = useState<ScheduleAttachmentItem[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsed, setParsed] = useState<AiParsedScheduleBoq | null>(null);

  // Preview/Apply editable states
  const [asOfDate, setAsOfDate] = useState(todayStr());
  const [boqUpdateMode, setBoqUpdateMode] = useState<'sync_cumulative' | 'delta_entry'>(
    'sync_cumulative'
  );
  const [applyBoq, setApplyBoq] = useState(true);
  const [applySchedule, setApplySchedule] = useState(true);
  const [boqRows, setBoqRows] = useState<EditableScheduleBoqRow[]>([]);
  const [convertedTasks, setConvertedTasks] = useState<
    (ConvertedAiFieldTaskResult & { selected: boolean })[]
  >([]);
  const [schedSummary, setSchedSummary] = useState<AiParsedScheduleBoq['scheduleSummary']>({
    startDate: '',
    contractEndDate: '',
    extendedEndDate: '',
    extensionDays: null,
    actualProgressPct: null,
    status: '',
    updateNote: '',
  });
  const [milestones, setMilestones] = useState<AiParsedScheduleMilestone[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !externalAttachment) return;
    const lower = externalAttachment.name.toLowerCase();
    const kindLabel =
      lower.endsWith('.xlsx') || externalAttachment.mimeType.includes('spreadsheetml')
        ? 'Excel (.xlsx)'
        : lower.endsWith('.xls') || externalAttachment.mimeType.includes('ms-excel')
          ? 'Excel (.xls)'
          : lower.endsWith('.csv') || externalAttachment.mimeType === 'text/csv'
            ? 'Bảng CSV'
            : lower.endsWith('.pdf') || externalAttachment.mimeType === 'application/pdf'
              ? 'Tài liệu PDF'
              : externalAttachment.mimeType.startsWith('image/')
                ? 'Ảnh bảng tiến độ'
                : 'Tệp từ Google Drive';

    setParsed(null);
    setErrorMsg(null);
    setAttachments((prev) => {
      if (prev.length >= 5) return prev;
      return [
        ...prev,
        {
          id: `sch_drv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: externalAttachment.name,
          mimeType: externalAttachment.mimeType,
          sizeBytes: externalAttachment.sizeBytes,
          base64Data: externalAttachment.base64Data,
          kindLabel,
        },
      ];
    });
    onConsumeExternalAttachment?.();
  }, [open, externalAttachment, onConsumeExternalAttachment]);

  if (!open) return null;

  const handlePasteClipboard = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (!txt.trim()) {
        onToast('Bộ nhớ tạm (Clipboard) hiện đang trống.');
        return;
      }
      setRawText((prev) => (prev.trim() ? `${prev.trim()}\n\n${txt.trim()}` : txt.trim()));
      onToast('Đã dán dữ liệu bảng tiến độ từ Clipboard.');
    } catch {
      onToast('Trình duyệt không cho phép đọc tự động — hãy nhấn giữ vào ô văn bản để Dán.');
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    const remainingSlots = Math.max(0, 5 - attachments.length);
    if (remainingSlots === 0) {
      setErrorMsg('Tối đa 5 tệp đính kèm mỗi lần phân tích.');
      return;
    }

    const picked = Array.from(fileList).slice(0, remainingSlots);
    const nextItems: ScheduleAttachmentItem[] = [];

    for (const file of picked) {
      const lower = file.name.toLowerCase();
      const isXlsx =
        lower.endsWith('.xlsx') ||
        file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const isXls = lower.endsWith('.xls') || file.type === 'application/vnd.ms-excel';
      const isCsv = lower.endsWith('.csv') || file.type === 'text/csv';
      const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
      const isTxt = lower.endsWith('.txt') || file.type === 'text/plain';
      const isImage =
        file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(lower);

      if (!isXlsx && !isXls && !isCsv && !isPdf && !isTxt && !isImage) {
        setErrorMsg(
          `Tệp "${file.name}" chưa được hỗ trợ. Vui lòng chọn Excel (.xlsx, .csv), PDF hoặc Ảnh chụp bảng tiến độ.`
        );
        continue;
      }

      if (file.size > 9.5 * 1024 * 1024) {
        setErrorMsg(`Tệp "${file.name}" lớn hơn 9.5MB. Vui lòng nén hoặc chia nhỏ tệp.`);
        continue;
      }

      try {
        const raw = await readFileAsBase64(file);
        const kindLabel = isXlsx
          ? 'Excel (.xlsx)'
          : isXls
            ? 'Excel (.xls)'
            : isCsv
              ? 'Bảng CSV'
              : isPdf
                ? 'Tài liệu PDF'
                : isImage
                  ? 'Ảnh bảng tiến độ'
                  : 'Văn bản TXT';
        const mimeType = isXlsx
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : isXls
            ? 'application/vnd.ms-excel'
            : isCsv
              ? 'text/csv'
              : isPdf
                ? 'application/pdf'
                : isTxt
                  ? 'text/plain'
                  : file.type || 'image/jpeg';

        nextItems.push({
          id: `sch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          mimeType,
          sizeBytes: file.size,
          base64Data: raw.base64,
          kindLabel,
        });
      } catch {
        setErrorMsg(`Không thể đọc tệp "${file.name}".`);
      }
    }

    if (nextItems.length > 0) {
      setAttachments((prev) => [...prev, ...nextItems]);
    }
  };

  const getItemAdjHd = (row: {
    boqRowR: number;
    contractQty: number | null;
    variationQty: number | null;
  }): number => {
    const existing = row.boqRowR > 0 ? boqByR.get(row.boqRowR) : undefined;
    const baseHd = row.contractQty !== null ? row.contractQty : existing?.hd ?? 0;
    const varQ = row.variationQty !== null ? row.variationQty : Number(existing?.varQty) || 0;
    return Math.max(0, baseHd + varQ);
  };

  const handleAnalyze = async () => {
    if (!rawText.trim() && attachments.length === 0) {
      setErrorMsg('Vui lòng chọn file Excel (.xlsx/.csv), PDF tiến độ hoặc dán bảng dữ liệu.');
      return;
    }

    setAnalyzing(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/ai/parse-schedule-boq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: rawText.trim(),
          files: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            base64Data: a.base64Data,
          })),
          context: {
            projectName: project.name,
            currentDate: todayStr(),
            currentSchedule: {
              startDate: schedule.startDate,
              contractEndDate: schedule.contractEndDate,
              extendedEndDate: schedule.extendedEndDate,
              extensionDays: schedule.extensionDays,
              status: schedule.status,
            },
            boqCatalog: cat.boq.slice(0, 220).map((b) => {
              const cum = (b.prev || 0) + (b.cur || 0) + (entryCumByR[String(b.r)] || 0);
              return {
                r: b.r,
                stt: b.stt,
                name: b.name,
                unit: b.unit,
                hd: b.hd,
                currentCum: Number(cum.toFixed(3)),
                varQty: Number(b.varQty) || 0,
                unitPrice: Number(b.unitPrice) || 0,
              };
            }),
          },
        }),
      });

      const data = (await response.json()) as {
        parsed?: AiParsedScheduleBoq;
        error?: string;
      };

      if (!response.ok || !data.parsed) {
        setErrorMsg(data.error || 'Không thể phân tích tệp tiến độ. Vui lòng thử lại.');
        return;
      }

      const result = data.parsed;

      // Build editable BOQ rows, resolving completedQty <-> completionPct cleanly
      const builtRows: EditableScheduleBoqRow[] = (result.boqUpdates || []).map((u, idx) => {
        const matched = u.boqRowR > 0 ? boqByR.get(u.boqRowR) : undefined;
        const adjHd = getItemAdjHd(u);

        let targetQty = 0;
        let pct = 0;
        if (u.completedQty !== null && u.completedQty !== undefined) {
          targetQty = Math.max(0, Number(u.completedQty) || 0);
          pct =
            u.completionPct !== null && u.completionPct !== undefined
              ? Math.max(0, Number(u.completionPct) || 0)
              : adjHd > 0
                ? Number(((targetQty / adjHd) * 100).toFixed(1))
                : 0;
        } else if (u.completionPct !== null && u.completionPct !== undefined) {
          pct = Math.max(0, Number(u.completionPct) || 0);
          targetQty = Number(((adjHd * pct) / 100).toFixed(3));
        } else if (matched) {
          targetQty =
            (matched.prev || 0) + (matched.cur || 0) + (entryCumByR[String(matched.r)] || 0);
          pct = adjHd > 0 ? Number(((targetQty / adjHd) * 100).toFixed(1)) : 0;
        }

        return {
          id: `sboq_${idx}_${Date.now()}`,
          selected: true,
          boqRowR: matched ? matched.r : 0,
          isNewItem: u.isNewItem || !matched,
          stt: matched ? matched.stt : u.stt || `TD.${idx + 1}`,
          workName: u.workName || matched?.name || 'Đầu mục BOQ',
          unit: matched?.unit || u.unit || 'đv',
          s1: matched?.s1 || u.s1 || 'CẬP NHẬT TỪ TIẾN ĐỘ',
          s2: matched?.s2 || u.s2 || '',
          contractQty: u.contractQty,
          variationQty: u.variationQty,
          unitPrice: u.unitPrice,
          targetCompletedQty: targetQty,
          completionPct: pct,
          note: u.note || '',
        };
      });

      const tasksConverted = (result.fieldTasks || []).map((t) => ({
        ...convertAiFieldTaskToBoqRows(project, t),
        selected: true,
      }));

      const hasSchedInfo = Boolean(
        result.scheduleSummary.startDate ||
          result.scheduleSummary.contractEndDate ||
          result.scheduleSummary.extendedEndDate ||
          result.scheduleSummary.extensionDays !== null ||
          result.scheduleSummary.actualProgressPct !== null ||
          result.scheduleSummary.status ||
          result.scheduleSummary.updateNote ||
          result.milestones.length > 0
      );

      setParsed(result);
      setAsOfDate(result.asOfDate || todayStr());
      setBoqUpdateMode('sync_cumulative');
      setBoqRows(builtRows);
      setConvertedTasks(tasksConverted);
      setSchedSummary(result.scheduleSummary);
      setMilestones(result.milestones || []);
      setApplyBoq(builtRows.length > 0 || tasksConverted.length > 0);
      setApplySchedule(hasSchedInfo);
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ phân tích AI. Vui lòng thử lại.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmApply = () => {
    if (!parsed) return;
    onApply({
      asOfDate: asOfDate || todayStr(),
      boqUpdateMode,
      applyBoq,
      applySchedule,
      boqRows: boqRows.filter((r) => r.selected),
      convertedTasks: convertedTasks.filter((t) => t.selected),
      schedulePatch: schedSummary,
      milestones,
    });
    setParsed(null);
    setRawText('');
    setAttachments([]);
    onClose();
  };

  const resetAndClose = () => {
    if (analyzing) return;
    setErrorMsg(null);
    onClose();
  };

  const selectedBoqCount = boqRows.filter((r) => r.selected).length;
  const selectedTaskCount = convertedTasks.filter((t) => t.selected).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={resetAndClose}
    >
      <div
        className="card-3d max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-t-3xl p-4 shadow-2xl sm:rounded-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-[#c4d8ca] sm:hidden" />

        {/* Header */}
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#dfe7e2] pb-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-[#095c7d]" />
            <div>
              <h3 className="text-base font-extrabold text-[#17211b]">
                AI Cập nhật BOQ tự động từ File Excel / PDF Tiến độ
              </h3>
              <p className="text-xs text-[#55665c]">
                Đọc bảng tiến độ Excel (.xlsx, .csv) hoặc PDF/Gantt để cập nhật khối lượng lũy kế BOQ, phát sinh và mốc tiến độ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="btn-3d-slate flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#f5c2c2] bg-[#fdecec] px-3 py-2.5 text-xs font-medium text-[#a62626]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!parsed ? (
          <div className="space-y-4">
            {/* Step 1: Upload Excel / PDF Schedule */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#255d28]">
                1. Chọn file Excel (.xlsx, .csv) hoặc PDF tiến độ cập nhật (tối đa 5 tệp)
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-3d-blue inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold"
                >
                  <Upload className="h-4 w-4" />
                  <span>Chọn File Excel / PDF Tiến độ</span>
                </button>
                {onOpenDrivePicker && (
                  <button
                    type="button"
                    onClick={onOpenDrivePicker}
                    className="btn-3d-teal inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold"
                  >
                    <HardDrive className="h-4 w-4" />
                    <span>Chọn từ Google Drive</span>
                  </button>
                )}
                <span className="text-[11px] text-[#55665c]">
                  Hỗ trợ: <strong>.xlsx</strong>, <strong>.csv</strong>, <strong>.pdf</strong>, ảnh chụp bảng tiến độ (tối đa 9.5MB/tệp)
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.pdf,.txt,image/*,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf,text/csv"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />

              {attachments.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#cfdcd3] bg-white text-[#095c7d]">
                          {att.kindLabel.includes('Excel') || att.kindLabel.includes('CSV') ? (
                            <FileSpreadsheet className="h-5 w-5 text-[#255d28]" />
                          ) : (
                            <FileText className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#17211b]">
                            {att.name}
                          </div>
                          <div className="text-[11px] text-[#55665c]">
                            {att.kindLabel} · {formatBytes(att.sizeBytes)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((x) => x.id !== att.id))
                        }
                        className="btn-3d-rose flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg"
                        aria-label="Xóa tệp"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Optional pasted table or instruction */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#255d28]">
                  2. Dán bảng tiến độ copy từ Excel / Ghi chú quy tắc cập nhật (tùy chọn)
                </label>
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="btn-3d-teal inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1 text-xs font-bold"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Dán từ Clipboard</span>
                </button>
              </div>
              <textarea
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  'Có thể dán trực tiếp các dòng từ Excel hoặc ghi chú thêm cho AI, ví dụ:\n"Cập nhật tiến độ đến ngày 04/12/2026: Tuyến cống D600 hoàn thành 75%, Hố ga D600 xong 8 cái, Đắp cát K98 đạt 1.450 m3..."'
                }
                className="w-full rounded-xl border border-[#cfdcd3] bg-white px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-[#117ba4]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe7e2] pt-3">
              <span className="text-[11px] text-[#55665c]">
                Hệ thống sẽ tạo mốc sao lưu an toàn trước khi cập nhật BOQ để bạn có thể khôi phục bất kỳ lúc nào.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="btn-3d-slate min-h-[40px] cursor-pointer whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={analyzing || (!rawText.trim() && attachments.length === 0)}
                  onClick={() => void handleAnalyze()}
                  className="btn-3d-green inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>AI đang đọc tiến độ &amp; ánh xạ BOQ...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Phân tích Tiến độ &amp; Tính BOQ</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Preview & Reconcile Step */
          <div className="space-y-4">
            {parsed.confidenceNote && (
              <div className="rounded-xl border border-[#c7decb] bg-[#f0f7f1] px-3.5 py-2.5 text-xs text-[#255d28]">
                <strong>Nhận diện AI:</strong> {parsed.confidenceNote}
              </div>
            )}

            {/* Top Settings: Date & BOQ Sync Strategy */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-bold text-[#255d28]">
                  Ngày chốt tiến độ cập nhật
                </label>
                <input
                  type="date"
                  value={asOfDate}
                  onChange={(e) => setAsOfDate(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 font-mono text-xs font-bold outline-none focus:border-[#3b7a3e]"
                />
                {parsed.asOfDate && (
                  <div className="mt-1 text-[11px] font-semibold text-[#095c7d]">
                    Ngày nhận diện trong file: {fmtDateVn(parsed.asOfDate)}
                  </div>
                )}
              </div>

              <div className="sm:col-span-8">
                <label className="mb-1 block text-xs font-bold text-[#255d28]">
                  Phương thức cập nhật khối lượng vào bảng BOQ
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setBoqUpdateMode('sync_cumulative')}
                    className={`cursor-pointer rounded-xl px-3 py-2 text-left text-xs ${
                      boqUpdateMode === 'sync_cumulative' ? 'btn-3d-white font-bold' : 'btn-3d-slate'
                    }`}
                  >
                    <div className="font-bold">Khớp đúng tổng Lũy kế (Khuyên dùng)</div>
                    <div className="mt-0.5 text-[10px] font-normal opacity-90">
                      Tự cân chỉnh cột Đã TH (hồ sơ) để Lũy kế BOQ khớp 100% file tiến độ
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoqUpdateMode('delta_entry')}
                    className={`cursor-pointer rounded-xl px-3 py-2 text-left text-xs ${
                      boqUpdateMode === 'delta_entry' ? 'btn-3d-teal font-bold' : 'btn-3d-slate'
                    }`}
                  >
                    <div className="font-bold">Ghi nhận phần tăng thêm vào Ngày chốt</div>
                    <div className="mt-0.5 text-[10px] font-normal opacity-90">
                      Tạo bản ghi ngày cho phần KL chênh lệch tăng thêm so với hiện tại
                    </div>
                  </button>
                </div>
              </div>
            </div>

            {/* Section 1: Schedule & Milestones Preview */}
            <div className="rounded-xl border border-[#dfe7e2] bg-white p-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#17211b]">
                <input
                  type="checkbox"
                  checked={applySchedule}
                  onChange={(e) => setApplySchedule(e.target.checked)}
                  className="h-4 w-4 accent-[#255d28]"
                />
                <CalendarClock className="h-4 w-4 text-[#b46c0a]" />
                <span>
                  Cập nhật Mốc tiến độ &amp; Hạn hoàn thành ({milestones.length} hạng mục tiến độ)
                </span>
              </label>

              {applySchedule && (
                <div className="mt-2.5 space-y-2.5 border-t border-[#ebf1ed] pt-2.5">
                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[#55665c]">
                        % Tiến độ tổng thể
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={100}
                        placeholder="Theo BOQ"
                        value={schedSummary.actualProgressPct ?? ''}
                        onChange={(e) =>
                          setSchedSummary((s) => ({
                            ...s,
                            actualProgressPct:
                              e.target.value.trim() === '' ? null : Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-[#cfdcd3] px-2 py-1 font-mono text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[#55665c]">Trạng thái</label>
                      <select
                        value={schedSummary.status}
                        onChange={(e) =>
                          setSchedSummary((s) => ({
                            ...s,
                            status: e.target.value as ScheduleStatus | '',
                          }))
                        }
                        className="w-full rounded border border-[#cfdcd3] bg-white px-2 py-1 text-xs font-semibold"
                      >
                        <option value="">Giữ nguyên ({schedule.status})</option>
                        <option value="Đúng tiến độ">Đúng tiến độ</option>
                        <option value="Vượt tiến độ">Vượt tiến độ</option>
                        <option value="Chậm tiến độ">Chậm tiến độ</option>
                        <option value="Đang gia hạn tiến độ">Đang gia hạn tiến độ</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[#55665c]">
                        Hạn HĐ / Sau gia hạn
                      </label>
                      <input
                        type="date"
                        value={schedSummary.extendedEndDate || schedSummary.contractEndDate || ''}
                        onChange={(e) =>
                          setSchedSummary((s) => ({
                            ...s,
                            extendedEndDate: e.target.value,
                          }))
                        }
                        className="w-full rounded border border-[#cfdcd3] px-2 py-1 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[#55665c]">
                        Gia hạn (+/- ngày)
                      </label>
                      <input
                        type="number"
                        value={schedSummary.extensionDays ?? ''}
                        placeholder="Giữ nguyên"
                        onChange={(e) =>
                          setSchedSummary((s) => ({
                            ...s,
                            extensionDays:
                              e.target.value.trim() === '' ? null : Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded border border-[#cfdcd3] px-2 py-1 font-mono text-xs"
                      />
                    </div>
                  </div>

                  {milestones.length > 0 && (
                    <div className="space-y-1.5">
                      {milestones.map((ms, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center gap-2 rounded-lg border border-[#ebf1ed] bg-[#f9fbfa] px-2.5 py-1.5 text-xs"
                        >
                          <span className="min-w-[180px] flex-1 font-semibold text-[#17211b]">
                            {ms.name}
                          </span>
                          {(ms.plannedEnd || ms.extendedEnd) && (
                            <span className="font-mono text-[11px] text-[#55665c]">
                              Hạn: {fmtDateVn(ms.extendedEnd || ms.plannedEnd)}
                            </span>
                          )}
                          <label className="flex items-center gap-1 text-[#255d28]">
                            <span>% HT:</span>
                            <input
                              type="number"
                              min={0}
                              max={200}
                              step="0.5"
                              value={ms.progressPct}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setMilestones((prev) =>
                                  prev.map((m, i) =>
                                    i === idx ? { ...m, progressPct: val } : m
                                  )
                                );
                              }}
                              className="w-16 rounded border border-[#cfdcd3] bg-white px-1.5 py-0.5 text-right font-mono font-bold tabular-nums"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setMilestones((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="btn-3d-rose cursor-pointer rounded-lg p-1.5"
                            aria-label="Xóa mốc"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section 2: Converted high-level fieldTasks (if schedule had summary tasks) */}
            {convertedTasks.length > 0 && (
              <div className="rounded-xl border border-[#c7decb] bg-[#f4faf5] p-3">
                <div className="mb-2 text-xs font-bold text-[#255d28]">
                  Quy đổi tự động các đầu mục tổng hợp trong file tiến độ ({selectedTaskCount}/
                  {convertedTasks.length} nhóm)
                </div>
                <div className="space-y-2">
                  {convertedTasks.map((ct, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#dfe7e2] bg-white p-2.5 text-xs"
                    >
                      <label className="flex cursor-pointer items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={ct.selected}
                            onChange={(e) =>
                              setConvertedTasks((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, selected: e.target.checked } : item
                                )
                              )
                            }
                            className="h-3.5 w-3.5 accent-[#255d28]"
                          />
                          <span className="font-bold text-[#17211b]">{ct.title}</span>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-[#095c7d]">
                          {ct.rows.length} dòng BOQ
                        </span>
                      </label>
                      <div className="mt-1 pl-5 text-[11px] font-semibold text-[#255d28]">
                        {ct.conversionLabel}
                      </div>
                      {ct.selected && ct.rows.length > 0 && (
                        <div className="mt-1.5 grid grid-cols-1 gap-1 border-t border-[#ebf1ed] pt-1.5 pl-5 sm:grid-cols-2">
                          {ct.rows.map((r, rIdx) => (
                            <div
                              key={rIdx}
                              className="flex items-center justify-between gap-2 text-[11px] text-[#4d6154]"
                            >
                              <span className="truncate">{r.ln?.name || r.label}</span>
                              <span className="shrink-0 font-mono font-bold tabular-nums text-[#17211b]">
                                {fmtNum(r.v, 2)} {r.u}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Section 3: BOQ Line Updates Table */}
            <div className="rounded-xl border border-[#dfe7e2] bg-white p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#255d28]">
                  <input
                    type="checkbox"
                    checked={applyBoq}
                    onChange={(e) => setApplyBoq(e.target.checked)}
                    className="h-4 w-4 accent-[#255d28]"
                  />
                  <span>
                    Cập nhật khối lượng các đầu mục BOQ ({selectedBoqCount}/{boqRows.length} mục đã chọn)
                  </span>
                </label>
                {boqRows.length > 0 && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setBoqRows((prev) => prev.map((r) => ({ ...r, selected: true })))
                      }
                      className="btn-3d-teal cursor-pointer rounded-lg px-2.5 py-1 font-bold"
                    >
                      Chọn tất cả
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBoqRows((prev) => prev.map((r) => ({ ...r, selected: false })))
                      }
                      className="btn-3d-slate cursor-pointer rounded-lg px-2.5 py-1 font-bold"
                    >
                      Bỏ chọn tất cả
                    </button>
                  </div>
                )}
              </div>

              {applyBoq && (
                <>
                  {boqRows.length === 0 ? (
                    <div className="rounded-lg bg-[#f9fbfa] px-3 py-3 text-xs text-[#55665c]">
                      Không có dòng BOQ trực tiếp nào được tách (kiểm tra mục quy đổi phía trên hoặc chọn tệp có bảng khối lượng rõ hơn).
                    </div>
                  ) : (
                    <div className="max-h-[38vh] overflow-auto rounded-lg border border-[#dfe7e2]">
                      <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                        <thead className="sticky top-0 z-10 bg-[#f0f5f2] font-bold text-[#17211b]">
                          <tr className="border-b border-[#dfe7e2]">
                            <th className="w-8 px-2 py-2 text-center">Áp</th>
                            <th className="min-w-[230px] px-2 py-2">Công việc trong file &amp; Ánh xạ BOQ</th>
                            <th className="px-2 py-2 text-right">KL HĐ (ĐC)</th>
                            <th className="px-2 py-2 text-right">LK App cũ</th>
                            <th className="w-24 px-2 py-2 text-right">% Tiến độ mới</th>
                            <th className="w-28 px-2 py-2 text-right">KL Lũy kế mới</th>
                            <th className="w-24 px-2 py-2 text-right">PS (+/-)</th>
                            <th className="w-28 px-2 py-2 text-right">Đơn giá</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ebf1ed]">
                          {boqRows.map((row) => {
                            const matched = row.boqRowR > 0 ? boqByR.get(row.boqRowR) : undefined;
                            const adjHd = getItemAdjHd(row);
                            const oldCum = matched
                              ? (matched.prev || 0) +
                                (matched.cur || 0) +
                                (entryCumByR[String(matched.r)] || 0)
                              : 0;

                            return (
                              <tr
                                key={row.id}
                                className={row.selected ? 'bg-white' : 'bg-[#f9fbfa] opacity-60'}
                              >
                                <td className="px-2 py-2 text-center">
                                  <input
                                    type="checkbox"
                                    checked={row.selected}
                                    onChange={(e) =>
                                      setBoqRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id
                                            ? { ...r, selected: e.target.checked }
                                            : r
                                        )
                                      )
                                    }
                                    className="h-3.5 w-3.5 accent-[#255d28]"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <div className="font-bold text-[#17211b]">
                                    {row.stt ? `${row.stt} · ` : ''}
                                    {row.workName}
                                  </div>
                                  <select
                                    value={String(row.boqRowR)}
                                    onChange={(e) => {
                                      const nextR = Number(e.target.value) || 0;
                                      const targetItem = nextR > 0 ? boqByR.get(nextR) : undefined;
                                      setBoqRows((prev) =>
                                        prev.map((r) => {
                                          if (r.id !== row.id) return r;
                                          const nextAdj =
                                            (r.contractQty ?? targetItem?.hd ?? 0) +
                                            (r.variationQty ?? Number(targetItem?.varQty) ?? 0);
                                          return {
                                            ...r,
                                            boqRowR: nextR,
                                            isNewItem: nextR === 0,
                                            unit: targetItem?.unit || r.unit,
                                            completionPct:
                                              nextAdj > 0
                                                ? Number(
                                                    ((r.targetCompletedQty / nextAdj) * 100).toFixed(1)
                                                  )
                                                : r.completionPct,
                                          };
                                        })
                                      );
                                    }}
                                    className="mt-1 w-full rounded border border-[#cfdcd3] bg-[#f9fbfa] px-1.5 py-1 text-[11px] outline-none focus:border-[#3b7a3e]"
                                  >
                                    <option value="0">
                                      + Tạo đầu mục BOQ mới ({row.unit})
                                    </option>
                                    {cat.boq.map((b) => (
                                      <option key={b.r} value={String(b.r)}>
                                        [{b.stt}] {b.name} ({b.unit})
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums text-[#4d6154]">
                                  {fmtNum(adjHd, 2)} {row.unit}
                                </td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums text-[#55665c]">
                                  {matched ? fmtNum(oldCum, 2) : 'Mới'}
                                </td>
                                <td className="px-1.5 py-1.5">
                                  <input
                                    type="number"
                                    step="0.1"
                                    min={0}
                                    value={row.completionPct}
                                    onChange={(e) => {
                                      const pct = Math.max(0, Number(e.target.value) || 0);
                                      setBoqRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                completionPct: pct,
                                                targetCompletedQty:
                                                  adjHd > 0
                                                    ? Number(((adjHd * pct) / 100).toFixed(3))
                                                    : r.targetCompletedQty,
                                              }
                                            : r
                                        )
                                      );
                                    }}
                                    className="w-full rounded border border-[#cfdcd3] bg-white px-1.5 py-1 text-right font-mono font-bold tabular-nums text-[#095c7d]"
                                  />
                                </td>
                                <td className="px-1.5 py-1.5">
                                  <input
                                    type="number"
                                    step="any"
                                    min={0}
                                    value={row.targetCompletedQty}
                                    onChange={(e) => {
                                      const qty = Math.max(0, Number(e.target.value) || 0);
                                      setBoqRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id
                                            ? {
                                                ...r,
                                                targetCompletedQty: qty,
                                                completionPct:
                                                  adjHd > 0
                                                    ? Number(((qty / adjHd) * 100).toFixed(1))
                                                    : r.completionPct,
                                              }
                                            : r
                                        )
                                      );
                                    }}
                                    className="w-full rounded border border-[#3b7a3e] bg-white px-1.5 py-1 text-right font-mono font-bold tabular-nums text-[#255d28]"
                                  />
                                </td>
                                <td className="px-1.5 py-1.5">
                                  <input
                                    type="number"
                                    step="any"
                                    placeholder="Giữ nguyên"
                                    value={row.variationQty ?? ''}
                                    onChange={(e) => {
                                      const val =
                                        e.target.value.trim() === ''
                                          ? null
                                          : Number(e.target.value) || 0;
                                      setBoqRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id ? { ...r, variationQty: val } : r
                                        )
                                      );
                                    }}
                                    className="w-full rounded border border-[#dfe7e2] bg-white px-1.5 py-1 text-right font-mono text-xs tabular-nums"
                                  />
                                </td>
                                <td className="px-1.5 py-1.5">
                                  <input
                                    type="number"
                                    step="any"
                                    min={0}
                                    placeholder="Giữ nguyên"
                                    value={row.unitPrice ?? ''}
                                    onChange={(e) => {
                                      const val =
                                        e.target.value.trim() === ''
                                          ? null
                                          : Math.max(0, Number(e.target.value) || 0);
                                      setBoqRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id ? { ...r, unitPrice: val } : r
                                        )
                                      );
                                    }}
                                    className="w-full rounded border border-[#dfe7e2] bg-white px-1.5 py-1 text-right font-mono text-xs tabular-nums"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe7e2] pt-3 pb-safe">
              <button
                type="button"
                onClick={() => setParsed(null)}
                className="btn-3d-slate inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Chọn file tiến độ khác</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmApply}
                className="btn-3d-green inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-5 py-2 text-xs font-bold"
              >
                <Check className="h-4 w-4" />
                <span>Áp dụng cập nhật vào BOQ &amp; Tiến độ</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
