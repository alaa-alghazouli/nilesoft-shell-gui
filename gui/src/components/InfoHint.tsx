import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

interface InfoHintProps {
  label: string;
  children: React.ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

/**
 * Accessible "?" toggletip component following modern-web-guidance (WCAG 1.4.13).
 *
 * Works on hover, keyboard focus, click/tap, and Escape dismiss without shifting layout
 * or getting clipped by frosted-glass overflow containers. Uses a portal with smart
 * viewport-clamped placement so it works identically in WebView2, Chrome, Safari, and Firefox.
 */
export function InfoHint({ label, children, placement = 'top' }: InfoHintProps) {
  const tipId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; side: 'top' | 'bottom' | 'left' | 'right' }>({
    top: -9999,
    left: -9999,
    side: placement,
  });

  const cancelClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    if (pinned) return;
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 120);
  };

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const tip = tipRef.current;
    if (!trigger || !tip) return;

    const r = trigger.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    const gap = 8;
    const pad = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let side = placement;
    if (side === 'top' && r.top - th - gap < pad) side = 'bottom';
    if (side === 'bottom' && r.bottom + th + gap > vh - pad) side = 'top';
    if (side === 'right' && r.right + tw + gap > vw - pad) side = 'left';
    if (side === 'left' && r.left - tw - gap < pad) side = 'right';

    let top = 0;
    let left = 0;
    if (side === 'top') {
      top = r.top - th - gap;
      left = r.left + r.width / 2 - tw / 2;
    } else if (side === 'bottom') {
      top = r.bottom + gap;
      left = r.left + r.width / 2 - tw / 2;
    } else if (side === 'right') {
      top = r.top + r.height / 2 - th / 2;
      left = r.right + gap;
    } else {
      top = r.top + r.height / 2 - th / 2;
      left = r.left - tw - gap;
    }

    top = Math.max(pad, Math.min(vh - th - pad, top));
    left = Math.max(pad, Math.min(vw - tw - pad, left));
    setCoords({ top, left, side });
  }, [placement]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const onResize = () => updatePosition();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(false);
        setOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!triggerRef.current?.contains(target) && !tipRef.current?.contains(target)) {
        setPinned(false);
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  useEffect(() => () => cancelClose(), []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        className="info-hint-trigger"
        onMouseEnter={() => {
          cancelClose();
          setOpen(true);
        }}
        onMouseLeave={scheduleClose}
        onFocus={() => {
          cancelClose();
          setOpen(true);
        }}
        onBlur={() => {
          if (!pinned) scheduleClose();
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pinned) {
            setPinned(false);
            setOpen(false);
          } else {
            cancelClose();
            setPinned(true);
            setOpen(true);
          }
        }}
      >
        <HelpCircle size={13} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            ref={tipRef}
            id={tipId}
            role="tooltip"
            data-side={coords.side}
            className="info-hint-popover"
            style={{ top: coords.top, left: coords.left }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}
