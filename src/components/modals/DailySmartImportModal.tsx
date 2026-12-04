import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  ClipboardPaste,
  FileText,
  HardDrive,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DrivePickedAttachment } from './GoogleDriveModal';
import type {
  AiParsedBoqWork,
  AiParsedDailyReport,
  BoqItem,
  EquipmentPreset,
  LaborCrewPreset,
  MaterialPreset,
  Project,
} from '../../types';
import { compressImage, fmtDateVn, fmtNum } from '../../utils/calculations';
import {
  convertAiFieldTaskToBoqRows,
  type ConvertedAiFieldTaskResult,
  WEATHER_OPTIONS,
} from '../../utils/dailyConversions';

export interface SmartAttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64Data: string;
  previewDataUrl?: string;
}

export interface SmartApplyPayload {
  targetDate: string;
  applyMode: 'replace' | 'append';
  parsed: AiParsedDailyReport;
  editedCrews: AiParsedDailyReport['crews'];
  editedEquipment: AiParsedDailyReport['equipment'];
  editedMaterials: AiParsedDailyReport['materials'];
  convertedTasks: (ConvertedAiFieldTaskResult & { selected: boolean })[];
  sections: {
    weatherAndMeta: boolean;
    commandStaff: boolean;
    crews: boolean;
    equipment: boolean;
    materials: boolean;
    boqWorks: boolean;
    acceptances: boolean;
    attachImages: boolean;
  };
  boqWorks: AiParsedBoqWork[];
  attachedImages: { name: string; dataUrl: string }[];
}

