import React, { useCallback, useRef, useState } from 'react';

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
}

/**
 * Kokonut UI & Awwwards-inspired magnetic CTA button with subtle satin sheen
 * (animates transform only to stay within 60fps compositor budget).
 */
export function MagneticButton({
  children,
  className = '',
  strength = 0.18,
  onClick,
  ...props
}: MagneticButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const el = btnRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
      setOffset({
        x: Math.max(-7, Math.min(7, dx)),
        y: Math.max(-5, Math.min(5, dy)),
      });
    },
    [strength],
  );

  const handleMouseLeave = useCallback(() => {
    setOffset({ x: 0, y: 0 });
  }, []);

  return (
    <button
      ref={btnRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)'
            : 'transform 80ms linear',
      }}
      className={`group relative overflow-hidden ${className}`}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/20 to-transparent"
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * CodePen / Animate UI-inspired radial gold cursor spotlight container.
 */
export function SpotlightCard({ children, className = '' }: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: -200, y: -200, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPos((prev) => ({ ...prev, active: false }))}
      className={`relative ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(380px circle at ${pos.x}px ${pos.y}px, rgba(184, 138, 59, 0.11), transparent 70%)`,
        }}
      />
      {children}
    </div>
  );
}

interface ScentMeterProps {
  label: string;
  value: number; // 1 to 100
  caption: string;
}

export function ScentMeter({ label, value, caption }: ScentMeterProps) {
  const clamped = Math.max(8, Math.min(100, value));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#161412] dark:text-[#F6F1E7]">{label}</span>
        <span className="text-[#5C5346] dark:text-[#B6AA99]">{caption}</span>
      </div>
      <div className="h-1.5 w-full bg-[#F2ECE1] dark:bg-[#221F1B] overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[#0E3B2C] to-[#B88A3B] dark:from-[#175C45] dark:to-[#D1A654] transition-all duration-700 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
