import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Download, Check, Loader2, FileImage } from 'lucide-react';
import type { ExportFormat, ExportQuality, ExportResult } from '../lib/engine/export';
import {
  EXPORT_FORMATS,
  EXPORT_QUALITIES,
  photoOutputSize,
  formatBytes,
  exportFileName,
} from '../lib/engine/export';
import { downloadBlob } from '../lib/image';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  sourceW: number;
  sourceH: number;
  fileBase: string;
  transparent: boolean;
  renderExport: (format: ExportFormat, quality: ExportQuality) => Promise<ExportResult | null>;
  /** Bên gọi tự xử lý tải file (vd iOS mở tab mới); không truyền thì dùng downloadBlob mặc định. */
  onDownloadBlob?: (blob: Blob, fileName: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  sourceW,
  sourceH,
  fileBase,
  transparent,
  renderExport,
  onDownloadBlob,
}) => {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState<ExportQuality>('hd');
  
  const [result, setResult] = useState<ExportResult | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDownloaded, setIsDownloaded] = useState<boolean>(false);

  const requestIdRef = useRef<number>(0);
  const activeObjectUrlRef = useRef<string | null>(null);

  // Reset về mặc định mỗi khi mở modal
  useEffect(() => {
    if (open) {
      setFormat('png');
      setQuality('hd');
      setResult(null);
      setErrorMessage(null);
      setIsDownloaded(false);
    }
  }, [open]);

  // Quản lý việc render blob thật khi modal mở hoặc thay đổi format/quality
  useEffect(() => {
    if (!open) {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }
      return;
    }

    const currentReqId = ++requestIdRef.current;
    setIsRendering(true);
    setErrorMessage(null);
    setIsDownloaded(false);

    renderExport(format, quality)
      .then((res) => {
        if (currentReqId !== requestIdRef.current) {
          if (res?.url) {
            URL.revokeObjectURL(res.url);
          }
          return;
        }

        if (activeObjectUrlRef.current) {
          URL.revokeObjectURL(activeObjectUrlRef.current);
        }

        if (res) {
          activeObjectUrlRef.current = res.url;
          setResult(res);
        } else {
          setResult(null);
          setErrorMessage('Không thể tạo file xuất. Vui lòng thử lại.');
        }
      })
      .catch((err) => {
        if (currentReqId === requestIdRef.current) {
          console.error(err);
          setResult(null);
          setErrorMessage('Đã xảy ra lỗi khi render ảnh.');
        }
      })
      .finally(() => {
        if (currentReqId === requestIdRef.current) {
          setIsRendering(false);
        }
      });

    return () => {
      if (currentReqId !== requestIdRef.current && activeObjectUrlRef.current) {
        // cleanup if unmounted during render
      }
    };
  }, [open, format, quality, renderExport]);

  // Xử lý phím Escape để đóng modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleDownload = useCallback(() => {
    if (!result) return;
    if (onDownloadBlob) onDownloadBlob(result.blob, result.fileName);
    else downloadBlob(result.blob, result.fileName);
    setIsDownloaded(true);
  }, [result, onDownloadBlob]);

  if (!open) return null;

  const currentExt = format === 'jpg' ? 'jpg' : format;
  // VÒNG 20 (D16): tên file thật lấy từ kết quả (có thể đã tự đổi JPG → PNG).
  const expectedFileName = result ? result.fileName : exportFileName(fileBase, '-edited', currentExt);
  const targetSize = photoOutputSize(sourceW, sourceH, quality);
  const isDimensionChanged = targetSize.w !== sourceW || targetSize.h !== sourceH;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div 
        role="dialog"
        aria-modal="true"
        aria-label="Xuất ảnh"
        className="w-full sm:max-w-lg bg-white text-zinc-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-zinc-200 max-h-[92dvh] flex flex-col overflow-hidden transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <FileImage className="w-5 h-5 text-pink-500" />
            <h2 className="text-lg font-semibold text-zinc-900">Xuất ảnh</h2>
          </div>
          <button 
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body (Scrollable) */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Format Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-700 block">Định dạng file</label>
            <div className="grid grid-cols-3 gap-3">
              {(Object.entries(EXPORT_FORMATS) as [ExportFormat, typeof EXPORT_FORMATS[ExportFormat]][]).map(([key, item]) => {
                const isSelected = format === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFormat(key)}
                    className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all ${
                      isSelected 
                        ? 'border-pink-500 bg-pink-50/50 shadow-sm ring-1 ring-pink-500' 
                        : 'border-zinc-200 hover:border-zinc-300 bg-white'
                    }`}
                  >
                    <span className="font-semibold text-sm text-zinc-900 uppercase">{item.label}</span>
                    <span className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{item.note}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transparent & JPG warning */}
          {transparent && format === 'jpg' && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs leading-relaxed">
              Lưu ý: bạn đang tách nền trong suốt nhưng chọn JPG — nền trong suốt sẽ thành nền trắng khi tải xuống. Chọn PNG hoặc WebP để giữ nền trong suốt.
            </div>
          )}

          {/* VÒNG 20 (D16): đã tự đổi format (vd JPG → PNG vì straighten ≠ 0) */}
          {result?.warning && (
            <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-sky-800 text-xs leading-relaxed">
              {result.warning}
            </div>
          )}

          {/* Quality Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-700 block">Chất lượng & Kích thước</label>
            <div className="space-y-2">
              {(Object.entries(EXPORT_QUALITIES) as [ExportQuality, typeof EXPORT_QUALITIES[ExportQuality]][]).map(([key, item]) => {
                const isSelected = quality === key;
                const size = photoOutputSize(sourceW, sourceH, key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setQuality(key)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                      isSelected 
                        ? 'border-pink-500 bg-pink-50/50 shadow-sm ring-1 ring-pink-500' 
                        : 'border-zinc-200 hover:border-zinc-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${isSelected ? 'border-pink-500 bg-pink-500' : 'border-zinc-300'}`}>
                        {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                      </div>
                      <div>
                        <div className="font-medium text-sm text-zinc-900">{item.label}</div>
                        <div className="text-xs text-zinc-500">{item.detail}</div>
                      </div>
                    </div>
                    <div className="text-xs font-medium text-zinc-600 text-right">
                      {size.w} × {size.h} px
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Info Summary Box */}
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center text-zinc-600">
              <span>Tên file dự kiến:</span>
              <span className="font-medium text-zinc-900 font-mono truncate max-w-[200px]" title={expectedFileName}>
                {expectedFileName}
              </span>
            </div>
            <div className="flex justify-between items-center text-zinc-600">
              <span>Kích thước đích:</span>
              <span className="font-medium text-zinc-900">
                {targetSize.w} × {targetSize.h} px
                {isDimensionChanged && <span className="text-zinc-400 ml-1">(gốc {sourceW} × {sourceH})</span>}
              </span>
            </div>
            <div className="flex justify-between items-center text-zinc-600">
              <span>Dung lượng file:</span>
              <span className="font-medium text-zinc-900 flex items-center gap-1.5">
                {isRendering ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin text-pink-500" />
                    <span>Đang tính…</span>
                  </>
                ) : result ? (
                  formatBytes(result.bytes)
                ) : (
                  '—'
                )}
              </span>
            </div>
            {errorMessage && (
              <div className="text-red-500 pt-1 font-medium">{errorMessage}</div>
            )}
          </div>

          <p className="text-[11px] text-zinc-400 text-center">
            Dung lượng hiển thị là dung lượng thật của file đã render xong — không phải ước lượng.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-100 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!result || isRendering}
            className={`px-6 py-2.5 rounded-xl text-sm font-medium text-white shadow-md flex items-center gap-2 transition-all ${
              !result || isRendering 
                ? 'bg-zinc-300 cursor-not-allowed shadow-none' 
                : 'bg-gradient-to-r from-pink-400 to-fuchsia-500 hover:opacity-90 active:scale-[0.98]'
            }`}
          >
            {isDownloaded ? (
              <>
                <Check className="w-4 h-4" />
                <span>Đã tải xuống</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Tải xuống</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
