import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import ExcelJS from 'exceljs';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
  'text/plain',
]);

const ALLOWED_SCHEDULE_MIME_TYPES = new Set([
  ...ALLOWED_MIME_TYPES,
  'text/csv',
  'application/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/octet-stream',
]);

const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file
const MAX_TEXT_CHARS = 30000;
const MAX_EXCEL_EXTRACTED_CHARS = 75000;

let cachedAi: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

interface IncomingAttachment {
  name?: string;
  mimeType?: string;
  base64Data?: string;
}

interface BoqCatalogHint {
  r: number;
  stt?: string;
  name: string;
  unit: string;
}

interface MaterialPresetHint {
  code?: string;
  materialName: string;
  unit?: string;
}

interface ParseDailyReportBody {
  rawText?: string;
  files?: IncomingAttachment[];
  context?: {
    projectName?: string;
    targetDate?: string;
    weatherOptions?: string[];
    crewPresets?: string[];
    equipmentPresets?: string[];
    materialPresets?: MaterialPresetHint[];
    boqCatalog?: BoqCatalogHint[];
  };
}

function normalizeMime(rawMime: string | undefined): string {
  const clean = String(rawMime || '')
    .trim()
    .toLowerCase()
    .split(';')[0];
  if (clean === 'image/jpg') return 'image/jpeg';
  return clean;
}

function estimateBase64Bytes(base64: string): number {
  const len = base64.length;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((len * 3) / 4) - padding;
}

function sanitizeJsonString(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

function safeStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function safeNum(val: unknown, min = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, num);
}

function safeOptNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function formatExcelCellValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    if (!Number.isFinite(val.getTime())) return '';
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? String(Math.round(val * 10000) / 10000) : '';
  }
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'string') {
    return val.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/\s+/g, ' ').trim();
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('result' in obj && obj.result !== undefined) {
      return formatExcelCellValue(obj.result);
    }
    if (Array.isArray(obj.richText)) {
      return obj.richText
        .map((rt) => (typeof (rt as { text?: unknown })?.text === 'string' ? (rt as { text: string }).text : ''))
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
    }
    if (typeof obj.text === 'string') {
      return obj.text.replace(/\s+/g, ' ').trim();
    }
    if (typeof obj.formula === 'string') {
      return '';
    }
  }
  return '';
}

