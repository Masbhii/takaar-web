import { HelpCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { COPY } from '../copy/id';

interface HelpPopoverProps {
  term: string;
  explanation: string;
}

export function HelpPopover({ term, explanation }: HelpPopoverProps) {
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const containerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  return (
    <span ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={`${COPY.glossary.helpLabel} ${term}`}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      >
        <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open ? (
        <span
          id={popoverId}
          role="note"
          className="absolute top-full left-0 z-40 mt-1.5 w-64 rounded-md border border-slate-200 bg-white p-2.5 text-left text-xs font-normal text-slate-700 shadow-sm"
        >
          <span className="block font-semibold text-slate-900">{term}</span>
          <span className="mt-0.5 block">{explanation}</span>
        </span>
      ) : null}
    </span>
  );
}
