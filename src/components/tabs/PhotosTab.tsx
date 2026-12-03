import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Plus, RefreshCw, Trash2, X, ZoomIn } from 'lucide-react';
import { compressImage } from '../../utils/calculations';

interface PhotosTabProps {
  week: string;
  photos: string[];
  photoData: (string | null)[];
  onChangePhotos: (nextPhotos: string[], nextPhotoData: (string | null)[]) => void;
  onToast: (msg: string) => void;
}

export const PhotosTab: React.FC<PhotosTabProps> = ({
  week,
  photos,
  photoData,
  onChangePhotos,
  onToast,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [replaceIdx, setReplaceIdx] = useState<number | null>(null);
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null, targetIdx: number | null = null) => {
    const valid = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
    if (!valid.length) return;

    const nextPhotos = [...photos];
    const nextData = [...photoData];
    while (nextData.length < nextPhotos.length) nextData.push(null);

    try {
      let currentTarget = targetIdx;
      for (const file of valid) {
        const compressed = await compressImage(file);
        if (currentTarget !== null) {
          nextData[currentTarget] = compressed;
          currentTarget = null;
          continue;
        }
        const emptySlot = nextData.findIndex((item, i) => i < nextPhotos.length && !item);
        if (emptySlot !== -1) {
          nextData[emptySlot] = compressed;
        } else {
          nextPhotos.push(`Ảnh hiện trường ${nextPhotos.length + 1}`);
          nextData.push(compressed);
        }
      }
      onChangePhotos(nextPhotos, nextData);
      onToast(`Đã thêm ${valid.length} ảnh hiện trường.`);
    } catch {
      onToast('Không đọc được ảnh, vui lòng thử lại.');
    }
  };

  const handleAddEmptyFrame = () => {
    onChangePhotos(
      [...photos, `Ảnh hiện trường ${photos.length + 1}`],
      [...photoData, null]
    );
    onToast('Đã thêm khung ảnh mới.');
  };

  const handleCaptionChange = (idx: number, caption: string) => {
    const nextPhotos = photos.map((c, i) => (i === idx ? caption : c));
    onChangePhotos(nextPhotos, photoData);
  };

  const handleRemoveImage = (idx: number) => {
    const nextData = [...photoData];
    nextData[idx] = null;
    onChangePhotos(photos, nextData);
    onToast('Đã gỡ ảnh khỏi khung.');
  };

  const handleDeleteFrame = (idx: number) => {
    const nextPhotos = photos.filter((_, i) => i !== idx);
    const nextData = photoData.filter((_, i) => i !== idx);
    onChangePhotos(nextPhotos, nextData);
    setConfirmDeleteIdx(null);
    onToast('Đã xóa khung ảnh.');
  };

  return (
    <div className="card-3d rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#28572b]">
            Hình ảnh hiện trường trong tuần ({week})
          </h2>
          <p className="text-xs text-[#55665c]">
            Chụp trực tiếp từ công trường hoặc tải ảnh từ thiết bị; ảnh được tự động nén gọn để lưu
            trữ nhanh.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="btn-3d-green inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <Camera className="h-4 w-4" />
            <span>Chụp ảnh</span>
          </button>

          <button
            type="button"
            onClick={() => libraryInputRef.current?.click()}
            className="btn-3d-white inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <ImagePlus className="h-4 w-4 text-[#28572b]" />
            <span>Chọn từ thư viện</span>
          </button>

          <button
            type="button"
            onClick={handleAddEmptyFrame}
            className="btn-3d-white inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
          >
            <Plus className="h-4 w-4 text-[#28572b]" />
            <span>Thêm khung ảnh</span>
          </button>
        </div>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={libraryInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          handleFiles(e.target.files, replaceIdx);
          setReplaceIdx(null);
          e.target.value = '';
        }}
      />

      {photos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#cfdcd3] bg-[#fafcfb] p-8 text-center">
          <p className="text-sm font-medium text-[#55665c]">
            Chưa có khung hình ảnh nào trong tuần này.
          </p>
          <button
            type="button"
            onClick={handleAddEmptyFrame}
            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#28572b] bg-[#2f7d36] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Tạo khung ảnh đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {photos.map((caption, idx) => {
            const imgData = photoData[idx] ?? null;
            const isConfirming = confirmDeleteIdx === idx;

            return (
              <div
                key={idx}
                className="card-3d-sub flex flex-col rounded-2xl p-3.5"
              >
                <div className="relative mb-2.5 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#cfdcd3] bg-[#eef3f0] text-center text-xs text-[#55665c]">
                  {imgData ? (
                    <>
                      <img
                        src={imgData}
                        alt={`Hình ảnh ${String(idx + 1).padStart(2, '0')}`}
                        onClick={() => setLightboxSrc(imgData)}
                        className="h-full w-full cursor-zoom-in object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxSrc(imgData)}
                        title="Phóng to"
                        className="no-print absolute right-2 bottom-2 cursor-pointer rounded-md bg-black/60 p-1.5 text-white hover:bg-black/80"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="px-4">
                      <div className="font-semibold text-[#28572b]">Chưa có ảnh</div>
                      <div className="mt-0.5 text-[11px]">
                        Bấm “Thêm ảnh” bên dưới để chụp hoặc chọn từ máy
                      </div>
                    </div>
                  )}
                </div>

                <label className="mb-1 text-xs font-semibold text-[#55665c]">
                  Chú thích Hình ảnh {String(idx + 1).padStart(2, '0')}
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => handleCaptionChange(idx, e.target.value)}
                  placeholder="Nhập mô tả hạng mục, vị trí thi công..."
                  className="mb-2.5 w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs text-[#17211b] outline-none focus:border-[#3b7a3e]"
                />

                <div className="no-print flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReplaceIdx(idx);
                      replaceInputRef.current?.click();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#28572b] bg-[#2f7d36] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#28572b]"
                  >
                    {imgData ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Đổi ảnh</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-3.5 w-3.5" />
                        <span>Thêm ảnh</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!imgData}
                    onClick={() => handleRemoveImage(idx)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#17211b] hover:bg-[#eef3f0] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa ảnh</span>
                  </button>

                  {isConfirming ? (
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteFrame(idx)}
                        className="cursor-pointer rounded bg-[#dc2626] px-2 py-1 text-xs font-semibold text-white"
                      >
                        Xác nhận xóa
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteIdx(null)}
                        className="cursor-pointer rounded border border-[#cfdcd3] bg-white px-2 py-1 text-xs font-semibold text-[#55665c]"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteIdx(idx)}
                      className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#a62626] hover:bg-[#fdecec]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Xóa khung</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxSrc(null)}
        >
          <img
            src={lightboxSrc}
            alt="Ảnh phóng to"
            className="max-h-full max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
