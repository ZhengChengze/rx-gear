import { useState } from 'react';
import { Cpu } from 'lucide-react';

interface HardwareImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function HardwareImage({ src, alt, className = '' }: HardwareImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Cpu className="w-8 h-8 mb-2 text-slate-400 dark:text-slate-500" strokeWidth={1.5} />
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 px-3 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
