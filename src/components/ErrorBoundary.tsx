import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendlyDetail = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        friendlyDetail = parsed.error;
      }
    } catch {
      // plain error message
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f5] p-4">
        <div className="card-3d max-w-md rounded-2xl p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fef3c7] text-[#b45309]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#17211b]">
            Đã xảy ra sự cố đồng bộ hoặc hiển thị
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#55665c]">
            Dữ liệu công trường trên thiết bị của bạn vẫn được bảo toàn. Vui lòng tải lại ứng dụng
            hoặc kiểm tra kết nối tài khoản Google.
          </p>
          {friendlyDetail && (
            <div className="mt-3 max-h-28 overflow-auto rounded-lg border border-[#dfe7e2] bg-[#f9fbfa] p-2 text-left font-mono text-[11px] text-[#55665c]">
              {friendlyDetail}
            </div>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-3d-green mt-4 inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Tải lại ứng dụng</span>
          </button>
        </div>
      </div>
    );
  }
}