async function extractXlsxText(buffer: Buffer, fileName: string): Promise<string> {
  // Check ZIP signature PK
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new Error('INVALID_XLSX_ZIP');
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);

  const lines: string[] = [`=== TỆP EXCEL: ${fileName} ===`];
  let totalChars = lines[0].length;
  const sheets = wb.worksheets.slice(0, 12);

  for (const sheet of sheets) {
    if (totalChars >= MAX_EXCEL_EXTRACTED_CHARS) break;
    const headerLine = `\n--- SHEET: ${sheet.name} (rows=${sheet.rowCount}) ---`;
    lines.push(headerLine);
    totalChars += headerLine.length;

    let nonEmptyRows = 0;
    const maxRow = Math.min(sheet.rowCount || 0, 750);
    for (let r = 1; r <= maxRow; r++) {
      const row = sheet.getRow(r);
      const maxCol = Math.min(row.cellCount || 0, 40);
      if (maxCol === 0) continue;
      const cells: string[] = [];
      let hasData = false;
      for (let c = 1; c <= maxCol; c++) {
        const text = formatExcelCellValue(row.getCell(c).value);
        if (text) hasData = true;
        cells.push(text);
      }
      if (!hasData) continue;
      // Trim trailing empty cells
      while (cells.length > 0 && cells[cells.length - 1] === '') {
        cells.pop();
      }
      const rowStr = `R${r}: ${cells.join(' | ')}`;
      if (totalChars + rowStr.length + 1 > MAX_EXCEL_EXTRACTED_CHARS) {
        lines.push('... (Đã rút gọn phần còn lại do vượt giới hạn độ dài bảng)');
        totalChars = MAX_EXCEL_EXTRACTED_CHARS;
        break;
      }
      lines.push(rowStr);
      totalChars += rowStr.length + 1;
      nonEmptyRows++;
      if (nonEmptyRows >= 650) break;
    }
  }

  return lines.join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/parse-daily-report', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as ParseDailyReportBody;
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    const files = Array.isArray(body.files) ? body.files : [];

    if (!rawText && files.length === 0) {
      res.status(400).json({
        error: 'Vui lòng dán tin nhắn Zalo / ghi chú hoặc tải lên ít nhất 1 ảnh / file PDF.',
      });
      return;
    }

    if (rawText.length > MAX_TEXT_CHARS) {
      res.status(400).json({
        error: `Nội dung văn bản vượt quá giới hạn ${MAX_TEXT_CHARS.toLocaleString('vi-VN')} ký tự.`,
      });
      return;
    }

    if (files.length > MAX_FILES) {
      res.status(400).json({
        error: `Chỉ hỗ trợ tối đa ${MAX_FILES} tệp (ảnh/PDF) trong một lần phân tích.`,
      });
      return;
    }

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    for (const file of files) {
      const mimeType = normalizeMime(file?.mimeType);
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: `Định dạng tệp "${mimeType || 'không rõ'}" chưa được hỗ trợ. Hỗ trợ: JPG, PNG, WEBP, HEIC, PDF, TXT.`,
        });
        return;
      }
      const rawBase64 = typeof file?.base64Data === 'string' ? file.base64Data.trim() : '';
      const cleanBase64 = rawBase64.includes(',')
        ? rawBase64.slice(rawBase64.indexOf(',') + 1)
        : rawBase64;
      if (!cleanBase64) {
        res.status(400).json({
          error: `Tệp "${safeStr(file?.name, 80) || 'đính kèm'}" bị rỗng hoặc không đọc được.`,
        });
        return;
      }
      if (estimateBase64Bytes(cleanBase64) > MAX_FILE_BYTES) {
        res.status(413).json({
          error: `Tệp "${safeStr(file?.name, 80) || 'đính kèm'}" vượt quá 10MB. Vui lòng chọn tệp nhỏ hơn.`,
        });
        return;
      }

      if (mimeType === 'text/plain') {
        const decodedTxt = Buffer.from(cleanBase64, 'base64').toString('utf8').slice(0, 15000);
        parts.push({
          text: `--- NỘI DUNG TỆP VĂN BẢN (${safeStr(file?.name, 80) || 'file.txt'}) ---\n${decodedTxt}`,
        });
      } else {
        parts.push({
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        });
      }
    }

    const ctx = body.context || {};
    const projectName = safeStr(ctx.projectName, 160) || 'Công trình Hà Xanh House';
    const targetDate = safeStr(ctx.targetDate, 20);
    const weatherOptions = Array.isArray(ctx.weatherOptions)
      ? ctx.weatherOptions.slice(0, 12).map((w) => safeStr(w, 60)).filter(Boolean)
      : [];
    const crewPresets = Array.isArray(ctx.crewPresets)
      ? ctx.crewPresets.slice(0, 20).map((c) => safeStr(c, 120)).filter(Boolean)
      : [];
    const equipmentPresets = Array.isArray(ctx.equipmentPresets)
      ? ctx.equipmentPresets.slice(0, 25).map((e) => safeStr(e, 120)).filter(Boolean)
      : [];
    const materialPresets = Array.isArray(ctx.materialPresets)
      ? ctx.materialPresets.slice(0, 30).map((m) => ({
          code: safeStr(m.code, 24),
          materialName: safeStr(m.materialName, 120),
          unit: safeStr(m.unit, 20),
        }))
      : [];
    const boqCatalog = Array.isArray(ctx.boqCatalog)
      ? ctx.boqCatalog.slice(0, 180).map((b) => ({
          r: Math.round(Number(b.r) || 0),
          stt: safeStr(b.stt, 24),
          name: safeStr(b.name, 140),
          unit: safeStr(b.unit, 20),
        }))
      : [];

    const contextPrompt = [
      `Dự án đang mở: ${projectName}`,
      targetDate ? `Ngày mặc định đang chọn trên phiếu: ${targetDate}` : '',
      weatherOptions.length > 0
        ? `Danh sách thời tiết chuẩn: ${weatherOptions.join(' | ')}`
        : '',
      crewPresets.length > 0
        ? `Tổ đội nhân công mẫu của dự án: ${crewPresets.join(' | ')}`
        : '',
      equipmentPresets.length > 0
        ? `Máy móc thi công mẫu của dự án: ${equipmentPresets.join(' | ')}`
        : '',
      materialPresets.length > 0
        ? `Danh mục vật tư mẫu (Mã | Tên | ĐVT):\n${materialPresets
            .map((m) => `- ${m.code}: ${m.materialName} (${m.unit})`)
            .join('\n')}`
        : '',
      boqCatalog.length > 0
        ? `Danh mục BOQ hợp đồng để đối chiếu mã r (r | STT | Tên công việc | ĐVT):\n${boqCatalog
            .map((b) => `- r=${b.r} | ${b.stt} | ${b.name} | ${b.unit}`)
            .join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const userPrompt = [
      'Hãy đọc thật kỹ hình ảnh, chữ viết tay, file PDF hoặc tin nhắn Zalo đính kèm dưới đây và trích xuất CHÍNH XÁC toàn bộ thông tin thi công trong ngày thành JSON theo đúng schema.',
      'QUY TẮC BẮT BUỘC VỀ ĐỘ CHÍNH XÁC (RẤT QUAN TRỌNG):',
      '1. TUYỆT ĐỐI KHÔNG BỊA ĐẶT HOẶC SUY DIỄN THÊM MÁY MÓC, NHÂN CÔNG, VẬT TƯ: Chỉ trích xuất đúng loại máy, tổ nhân công và vật tư THỰC SỰ có trong tài liệu/tin nhắn.',
      '2. KHÔNG DÙNG = KHÔNG THỂ HIỆN HOẶC ĐỂ 0: Nếu tin nhắn/ảnh ghi rõ "không dùng máy", "nghỉ", hoặc một máy/nhân công/vật tư trong bảng có giá trị 0 hoặc gạch ngang (-), KHÔNG đưa vào danh sách hoặc đặt count=0, actual=0, planned=0, inQty=0, usedQty=0. Không tự chép danh sách máy mẫu hay tổ đội mẫu vào kết quả nếu ngày đó không dùng.',
      '3. ĐÚNG SỐ LƯỢNG MÁY & NHIÊN LIỆU (equipment): Đọc kỹ số lượng máy (ví dụ: "2 máy đào", "1 xe lu", "3 đầm cóc"), số ca hoặc giờ ("1 ca", "4 giờ", "nửa ca" = 0.5 ca), loại nhiên liệu ("Dầu DO", "Xăng", "Điện", hoặc "Không dùng") và lượng tiêu hao/cấp thêm. Nếu máy không ghi rõ tiêu hao nhiên liệu thì đặt fuelUsed=0 (không tự bịa số lít).',
      '4. ĐÚNG NHÂN CÔNG (crews): Chỉ trích xuất các tổ/nhóm nhân công thực sự có mặt hoặc được nêu. Nếu ghi "12 công nhân" hoặc "tổ cống 10 người", điền actual=10, planned=10 (không tách ra nhiều tổ giả). Nếu ghi "10/12 người" thì actual=10, planned=12.',
      '5. ĐÚNG VẬT TƯ (materials): Chỉ liệt kê những vật tư thực sự có nhập (inQty) hoặc sử dụng (usedQty) > 0 được nêu trong tin nhắn/phiếu giao hàng. Đối chiếu code (VT-01...) và unit với danh mục vật tư mẫu nếu phù hợp.',
      '6. PHÂN TÍCH QUY ĐỔI CÔNG VIỆC ĐƠN GIẢN SANG BOQ (fieldTasks): Kỹ sư hiện trường thường viết ngắn gọn (không viết đủ chi tiết đào/đắp/lót/mối nối như BOQ). Hãy tách từng đầu việc thi công ngoài hiện trường vào mảng fieldTasks để phần mềm quy đổi bằng công thức kỹ thuật chuẩn:',
      '   - "cong": Lắp đặt cống tròn BTCT (ghi rõ diameterMm = 400|600|800|1000|1200; nếu ghi theo số đốt thì ghi segmentsOrCount và pieceLengthM=2.5; nếu ghi theo mét dài thì ghi lengthM; ghi tuyenHint nếu có tên tuyến/hố ga).',
      '   - "hoga": Xây/đổ bê tông/lắp đặt hố ga thoát nước mưa (diameterMm = 400|600|800|1000|1200; segmentsOrCount = số hố ga; tuyenHint = tên hố ga/tuyến nếu có).',
      '   - "thoat_nuoc_thai_ong": Lắp đặt cống/ống uPVC hoặc HDPE thoát nước thải (diameterMm = 200 hoặc 315; lengthM hoặc segmentsOrCount + pieceLengthM=6; widthM nếu có bề rộng rãnh).',
      '   - "thoat_nuoc_thai_ga": Hố ga thoát nước thải (segmentsOrCount = số ga).',
      '   - "duong": Thi công đường giao thông: đắp cát K98, rải cấp phối đá dăm (CPĐD), thảm bê tông nhựa... (ghi lengthM, widthM, thicknessM (vd 15cm = 0.15) nếu có kích thước dài x rộng x dày; hoặc ghi areaM2 nếu chỉ ghi diện tích m2; hoặc directQty nếu chỉ ghi m3; tuyenHint mô tả lớp kết cấu như "đắp cát K98", "CPĐD", "bê tông nhựa").',
      '   - "via_he": Vỉa hè & Bó vỉa (nếu bó vỉa tính mét dài thì ghi lengthM và tuyenHint="bó vỉa"; nếu lát vỉa hè/bê tông vỉa hè thì ghi lengthM, widthM hoặc areaM2 và tuyenHint="vỉa hè").',
      '   - "khac": Các công việc khác có thể gắn trực tiếp 1-1 vào một đầu mục trong danh mục BOQ hợp đồng (điền boqRowR = số r khớp nhất, directQty = khối lượng). Nếu không khớp mục nào trong BOQ thì boqRowR = 0.',
      '   (Ngoài ra vẫn có thể điền boqWorks chỉ khi có công việc trực tiếp 1-1 không thuộc 6 nhóm trên).',
      '7. Ngày báo cáo (detectedDate): chuyển về YYYY-MM-DD nếu tài liệu có ghi ngày; không nêu ngày thì trả về "".',
      '8. Thời tiết (weatherMorning, weatherAfternoon): ánh xạ về danh sách thời tiết chuẩn nếu khớp ý, nếu không nói rõ thì để "".',
      '9. Ban chỉ huy (commandStaff) & Nghiệm thu (acceptances): chỉ điền nếu thực sự có tên/nội dung được nêu.',
      '',
      '--- NGỮ CẢNH DỰ ÁN ---',
      contextPrompt,
      rawText ? `\n--- TIN NHẮN ZALO / GHI CHÚ KỸ SƯ ---\n${rawText}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    parts.push({ text: userPrompt });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'Bạn là kỹ sư hiện trường và kỹ sư QS trưởng tại Công ty TNHH Hà Xanh House. Bạn đọc cực kỳ chính xác chữ viết tay, ảnh chụp phiếu, PDF và tin nhắn Zalo công trường. Bạn TUYỆT ĐỐI trung thực với số liệu: máy/người/vật tư nào không dùng thì không tự thêm hoặc để 0; đồng thời tách chuẩn các đầu việc thi công ngắn gọn để phần mềm quy đổi chính xác sang toàn bộ các đầu mục BOQ (đào máy 90%, đào thủ công 10%, lót móng, đắp cát, vận chuyển đất, bê tông, ván khuôn, cốt thép...).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedDate: { type: Type.STRING },
              weatherMorning: { type: Type.STRING },
              weatherAfternoon: { type: Type.STRING },
              temperature: { type: Type.STRING },
              weatherNote: { type: Type.STRING },
              engineerName: { type: Type.STRING },
              siteIssueNote: { type: Type.STRING },
              confidenceNote: { type: Type.STRING },
              commandStaff: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    fullName: { type: Type.STRING },
                    role: { type: Type.STRING },
                  },
                  required: ['fullName', 'role'],
                },
              },
              crews: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    crewName: { type: Type.STRING },
                    planned: { type: Type.NUMBER },
                    actual: { type: Type.NUMBER },
                    workContent: { type: Type.STRING },
                  },
                  required: ['crewName', 'planned', 'actual', 'workContent'],
                },
              },
              equipment: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    machineName: { type: Type.STRING },
                    count: { type: Type.NUMBER },
                    shiftsOrHours: { type: Type.NUMBER },
                    unitTime: { type: Type.STRING },
                    fuelType: { type: Type.STRING },
                    fuelUsed: { type: Type.NUMBER },
                    fuelRefilled: { type: Type.NUMBER },
                    note: { type: Type.STRING },
                  },
                  required: ['machineName', 'count', 'shiftsOrHours', 'unitTime', 'fuelType'],
                },
              },
              materials: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    materialName: { type: Type.STRING },
                    unit: { type: Type.STRING },
                    inQty: { type: Type.NUMBER },
                    usedQty: { type: Type.NUMBER },
                    supplierOrNote: { type: Type.STRING },
                  },
                  required: ['materialName', 'unit', 'inQty', 'usedQty'],
                },
              },
              fieldTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kind: { type: Type.STRING },
                    title: { type: Type.STRING },
                    diameterMm: { type: Type.NUMBER },
                    segmentsOrCount: { type: Type.NUMBER },
                    pieceLengthM: { type: Type.NUMBER },
                    lengthM: { type: Type.NUMBER },
                    widthM: { type: Type.NUMBER },
                    thicknessM: { type: Type.NUMBER },
                    areaM2: { type: Type.NUMBER },
                    directQty: { type: Type.NUMBER },
                    boqRowR: { type: Type.INTEGER },
                    unit: { type: Type.STRING },
                    tuyenHint: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ['kind', 'title'],
                },
              },
              boqWorks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    boqRowR: { type: Type.INTEGER },
                    boqName: { type: Type.STRING },
                    unit: { type: Type.STRING },
                    qty: { type: Type.NUMBER },
                    note: { type: Type.STRING },
                  },
                  required: ['title', 'boqRowR', 'qty'],
                },
              },
              acceptances: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    workName: { type: Type.STRING },
                    location: { type: Type.STRING },
                    completedQty: { type: Type.STRING },
                    acceptanceTime: { type: Type.STRING },
                    tvgsPerson: { type: Type.STRING },
                    result: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ['workName', 'result'],
                },
              },
            },
          },
        },
      });

      const rawJson = sanitizeJsonString(response.text || '{}');
      const parsedRaw = JSON.parse(rawJson) as Record<string, unknown>;

      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(safeStr(parsedRaw.detectedDate, 20))
        ? safeStr(parsedRaw.detectedDate, 20)
        : '';

      const validFuelTypes = new Set(['Dầu DO', 'Xăng', 'Điện', 'Không dùng']);
      const validResults = new Set([
        'Đạt - Nghiệm thu',
        'Đạt có điều kiện',
        'Chưa đạt - Làm lại',
        'Đang chờ TVGS',
      ]);
      const validFieldTaskKinds = new Set([
        'cong',
        'hoga',
        'thoat_nuoc_thai_ong',
        'thoat_nuoc_thai_ga',
        'duong',
        'via_he',
        'khac',
      ]);

      const parsed = {
        detectedDate: validDate,
        weatherMorning: safeStr(parsedRaw.weatherMorning, 80),
        weatherAfternoon: safeStr(parsedRaw.weatherAfternoon, 80),
        temperature: safeStr(parsedRaw.temperature, 60),
        weatherNote: safeStr(parsedRaw.weatherNote, 300),
        engineerName: safeStr(parsedRaw.engineerName, 120),
        siteIssueNote: safeStr(parsedRaw.siteIssueNote, 1500),
        confidenceNote: safeStr(parsedRaw.confidenceNote, 400),
        commandStaff: Array.isArray(parsedRaw.commandStaff)
          ? parsedRaw.commandStaff
              .slice(0, 20)
              .map((m: Record<string, unknown>) => ({
                fullName: safeStr(m?.fullName, 120),
                role: safeStr(m?.role, 120) || 'Kỹ sư hiện trường',
              }))
              .filter((m) => m.fullName)
          : [],
        crews: Array.isArray(parsedRaw.crews)
          ? parsedRaw.crews
              .slice(0, 25)
              .map((c: Record<string, unknown>) => ({
                crewName: safeStr(c?.crewName, 160) || 'Tổ thi công',
                planned: Math.round(safeNum(c?.planned, 0)),
                actual: Math.round(safeNum(c?.actual, 0)),
                workContent: safeStr(c?.workContent, 400),
              }))
              .filter((c) => c.crewName && (c.actual > 0 || c.planned > 0))
          : [],
        equipment: Array.isArray(parsedRaw.equipment)
          ? parsedRaw.equipment
              .slice(0, 30)
              .map((eq: Record<string, unknown>) => {
                const rawUnit = safeStr(eq?.unitTime, 10);
                const rawFuel = safeStr(eq?.fuelType, 20);
                return {
                  machineName: safeStr(eq?.machineName, 160) || 'Máy thi công',
                  count: safeNum(eq?.count, 0),
                  shiftsOrHours: safeNum(eq?.shiftsOrHours, 0),
                  unitTime: rawUnit === 'giờ' ? ('giờ' as const) : ('ca' as const),
                  fuelType: validFuelTypes.has(rawFuel)
                    ? (rawFuel as 'Dầu DO' | 'Xăng' | 'Điện' | 'Không dùng')
                    : ('Dầu DO' as const),
                  fuelUsed: safeNum(eq?.fuelUsed, 0),
                  fuelRefilled: safeNum(eq?.fuelRefilled, 0),
                  note: safeStr(eq?.note, 300),
                };
              })
              .filter(
                (eq) =>
                  eq.machineName &&
                  (eq.count > 0 || eq.shiftsOrHours > 0 || eq.fuelUsed > 0 || eq.fuelRefilled > 0)
              )
          : [],
        materials: Array.isArray(parsedRaw.materials)
          ? parsedRaw.materials
              .slice(0, 40)
              .map((m: Record<string, unknown>, idx: number) => ({
                code: safeStr(m?.code, 24) || `VT-${String(idx + 1).padStart(2, '0')}`,
                materialName: safeStr(m?.materialName, 160),
                unit: safeStr(m?.unit, 24) || 'm3',
                inQty: safeNum(m?.inQty, 0),
                usedQty: safeNum(m?.usedQty, 0),
                supplierOrNote: safeStr(m?.supplierOrNote, 300),
              }))
              .filter((m) => m.materialName && (m.inQty > 0 || m.usedQty > 0))
          : [],
        fieldTasks: Array.isArray(parsedRaw.fieldTasks)
          ? parsedRaw.fieldTasks
              .slice(0, 30)
              .map((t: Record<string, unknown>) => {
                const rawKind = safeStr(t?.kind, 40);
                return {
                  kind: validFieldTaskKinds.has(rawKind)
                    ? (rawKind as
                        | 'cong'
                        | 'hoga'
                        | 'thoat_nuoc_thai_ong'
                        | 'thoat_nuoc_thai_ga'
                        | 'duong'
                        | 'via_he'
                        | 'khac')
                    : ('khac' as const),
                  title: safeStr(t?.title, 200) || 'Công việc hiện trường',
                  diameterMm: safeNum(t?.diameterMm, 0),
                  segmentsOrCount: safeNum(t?.segmentsOrCount, 0),
                  pieceLengthM: safeNum(t?.pieceLengthM, 0),
                  lengthM: safeNum(t?.lengthM, 0),
                  widthM: safeNum(t?.widthM, 0),
                  thicknessM: safeNum(t?.thicknessM, 0),
                  areaM2: safeNum(t?.areaM2, 0),
                  directQty: safeNum(t?.directQty, 0),
                  boqRowR: Math.max(0, Math.round(Number(t?.boqRowR) || 0)),
                  unit: safeStr(t?.unit, 24),
                  tuyenHint: safeStr(t?.tuyenHint, 160),
                  note: safeStr(t?.note, 300),
                };
              })
              .filter(
                (t) =>
                  t.title &&
                  (t.segmentsOrCount > 0 ||
                    t.lengthM > 0 ||
                    t.areaM2 > 0 ||
                    t.directQty > 0 ||
                    t.boqRowR > 0)
              )
          : [],
        boqWorks: Array.isArray(parsedRaw.boqWorks)
          ? parsedRaw.boqWorks
              .slice(0, 40)
              .map((w: Record<string, unknown>) => ({
                title: safeStr(w?.title, 200) || safeStr(w?.boqName, 200) || 'Công việc hiện trường',
                boqRowR: Math.max(0, Math.round(Number(w?.boqRowR) || 0)),
                boqName: safeStr(w?.boqName, 200),
                unit: safeStr(w?.unit, 24),
                qty: safeNum(w?.qty, 0),
                note: safeStr(w?.note, 300),
              }))
              .filter((w) => w.qty > 0 && w.title)
          : [],
        acceptances: Array.isArray(parsedRaw.acceptances)
          ? parsedRaw.acceptances
              .slice(0, 25)
              .map((a: Record<string, unknown>) => {
                const rawRes = safeStr(a?.result, 40);
                return {
                  workName: safeStr(a?.workName, 200),
                  location: safeStr(a?.location, 160),
                  completedQty: safeStr(a?.completedQty, 120),
                  acceptanceTime: safeStr(a?.acceptanceTime, 20) || '16:30',
                  tvgsPerson: safeStr(a?.tvgsPerson, 120),
                  result: validResults.has(rawRes)
                    ? (rawRes as
                        | 'Đạt - Nghiệm thu'
                        | 'Đạt có điều kiện'
                        | 'Chưa đạt - Làm lại'
                        | 'Đang chờ TVGS')
                    : ('Đạt - Nghiệm thu' as const),
                  note: safeStr(a?.note, 300),
                };
              })
              .filter((a) => a.workName)
          : [],
      };

      res.json({ parsed });
    } catch (error) {
      const errObj = error as { status?: number; message?: string };
      const msg = String(errObj?.message || '');
      if (errObj?.status === 403 || errObj?.status === 400 || /API_KEY/i.test(msg)) {
        res.status(errObj.status || 400).json({
          error:
            'Khóa Gemini API chưa hợp lệ hoặc chưa được kích hoạt. Vui lòng kiểm tra Settings > Secrets.',
        });
        return;
      }
      if (errObj?.status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
        res.status(429).json({
          error: 'Hệ thống AI đang quá tải lượt gọi. Vui lòng thử lại sau ít phút.',
        });
        return;
      }
      console.error('Error parsing daily report with Gemini:', msg);
      res.status(500).json({
        error: 'Không thể phân tích tài liệu lúc này. Vui lòng kiểm tra định dạng tệp và thử lại.',
      });
    }
  });

  app.post('/api/ai/parse-schedule-boq', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as {
      rawText?: string;
      files?: IncomingAttachment[];
      context?: {
        projectName?: string;
        currentDate?: string;
        currentSchedule?: {
          startDate?: string;
          contractEndDate?: string;
          extendedEndDate?: string;
          extensionDays?: number;
          status?: string;
        };
        boqCatalog?: Array<{
          r: number;
          stt?: string;
          name: string;
          unit: string;
          hd?: number;
          currentCum?: number;
          varQty?: number;
          unitPrice?: number;
        }>;
      };
    };

    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
    const files = Array.isArray(body.files) ? body.files : [];

    if (!rawText && files.length === 0) {
      res.status(400).json({
        error: 'Vui lòng tải lên tệp Excel (.xlsx/.csv) hoặc PDF tiến độ cập nhật (hoặc dán bảng tiến độ).',
      });
      return;
    }

    if (rawText.length > MAX_TEXT_CHARS) {
      res.status(400).json({
        error: `Nội dung văn bản vượt quá giới hạn ${MAX_TEXT_CHARS.toLocaleString('vi-VN')} ký tự.`,
      });
      return;
    }

    if (files.length > MAX_FILES) {
      res.status(400).json({
        error: `Chỉ hỗ trợ tối đa ${MAX_FILES} tệp trong một lần phân tích tiến độ.`,
      });
      return;
    }

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    for (const file of files) {
      const fileName = safeStr(file?.name, 120) || 'schedule_file';
      const lowerName = fileName.toLowerCase();
      const mimeType = normalizeMime(file?.mimeType);

      const isXlsx =
        lowerName.endsWith('.xlsx') ||
        mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const isLegacyXls =
        lowerName.endsWith('.xls') || mimeType === 'application/vnd.ms-excel';
      const isCsv =
        lowerName.endsWith('.csv') ||
        mimeType === 'text/csv' ||
        mimeType === 'application/csv';
      const isPdf = lowerName.endsWith('.pdf') || mimeType === 'application/pdf';
      const isTxt = lowerName.endsWith('.txt') || mimeType === 'text/plain';
      const isImage = mimeType.startsWith('image/') && ALLOWED_MIME_TYPES.has(mimeType);

      if (
        !isXlsx &&
        !isLegacyXls &&
        !isCsv &&
        !isPdf &&
        !isTxt &&
        !isImage &&
        !ALLOWED_SCHEDULE_MIME_TYPES.has(mimeType)
      ) {
        res.status(400).json({
          error: `Định dạng tệp "${fileName}" chưa được hỗ trợ. Hỗ trợ: Excel (.xlsx, .csv), PDF, Ảnh chụp bảng tiến độ, TXT.`,
        });
        return;
      }

      const rawBase64 = typeof file?.base64Data === 'string' ? file.base64Data.trim() : '';
      const cleanBase64 = rawBase64.includes(',')
        ? rawBase64.slice(rawBase64.indexOf(',') + 1)
        : rawBase64;
      if (!cleanBase64) {
        res.status(400).json({
          error: `Tệp "${fileName}" bị rỗng hoặc không đọc được.`,
        });
        return;
      }
      if (estimateBase64Bytes(cleanBase64) > MAX_FILE_BYTES) {
        res.status(413).json({
          error: `Tệp "${fileName}" vượt quá 10MB. Vui lòng chọn tệp nhỏ hơn.`,
        });
        return;
      }

      const buf = Buffer.from(cleanBase64, 'base64');

      if (isXlsx) {
        try {
          const excelText = await extractXlsxText(buf, fileName);
          parts.push({ text: excelText });
        } catch {
          res.status(400).json({
            error: `Không thể đọc tệp Excel "${fileName}". Hãy đảm bảo tệp là định dạng .xlsx hợp lệ (không đặt mật khẩu khóa file).`,
          });
          return;
        }
      } else if (isLegacyXls) {
        // Legacy BIFF8 .xls (starts with D0 CF) cannot be parsed directly unless XML/HTML text
        if (buf.length >= 2 && buf[0] === 0xd0 && buf[1] === 0xcf) {
          res.status(400).json({
            error: `Tệp "${fileName}" đang ở định dạng Excel cũ (.xls). Vui lòng mở trong Excel chọn "Save As -> .xlsx" hoặc xuất ra PDF để AI đọc chính xác 100%.`,
          });
          return;
        }
        const decoded = buf.toString('utf8').slice(0, MAX_EXCEL_EXTRACTED_CHARS);
        parts.push({
          text: `=== BẢNG TIẾN ĐỘ (${fileName}) ===\n${decoded}`,
        });
      } else if (isCsv || isTxt) {
        const decoded = buf.toString('utf8').slice(0, MAX_EXCEL_EXTRACTED_CHARS);
        parts.push({
          text: `=== BẢNG TIẾN ĐỘ (${fileName}) ===\n${decoded}`,
        });
      } else if (isPdf || isImage) {
        parts.push({
          inlineData: {
            mimeType: isPdf ? 'application/pdf' : mimeType,
            data: cleanBase64,
          },
        });
      } else {
        res.status(400).json({
          error: `Định dạng tệp "${fileName}" chưa được hỗ trợ. Vui lòng dùng .xlsx, .csv hoặc .pdf.`,
        });
        return;
      }
    }

    const ctx = body.context || {};
    const projectName = safeStr(ctx.projectName, 160) || 'Công trình Hà Xanh House';
    const currentDate = safeStr(ctx.currentDate, 20);
    const curSched = ctx.currentSchedule || {};
    const boqCatalog = Array.isArray(ctx.boqCatalog)
      ? ctx.boqCatalog.slice(0, 220).map((b) => ({
          r: Math.round(Number(b.r) || 0),
          stt: safeStr(b.stt, 24),
          name: safeStr(b.name, 140),
          unit: safeStr(b.unit, 20),
          hd: Number(b.hd) || 0,
          currentCum: Number(b.currentCum) || 0,
          varQty: Number(b.varQty) || 0,
          unitPrice: Number(b.unitPrice) || 0,
        }))
      : [];

    const contextPrompt = [
      `Dự án: ${projectName}`,
      currentDate ? `Ngày hiện tại trên hệ thống: ${currentDate}` : '',
      curSched.startDate
        ? `Tiến độ hợp đồng hiện hữu: Khởi công ${safeStr(curSched.startDate, 20)} · HT HĐ ${safeStr(curSched.contractEndDate, 20)} · HT sau gia hạn ${safeStr(curSched.extendedEndDate, 20)} · Trạng thái "${safeStr(curSched.status, 40)}"`
        : '',
      boqCatalog.length > 0
        ? `DANH MỤC BOQ HỢP ĐỒNG HIỆN TẠI (r | STT | Tên công việc | ĐVT | KL HĐ | Lũy kế hiện tại trên app | PS | Đơn giá):\n${boqCatalog
            .map(
              (b) =>
                `- r=${b.r} | ${b.stt} | ${b.name} | ${b.unit} | HĐ=${b.hd} | LK_App=${b.currentCum} | PS=${b.varQty} | DG=${b.unitPrice}`
            )
            .join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const userPrompt = [
      'Hãy phân tích TỆP EXCEL / PDF TIẾN ĐỘ CẬP NHẬT đính kèm và ánh xạ CHÍNH XÁC sang cập nhật tiến độ + khối lượng BOQ của dự án theo JSON schema.',
      'QUY TẮC PHÂN TÍCH TIẾN ĐỘ & BOQ:',
      '1. ÁNH XẠ ĐẦU MỤC BOQ (boqUpdates):',
      '   - Đối chiếu từng dòng công việc trong bảng tiến độ Excel/PDF với "DANH MỤC BOQ HỢP ĐỒNG HIỆN TẠI" để lấy đúng mã số `r` (`boqRowR`).',
      '   - Nếu file có đầu mục mới hoàn toàn không có trong BOQ hợp đồng -> đặt `boqRowR = 0`, `isNewItem = true`, điền `stt`, `workName`, `unit`, `s1`, `s2`.',
      '   - `completedQty`: Điền khi file ghi rõ KHỐI LƯỢNG đã hoàn thành / lũy kế thực hiện đến ngày cập nhật (ví dụ cột "KL đã TH", "Lũy kế", "KL hoàn thành"). Nếu file CHỈ ghi % hoàn thành mà KHÔNG ghi khối lượng tuyệt đối, để `completedQty = null`.',
      '   - `completionPct`: Điền số % hoàn thành (0..200, ví dụ 75 cho 75%) khi file có cột "% hoàn thành", "% tiến độ" hoặc thanh Gantt ghi %. Nếu file không ghi %, để `completionPct = null`.',
      '   - `contractQty`, `variationQty`, `unitPrice`: CHỈ điền khi file tiến độ cập nhật có cột KL hợp đồng / KL điều chỉnh / KL phát sinh / Đơn giá; nếu không có thì để `null` (KHÔNG tự ý bịa hay sao chép bừa).',
      '   - TUYỆT ĐỐI KHÔNG BỊA ĐẶT: Chỉ trích xuất các dòng có thông tin khối lượng hoặc % tiến độ rõ ràng (kể cả khi một hạng mục ghi 0% hoặc 0 nếu đó là tiến độ thực tế của dòng đó). Bỏ qua dòng tiêu đề nhóm hoặc dòng tổng cộng (TỔNG CỘNG).',
      '2. QUY ĐỔI ĐẦU VIỆC TỔNG HỢP (fieldTasks):',
      '   - Nếu file tiến độ CHỈ ghi gộp theo đầu việc ngắn gọn kiểu hiện trường (VD: "Thi công cống D600: hoàn thành 50m / 20 đốt", "Hố ga D600: xong 4 cái", "Đắp cát K98 đường: 1200 m3") mà chưa tách nhỏ thành các dòng đào/đắp/lót/bê tông/ván khuôn trong bảng BOQ, hãy đưa vào mảng `fieldTasks` với đúng `kind` ("cong" | "hoga" | "thoat_nuoc_thai_ong" | "thoat_nuoc_thai_ga" | "duong" | "via_he" | "khac") để phần mềm tự động quy đổi ra đầy đủ các dòng BOQ.',
      '   - KHÔNG đưa trùng một công việc vào cả `boqUpdates` và `fieldTasks`.',
      '3. CẬP NHẬT MỐC TIẾN ĐỘ & GIA HẠN (scheduleSummary & milestones):',
      '   - Nếu file tiến độ có ngày cập nhật (`asOfDate` YYYY-MM-DD), ngày khởi công (`startDate`), hạn hoàn thành (`contractEndDate`, `extendedEndDate`), số ngày gia hạn (`extensionDays`), % tiến độ tổng thể (`actualProgressPct`), trạng thái (`"Đúng tiến độ" | "Vượt tiến độ" | "Chậm tiến độ" | "Đang gia hạn tiến độ"`), hãy trích xuất chính xác; trường nào không có để `""` hoặc `null`.',
      '   - `milestones`: Trích xuất danh sách các hạng mục chính/giai đoạn trên bảng tiến độ (tên hạng mục, ngày BĐ, ngày KT, hạn điều chỉnh, % hoàn thành).',
      '',
      '--- NGỮ CẢNH DỰ ÁN & BOQ HIỆN TẠI ---',
      contextPrompt,
      rawText ? `\n--- GHI CHÚ / BẢNG TIẾN ĐỘ DÁN THÊM ---\n${rawText}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    parts.push({ text: userPrompt });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'Bạn là Kỹ sư Kế hoạch - Tiến độ và Kỹ sư QS trưởng tại Công ty TNHH Hà Xanh House. Bạn đọc bảng Excel tiến độ, biểu đồ Gantt PDF và bảng tổng hợp khối lượng cực kỳ chính xác, không bao giờ tự bịa số liệu, phân biệt rõ giữa % hoàn thành với khối lượng lũy kế và ánh xạ chuẩn xác tới từng mã dòng r trong BOQ hợp đồng.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              asOfDate: { type: Type.STRING },
              confidenceNote: { type: Type.STRING },
              scheduleSummary: {
                type: Type.OBJECT,
                properties: {
                  startDate: { type: Type.STRING },
                  contractEndDate: { type: Type.STRING },
                  extendedEndDate: { type: Type.STRING },
                  extensionDays: { type: Type.NUMBER, nullable: true },
                  actualProgressPct: { type: Type.NUMBER, nullable: true },
                  status: { type: Type.STRING },
                  updateNote: { type: Type.STRING },
                },
              },
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    plannedStart: { type: Type.STRING },
                    plannedEnd: { type: Type.STRING },
                    extendedEnd: { type: Type.STRING },
                    progressPct: { type: Type.NUMBER },
                    note: { type: Type.STRING },
                  },
                  required: ['name', 'progressPct'],
                },
              },
              boqUpdates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    boqRowR: { type: Type.INTEGER },
                    stt: { type: Type.STRING },
                    workName: { type: Type.STRING },
                    unit: { type: Type.STRING },
                    contractQty: { type: Type.NUMBER, nullable: true },
                    variationQty: { type: Type.NUMBER, nullable: true },
                    unitPrice: { type: Type.NUMBER, nullable: true },
                    completedQty: { type: Type.NUMBER, nullable: true },
                    completionPct: { type: Type.NUMBER, nullable: true },
                    note: { type: Type.STRING },
                    isNewItem: { type: Type.BOOLEAN },
                    s1: { type: Type.STRING },
                    s2: { type: Type.STRING },
                  },
                  required: ['boqRowR', 'workName'],
                },
              },
              fieldTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kind: { type: Type.STRING },
                    title: { type: Type.STRING },
                    diameterMm: { type: Type.NUMBER },
                    segmentsOrCount: { type: Type.NUMBER },
                    pieceLengthM: { type: Type.NUMBER },
                    lengthM: { type: Type.NUMBER },
                    widthM: { type: Type.NUMBER },
                    thicknessM: { type: Type.NUMBER },
                    areaM2: { type: Type.NUMBER },
                    directQty: { type: Type.NUMBER },
                    boqRowR: { type: Type.INTEGER },
                    unit: { type: Type.STRING },
                    tuyenHint: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ['kind', 'title'],
                },
              },
            },
          },
        },
      });

      const rawJson = sanitizeJsonString(response.text || '{}');
      const parsedRaw = JSON.parse(rawJson) as Record<string, unknown>;

      const normalizeYmd = (v: unknown) => {
        const s = safeStr(v, 20);
        return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
      };

      const validStatuses = new Set([
        'Đúng tiến độ',
        'Vượt tiến độ',
        'Chậm tiến độ',
        'Đang gia hạn tiến độ',
      ]);
      const validFieldTaskKinds = new Set([
        'cong',
        'hoga',
        'thoat_nuoc_thai_ong',
        'thoat_nuoc_thai_ga',
        'duong',
        'via_he',
        'khac',
      ]);

      const rawSched = (parsedRaw.scheduleSummary || {}) as Record<string, unknown>;
      const rawStatus = safeStr(rawSched.status, 40);

      const parsed = {
        asOfDate: normalizeYmd(parsedRaw.asOfDate),
        confidenceNote: safeStr(parsedRaw.confidenceNote, 450),
        scheduleSummary: {
          startDate: normalizeYmd(rawSched.startDate),
          contractEndDate: normalizeYmd(rawSched.contractEndDate),
          extendedEndDate: normalizeYmd(rawSched.extendedEndDate),
          extensionDays: safeOptNum(rawSched.extensionDays),
          actualProgressPct: safeOptNum(rawSched.actualProgressPct),
          status: validStatuses.has(rawStatus)
            ? (rawStatus as
                | 'Đúng tiến độ'
                | 'Vượt tiến độ'
                | 'Chậm tiến độ'
                | 'Đang gia hạn tiến độ')
            : ('' as const),
          updateNote: safeStr(rawSched.updateNote, 500),
        },
        milestones: Array.isArray(parsedRaw.milestones)
          ? parsedRaw.milestones
              .slice(0, 40)
              .map((m: Record<string, unknown>) => ({
                name: safeStr(m?.name, 200),
                plannedStart: normalizeYmd(m?.plannedStart),
                plannedEnd: normalizeYmd(m?.plannedEnd),
                extendedEnd: normalizeYmd(m?.extendedEnd),
                progressPct: Math.min(200, Math.max(0, safeNum(m?.progressPct, 0))),
                note: safeStr(m?.note, 300),
              }))
              .filter((m) => m.name)
          : [],
        boqUpdates: Array.isArray(parsedRaw.boqUpdates)
          ? parsedRaw.boqUpdates
              .slice(0, 220)
              .map((u: Record<string, unknown>) => ({
                boqRowR: Math.max(0, Math.round(Number(u?.boqRowR) || 0)),
                stt: safeStr(u?.stt, 24),
                workName: safeStr(u?.workName, 200),
                unit: safeStr(u?.unit, 24),
                contractQty: safeOptNum(u?.contractQty),
                variationQty: safeOptNum(u?.variationQty),
                unitPrice: safeOptNum(u?.unitPrice),
                completedQty: safeOptNum(u?.completedQty),
                completionPct: safeOptNum(u?.completionPct),
                note: safeStr(u?.note, 300),
                isNewItem: Boolean(u?.isNewItem),
                s1: safeStr(u?.s1, 140),
                s2: safeStr(u?.s2, 140),
              }))
              .filter(
                (u) =>
                  u.workName &&
                  (u.completedQty !== null ||
                    u.completionPct !== null ||
                    u.contractQty !== null ||
                    u.variationQty !== null ||
                    u.unitPrice !== null)
              )
          : [],
        fieldTasks: Array.isArray(parsedRaw.fieldTasks)
          ? parsedRaw.fieldTasks
              .slice(0, 40)
              .map((t: Record<string, unknown>) => {
                const rawKind = safeStr(t?.kind, 40);
                return {
                  kind: validFieldTaskKinds.has(rawKind)
                    ? (rawKind as
                        | 'cong'
                        | 'hoga'
                        | 'thoat_nuoc_thai_ong'
                        | 'thoat_nuoc_thai_ga'
                        | 'duong'
                        | 'via_he'
                        | 'khac')
                    : ('khac' as const),
                  title: safeStr(t?.title, 200) || 'Hạng mục tiến độ',
                  diameterMm: safeNum(t?.diameterMm, 0),
                  segmentsOrCount: safeNum(t?.segmentsOrCount, 0),
                  pieceLengthM: safeNum(t?.pieceLengthM, 0),
                  lengthM: safeNum(t?.lengthM, 0),
                  widthM: safeNum(t?.widthM, 0),
                  thicknessM: safeNum(t?.thicknessM, 0),
                  areaM2: safeNum(t?.areaM2, 0),
                  directQty: safeNum(t?.directQty, 0),
                  boqRowR: Math.max(0, Math.round(Number(t?.boqRowR) || 0)),
                  unit: safeStr(t?.unit, 24),
                  tuyenHint: safeStr(t?.tuyenHint, 160),
                  note: safeStr(t?.note, 300),
                };
              })
              .filter(
                (t) =>
                  t.title &&
                  (t.segmentsOrCount > 0 ||
                    t.lengthM > 0 ||
                    t.areaM2 > 0 ||
                    t.directQty > 0 ||
                    t.boqRowR > 0)
              )
          : [],
      };

      res.json({ parsed });
    } catch (error) {
      const errObj = error as { status?: number; message?: string };
      const msg = String(errObj?.message || '');
      if (errObj?.status === 403 || errObj?.status === 400 || /API_KEY/i.test(msg)) {
        res.status(errObj.status || 400).json({
          error:
            'Khóa Gemini API chưa hợp lệ hoặc chưa được kích hoạt. Vui lòng kiểm tra Settings > Secrets.',
        });
        return;
      }
      if (errObj?.status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
        res.status(429).json({
          error: 'Hệ thống AI đang quá tải lượt gọi. Vui lòng thử lại sau ít phút.',
        });
        return;
      }
      console.error('Error parsing schedule BOQ with Gemini:', msg);
      res.status(500).json({
        error: 'Không thể phân tích tệp tiến độ lúc này. Vui lòng kiểm tra lại định dạng tệp và thử lại.',
      });
    }
  });

  // JSON body size / parse error middleware
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const e = err as { type?: string; status?: number; message?: string };
    if (e?.type === 'entity.too.large' || e?.status === 413) {
      res.status(413).json({
        error: 'Tổng dung lượng ảnh/PDF gửi lên quá lớn. Vui lòng giảm số lượng hoặc dung lượng tệp.',
      });
      return;
    }
    if (e instanceof SyntaxError) {
      res.status(400).json({ error: 'Dữ liệu gửi lên không đúng định dạng JSON.' });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      plugins: [
        {
          name: 'disable-vite-client-ws',
          transform(code, id) {
            if (id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')) {
              return {
                code: code.replace(
                  'const createWebSocketModuleRunnerTransport = (options) => {',
                  'const createWebSocketModuleRunnerTransport = (_options) => { return { async connect() {}, disconnect() {}, send() {} };'
                ),
                map: null,
              };
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
