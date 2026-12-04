import React from 'react';
import {
  BarChart3,
  ClipboardEdit,
  FileDown,
  FileSpreadsheet,
  HardDrive,
  Printer,
  Wifi,
  X,
} from 'lucide-react';
import { fmtDateVn } from '../../utils/calculations';

interface PrintExportModalProps {
  open: boolean;
  projectName: string;
  week: string;
  dailyDate: string;
  onPrintDaily: () => void;
  onExportDailyExcel: () => void;
  onPrintWeekly: () => void;
  onExportWeeklyExcel: () => void;
  onExportBoqCsv: () => void;
  onUploadToDrive?: (kind: 'daily_excel' | 'weekly_excel' | 'boq_csv') => void;
  onClose: () => void;
}

export const PrintExportModal: React.FC<PrintExportModalProps> = ({
  open,
  projectName,
  week,
  dailyDate,
  onPrintDaily,
  onExportDailyExcel,
  onPrintWeekly,
  onExportWeeklyExcel,
  onExportBoqCsv,
  onUploadToDrive,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-3d w-full max-w-xl overflow-hidden rounded-t-3xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#c4d8ca] sm:hidden" />

        <div className="flex items-center justify-between border-b border-[#d5e5d9] bg-gradient-to-r from-[#eef7ef] to-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-[#6db043] to-[#286429] text-white shadow-sm">
              <Printer className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#215124]">
                In báo cáo PDF · Máy in WiFi &amp; Xuất Excel
              </h3>
              <p className="text-xs text-[#55665c]">
                {projectName} · Tuần {week}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại in và xuất"
            className="btn-3d-slate flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[80vh] space-y-4 overflow-y-auto px-5 py-4">
          {/* 1. Báo cáo ngày */}
          <div className="card-3d-sub rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardEdit className="h-4 w-4 text-[#c77e0f]" />
                <h4 className="text-sm font-bold text-[#17211b]">
                  Báo cáo ngày ({fmtDateVn(dailyDate)})
                </h4>
              </div>
              <span className="font-mono text-xs font-semibold text-[#55665c]">
                Nhật ký hiện trường
              </span>
            </div>
            <p className="mt-1 text-xs text-[#55665c]">
              Gồm thời tiết, nhân công, máy thi công &amp; nhiên liệu, khối lượng BOQ quy đổi và
              hình ảnh ngày.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPrintDaily();
                }}
                className="btn-3d-amber flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold"
              >
                <Printer className="h-4 w-4" />
                <span>In PDF / Máy in WiFi (Ngày)</span>
              </button>
              <button
                type="button"
                onClick={onExportDailyExcel}
                className="btn-3d-teal flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Xuất Excel ngày (.xls)</span>
              </button>
            </div>
            {onUploadToDrive && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUploadToDrive('daily_excel');
                }}
                className="btn-3d-violet mt-2 flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
              >
                <HardDrive className="h-3.5 w-3.5" />
                <span>Lưu Báo cáo ngày (.xls) lên Google Drive</span>
              </button>
            )}
          </div>

          {/* 2. Báo cáo tuần */}
          <div className="card-3d-sub rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#286429]" />
                <h4 className="text-sm font-bold text-[#17211b]">Báo cáo tuần ({week})</h4>
              </div>
              <span className="font-mono text-xs font-semibold text-[#55665c]">
                Tổng hợp T2 → CN
              </span>
            </div>
            <p className="mt-1 text-xs text-[#55665c]">
              Tổng hợp khối lượng BOQ lũy kế, nhân lực 7 ngày, nhiên liệu tuần, nghiệm thu &amp; an
              toàn.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPrintWeekly();
                }}
                className="btn-3d-green flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold sm:col-span-1"
              >
                <Printer className="h-4 w-4" />
                <span>In PDF / WiFi (Tuần)</span>
              </button>
              <button
                type="button"
                onClick={onExportWeeklyExcel}
                className="btn-3d-teal flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Xuất Excel tuần</span>
              </button>
              <button
                type="button"
                onClick={onExportBoqCsv}
                className="btn-3d-cream flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
              >
                <FileDown className="h-4 w-4" />
                <span>Xuất CSV BOQ</span>
              </button>
            </div>
            {onUploadToDrive && (
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onUploadToDrive('weekly_excel');
                  }}
                  className="btn-3d-violet flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  <span>Lưu BC Tuần (.xls) lên Drive</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onUploadToDrive('boq_csv');
                  }}
                  className="btn-3d-violet flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  <span>Lưu Bảng BOQ (.csv) lên Drive</span>
                </button>
              </div>
            )}
          </div>

          {/* 3. Mẹo kết nối máy in WiFi / Xuất PDF trên điện thoại */}
          <div className="rounded-xl border border-[#cde0d3] bg-[#f4f9f5] px-3.5 py-2.5 text-xs text-[#3b4e42]">
            <div className="flex items-center gap-1.5 font-bold text-[#215124]">
              <Wifi className="h-3.5 w-3.5" />
              <span>Hướng dẫn in trực tiếp qua Máy in WiFi &amp; Xuất PDF:</span>
            </div>
            <p className="mt-1 leading-relaxed">
              • <strong>iPhone / iPad</strong>: Bấm nút <strong>In PDF / Máy in WiFi</strong> &rarr;
              chọn máy in WiFi hỗ trợ AirPrint, hoặc chạm giữ/kéo phóng to bản xem trước để{' '}
              <strong>Lưu vào Tệp dưới dạng PDF</strong>.<br />• <strong>Android &amp; Máy tính</strong>
              : Chọn tên <strong>Máy in WiFi</strong> cùng mạng để in giấy ngay, hoặc chọn{' '}
              <strong>Lưu dưới dạng PDF (Save as PDF)</strong>. File Excel (.xls) mở được ngay trên
              Microsoft Excel, WPS Office hoặc Google Trang tính.
            </p>
          </div>
        </div>

        <div className="border-t border-[#d5e5d9] bg-white px-5 py-3 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="btn-3d-slate min-h-[44px] w-full cursor-pointer rounded-xl py-2 text-sm font-bold"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
