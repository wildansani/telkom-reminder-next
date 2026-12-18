'use client';

import { useState } from 'react';

export default function InfoTooltip({ text, label = 'Informasi' }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="group relative inline-flex items-center align-middle ml-1.5">
      <button
        type="button"
        aria-label={label}
        title={text}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-white/30 bg-white/10 text-[10px] font-bold text-rose-100 hover:bg-white/20 focus:outline-none"
      >
        i
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 rounded-xl border border-white/15 bg-slate-950/95 p-2.5 text-[11px] font-normal leading-relaxed text-slate-100 shadow-xl ${open ? 'block' : 'hidden group-hover:block'}`}
      >
        {text}
      </span>
    </span>
  );
}