interface DailySmartImportModalProps {
  open: boolean;
  project: Project;
  projectName: string;
  currentDate: string;
  boq: BoqItem[];
  crewPresets: LaborCrewPreset[];
  equipmentPresets: EquipmentPreset[];
  materialPresets: MaterialPreset[];
  externalAttachment?: DrivePickedAttachment | null;
  onConsumeExternalAttachment?: () => void;
  onOpenDrivePicker?: () => void;
  onApply: (payload: SmartApplyPayload) => void;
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

export const DailySmartImportModal: React.FC<DailySmartImportModalProps> = ({
  open,
  project,
  projectName,
  currentDate,
  boq,
  crewPresets,
  equipmentPresets,
  materialPresets,
  externalAttachment = null,
  onConsumeExternalAttachment,
  onOpenDrivePicker,
  onApply,
  onClose,
  onToast,
}) => {
  const [rawText, setRawText] = useState('');
  const [attachments, setAttachments] = useState<SmartAttachmentItem[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsed, setParsed] = useState<AiParsedDailyReport | null>(null);

  // Preview/Apply editable states
  const [targetDate, setTargetDate] = useState(currentDate);
  const [applyMode, setApplyMode] = useState<'replace' | 'append'>('replace');
  const [editedCrews, setEditedCrews] = useState<AiParsedDailyReport['crews']>([]);
  const [editedEquipment, setEditedEquipment] = useState<AiParsedDailyReport['equipment']>([]);
  const [editedMaterials, setEditedMaterials] = useState<AiParsedDailyReport['materials']>([]);
  const [convertedTasks, setConvertedTasks] = useState<
    (ConvertedAiFieldTaskResult & { selected: boolean })[]
  >([]);
  const [editableBoqWorks, setEditableBoqWorks] = useState<AiParsedBoqWork[]>([]);
  const [sections, setSections] = useState({
    weatherAndMeta: true,
    commandStaff: true,
    crews: true,
    equipment: true,
    materials: true,
    boqWorks: true,
    acceptances: true,
    attachImages: false,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const imageAttachments = useMemo(
    () =>
      attachments.filter(
        (a) => a.mimeType.startsWith('image/') && Boolean(a.previewDataUrl)
      ),
    [attachments]
  );

  useEffect(() => {
    if (!open || !externalAttachment) return;
    setParsed(null);
    setErrorMsg(null);
    setAttachments((prev) => {
      if (prev.length >= 5) return prev;
      return [
        ...prev,
        {
          id: `att_drv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: externalAttachment.name,
          mimeType: externalAttachment.mimeType,
          sizeBytes: externalAttachment.sizeBytes,
          base64Data: externalAttachment.base64Data,
          previewDataUrl: externalAttachment.previewDataUrl,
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
      onToast('Đã dán nội dung từ Clipboard.');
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
    const nextItems: SmartAttachmentItem[] = [];

    for (const file of picked) {
      const lowerName = file.name.toLowerCase();
      const isImage =
        file.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|heic|heif)$/i.test(lowerName);
      const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
      const isTxt = file.type === 'text/plain' || lowerName.endsWith('.txt');

      if (!isImage && !isPdf && !isTxt) {
        setErrorMsg(`Tệp "${file.name}" không đúng định dạng Ảnh, PDF hoặc TXT.`);
        continue;
      }

      if (isImage) {
        try {
          const compressedDataUrl = await compressImage(file, 1600, 0.85);
          const idx = compressedDataUrl.indexOf(',');
          const b64 = idx >= 0 ? compressedDataUrl.slice(idx + 1) : compressedDataUrl;
          nextItems.push({
            id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            mimeType: 'image/jpeg',
            sizeBytes: Math.round((b64.length * 3) / 4),
            base64Data: b64,
            previewDataUrl: compressedDataUrl,
          });
        } catch {
          try {
            const raw = await readFileAsBase64(file);
            nextItems.push({
              id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              name: file.name,
              mimeType: file.type || 'image/jpeg',
              sizeBytes: file.size,
              base64Data: raw.base64,
              previewDataUrl: raw.dataUrl,
            });
          } catch {
            setErrorMsg(`Không thể đọc ảnh "${file.name}".`);
          }
        }
      } else {
        if (file.size > 9 * 1024 * 1024) {
          setErrorMsg(`Tệp "${file.name}" lớn hơn 9MB. Vui lòng chọn PDF/tệp nhỏ hơn.`);
          continue;
        }
        try {
          const raw = await readFileAsBase64(file);
          nextItems.push({
            id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            mimeType: isPdf ? 'application/pdf' : 'text/plain',
            sizeBytes: file.size,
            base64Data: raw.base64,
          });
        } catch {
          setErrorMsg(`Không thể đọc tệp "${file.name}".`);
        }
      }
    }

    if (nextItems.length > 0) {
      setAttachments((prev) => [...prev, ...nextItems]);
    }
  };

  const handleAnalyze = async () => {
    if (!rawText.trim() && attachments.length === 0) {
      setErrorMsg('Vui lòng dán tin nhắn Zalo hoặc chọn ít nhất 1 ảnh / file PDF.');
      return;
    }

    setAnalyzing(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/ai/parse-daily-report', {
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
            projectName,
            targetDate: currentDate,
            weatherOptions: [...WEATHER_OPTIONS],
            crewPresets: crewPresets.map((c) => c.crewName),
            equipmentPresets: equipmentPresets.map(
              (e) => `${e.machineName} (${e.unitTime}, ${e.fuelType})`
            ),
            materialPresets: materialPresets.map((m) => ({
              code: m.code,
              materialName: m.materialName,
              unit: m.unit,
            })),
            boqCatalog: boq.slice(0, 180).map((b) => ({
              r: b.r,
              stt: b.stt,
              name: b.name,
              unit: b.unit,
            })),
          },
        }),
      });

      const data = (await response.json()) as {
        parsed?: AiParsedDailyReport;
        error?: string;
      };

      if (!response.ok || !data.parsed) {
        setErrorMsg(data.error || 'Không thể phân tích tài liệu. Vui lòng thử lại.');
        return;
      }

      const result = data.parsed;
      const cleanCrews = (result.crews || []).filter((c) => c.actual > 0 || c.planned > 0);
      const cleanEquipment = (result.equipment || []).filter(
        (eq) => eq.count > 0 || eq.shiftsOrHours > 0 || eq.fuelUsed > 0 || eq.fuelRefilled > 0
      );
      const cleanMaterials = (result.materials || []).filter(
        (m) => m.inQty > 0 || m.usedQty > 0
      );

      // Run deterministic engineering BOQ conversion on fieldTasks
      const tasksConverted = (result.fieldTasks || []).map((t) => ({
        ...convertAiFieldTaskToBoqRows(project, t),
        selected: true,
      }));

      // Keep direct boqWorks that weren't already covered by fieldTasks
      const coveredBoqRs = new Set<number>();
      tasksConverted.forEach((ct) => {
        Object.keys(ct.q).forEach((k) => coveredBoqRs.add(Number(k)));
      });
      const remainingWorks = (result.boqWorks || []).filter(
        (w) => !w.boqRowR || !coveredBoqRs.has(w.boqRowR)
      );

      setParsed(result);
      setTargetDate(result.detectedDate || currentDate);
      setApplyMode('replace');
      setEditedCrews(cleanCrews);
      setEditedEquipment(cleanEquipment);
      setEditedMaterials(cleanMaterials);
      setConvertedTasks(tasksConverted);
      setEditableBoqWorks(remainingWorks);
      setSections({
        weatherAndMeta: Boolean(
          result.weatherMorning ||
            result.weatherAfternoon ||
            result.temperature ||
            result.weatherNote ||
            result.engineerName ||
            result.siteIssueNote
        ),
        commandStaff: (result.commandStaff || []).length > 0,
        // Always allow replace mode to clean up unsaved default crews/machines/materials
        crews: true,
        equipment: true,
        materials: true,
        boqWorks: tasksConverted.length > 0 || remainingWorks.length > 0,
        acceptances: (result.acceptances || []).length > 0,
        attachImages: false,
      });
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ phân tích AI. Vui lòng thử lại.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmApply = () => {
    if (!parsed) return;
    onApply({
      targetDate: targetDate || currentDate,
      applyMode,
      parsed,
      editedCrews: editedCrews.filter((c) => c.actual > 0 || c.planned > 0),
      editedEquipment: editedEquipment.filter(
        (eq) => eq.count > 0 || eq.shiftsOrHours > 0 || eq.fuelUsed > 0 || eq.fuelRefilled > 0
      ),
      editedMaterials: editedMaterials.filter((m) => m.inQty > 0 || m.usedQty > 0),
      convertedTasks,
      sections,
      boqWorks: editableBoqWorks,
      attachedImages: imageAttachments.map((img) => ({
        name: img.name,
        dataUrl: img.previewDataUrl || '',
      })),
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={resetAndClose}
    >
      <div
        className="card-3d max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl p-4 shadow-2xl sm:rounded-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-[#c4d8ca] sm:hidden" />

        {/* Header */}
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#dfe7e2] pb-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#095c7d]" />
            <div>
              <h3 className="text-base font-extrabold text-[#17211b]">
                Nhập nhanh Báo cáo ngày từ Ảnh / PDF / Viết tay / Zalo
              </h3>
              <p className="text-xs text-[#55665c]">
                AI trích xuất đúng số lượng máy, nhân công, vật tư và tự động quy đổi công việc ngắn gọn sang BOQ chi tiết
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
            {/* Input 1: Zalo / text notes */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#255d28]">
                  1. Dán tin nhắn Zalo hoặc ghi chú của kỹ sư hiện trường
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
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  'Ví dụ tin nhắn Zalo kỹ sư gửi cuối ngày:\n"Báo cáo ngày 03/12: Sáng nắng ráo. Tổ cống 10 người lắp 4 đốt cống D600 tuyến N1 và đổ 1 hố ga D600. Dùng 1 máy đào 1 ca 80L DO (các máy khác nghỉ). Nhập 30m3 cát đen. Nghiệm thu đạt."'
                }
                className="w-full rounded-xl border border-[#cfdcd3] bg-white px-3 py-2.5 text-sm leading-relaxed outline-none focus:border-[#117ba4]"
              />
            </div>

            {/* Input 2: Image / Handwriting / PDF */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#255d28]">
                  2. Tải ảnh chụp công trường, trang sổ viết tay hoặc file PDF (tối đa 5 tệp)
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="btn-3d-amber inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold"
                >
                  <Camera className="h-4 w-4" />
                  <span>Chụp sổ tay / Phiếu viết tay</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-3d-white inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold"
                >
                  <Upload className="h-4 w-4" />
                  <span>Chọn Ảnh / File PDF từ máy</span>
                </button>
                {onOpenDrivePicker && (
                  <button
                    type="button"
                    onClick={onOpenDrivePicker}
                    className="btn-3d-teal inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold"
                  >
                    <HardDrive className="h-4 w-4" />
                    <span>Chọn từ Google Drive</span>
                  </button>
                )}
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf,.txt"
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
                        {att.previewDataUrl ? (
                          <img
                            src={att.previewDataUrl}
                            alt={att.name}
                            className="h-11 w-11 shrink-0 rounded-lg border border-[#cfdcd3] object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#cfdcd3] bg-white text-[#095c7d]">
                            <FileText className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#17211b]">
                            {att.name}
                          </div>
                          <div className="text-[11px] text-[#55665c]">
                            {att.mimeType === 'application/pdf'
                              ? 'Tài liệu PDF'
                              : att.mimeType.startsWith('image/')
                                ? 'Hình ảnh / Viết tay'
                                : 'Văn bản'}{' '}
                            · {formatBytes(att.sizeBytes)}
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

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe7e2] pt-3">
              <span className="text-[11px] text-[#55665c]">
                Máy móc, nhân công và vật tư không phát sinh sẽ không được tự thêm vào báo cáo.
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
                  className="btn-3d-blue inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>AI đang đọc &amp; quy đổi BOQ...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Phân tích &amp; Quy đổi BOQ</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Preview & Edit Step */
          <div className="space-y-4">
            {parsed.confidenceNote && (
              <div className="rounded-xl border border-[#c7decb] bg-[#f0f7f1] px-3.5 py-2.5 text-xs text-[#255d28]">
                <strong>Nhận diện AI:</strong> {parsed.confidenceNote}
              </div>
            )}

            {/* Target Date & Merge Mode */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#255d28]">
                  Ngày điền vào Báo cáo hằng ngày
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 font-mono text-xs font-bold outline-none focus:border-[#3b7a3e]"
                />
                {parsed.detectedDate && parsed.detectedDate !== currentDate && (
                  <div className="mt-1 text-[11px] font-semibold text-[#095c7d]">
                    AI nhận diện ngày trong tài liệu: {fmtDateVn(parsed.detectedDate)}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#255d28]">
                  Cách điền vào phiếu ngày
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setApplyMode('replace')}
                    className={`flex-1 cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                      applyMode === 'replace' ? 'btn-3d-green' : 'btn-3d-slate'
                    }`}
                  >
                    Đúng theo AI (Bỏ mặc định)
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyMode('append')}
                    className={`flex-1 cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                      applyMode === 'append' ? 'btn-3d-blue' : 'btn-3d-slate'
                    }`}
                  >
                    Cộng thêm vào dòng cũ
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {/* Weather & Meta */}
              <label className="flex items-start gap-2.5 rounded-xl border border-[#dfe7e2] bg-white p-3">
                <input
                  type="checkbox"
                  checked={sections.weatherAndMeta}
                  onChange={(e) =>
                    setSections((s) => ({ ...s, weatherAndMeta: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 accent-[#255d28]"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-bold text-[#17211b]">
                    Thời tiết, Kỹ sư lập &amp; Ghi chú hiện trường
                  </div>
                  <div className="mt-1 text-[#4d6154]">
                    {parsed.weatherMorning || parsed.weatherAfternoon ? (
                      <span>
                        Thời tiết: {parsed.weatherMorning || '—'} /{' '}
                        {parsed.weatherAfternoon || '—'}
                      </span>
                    ) : (
                      <span>Không nêu thông tin thời tiết mới</span>
                    )}
                    {parsed.engineerName && ` · Kỹ sư: ${parsed.engineerName}`}
                    {parsed.siteIssueNote && (
                      <div className="mt-1 text-[#17211b]">
                        Ghi chú: {parsed.siteIssueNote}
                      </div>
                    )}
                  </div>
                </div>
              </label>

              {/* Command Staff */}
              {parsed.commandStaff.length > 0 && (
                <label className="flex items-start gap-2.5 rounded-xl border border-[#dfe7e2] bg-white p-3">
                  <input
                    type="checkbox"
                    checked={sections.commandStaff}
                    onChange={(e) =>
                      setSections((s) => ({ ...s, commandStaff: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 accent-[#255d28]"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="font-bold text-[#17211b]">
                      Ban chỉ huy ({parsed.commandStaff.length} người)
                    </div>
                    <div className="mt-1 text-[#4d6154]">
                      {parsed.commandStaff
                        .map((m) => `${m.fullName} (${m.role})`)
                        .join(' · ')}
                    </div>
                  </div>
                </label>
              )}

              {/* Crews (editable & strict) */}
              <div className="rounded-xl border border-[#dfe7e2] bg-white p-3">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#17211b]">
                  <input
                    type="checkbox"
                    checked={sections.crews}
                    onChange={(e) =>
                      setSections((s) => ({ ...s, crews: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#255d28]"
                  />
                  <span>
                    Nhân công thực tế ({editedCrews.length} tổ —{' '}
                    {editedCrews.reduce((s, c) => s + c.actual, 0)} người)
                  </span>
                </label>
                {sections.crews && (
                  <div className="mt-2 space-y-1.5">
                    {editedCrews.length === 0 ? (
                      <div className="text-xs text-[#6b7d72]">
                        Không ghi nhận nhân công trong tài liệu — các tổ không dùng sẽ không hiển thị.
                      </div>
                    ) : (
                      editedCrews.map((c, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center gap-2 rounded-lg border border-[#ebf1ed] bg-[#f9fbfa] px-2.5 py-1.5 text-xs"
                        >
                          <span className="min-w-[140px] flex-1 font-bold text-[#17211b]">
                            {c.crewName}
                          </span>
                          <label className="flex items-center gap-1 text-[#55665c]">
                            <span>TT:</span>
                            <input
                              type="number"
                              min={0}
                              value={c.actual}
                              onChange={(e) => {
                                const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                                setEditedCrews((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, actual: val } : row
                                  )
                                );
                              }}
                              className="w-14 rounded border border-[#cfdcd3] bg-white px-1.5 py-0.5 text-right font-mono font-bold tabular-nums"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[#55665c]">
                            <span>KH:</span>
                            <input
                              type="number"
                              min={0}
                              value={c.planned}
                              onChange={(e) => {
                                const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                                setEditedCrews((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, planned: val } : row
                                  )
                                );
                              }}
                              className="w-14 rounded border border-[#cfdcd3] bg-white px-1.5 py-0.5 text-right font-mono font-bold tabular-nums"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditedCrews((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="btn-3d-rose cursor-pointer rounded-lg p-1.5"
                            aria-label="Xóa tổ"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Equipment (editable & strict) */}
              <div className="rounded-xl border border-[#dfe7e2] bg-white p-3">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#17211b]">
                  <input
                    type="checkbox"
                    checked={sections.equipment}
                    onChange={(e) =>
                      setSections((s) => ({ ...s, equipment: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#255d28]"
                  />
                  <span>
                    Máy móc &amp; Nhiên liệu thực tế ({editedEquipment.length} loại máy)
                  </span>
                </label>
                {sections.equipment && (
                  <div className="mt-2 space-y-1.5">
                    {editedEquipment.length === 0 ? (
                      <div className="text-xs text-[#6b7d72]">
                        Không dùng máy móc — các máy không hoạt động sẽ không hiển thị.
                      </div>
                    ) : (
                      editedEquipment.map((eq, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center gap-2 rounded-lg border border-[#ebf1ed] bg-[#f9fbfa] px-2.5 py-1.5 text-xs"
                        >
                          <span className="min-w-[140px] flex-1 font-bold text-[#17211b]">
                            {eq.machineName}
                          </span>
                          <label className="flex items-center gap-1 text-[#55665c]">
                            <span>SL:</span>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={eq.count}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setEditedEquipment((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, count: val } : row
                                  )
                                );
                              }}
                              className="w-12 rounded border border-[#cfdcd3] bg-white px-1.5 py-0.5 text-right font-mono font-bold tabular-nums"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[#55665c]">
                            <span>{eq.unitTime}:</span>
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={eq.shiftsOrHours}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setEditedEquipment((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, shiftsOrHours: val } : row
                                  )
                                );
                              }}
                              className="w-12 rounded border border-[#cfdcd3] bg-white px-1.5 py-0.5 text-right font-mono font-bold tabular-nums"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[#55665c]">
                            <span>{eq.fuelType}:</span>
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={eq.fuelUsed}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setEditedEquipment((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, fuelUsed: val } : row
                                  )
                                );
                              }}
                              className="w-14 rounded border border-[#cfdcd3] bg-white px-1.5 py-0.5 text-right font-mono font-bold tabular-nums"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditedEquipment((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="btn-3d-rose cursor-pointer rounded-lg p-1.5"
                            aria-label="Xóa máy"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Materials (editable & strict) */}
              <div className="rounded-xl border border-[#dfe7e2] bg-white p-3">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#17211b]">
                  <input
                    type="checkbox"
                    checked={sections.materials}
                    onChange={(e) =>
                      setSections((s) => ({ ...s, materials: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#255d28]"
                  />
                  <span>
                    Vật tư nhập &amp; sử dụng ({editedMaterials.length} loại)
                  </span>
                </label>
                {sections.materials && (
                  <div className="mt-2 space-y-1.5">
                    {editedMaterials.length === 0 ? (
                      <div className="text-xs text-[#6b7d72]">
                        Không phát sinh nhập/xuất vật tư trong tài liệu.
                      </div>
                    ) : (
                      editedMaterials.map((m, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center gap-2 rounded-lg border border-[#ebf1ed] bg-[#f9fbfa] px-2.5 py-1.5 text-xs"
                        >
                          <span className="font-mono font-bold text-[#255d28]">{m.code}</span>
                          <span className="min-w-[130px] flex-1 font-bold text-[#17211b]">
                            {m.materialName} ({m.unit})
                          </span>
                          <label className="flex items-center gap-1 text-[#55665c]">
                            <span>Nhập:</span>
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={m.inQty}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setEditedMaterials((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, inQty: val } : row
                                  )
                                );
                              }}
                              className="w-16 rounded border border-[#cfdcd3] bg-white px-1.5 py-0.5 text-right font-mono font-bold tabular-nums"
                            />
                          </label>
                          <label className="flex items-center gap-1 text-[#55665c]">
                            <span>Dùng:</span>
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={m.usedQty}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setEditedMaterials((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, usedQty: val } : row
                                  )
                                );
                              }}
                              className="w-16 rounded border border-[#cfdcd3] bg-white px-1.5 py-0.5 text-right font-mono font-bold tabular-nums"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setEditedMaterials((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="btn-3d-rose cursor-pointer rounded-lg p-1.5"
                            aria-label="Xóa vật tư"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Converted Engineering Field Tasks + Direct BOQ Works */}
              {(convertedTasks.length > 0 || editableBoqWorks.length > 0) && (
                <div className="rounded-xl border border-[#c7decb] bg-[#f4faf5] p-3">
                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-[#255d28]">
                    <input
                      type="checkbox"
                      checked={sections.boqWorks}
                      onChange={(e) =>
                        setSections((s) => ({ ...s, boqWorks: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#255d28]"
                    />
                    <span>
                      Quy đổi công việc sang BOQ chi tiết (
                      {convertedTasks.filter((t) => t.selected).length + editableBoqWorks.length}{' '}
                      nhóm công việc)
                    </span>
                  </label>

                  {sections.boqWorks && (
                    <div className="mt-2.5 space-y-2.5">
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
                              {ct.rows.length} đầu mục BOQ
                            </span>
                          </label>
                          <div className="mt-1 pl-5 text-[11px] font-semibold text-[#255d28]">
                            {ct.conversionLabel}
                          </div>
                          {ct.rows.length > 0 && ct.selected && (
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

                      {editableBoqWorks.map((w, idx) => (
                        <div
                          key={`bw_${idx}`}
                          className="grid grid-cols-1 gap-2 rounded-lg border border-[#dfe7e2] bg-white p-2.5 text-xs sm:grid-cols-12 sm:items-center"
                        >
                          <div className="sm:col-span-5">
                            <div className="font-bold text-[#17211b]">{w.title}</div>
                            <div className="text-[11px] text-[#55665c]">
                              KL: <strong className="font-mono">{fmtNum(w.qty, 2)}</strong> {w.unit}
                              {w.note ? ` · ${w.note}` : ''}
                            </div>
                          </div>
                          <div className="sm:col-span-7">
                            <select
                              value={String(w.boqRowR || 0)}
                              onChange={(e) => {
                                const nextR = Number(e.target.value) || 0;
                                setEditableBoqWorks((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, boqRowR: nextR } : item
                                  )
                                );
                              }}
                              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                            >
                              <option value="0">
                                — Không gắn vào mã BOQ (lưu vào ghi chú ngày) —
                              </option>
                              {boq.map((b) => (
                                <option key={b.r} value={String(b.r)}>
                                  {b.stt} · {b.name} ({b.unit})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Acceptances */}
              {parsed.acceptances.length > 0 && (
                <label className="flex items-start gap-2.5 rounded-xl border border-[#dfe7e2] bg-white p-3">
                  <input
                    type="checkbox"
                    checked={sections.acceptances}
                    onChange={(e) =>
                      setSections((s) => ({ ...s, acceptances: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 accent-[#255d28]"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="font-bold text-[#17211b]">
                      Nghiệm thu công việc hoàn thành ({parsed.acceptances.length} mục)
                    </div>
                    <ul className="mt-1 space-y-0.5 text-[#4d6154]">
                      {parsed.acceptances.map((a, idx) => (
                        <li key={idx}>
                          • <strong>{a.workName}</strong> ({a.result})
                          {a.completedQty ? ` — ${a.completedQty}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                </label>
              )}

              {imageAttachments.length > 0 && (
                <label className="flex items-center gap-2.5 rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-3 text-xs font-semibold text-[#255d28]">
                  <input
                    type="checkbox"
                    checked={sections.attachImages}
                    onChange={(e) =>
                      setSections((s) => ({ ...s, attachImages: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#255d28]"
                  />
                  <ImagePlus className="h-4 w-4 shrink-0" />
                  <span>
                    Lưu kèm {imageAttachments.length} ảnh vừa tải vào mục Hình ảnh hiện trường của ngày
                  </span>
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe7e2] pt-3">
              <button
                type="button"
                onClick={() => setParsed(null)}
                className="btn-3d-slate inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại chỉnh sửa đầu vào</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmApply}
                className="btn-3d-green inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold"
              >
                <Check className="h-4 w-4" />
                <span>Điền tự động vào Báo cáo ngày {fmtDateVn(targetDate)}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
