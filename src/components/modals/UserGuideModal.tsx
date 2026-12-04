import React, { useState } from 'react';
import {
  Apple,
  BookOpen,
  Check,
  Copy,
  Download,
  FileDown,
  History,
  Laptop,
  Monitor,
  Printer,
  RefreshCw,
  Smartphone,
  Wrench,
  X,
} from 'lucide-react';

interface UserGuideModalProps {
  open: boolean;
  initialSection?: 'guide' | 'install';
  isInstallable: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  onInstallNative: () => Promise<boolean>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const OFFICIAL_SHARED_URL =
  'https://ais-pre-v55v3qf2ccclvm4mu3u4k6-364175411019.asia-northeast1.run.app';

type DeviceGuideKey = 'iphone' | 'android' | 'windows' | 'macos';

const STANDALONE_GUIDE_HTML = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hướng dẫn sử dụng App HÀ XANH HOUSE</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #17211b; line-height: 1.55; max-width: 900px; margin: 0 auto; padding: 24px 18px 48px; background: #f8fbf9; }
    h1 { color: #255d28; border-bottom: 3px solid #499239; padding-bottom: 10px; font-size: 22px; }
    h2 { color: #255d28; margin-top: 26px; font-size: 17px; border-bottom: 1px solid #d5e5d9; padding-bottom: 6px; }
    h3 { color: #1f4d23; font-size: 14px; margin-top: 14px; }
    .card { background: #fff; border: 1px solid #cfe0d4; border-radius: 10px; padding: 14px 16px; margin: 12px 0; }
    .warn { background: #fffaf0; border: 1px solid #f4d186; border-radius: 10px; padding: 12px 14px; margin: 12px 0; }
    code { background: #eef5f0; padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 13px; word-break: break-all; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; background: #fff; font-size: 13px; }
    th, td { border: 1px solid #cfe0d4; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #eef5f0; color: #17211b; }
    ul, ol { padding-left: 20px; }
    li { margin-bottom: 5px; }
    @media print { body { background: #fff; padding: 0; } }
  </style>
</head>
<body>
  <h1>HƯỚNG DẪN SỬ DỤNG &amp; CÀI ĐẶT APP HÀ XANH HOUSE</h1>
  <div class="card">
    <strong>Đường link truy cập chính thức dùng chung cho mọi máy tính &amp; điện thoại:</strong><br/>
    <code>${OFFICIAL_SHARED_URL}</code>
    <div class="warn">
      <strong>Lưu ý quan trọng:</strong> Luôn gửi đúng đường link trên (không gửi link <code>localhost</code>). Khi nhận link qua Zalo/Messenger, hãy bấm <strong>Mở bằng Safari</strong> (iPhone/iPad) hoặc <strong>Mở bằng Chrome / Edge</strong> (Android, Laptop, PC) trước khi đăng nhập hoặc cài App.
    </div>
  </div>

  <h2>1. Cài đặt App trên Máy tính &amp; Điện thoại các loại</h2>
  <div class="card">
    <ul>
      <li><strong>iPhone / iPad (iOS / iPadOS - Safari):</strong> Mở link bằng <b>Safari</b> &rarr; chạm nút <b>Chia sẻ</b> (ô vuông mũi tên lên) &rarr; chọn <b>Thêm vào Màn hình chính</b> &rarr; bấm <b>Thêm</b>.</li>
      <li><strong>Android (Samsung, Oppo, Xiaomi, Vivo, Realme...):</strong> Mở link bằng <b>Google Chrome</b> (hoặc Samsung Internet) &rarr; bấm <b>Cài đặt ngay</b> hoặc nhấn <b>Menu (⋮) &rarr; Cài đặt ứng dụng / Thêm vào màn hình chính</b>.</li>
      <li><strong>Laptop / Máy tính Windows (Chrome / Edge / Cốc Cốc):</strong> Bấm biểu tượng cài đặt trên thanh địa chỉ hoặc vào <b>Menu (⋮ / …) &rarr; Ứng dụng / Lưu &amp; chia sẻ &rarr; Cài đặt Hà Xanh House</b>, sau đó ghim lên Taskbar/Desktop.</li>
      <li><strong>MacBook / iMac (macOS):</strong> Dùng <b>Safari</b> vào menu <b>File &rarr; Add to Dock</b> (hoặc mở bằng Chrome/Edge bấm biểu tượng Cài đặt ở cuối thanh địa chỉ).</li>
    </ul>
  </div>

  <h2>2. Đồng bộ dữ liệu chung giữa Hiện trường và Văn phòng</h2>
  <div class="card">
    <ol>
      <li>Bấm <strong>Đồng bộ hóa</strong> (hoặc <strong>Đăng nhập đồng bộ</strong>) và đăng nhập bằng <strong>tài khoản Google</strong>.</li>
      <li>Sau khi kỹ sư nhập xong báo cáo ngoài hiện trường, bấm <strong>Đồng bộ hóa</strong> để đẩy số liệu lên đám mây chung và tải cập nhật của đồng nghiệp về máy.</li>
      <li>Hệ thống hợp nhất dữ liệu thông minh theo từng công trình, từng ngày và hiển thị rõ tên người &amp; giờ đồng bộ gần nhất.</li>
    </ol>
  </div>

  <h2>3. Chi tiết 7 Tab chức năng (đã cập nhật tính năng AI &amp; Lũy kế tự động)</h2>
  <table>
    <tr><th>Tab</th><th>Chức năng chính</th></tr>
    <tr><td><b>1. Tổng quan</b></td><td>Xem phối cảnh dự án Eco Retreat, <b>tổng giá trị thực hiện đến hiện tại</b> (tiền nhân công, tiền nhiên liệu, tiền nhập vật tư theo đúng số ngày/tuần), tổng số ngày báo cáo &amp; sản lượng NC/ca máy, <b>dự kiến thanh toán theo BOQ</b>; bấm <b>Cài đặt đơn giá nhân công / NL / VT</b>, <b>AI Nhập Excel / PDF Tiến độ</b>, <b>Cập nhật tiến độ / Gia hạn</b>, <b>Cập nhật phát sinh BOQ</b> &amp; khôi phục dữ liệu.</td></tr>
    <tr><td><b>2. Báo cáo ngày</b></td><td>Bấm <b>Nhập Ảnh / PDF / Zalo</b> để AI đọc ảnh sổ tay, file PDF hoặc tin nhắn Zalo kỹ sư hiện trường, tự động điền đúng số lượng nhân công/máy/vật tư thực tế (không thêm máy không dùng) và quy đổi sang đúng đầu mục BOQ. Nhập thời tiết, <b>Ban chỉ huy (Họ tên &amp; Chức vụ)</b>, <b>Nhân công tổ/đội</b>, Máy &amp; Nhiên liệu, <b>Vật tư nhập &amp; sử dụng ngày</b>, 6 nhóm quy đổi BOQ. Tại <b>Mục 6</b>, cột <b>Lũy kế kỳ này</b> tự động cộng dồn ngay khi kỹ sư nhập xong mỗi ngày (xem theo <i>Trong ngày</i> hoặc <i>Cả kỳ</i>). Có thêm <b>Nghiệm thu hoàn thành</b>, chụp ảnh &amp; tồn tại.</td></tr>
    <tr><td><b>3. Báo cáo tuần</b></td><td>Tự động tổng hợp 7 ngày (T2&rarr;CN) từ Báo cáo ngày gồm nhân lực, máy &amp; <b>tổng hợp vật tư tuần</b>; bảng BOQ tuần hiển thị đầy đủ <b>KL tuần</b>, <b>Lũy kế kỳ này</b> (đồng bộ từ Báo cáo ngày), <b>Tổng lũy kế</b> và <b>% Sau ĐC</b> (kèm lọc <i>Đầu mục đã có Lũy kế kỳ này</i>). Bấm <b>Đồng bộ từ Báo cáo ngày</b>, đưa nghiệm thu sang Tab 5, xuất Excel/In tuần.</td></tr>
    <tr><td><b>4. Khối lượng &amp; Quy đổi BOQ</b></td><td>Bấm <b>AI Nhập Excel / PDF Tiến độ</b> (hỗ trợ <code>.xlsx</code>, <code>.csv</code>, <code>.pdf</code>, ảnh) để tự động cập nhật khối lượng thực hiện BOQ, phát sinh (+/-), đơn giá và tiến độ mới; theo dõi KL HĐ, T2&ndash;CN, lũy kế &amp; bấm <b>+ Ngày</b> nhập nhanh vào Báo cáo ngày.</td></tr>
    <tr><td><b>5. Nghiệm thu &amp; Hồ sơ</b></td><td>Quản lý biên bản nghiệm thu, thí nghiệm với trạng thái Đạt / Không đạt / Đang chờ.</td></tr>
    <tr><td><b>6. Hình ảnh</b></td><td>Chụp hoặc chọn ảnh tuần (tự động nén nhẹ), thêm chú thích, phóng to &amp; xuất cùng báo cáo.</td></tr>
    <tr><td><b>7. An toàn &amp; Đề xuất</b></td><td>Đánh giá mức an toàn, % tuân thủ PPE, sự cố &amp; danh sách đề xuất/kiến nghị theo mức ưu tiên.</td></tr>
  </table>

  <h2>4. Google Drive, Khôi phục dữ liệu &amp; In ấn</h2>
  <div class="card">
    <ul>
      <li><strong>Google Drive (Lưu &amp; Mở hồ sơ công trình):</strong> Bấm nút <strong>Google Drive</strong> trên thanh đầu trang (hoặc trong hộp thoại In/Xuất &amp; AI nhập liệu) để lưu trực tiếp <i>Báo cáo ngày (.xls)</i>, <i>Báo cáo tuần (.xls)</i>, <i>Bảng BOQ (.csv)</i> và bản <i>Sao lưu (.json)</i> lên thư mục dự án trên Drive; hoặc chọn file Excel/PDF tiến độ, ảnh/PDF sổ tay từ Google Drive đưa thẳng vào AI phân tích. Mọi thao tác ghi/xóa đều có bước xác nhận trước khi thực hiện.</li>
      <li><strong>Khôi phục theo giờ:</strong> Khi nhập sai hoặc đồng bộ nhầm, bấm <strong>Khôi phục theo giờ</strong> &rarr; chọn Ngày/Giờ trước khi sai &rarr; bấm <strong>Chọn mốc trước giờ này</strong> và tích đẩy lên đám mây chung để cả nhóm quay về bản đúng.</li>
      <li><strong>In PDF / Máy in WiFi &amp; Excel:</strong> Bấm <strong>In PDF / WiFi &middot; Excel</strong> để in báo cáo ngày/tuần ra giấy qua máy in WiFi (AirPrint/Windows/Android), lưu PDF hoặc tải file Excel <code>.xls</code> và <code>CSV BOQ</code>.</li>
    </ul>
  </div>
</body>
</html>`;

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  open,
  initialSection = 'guide',
  isInstallable,
  isIOS,
  isAndroid,
  onInstallNative,
  onClose,
  onToast,
}) => {
  const [activeSection, setActiveSection] = useState<'guide' | 'install'>(initialSection);
  const [deviceTab, setDeviceTab] = useState<DeviceGuideKey>(() => {
    if (isIOS) return 'iphone';
    if (isAndroid) return 'android';
    if (typeof navigator !== 'undefined' && /Macintosh|Mac OS X/i.test(navigator.userAgent)) {
      return 'macos';
    }
    return 'windows';
  });
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (open) {
      setActiveSection(initialSection);
    }
  }, [open, initialSection]);

  if (!open) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const isLocalOrigin = /localhost|127\.0\.0\.1/.test(currentOrigin);
  const shareUrl = isLocalOrigin || !currentOrigin ? OFFICIAL_SHARED_URL : currentOrigin;

  const handleCopyUrl = async () => {
    if (!navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onToast('Đã sao chép đường link chính thức của ứng dụng Hà Xanh House.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('Vui lòng sao chép đường dẫn trong khung.');
    }
  };

  const handlePrintGuide = () => {
    document.body.classList.add('print-guide');
    const cleanup = () => document.body.classList.remove('print-guide');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
  };

  const handleDownloadGuideHtml = () => {
    const blob = new Blob(['\uFEFF' + STANDALONE_GUIDE_HTML], {
      type: 'text/html;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'HuongDan_HaXanhHouse.html';
    a.click();
    URL.revokeObjectURL(url);
    onToast('Đã tải tệp hướng dẫn HuongDan_HaXanhHouse.html (mở được trên mọi máy tính & điện thoại).');
  };

  return (
    <div
      id="userGuideModalBackdrop"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        id="userGuideModalCard"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-[#dfe7e2] bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#cfdcd3] sm:hidden" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe7e2] bg-gradient-to-r from-[#eef7ef] to-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#6db043] to-[#286429] text-white shadow-xs">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#215124]">
                Hướng dẫn sử dụng &amp; Cài đặt App HÀ XANH HOUSE
              </h3>
              <p className="text-xs text-[#55665c]">
                Dành cho Kỹ sư hiện trường, Ban chỉ huy &amp; Bộ phận văn phòng trên mọi thiết bị
              </p>
            </div>
          </div>

          <div className="no-print flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadGuideHtml}
              className="btn-3d-teal inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tải tệp HTML</span>
              <span className="sm:hidden">Tải về</span>
            </button>
            <button
              type="button"
              onClick={handlePrintGuide}
              className="btn-3d-green inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">In / Lưu PDF</span>
              <span className="sm:hidden">In PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hướng dẫn sử dụng"
              className="btn-3d-slate flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Section Switcher */}
        <div className="no-print flex flex-wrap items-center gap-2 border-b border-[#dfe7e2] bg-[#f7faf8] px-5 py-2.5">
          <button
            type="button"
            onClick={() => setActiveSection('guide')}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
              activeSection === 'guide' ? 'btn-3d-amber' : 'btn-3d-white'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Hướng dẫn sử dụng (7 Tab &amp; Đồng bộ)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('install')}
            className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
              activeSection === 'install' ? 'btn-3d-amber' : 'btn-3d-white'
            }`}
          >
            <Download className="h-4 w-4" />
            <span>Cài đặt Máy tính &amp; Điện thoại các loại</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs sm:text-sm">
          {/* Official Shared Link Banner (Always helpful) */}
          <div className="rounded-xl border border-[#cde0d3] bg-[#f4f9f5] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#255d28]">
                  Đường link dùng chung cho tất cả máy tính &amp; điện thoại:
                </div>
                <div className="mt-0.5 truncate font-mono text-xs font-semibold text-[#17211b]">
                  {shareUrl}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="no-print btn-3d-teal inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Đã sao chép' : 'Chép link chia sẻ'}</span>
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#4d6154]">
              <strong>Lưu ý:</strong> Không chia sẻ link <code>localhost</code>. Khi nhận link qua{' '}
              <strong>Zalo / Messenger</strong>, bấm <strong>Mở bằng Safari</strong> (iPhone/iPad)
              hoặc <strong>Mở bằng Chrome / Edge</strong> (Android, Laptop, PC) để đăng nhập Google
              và cài App ổn định.
            </p>
          </div>

          {activeSection === 'guide' ? (
            <div className="space-y-4">
              {/* 1. Sync & Permissions */}
              <div className="rounded-xl border border-[#dfe7e2] bg-white p-4">
                <h4 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-[#255d28]">
                  <RefreshCw className="h-4 w-4 text-[#117ba4]" />
                  <span>1. Đồng bộ dữ liệu chung giữa Hiện trường &amp; Văn phòng</span>
                </h4>
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#334139]">
                  <li>
                    <strong>Đăng nhập Google lần đầu:</strong> Bấm nút{' '}
                    <strong>Đồng bộ hóa</strong> (hoặc <strong>Đăng nhập đồng bộ</strong>) trên
                    thanh đầu trang và chọn tài khoản Google để kết nối vào kho dữ liệu chung của
                    công ty.
                  </li>
                  <li>
                    <strong>Cập nhật dữ liệu giữa các máy:</strong> Khi kỹ sư nhập xong báo cáo ngày
                    ngoài công trường, bấm <strong>Đồng bộ hóa</strong> để đẩy số liệu lên đám mây
                    chung và tự động gộp với dữ liệu của các kỹ sư khác &amp; văn phòng.
                  </li>
                  <li>
                    <strong>Phân quyền nhóm:</strong> Quản trị viên (<code>qtanthinh.hp@gmail.com</code>)
                    có thể vào <strong>Tài khoản &amp; Nhóm</strong> để bật/tắt{' '}
                    <em>Cho phép kỹ sư &amp; nhân viên văn phòng tự tham gia nhóm chung</em>.
                  </li>
                </ul>
              </div>

              {/* 2. 7 Functional Tabs */}
              <div className="rounded-xl border border-[#dfe7e2] bg-white p-4">
                <h4 className="mb-2.5 text-sm font-extrabold text-[#255d28]">
                  2. Hướng dẫn 7 Tab chức năng chính
                </h4>
                <div className="space-y-2.5 text-xs leading-relaxed text-[#334139]">
                  <div className="rounded-lg border border-[#e6eee8] bg-[#fafcfb] p-3">
                    <div className="font-bold text-[#17211b]">Tab 1 — 1. Tổng quan</div>
                    <p className="mt-1">
                      Hiển thị phối cảnh dự án Eco Retreat,{' '}
                      <strong>tổng chi phí thực hiện đầu vào đến hiện tại</strong> (tiền nhân công,
                      tiền nhiên liệu và tiền nhập vật tư kèm số ngày/tuần thực tế), tổng ngày báo
                      cáo &amp; sản lượng NC/ca máy, và{' '}
                      <strong>dự kiến thanh toán theo BOQ</strong> với sản lượng hiện tại. Bấm{' '}
                      <strong>Cài đặt đơn giá nhân công / NL / VT</strong> để chỉnh đơn giá tính
                      toán; bấm <strong>AI Nhập Excel / PDF Tiến độ</strong> để đồng bộ file tiến độ
                      mới; bấm <strong>Cập nhật tiến độ / Gia hạn</strong> hoặc{' '}
                      <strong>Cập nhật đơn giá &amp; phát sinh BOQ</strong> để điều chỉnh hợp đồng.
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#e6eee8] bg-[#fafcfb] p-3">
                    <div className="font-bold text-[#17211b]">
                      Tab 2 — 2. Báo cáo ngày (Kỹ sư hiện trường nhập hằng ngày)
                    </div>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      <li>
                        <strong>AI Nhập Ảnh / PDF / Zalo (Mới):</strong> Bấm nút{' '}
                        <strong>Nhập Ảnh / PDF / Zalo</strong> ở đầu báo cáo ngày để tải ảnh sổ tay
                        viết tay, file PDF hoặc dán tin nhắn Zalo báo cáo nhanh của kỹ sư. AI tự
                        động nhận diện đúng số lượng nhân công, loại máy (máy không dùng sẽ không ghi
                        hoặc để = 0), vật tư nhập/dùng và quy đổi chính xác ra từng đầu mục BOQ.
                      </li>
                      <li>
                        Chọn nhanh ngày <strong>T2 → CN</strong>, bấm{' '}
                        <strong>Chép nhân công &amp; máy hôm qua</strong> để điền nhanh giống ngày
                        hôm trước.
                      </li>
                      <li>
                        <strong>Ban chỉ huy &amp; Nhân công (Mục 2):</strong> Nhập trực tiếp{' '}
                        <strong>Họ và tên, Chức vụ Ban chỉ huy</strong> (Chỉ huy trưởng, Chỉ huy
                        phó, Kỹ thuật trưởng, HSE...) và quân số kế hoạch/thực tế từng tổ đội. Bấm{' '}
                        <strong>Chỉnh sửa đầu vào</strong> để thiết lập sẵn danh sách Ban chỉ huy, tổ
                        nhân công, máy móc &amp; vật tư mặc định trước khi chọn.
                      </li>
                      <li>
                        <strong>Máy thi công &amp; Nhiên liệu (Mục 3):</strong> Chọn máy từ danh mục
                        đầu vào, nhập số máy, ca/giờ, dầu DO/xăng/điện tiêu thụ &amp; cấp mới.
                      </li>
                      <li>
                        <strong>Vật tư nhập &amp; sử dụng trong ngày (Mục 4):</strong> Chọn vật tư
                        từ danh mục <strong>Vật tư đầu vào</strong> (hoặc bấm{' '}
                        <strong>Chỉnh sửa đầu vào</strong> để thêm/sửa mã VT, tên, đơn vị, định mức
                        mặc định), nhập số lượng nhập về &amp; sử dụng trong ngày để tự cộng sang Báo
                        cáo tuần &amp; phần tổng chi phí vật tư ở Tổng quan.
                      </li>
                      <li>
                        <strong>Quy đổi BOQ &amp; Lũy kế kỳ này tự động (Mục 5 &amp; 6):</strong>{' '}
                        Nhập kích thước thực tế theo 6 nhóm (Cống, Hố ga mưa, Thoát nước thải, Đường,
                        Vỉa hè &amp; Bó vỉa, BOQ khác) để tự quy đổi ra từng dòng BOQ trước khi bấm{' '}
                        <strong>Ghi nhận</strong>. Ngay tại <strong>Mục 6</strong>, cột{' '}
                        <strong>Lũy kế kỳ này</strong> tự động chạy và cộng dồn từ tất cả các ngày đã
                        nhập đến ngày đang mở (có nút chuyển xem <em>Trong ngày</em> hoặc{' '}
                        <em>Cả kỳ</em>).
                      </li>
                      <li>
                        <strong>Nghiệm thu công việc hoàn thành (Mục 7) &amp; Ảnh (Mục 8):</strong>{' '}
                        Bấm <strong>Lấy từ phiếu KL ngày</strong>, điền kết quả/TVGS và bấm{' '}
                        <strong>NT tuần</strong> để đẩy sang Tab 5; chụp ảnh hiện trường trực tiếp.
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-lg border border-[#e6eee8] bg-[#fafcfb] p-3">
                    <div className="font-bold text-[#17211b]">Tab 3 — 3. Báo cáo tuần</div>
                    <p className="mt-1">
                      Tự động tổng hợp thời tiết, nhân lực, máy &amp; nhiên liệu,{' '}
                      <strong>tổng hợp vật tư nhập &amp; sử dụng tuần</strong>, khối lượng BOQ,
                      nghiệm thu, ảnh và vướng mắc từ 7 ngày Báo cáo ngày. Bảng khối lượng BOQ tuần
                      thể hiện rõ <strong>KL tuần</strong>, cột{' '}
                      <strong>Lũy kế kỳ này</strong> (đồng bộ tự động từ Mục 6 Báo cáo ngày),{' '}
                      <strong>Tổng lũy kế</strong> và <strong>% Sau ĐC</strong> (hỗ trợ lọc nhanh{' '}
                      <em>Đầu mục đã có Lũy kế kỳ này</em>; đồng bộ cả khi xuất Excel tuần &amp; In
                      PDF). Có nút <strong>Mở ngày</strong> nhảy về từng ngày, nút{' '}
                      <strong>Đồng bộ từ Báo cáo ngày</strong> và nút{' '}
                      <strong>Đưa tất cả vào Tab Nghiệm thu</strong>.
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#e6eee8] bg-[#fafcfb] p-3">
                    <div className="font-bold text-[#17211b]">
                      Tab 4 — 4. Khối lượng &amp; Quy đổi BOQ
                    </div>
                    <p className="mt-1">
                      Bấm nút <strong>AI Nhập Excel / PDF Tiến độ</strong> để tải file tiến độ{' '}
                      <code>.xlsx</code>, <code>.csv</code>, <code>.pdf</code> hoặc ảnh bảng khối
                      lượng — hệ thống tự đọc, đối chiếu và cập nhật khối lượng lũy kế BOQ, phát sinh
                      (+/-), đơn giá và các mốc tiến độ mới. Theo dõi toàn bộ bảng BOQ (KL HĐ, Phát
                      sinh +/-, KL sau ĐC, GT phát sinh, T2–CN, Lũy kế, % đạt) và bấm{' '}
                      <strong>+ Ngày</strong> trên từng dòng để nhảy thẳng sang Báo cáo ngày nhập
                      khối lượng cho đúng dòng đó.
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#e6eee8] bg-[#fafcfb] p-3">
                    <div className="font-bold text-[#17211b]">
                      Tab 5, 6, 7 — Nghiệm thu &amp; Hồ sơ · Hình ảnh · An toàn &amp; Đề xuất
                    </div>
                    <p className="mt-1">
                      Quản lý biên bản nghiệm thu/thí nghiệm (Đạt / Không đạt / Đang chờ), album ảnh
                      tuần (tự động nén gọn dung lượng), đánh giá an toàn PPE và kiến nghị xử lý
                      theo mức ưu tiên.
                    </p>
                  </div>
                </div>
              </div>

              {/* 3. Time-travel restore & Print */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#dfe7e2] bg-white p-4">
                  <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-extrabold text-[#255d28]">
                    <History className="h-4 w-4 text-[#b46c0a]" />
                    <span>3. Khôi phục dữ liệu theo giờ</span>
                  </h4>
                  <p className="text-xs leading-relaxed text-[#334139]">
                    Nếu lỡ nhập sai hoặc đồng bộ nhầm bản cũ, bấm <strong>Khôi phục theo giờ</strong>{' '}
                    &rarr; chọn <strong>Ngày &amp; Giờ</strong> trước thời điểm sai &rarr; bấm{' '}
                    <strong>Chọn mốc trước giờ này</strong> và tích đẩy lên đám mây chung để đưa cả
                    nhóm về đúng dữ liệu trước đó (kèm hỗ trợ xuất/nhập file <code>.json</code>).
                  </p>
                </div>

                <div className="rounded-xl border border-[#dfe7e2] bg-white p-4">
                  <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-extrabold text-[#255d28]">
                    <Printer className="h-4 w-4 text-[#255d28]" />
                    <span>4. Google Drive, In PDF / WiFi &amp; Excel</span>
                  </h4>
                  <p className="text-xs leading-relaxed text-[#334139]">
                    Bấm <strong>In PDF / WiFi · Excel</strong> để in qua máy in WiFi, lưu{' '}
                    <strong>PDF</strong> hoặc xuất <strong>Excel (.xls) / CSV BOQ</strong>. Bấm{' '}
                    <strong>Google Drive</strong> để lưu thẳng báo cáo &amp; bản sao lưu{' '}
                    <code>.json</code> lên thư mục <em>Ha Xanh House - Ho So Cong Trinh</em>, hoặc
                    chọn file Excel/PDF/Ảnh từ Google Drive nạp trực tiếp vào AI.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Native Install Button if supported */}
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await onInstallNative();
                    if (ok) {
                      onToast('Đang tiến hành cài đặt App Hà Xanh House lên thiết bị của bạn.');
                    }
                  }}
                  className="no-print btn-3d-green flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
                >
                  <Download className="h-4 w-4" />
                  <span>Cài đặt ngay App Hà Xanh House lên thiết bị đang mở</span>
                </button>
              )}

              {/* Device Selector */}
              <div className="no-print grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => setDeviceTab('iphone')}
                  className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold ${
                    deviceTab === 'iphone' ? 'btn-3d-green' : 'btn-3d-slate'
                  }`}
                >
                  <Apple className="h-3.5 w-3.5" />
                  <span>iPhone / iPad</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceTab('android')}
                  className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold ${
                    deviceTab === 'android' ? 'btn-3d-green' : 'btn-3d-slate'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Android các hãng</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceTab('windows')}
                  className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold ${
                    deviceTab === 'windows' ? 'btn-3d-green' : 'btn-3d-slate'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Windows (PC/Laptop)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceTab('macos')}
                  className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold ${
                    deviceTab === 'macos' ? 'btn-3d-green' : 'btn-3d-slate'
                  }`}
                >
                  <Laptop className="h-3.5 w-3.5" />
                  <span>MacBook / iMac</span>
                </button>
              </div>

              {deviceTab === 'iphone' && (
                <div className="rounded-xl border border-[#dfe7e2] bg-white p-4">
                  <h4 className="mb-2 text-sm font-extrabold text-[#255d28]">
                    Cài đặt trên iPhone / iPad (iOS / iPadOS)
                  </h4>
                  <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#334139]">
                    <li>
                      Mở đường link app bằng trình duyệt <strong>Safari</strong> (nếu nhận link từ
                      Zalo/Messenger, bấm biểu tượng <strong>⋯</strong> hoặc mũi tên chọn{' '}
                      <strong>Mở bằng Safari</strong>).
                    </li>
                    <li>
                      Chạm biểu tượng <strong>Chia sẻ</strong> (ô vuông có mũi tên hướng lên ở thanh
                      dưới cùng của Safari trên iPhone, hoặc góc trên bên phải trên iPad).
                    </li>
                    <li>
                      Kéo danh sách xuống chọn <strong>Thêm vào Màn hình chính</strong> (Add to Home
                      Screen) &rarr; bấm <strong>Thêm</strong>. Biểu tượng <strong>Hà Xanh</strong>{' '}
                      sẽ hiện ngay trên màn hình chính.
                    </li>
                  </ol>
                </div>
              )}

              {deviceTab === 'android' && (
                <div className="rounded-xl border border-[#dfe7e2] bg-white p-4">
                  <h4 className="mb-2 text-sm font-extrabold text-[#255d28]">
                    Cài đặt trên Điện thoại &amp; Máy tính bảng Android (Samsung, Oppo, Xiaomi, Vivo, Realme...)
                  </h4>
                  <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#334139]">
                    <li>
                      Mở đường link app bằng <strong>Google Chrome</strong> (khuyên dùng cho mọi dòng
                      Android) hoặc trình duyệt <strong>Samsung Internet / Cốc Cốc Mobile</strong>.
                    </li>
                    <li>
                      Bấm nút xanh <strong>Cài đặt ngay</strong> ở phía trên nếu hiện sẵn, hoặc bấm{' '}
                      <strong>Menu (⋮)</strong> góc trên bên phải trên Chrome (trên Samsung Internet
                      là biểu tượng <strong>≡ &rarr; Thêm trang vào &rarr; Màn hình chờ</strong>).
                    </li>
                    <li>
                      Chọn <strong>Cài đặt ứng dụng</strong> (Install app) hoặc{' '}
                      <strong>Thêm vào màn hình chính</strong> &rarr; xác nhận <strong>Cài đặt</strong>.
                    </li>
                  </ol>
                </div>
              )}

              {deviceTab === 'windows' && (
                <div className="rounded-xl border border-[#dfe7e2] bg-white p-4">
                  <h4 className="mb-2 text-sm font-extrabold text-[#255d28]">
                    Cài đặt trên Laptop / Máy tính Windows (Chrome, Microsoft Edge, Cốc Cốc)
                  </h4>
                  <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#334139]">
                    <li>
                      <strong>Google Chrome / Cốc Cốc:</strong> Nhìn cuối thanh địa chỉ bên phải bấm
                      biểu tượng <strong>Cài đặt (màn hình có mũi tên tải xuống)</strong>, hoặc vào{' '}
                      <strong>Menu (⋮) &rarr; Truyền, lưu và chia sẻ &rarr; Cài đặt Hà Xanh House</strong>.
                    </li>
                    <li>
                      <strong>Microsoft Edge:</strong> Nhấn vào biểu tượng cài đặt cuối thanh địa chỉ
                      hoặc vào <strong>Menu (…) &rarr; Ứng dụng &rarr; Cài đặt trang web này làm
                      ứng dụng</strong>.
                    </li>
                    <li>
                      <strong>Ghim sử dụng nhanh tại văn phòng:</strong> Tick chọn{' '}
                      <strong>Ghim vào thanh tác vụ (Taskbar)</strong> và{' '}
                      <strong>Tạo lối tắt trên màn hình (Desktop)</strong> để mở phần mềm độc lập và
                      in báo cáo WiFi nhanh chóng.
                    </li>
                  </ol>
                </div>
              )}

              {deviceTab === 'macos' && (
                <div className="rounded-xl border border-[#dfe7e2] bg-white p-4">
                  <h4 className="mb-2 text-sm font-extrabold text-[#255d28]">
                    Cài đặt trên MacBook / iMac (macOS — Safari, Chrome, Edge)
                  </h4>
                  <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed text-[#334139]">
                    <li>
                      <strong>Trên Safari (macOS Sonoma trở lên):</strong> Mở link app &rarr; trên
                      thanh menu trên cùng chọn <strong>Tệp (File) &rarr; Thêm vào Dock (Add to
                      Dock)</strong> (hoặc bấm nút Chia sẻ &rarr; Add to Dock).
                    </li>
                    <li>
                      <strong>Trên Google Chrome / Microsoft Edge:</strong> Bấm biểu tượng cài đặt ở
                      cuối thanh địa chỉ (hoặc <strong>Menu &rarr; Ứng dụng / Lưu &amp; chia sẻ
                      &rarr; Cài đặt Hà Xanh House</strong>) để mở như ứng dụng macOS riêng biệt
                      trong Spotlight &amp; Launchpad.
                    </li>
                  </ol>
                </div>
              )}

              <div className="rounded-xl border border-[#e6eee8] bg-[#fafcfb] p-3.5 text-xs text-[#4d6154]">
                <div className="flex items-center gap-1.5 font-bold text-[#255d28]">
                  <Wrench className="h-3.5 w-3.5" />
                  <span>Mẹo khi sử dụng App đã cài:</span>
                </div>
                <p className="mt-1 leading-relaxed">
                  App tự động lưu dữ liệu ngoại tuyến khi ra công trường sóng yếu. Khi có 4G/WiFi, mở
                  lại App và bấm <strong>Đồng bộ hóa</strong> để cập nhật toàn bộ thay đổi lên dữ
                  liệu chung của công ty.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe7e2] bg-white px-5 py-3 pb-safe">
          <span className="text-[11px] text-[#55665c]">
            CÔNG TY TNHH HÀ XANH HOUSE · Tài liệu hướng dẫn tích hợp sẵn trong ứng dụng
          </span>
          <button
            type="button"
            onClick={onClose}
            className="btn-3d-slate min-h-[40px] cursor-pointer rounded-xl px-5 py-2 text-xs font-bold"
          >
            Đóng hướng dẫn
          </button>
        </div>
      </div>
    </div>
  );
};
