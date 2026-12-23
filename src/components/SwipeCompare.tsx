import { useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import type { BuildingPolygon, DamageClass } from '../types/sitescan';
import { DAMAGE_SCALE } from '../lib/damageScale';

interface SwipeCompareProps {
  preUrl: string;
  postUrl: string;
  width: number;
  height: number;
  showPolygons: boolean;
  buildings: BuildingPolygon[];
  activeSeverities: Set<DamageClass>;
  onSelectBuilding: (b: BuildingPolygon) => void;
  heightClass?: string;
}

export function SwipeCompare({
  preUrl,
  postUrl,
  width,
  height,
  showPolygons,
  buildings,
  activeSeverities,
  onSelectBuilding,
  heightClass = 'h-[520px]',
}: SwipeCompareProps) {
  const [split, setSplit] = useState(50);
  const frameRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(4, Math.min(96, Math.round(pct * 10) / 10)));
  };

  return (
    <div className="space-y-2">
      <div
        ref={frameRef}
        className={`relative w-full select-none overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#060B16] ${heightClass}`}
        onPointerMove={(e) => {
          if (e.buttons === 1) updateFromClientX(e.clientX);
        }}
        onClick={(e) => {
          if ((e.target as HTMLElement).tagName !== 'polygon') {
            updateFromClientX(e.clientX);
          }
        }}
      >
        {/* Base: Post-disaster image + optional SVG polygon overlay */}
        <img
          src={postUrl}
          alt="Post-disaster satellite raster"
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute inset-0 h-full w-full object-contain"
        />

        {showPolygons && (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid meet"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {buildings
              .filter((b) => activeSeverities.has(b.damageClass))
              .map((b) => {
                const meta = DAMAGE_SCALE[b.damageClass];
                const pts = b.polygon.map(([x, y]) => `${x},${y}`).join(' ');
                return (
                  <polygon
                    key={b.id}
                    points={pts}
                    fill={`${meta.hex}44`}
                    stroke={meta.strokeHex}
                    strokeWidth={2}
                    className="pointer-events-auto cursor-pointer transition-opacity hover:opacity-100"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onSelectBuilding(b);
                    }}
                  />
                );
              })}
          </svg>
        )}

        {/* Clipped Pre-disaster image */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <img
            src={preUrl}
            alt="Pre-disaster satellite raster"
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain"
          />
        </div>

        {/* Crisp labels */}
        <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#080E1B]/82 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
          Pre-Disaster
        </span>
        <span className="pointer-events-none absolute right-3 top-3 rounded bg-[#080E1B]/82 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
          Post-Disaster
        </span>

        {/* Divider line + draggable handle */}
        <div
          className="pointer-events-none absolute bottom-0 top-0 z-10 w-[2px] -translate-x-1/2 bg-[#36D6F5]"
          style={{ left: `${split}%` }}
        >
          <div className="pointer-events-auto absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border-2 border-[#36D6F5] bg-[#080E1B] text-[#36D6F5] shadow-lg">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Accessible keyboard slider */}
      <div className="flex items-center gap-3 px-1">
        <span className="text-xs text-[var(--text-muted)]">Pre</span>
        <input
          type="range"
          min={4}
          max={96}
          step={0.5}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Swipe comparison slider position"
          className="h-1.5 flex-1 cursor-pointer accent-[#36D6F5]"
        />
        <span className="text-xs text-[var(--text-muted)]">Post</span>
        <span className="w-12 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
          {Math.round(split)}%
        </span>
      </div>
    </div>
  );
}
