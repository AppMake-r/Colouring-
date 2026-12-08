import { useEffect, useState } from 'react';
import { BookPlus, Check, Download, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { ColoringPage } from '../types';
import { COMPLEXITY_META } from '../types';
import { SvgSheetPreview } from './SvgSheetPreview';

interface ZoomModalProps {
  page: ColoringPage | null;
  addBorder: boolean;
  isInBook: boolean;
  onClose: () => void;
  onDownloadPng: (page: ColoringPage) => void;
  onToggleBook: (pageId: string) => void;
}

export function ZoomModal({
  page,
  addBorder,
  isInBook,
  onClose,
  onDownloadPng,
  onToggleBook,
}: ZoomModalProps) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!page) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [page, onClose]);

  useEffect(() => {
    setZoomed(false);
  }, [page?.id]);

  if (!page) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-xs flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`Full preview of ${page.title}`}
    >
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 bg-stone-950/90 border-b border-stone-800 text-white">
        <div className="min-w-0">
          <h3 className="font-serif text-base sm:text-lg font-medium truncate">{page.title}</h3>
          <p className="text-xs text-stone-400 truncate">
            {page.category} · {COMPLEXITY_META[page.complexity].label} · 2400 × 3000 px PNG
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="min-h-[44px] px-3 py-2 text-xs font-medium text-stone-200 border border-stone-700 rounded-lg hover:bg-stone-800 transition-colors hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            <span>{zoomed ? 'Fit Page' : 'Zoom 150%'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBook(page.id)}
            className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              isInBook
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'border border-stone-700 text-stone-100 hover:bg-stone-800'
            }`}
          >
            {isInBook ? <Check className="w-4 h-4" /> : <BookPlus className="w-4 h-4" />}
            <span className="hidden sm:inline">{isInBook ? 'In Book' : 'Add to Book'}</span>
          </button>

          <button
            type="button"
            onClick={() => onDownloadPng(page)}
            className="min-h-[44px] px-3.5 py-2 text-xs font-medium bg-white text-[#111827] rounded-lg hover:bg-stone-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-stone-300 hover:text-white hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div
        className="flex-1 overflow-auto p-4 sm:p-8 flex items-start justify-center"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className={`bg-white shadow-2xl transition-transform duration-200 ${
            zoomed ? 'w-[900px] max-w-none' : 'w-full max-w-[600px]'
          }`}
        >
          <SvgSheetPreview svg={page.svg} title={page.title} addBorder={addBorder} />
        </div>
      </div>
    </div>
  );
}
