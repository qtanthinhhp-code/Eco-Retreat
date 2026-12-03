import React, { useState } from 'react';
import { X, FolderPlus } from 'lucide-react';
import type { ProjectMeta } from '../../types';

export interface NewProjectPayload {
  name: string;
  scope: string;
  template: 'blank' | 'PK2' | 'PK5';
  sampleTask: string;
  sampleUnit: string;
  sampleHd: number;
  meta: ProjectMeta;
}

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: NewProjectPayload) => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [scope, setScope] = useState('');
  const [template, setTemplate] = useState<'blank' | 'PK2' | 'PK5'>('blank');
  const [sampleTask, setSampleTask] = useState('Đắp đất/cát nền đường');
  const [sampleUnit, setSampleUnit] = useState('m3');
  const [sampleHd, setSampleHd] = useState('100');
  const [showMeta, setShowMeta] = useState(false);
  const [meta, setMeta] = useState<ProjectMeta>({
    congtrinh: '',
    hangmuc: '',
    diadiem: '',
    cdt: '',
    tvgs: '',
    nhathau: 'CÔNG TY TNHH HÀ XANH HOUSE',
    hopdong: '',
    ngayky: '',
  });
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Vui lòng nhập tên dự án hoặc phân khu.');
      return;
    }
    const finalScope = scope.trim() || 'Thi công hạ tầng kỹ thuật, thoát nước, san nền';
    onCreate({
      name: trimmedName,
      scope: finalScope,
      template,
      sampleTask: sampleTask.trim() || 'Đầu việc chính',
      sampleUnit: sampleUnit.trim() || 'đv',
      sampleHd: Number(sampleHd) > 0 ? Number(sampleHd) : 100,
      meta: {
        ...meta,
        congtrinh: meta.congtrinh.trim() || trimmedName,
        hangmuc: meta.hangmuc.trim() || finalScope,
        nhathau: meta.nhathau.trim() || 'CÔNG TY TNHH HÀ XANH HOUSE',
      },
    });
    setName('');
    setScope('');
    setError('');
    setTemplate('blank');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="card-3d max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#dfe7e2] pb-3">
          <div className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-[#28572b]" />
            <h3 className="text-base font-bold text-[#28572b]">
              Tạo mới dự án / công trình
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#55665c] hover:bg-[#eef3f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="rounded-lg border border-[#f5c2c2] bg-[#fdecec] px-3 py-2 text-xs font-medium text-[#a62626]">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Tên dự án / phân khu <span className="text-[#dc2626]">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="VD: Ohana Khu 1 hoặc PK8B — Hà Xanh House"
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Hạng mục thi công chính
            </label>
            <input
              type="text"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              placeholder="VD: Hạ tầng kỹ thuật, thoát nước, san nền"
              className="w-full rounded-lg border border-[#cfdcd3] bg-white px-3 py-2 text-sm outline-none focus:border-[#3b7a3e]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#55665c]">
              Khởi tạo danh mục BOQ
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                { id: 'blank' as const, label: 'BOQ mới tùy chỉnh' },
                { id: 'PK2' as const, label: 'Sao chép mẫu PK2' },
                { id: 'PK5' as const, label: 'Sao chép mẫu PK5' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTemplate(opt.id)}
                  className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    template === opt.id
                      ? 'border-[#28572b] bg-[#e7f5ea] text-[#1f6e33]'
                      : 'border-[#dfe7e2] bg-[#f9fbfa] text-[#55665c] hover:bg-[#eef3f0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {template === 'blank' && (
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#dfe7e2] bg-[#f9fbfa] p-3 sm:grid-cols-6">
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Đầu việc BOQ mẫu đầu tiên
                </label>
                <input
                  type="text"
                  value={sampleTask}
                  onChange={(e) => setSampleTask(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  Đơn vị
                </label>
                <input
                  type="text"
                  value={sampleUnit}
                  onChange={(e) => setSampleUnit(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#3b7a3e]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#55665c]">
                  KL hợp đồng
                </label>
                <input
                  type="number"
                  step="any"
                  value={sampleHd}
                  onChange={(e) => setSampleHd(e.target.value)}
                  className="w-full rounded-lg border border-[#cfdcd3] bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums outline-none focus:border-[#3b7a3e]"
                />
              </div>
            </div>
          )}

          <div className="rounded-lg border border-dashed border-[#cfdcd3] p-3">
            <button
              type="button"
              onClick={() => setShowMeta((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between text-xs font-semibold text-[#28572b]"
            >
              <span>Thông tin hợp đồng & pháp lý (tùy chọn)</span>
              <span>{showMeta ? 'Thu gọn' : 'Mở rộng'}</span>
            </button>
            {showMeta && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Tên công trình đầy đủ"
                  value={meta.congtrinh}
                  onChange={(e) => setMeta({ ...meta, congtrinh: e.target.value })}
                  className="rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Địa điểm thi công"
                  value={meta.diadiem}
                  onChange={(e) => setMeta({ ...meta, diadiem: e.target.value })}
                  className="rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Chủ đầu tư (CĐT)"
                  value={meta.cdt}
                  onChange={(e) => setMeta({ ...meta, cdt: e.target.value })}
                  className="rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Tư vấn giám sát (TVGS)"
                  value={meta.tvgs}
                  onChange={(e) => setMeta({ ...meta, tvgs: e.target.value })}
                  className="rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Số hợp đồng"
                  value={meta.hopdong}
                  onChange={(e) => setMeta({ ...meta, hopdong: e.target.value })}
                  className="rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Ngày ký hợp đồng"
                  value={meta.ngayky}
                  onChange={(e) => setMeta({ ...meta, ngayky: e.target.value })}
                  className="rounded-lg border border-[#cfdcd3] px-2.5 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-3d-white cursor-pointer rounded-xl px-4 py-2 text-sm font-bold"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="btn-3d-amber cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold"
            >
              Lưu dự án
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
