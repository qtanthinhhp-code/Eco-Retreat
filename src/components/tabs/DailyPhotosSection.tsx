import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  RefreshCw,
  Share2,
  Smartphone,
  Trash2,
  Video,
  X,
  ZoomIn,
} from 'lucide-react';
import type { DailyPhotoItem } from '../../types';
import { compressImage, fmtDateVn } from '../../utils/calculations';

interface DailyPhotosSectionProps {
  date: string;
  photos: DailyPhotoItem[];
  onChangePhotos: (next: DailyPhotoItem[]) => void;
  onSyncPhotoToWeekly: (photo: DailyPhotoItem) => void;
  onToast: (msg: string) => void;
}

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const DailyPhotosSection: React.FC<DailyPhotosSectionProps> = ({
  date,
  photos,
  onChangePhotos,
  onSyncPhotoToWeekly,
  onToast,
}) => {
  const nativeCameraRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [quickLocation, setQuickLocation] = useState('');
  const [quickCaption, setQuickCaption] = useState('');

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!liveCameraOpen) {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Trình duyệt không hỗ trợ mở camera trực tiếp. Bạn có thể dùng nút "Chụp Camera thiết bị" bên dưới.'
      );
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            'Không truy cập được camera (chưa cấp quyền hoặc không có camera). Vui lòng dùng nút "Chụp Camera thiết bị" hoặc "Tải từ Album".'
          );
        }
      });

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [liveCameraOpen, facingMode]);

  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      onToast('Camera chưa sẵn sàng, vui lòng đợi giây lát.');
      return;
    }
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

    const nextItem: DailyPhotoItem = {
      id: `dp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      dataUrl,
      caption: quickCaption.trim() || `Hiện trường ngày ${fmtDateVn(date)}`,
      location: quickLocation.trim() || '',
      takenAt: nowTimeStr(),
      source: 'camera',
    };
    onChangePhotos([...photos, nextItem]);
    onToast('Đã chụp và lưu ảnh hiện trường vào báo cáo ngày.');
    setLiveCameraOpen(false);
  };

  const handleFiles = async (files: FileList | null, source: 'camera' | 'album') => {
    const valid = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
    if (!valid.length) return;

    try {
      const added: DailyPhotoItem[] = [];
      for (let i = 0; i < valid.length; i++) {
        const compressed = await compressImage(valid[i]);
        added.push({
          id: `dp_${Date.now()}_${i}_${Math.floor(Math.random() * 1000)}`,
          dataUrl: compressed,
          caption:
            quickCaption.trim() ||
            `Hiện trường ngày ${fmtDateVn(date)}${valid.length > 1 ? ` (${photos.length + i + 1})` : ''}`,
          location: quickLocation.trim() || '',
          takenAt: nowTimeStr(),
          source,
        });
      }
      onChangePhotos([...photos, ...added]);
      onToast(
        `Đã thêm ${added.length} hình chụp công trình (${source === 'camera' ? 'Camera' : 'Album'}).`
      );
    } catch {
      onToast('Không đọc được tệp ảnh, vui lòng thử lại.');
    }
  };

  const handleUpdatePhoto = (id: string, patch: Partial<DailyPhotoItem>) => {
    onChangePhotos(photos.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleDeletePhoto = (id: string) => {
    onChangePhotos(photos.filter((p) => p.id !== id));
    onToast('Đã xóa hình ảnh khỏi báo cáo ngày.');
  };

  return (
    <div className="space-y-4">
      {/* Quick caption/location before upload + action buttons */}
      <div className="card-3d-sub no-print grid grid-cols-1 gap-3 rounded-2xl p-3.5 sm:grid-cols-12">
        <div className="sm:col-span-3">
          <label className="mb-1 block text-xs font-semibold text-[#55665c]">
            Lý trình / Vị trí chụp mặc định
          </label>
          <input
            type="text"
            value={quickLocation}
            onChange={(e) => setQuickLocation(e.target.value)}
            placeholder="VD: Tuyến A11, cống G560 → G561"
            className="min-h-[44px] w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-base outline-none focus:border-[#3b7a3e] sm:min-h-0 sm:text-xs"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="mb-1 block text-xs font-semibold text-[#55665c]">
            Nội dung / Chú thích ảnh
          </label>
          <input
            type="text"
            value={quickCaption}
            onChange={(e) => setQuickCaption(e.target.value)}
            placeholder="VD: Nghiệm thu lắp đặt cống D1000"
            className="min-h-[44px] w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-base outline-none focus:border-[#3b7a3e] sm:min-h-0 sm:text-xs"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:col-span-6 sm:flex sm:flex-wrap sm:items-end sm:justify-end">
          <button
            type="button"
            onClick={() => nativeCameraRef.current?.click()}
            className="btn-3d-green inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold sm:min-h-0 sm:px-3.5 sm:py-2 sm:text-xs"
          >
            <Camera className="h-4 w-4" />
            <span>Chụp từ Camera</span>
          </button>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-2">
            <button
              type="button"
              onClick={() => setLiveCameraOpen(true)}
              className="btn-3d-amber inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold sm:min-h-0 sm:px-3.5"
            >
              <Video className="h-4 w-4" />
              <span>Camera trực tiếp</span>
            </button>

            <button
              type="button"
              onClick={() => albumInputRef.current?.click()}
              className="btn-3d-white inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold sm:min-h-0 sm:px-3.5"
            >
              <ImagePlus className="h-4 w-4 text-[#28572b]" />
              <span>Tải từ Album</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hidden inputs for Native Camera and Photo Album */}
      <input
        ref={nativeCameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          void handleFiles(e.target.files, 'camera');
          e.target.value = '';
        }}
      />
      <input
        ref={albumInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void handleFiles(e.target.files, 'album');
          e.target.value = '';
        }}
      />

      {/* Photos gallery for the day */}
      {photos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#cfdcd3] bg-[#fafcfb] px-4 py-8 text-center">
          <p className="text-sm font-semibold text-[#17211b]">
            Chưa có hình ảnh hiện trường cho ngày {fmtDateVn(date)}
          </p>
          <p className="mt-1 text-xs text-[#55665c]">
            Sử dụng các nút Chụp từ Camera, Mở Camera trực tiếp hoặc Tải hình từ Album ở trên để đính
            kèm ảnh nghiệm thu và tiến độ thi công trong ngày.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className="card-3d-sub flex flex-col rounded-2xl p-3"
            >
              <div className="relative mb-2.5 aspect-[4/3] overflow-hidden rounded-lg border border-[#dfe7e2] bg-[#eef3f0]">
                <img
                  src={photo.dataUrl}
                  alt={photo.caption || `Ảnh hiện trường ${idx + 1}`}
                  onClick={() => setLightboxSrc(photo.dataUrl)}
                  className="h-full w-full cursor-zoom-in object-cover"
                />
                <button
                  type="button"
                  onClick={() => setLightboxSrc(photo.dataUrl)}
                  title="Phóng to ảnh"
                  className="no-print absolute right-2 bottom-2 cursor-pointer rounded-md bg-black/60 p-1.5 text-white hover:bg-black/80"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mb-2 flex items-center justify-between text-[11px] text-[#55665c]">
                <span>
                  Ảnh {String(idx + 1).padStart(2, '0')} ·{' '}
                  {photo.source === 'camera' ? 'Chụp Camera' : 'Từ Album'} ·{' '}
                  <span className="font-mono tabular-nums">{photo.takenAt}</span>
                </span>
                {photo.syncedToWeekly && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#16a34a]">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Đã đưa vào tuần</span>
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={photo.location}
                  onChange={(e) => handleUpdatePhoto(photo.id, { location: e.target.value })}
                  placeholder="Vị trí / Lý trình (VD: Đường A11, G560→G561)..."
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#3b7a3e]"
                />
                <input
                  type="text"
                  value={photo.caption}
                  onChange={(e) => handleUpdatePhoto(photo.id, { caption: e.target.value })}
                  placeholder="Mô tả nội dung công việc..."
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-medium outline-none focus:border-[#3b7a3e]"
                />
              </div>

              <div className="no-print mt-2.5 flex items-center justify-between gap-2 border-t border-[#dfe7e2] pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onSyncPhotoToWeekly(photo);
                    handleUpdatePhoto(photo.id, { syncedToWeekly: true });
                  }}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#cfdcd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#28572b] hover:bg-[#eef3f0] sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-[11px]"
                >
                  <Share2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  <span>{photo.syncedToWeekly ? 'Cập nhật ảnh tuần' : 'Đưa vào Ảnh tuần'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeletePhoto(photo.id)}
                  title="Xóa ảnh"
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg border border-[#f5c2c2] bg-white px-3 py-1.5 text-xs font-semibold text-[#a62626] hover:bg-[#fdecec] sm:min-h-0 sm:px-2 sm:py-1 sm:text-[11px]"
                >
                  <Trash2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {liveCameraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
          onClick={() => setLiveCameraOpen(false)}
        >
          <div
            className="card-3d w-full max-w-xl overflow-hidden rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#dfe7e2] px-4 py-3">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-[#28572b]" />
                <h4 className="text-sm font-bold text-[#28572b]">
                  Chụp ảnh công trình trực tiếp ({fmtDateVn(date)})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setLiveCameraOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-[#55665c] hover:bg-[#eef3f0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-[#0f172a] p-3">
              {cameraError ? (
                <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-lg bg-[#1e293b] p-5 text-center text-white">
                  <p className="text-sm font-medium text-white/90">{cameraError}</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLiveCameraOpen(false);
                        nativeCameraRef.current?.click();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2f7d36] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>Mở Camera thiết bị</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLiveCameraOpen(false);
                        albumInputRef.current?.click();
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#17211b]"
                    >
                      <ImagePlus className="h-4 w-4 text-[#28572b]" />
                      <span>Tải từ Album</span>
                    </button>
                  </div>
                </div>
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="aspect-[4/3] w-full rounded-lg bg-black object-cover"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dfe7e2] bg-white px-4 py-3 pb-safe">
              <button
                type="button"
                onClick={() =>
                  setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                }
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#cfdcd3] bg-white px-3 py-2 text-xs font-semibold text-[#17211b] hover:bg-[#eef3f0]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Đổi camera ({facingMode === 'environment' ? 'Sau' : 'Trước'})</span>
              </button>

              <div className="flex flex-1 items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLiveCameraOpen(false)}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-[#cfdcd3] bg-white px-3.5 py-2 text-xs font-semibold text-[#17211b]"
                >
                  Đóng
                </button>
                {!cameraError && (
                  <button
                    type="button"
                    onClick={handleCaptureSnapshot}
                    className="btn-3d-green inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold sm:flex-none"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Chụp & Lưu ảnh</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox preview */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <img
            src={lightboxSrc}
            alt="Ảnh hiện trường phóng to"
            className="max-h-full max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
