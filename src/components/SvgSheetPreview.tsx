import { useEffect, useMemo, useState } from 'react';
import { preparePrintableSvg } from '../lib/exportUtils';

interface SvgSheetPreviewProps {
  svg: string;
  title: string;
  addBorder?: boolean;
  className?: string;
}

export function SvgSheetPreview({
  svg,
  title,
  addBorder = false,
  className = '',
}: SvgSheetPreviewProps) {
  const printableSvg = useMemo(
    () => preparePrintableSvg(svg, addBorder),
    [svg, addBorder]
  );

  const [blobUrl, setBlobUrl] = useState<string>('');

  useEffect(() => {
    const blob = new Blob([printableSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [printableSvg]);

  return (
    <div
      className={`relative bg-white overflow-hidden select-none ${className}`}
      style={{ aspectRatio: '4 / 5' }}
    >
      {blobUrl ? (
        <img
          src={blobUrl}
          alt={`Black and white colouring page: ${title}`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain bg-white block"
        />
      ) : (
        <div className="w-full h-full bg-white flex items-center justify-center text-xs text-stone-400">
          Preparing sheet preview...
        </div>
      )}
    </div>
  );
}
