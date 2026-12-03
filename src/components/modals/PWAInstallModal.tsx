import React, { useState } from 'react';
import {
  Apple,
  BookOpen,
  Check,
  Copy,
  Download,
  Laptop,
  Monitor,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';

interface PWAInstallModalProps {
  open: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  isAndroid?: boolean;
  onInstallNative: () => Promise<boolean>;
  onOpenUserGuide?: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const OFFICIAL_SHARED_URL =
  'https://ais-pre-v55v3qf2ccclvm4mu3u4k6-364175411019.asia-northeast1.run.app';

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  open,
  isInstallable,
  isIOS,
  isAndroid = false,
  onInstallNative,
  onOpenUserGuide,
  onClose,
  onToast,
}) => {
  const [platformTab, setPlatformTab] = useState<'iphone' | 'android' | 'windows' | 'macos'>(() => {
    if (isIOS) return 'iphone';
    if (isAndroid) return 'android';
    if (typeof navigator !== 'undefined' && /Macintosh|Mac OS X/i.test(navigator.userAgent)) {
      return 'macos';
    }
    return 'windows';
  });
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const appUrl =
    !currentOrigin || /localhost|127\.0\.0\.1/.test(currentOrigin)
      ? OFFICIAL_SHARED_URL
      : currentOrigin;
  const isDesktop = !isIOS && !isAndroid;

  const handleCopyUrl = async () => {
    if (!appUrl || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      onToast('Đã sao chép địa chỉ ứng dụng — mở trên trình duyệt điện thoại hoặc máy tính.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('Vui lòng sao chép đường dẫn từ thanh địa chỉ trình duyệt.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-t-3xl border border-[#dfe7e2] bg-white shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle on mobile */}
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#cfdcd3] sm:hidden" />

        <div className="flex items-center justify-between border-b border-[#dfe7e2] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            {platformTab === 'windows' || platformTab === 'macos' ? (
              <Laptop className="h-4 w-4 text-[#28572b]" />
            ) : (
              <Smartphone className="h-4 w-4 text-[#28572b]" />
            )}
            <h3 className="text-base font-bold text-[#17211b]">
              Cài App Hà Xanh lên máy tính &amp; điện thoại các loại
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn cài đặt"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#55665c] hover:bg-[#eef3f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[78vh] space-y-4 overflow-y-auto px-5 py-4">
          {/* App Home Screen / Desktop Icon Preview */}
          <div className="flex items-center gap-4 rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] p-3.5">
            <div className="flex shrink-0 flex-col items-center">
              <div className="h-16 w-16 overflow-hidden rounded-2xl border border-[#dfe7e2] bg-white shadow-sm">
                <img
                  src="/apple-touch-icon.png"
                  alt="Biểu tượng ứng dụng Hà Xanh"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="mt-1 text-[11px] font-semibold text-[#17211b]">Hà Xanh</span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-bold text-[#28572b]">
                Ứng dụng Nhật ký &amp; Báo cáo công trường
              </p>
              <p className="text-xs leading-relaxed text-[#55665c]">
                Chạy cửa sổ riêng như phần mềm độc lập trên{' '}
                <strong className="text-[#17211b]">
                  iPhone/iPad, Android (Samsung, Oppo, Xiaomi...), Windows PC &amp; MacBook
                </strong>
                , lưu ngoại tuyến và ghim ngay biểu tượng <strong className="text-[#17211b]">Hà Xanh House</strong>.
              </p>
            </div>
          </div>

          {/* Native 1-tap install button when Chrome / Edge prompts */}
          {isInstallable && (
            <button
              type="button"
              onClick={async () => {
                const ok = await onInstallNative();
                if (ok) {
                  onToast(
                    isDesktop
                      ? 'Đang cài đặt ứng dụng Hà Xanh lên Laptop / Máy tính.'
                      : 'Đang cài đặt ứng dụng Hà Xanh vào màn hình chính.'
                  );
                  onClose();
                }
              }}
              className="btn-3d-green flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold"
            >
              <Download className="h-4 w-4" />
              <span>
                {isDesktop
                  ? 'Cài đặt ngay lên Laptop / Máy tính'
                  : 'Cài đặt ngay lên điện thoại'}
              </span>
            </button>
          )}

          {/* Platform Switcher for all device types */}
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#dfe7e2] bg-[#f0f5f2] p-1 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => setPlatformTab('iphone')}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                platformTab === 'iphone'
                  ? 'bg-white text-[#28572b] shadow-xs'
                  : 'text-[#55665c] hover:text-[#17211b]'
              }`}
            >
              <Apple className="h-3.5 w-3.5" />
              <span>iPhone / iPad</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatformTab('android')}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                platformTab === 'android'
                  ? 'bg-white text-[#28572b] shadow-xs'
                  : 'text-[#55665c] hover:text-[#17211b]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Android</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatformTab('windows')}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                platformTab === 'windows'
                  ? 'bg-white text-[#28572b] shadow-xs'
                  : 'text-[#55665c] hover:text-[#17211b]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Windows PC</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatformTab('macos')}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                platformTab === 'macos'
                  ? 'bg-white text-[#28572b] shadow-xs'
                  : 'text-[#55665c] hover:text-[#17211b]'
              }`}
            >
              <Laptop className="h-3.5 w-3.5" />
              <span>MacBook</span>
            </button>
          </div>

          {platformTab === 'iphone' && (
            <ol className="space-y-2.5 text-sm text-[#17211b]">
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  1
                </span>
                <div>
                  <div className="font-semibold">Mở đường dẫn ứng dụng bằng Safari</div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Lưu ý mở trực tiếp trong trình duyệt <strong>Safari</strong> (không mở trong
                    Zalo hoặc Messenger).
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  2
                </span>
                <div>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span>Chạm nút Chia sẻ</span>
                    <Share className="inline h-4 w-4 text-[#075985]" />
                    <span>ở thanh dưới Safari</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Biểu tượng ô vuông có mũi tên hướng lên (ở giữa thanh dưới trên iPhone hoặc góc
                    trên phải trên iPad).
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  3
                </span>
                <div>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span>Chọn Thêm vào MH chính</span>
                    <PlusSquare className="inline h-4 w-4 text-[#28572b]" />
                  </div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Kéo xuống trong danh sách, chọn{' '}
                    <strong>&quot;Thêm vào Màn hình chính&quot;</strong> (Add to Home Screen) rồi
                    nhấn <strong>Thêm</strong> ở góc phải trên.
                  </p>
                </div>
              </li>
            </ol>
          )}

          {platformTab === 'android' && (
            <ol className="space-y-2.5 text-sm text-[#17211b]">
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  1
                </span>
                <div>
                  <div className="font-semibold">
                    Mở đường dẫn bằng Chrome / Samsung Internet (Samsung, Oppo, Xiaomi, Vivo...)
                  </div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Mở ứng dụng trong <strong>Google Chrome</strong> hoặc{' '}
                    <strong>Samsung Internet</strong> (tránh trình duyệt nhúng trong Zalo).
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  2
                </span>
                <div>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span>Nhấn biểu tượng ba chấm</span>
                    <MoreVertical className="inline h-4 w-4 text-[#17211b]" />
                    <span>ở góc phải trên (hoặc nút ≡)</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Hoặc nhấn nút <strong>Cài đặt ngay</strong> màu xanh ở trên nếu trình duyệt hỗ
                    trợ bật trực tiếp.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  3
                </span>
                <div>
                  <div className="font-semibold">
                    Chọn &quot;Cài đặt ứng dụng&quot; / &quot;Thêm vào màn hình chính&quot;
                  </div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Xác nhận <strong>Cài đặt</strong> — biểu tượng{' '}
                    <strong>Hà Xanh House</strong> sẽ xuất hiện trong ngăn ứng dụng và màn hình
                    chính.
                  </p>
                </div>
              </li>
            </ol>
          )}

          {platformTab === 'windows' && (
            <ol className="space-y-2.5 text-sm text-[#17211b]">
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  1
                </span>
                <div>
                  <div className="font-semibold">
                    Mở ứng dụng trên Chrome, Microsoft Edge hoặc Cốc Cốc (Windows)
                  </div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Nếu nút xanh <strong>&quot;Cài đặt ngay lên Laptop / Máy tính&quot;</strong>{' '}
                    hiện phía trên, bạn chỉ cần bấm trực tiếp để cài phần mềm chỉ trong 1 giây.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  2
                </span>
                <div>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span>Trên Google Chrome / Cốc Cốc:</span>
                    <Download className="inline h-4 w-4 text-[#28572b]" />
                    <span>Cuối thanh địa chỉ hoặc Menu ⋮</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Nhấn biểu tượng màn hình có mũi tên tải xuống ở cuối thanh địa chỉ, hoặc vào{' '}
                    <strong>Menu (⋮) &rarr; Truyền, lưu và chia sẻ &rarr; Cài đặt Hà Xanh House</strong>.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  3
                </span>
                <div>
                  <div className="font-semibold">
                    Trên Microsoft Edge &amp; Ghim lên Desktop / Taskbar
                  </div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Vào <strong>Menu (…) &rarr; Ứng dụng &rarr; Cài đặt trang web này làm ứng dụng</strong>.
                    Sau khi cài, chuột phải vào icon <strong>Hà Xanh House</strong> chọn{' '}
                    <strong>Pin to Taskbar / Tạo lối tắt Desktop</strong> để mở nhanh và in báo cáo
                    WiFi thuận tiện tại văn phòng công trường.
                  </p>
                </div>
              </li>
            </ol>
          )}

          {platformTab === 'macos' && (
            <ol className="space-y-2.5 text-sm text-[#17211b]">
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  1
                </span>
                <div>
                  <div className="font-semibold">Trên trình duyệt Safari (macOS Sonoma trở lên)</div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Mở ứng dụng trong Safari &rarr; trên thanh menu trên cùng chọn{' '}
                    <strong>Tệp (File) &rarr; Thêm vào Dock (Add to Dock)</strong> để ghim thành
                    ứng dụng riêng trên thanh Dock của MacBook / iMac.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-lg border border-[#dfe7e2] bg-white p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2f7d36] font-mono text-xs font-bold text-white">
                  2
                </span>
                <div>
                  <div className="font-semibold">Trên Google Chrome hoặc Microsoft Edge</div>
                  <p className="mt-0.5 text-xs text-[#55665c]">
                    Bấm biểu tượng cài đặt ở cuối thanh địa chỉ hoặc vào{' '}
                    <strong>Menu (⋮) &rarr; Lưu và chia sẻ &rarr; Cài đặt Hà Xanh House</strong> để
                    chạy độc lập trong Launchpad &amp; Spotlight.
                  </p>
                </div>
              </li>
            </ol>
          )}

          {/* Quick copy link to send to phone or laptop */}
          {appUrl && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#dfe7e2] bg-[#f9fbfa] px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-[#55665c]">
                  Địa chỉ mở trên điện thoại &amp; máy tính
                </div>
                <div className="truncate font-mono text-xs text-[#17211b]">{appUrl}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#28572b] hover:bg-[#eef3f0]"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Đã chép' : 'Chép link'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#dfe7e2] bg-white px-5 py-3 pb-safe">
          {onOpenUserGuide && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUserGuide();
              }}
              className="btn-3d-amber inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold sm:text-sm"
            >
              <BookOpen className="h-4 w-4" />
              <span>Xem Hướng dẫn sử dụng</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 cursor-pointer rounded-xl border border-[#cfdcd3] bg-[#f9fbfa] px-4 py-2.5 text-sm font-semibold text-[#17211b] hover:bg-[#eef3f0]"
          >
            Đã hiểu, đóng
          </button>
        </div>
      </div>
    </div>
  );
};
