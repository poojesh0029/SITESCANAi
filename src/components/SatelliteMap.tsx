import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import type { Assessment, BuildingPolygon, DamageClass } from '../types/sitescan';
import { DAMAGE_SCALE } from '../lib/damageScale';

interface SatelliteMapProps {
  assessment: Assessment;
  imageUrl: string;
  showPolygons: boolean;
  showZones: boolean;
  polygonOpacity: number;
  activeSeverities: Set<DamageClass>;
  selectedBuildingId: string | null;
  highlightZoneId?: string | null;
  onSelectBuilding: (building: BuildingPolygon | null) => void;
  heightClass?: string;
}

export function SatelliteMap({
  assessment,
  imageUrl,
  showPolygons,
  showZones,
  polygonOpacity,
  activeSeverities,
  selectedBuildingId,
  highlightZoneId = null,
  onSelectBuilding,
  heightClass = 'h-[520px]',
}: SatelliteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const zoneLayerRef = useRef<L.LayerGroup | null>(null);
  const imageLayerRef = useRef<L.ImageOverlay | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [cursorReadout, setCursorReadout] = useState<string>(
    assessment.georeferenced ? 'Move pointer over map' : 'x: — px · y: — px',
  );

  // Convert pixel coordinate [x, y] (top-left origin) to Leaflet LatLng
  const toLatLng = (x: number, y: number): L.LatLngExpression => {
    if (assessment.georeferenced && assessment.bounds) {
      const { south, north, west, east } = assessment.bounds;
      const lat = north - (y / assessment.height) * (north - south);
      const lng = west + (x / assessment.width) * (east - west);
      return [lat, lng];
    }
    return [assessment.height - y, x];
  };

  // Initialize Leaflet instance when georeferenced mode or assessment dimensions change
  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const isGeo = Boolean(assessment.georeferenced && assessment.bounds);
    const map = L.map(containerRef.current, {
      crs: isGeo ? L.CRS.EPSG3857 : L.CRS.Simple,
      minZoom: isGeo ? 4 : -2,
      maxZoom: isGeo ? 20 : 4,
      zoomSnap: 0.25,
      zoomControl: false,
      attributionControl: isGeo,
    });

    const imageBounds: L.LatLngBoundsExpression =
      isGeo && assessment.bounds
        ? [
            [assessment.bounds.south, assessment.bounds.west],
            [assessment.bounds.north, assessment.bounds.east],
          ]
        : [
            [0, 0],
            [assessment.height, assessment.width],
          ];

    if (isGeo) {
      tileLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 20,
      }).addTo(map);
    }

    imageLayerRef.current = L.imageOverlay(imageUrl, imageBounds, {
      opacity: isGeo ? 0.92 : 1,
      interactive: false,
    }).addTo(map);

    zoneLayerRef.current = L.layerGroup().addTo(map);
    overlayLayerRef.current = L.layerGroup().addTo(map);

    map.fitBounds(imageBounds, { padding: [10, 10] });

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      if (isGeo) {
        setCursorReadout(`${e.latlng.lat.toFixed(5)}°, ${e.latlng.lng.toFixed(5)}°`);
      } else {
        const px = Math.round(e.latlng.lng);
        const py = Math.round(assessment.height - e.latlng.lat);
        if (px >= 0 && px <= assessment.width && py >= 0 && py <= assessment.height) {
          setCursorReadout(`x: ${px} px · y: ${py} px`);
        }
      }
    });

    map.on('click', () => {
      onSelectBuilding(null);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      overlayLayerRef.current = null;
      zoneLayerRef.current = null;
      imageLayerRef.current = null;
      tileLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessment.id, assessment.georeferenced, assessment.width, assessment.height]);

  // Swap image layer URL smoothly without recreating the map (preserves zoom/pan!)
  useEffect(() => {
    if (imageLayerRef.current) {
      imageLayerRef.current.setUrl(imageUrl);
    }
  }, [imageUrl]);

  // Render clickable building damage polygons
  useEffect(() => {
    const group = overlayLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showPolygons) return;

    for (const b of assessment.buildings) {
      if (!activeSeverities.has(b.damageClass)) continue;
      const meta = DAMAGE_SCALE[b.damageClass];
      const isSelected = b.id === selectedBuildingId;
      const latlngs = b.polygon.map(([x, y]) => toLatLng(x, y));

      const poly = L.polygon(latlngs, {
        color: isSelected ? '#36D6F5' : meta.strokeHex,
        weight: isSelected ? 3 : 1.75,
        fillColor: meta.hex,
        fillOpacity: isSelected ? Math.min(0.85, polygonOpacity + 0.2) : polygonOpacity,
      });

      poly.bindTooltip(
        `<div class="space-y-0.5">
          <div style="font-weight:600">${b.id} · ${meta.label}</div>
          <div style="font-size:11px;opacity:0.8">Confidence ${Math.round(b.confidence * 100)}% · ${b.reliability}</div>
          <div style="font-size:11px;opacity:0.75">${b.zoneLabel}</div>
        </div>`,
        {
          sticky: true,
          className: 'sitescan-tooltip',
          direction: 'top',
          offset: [0, -6],
        },
      );

      poly.on('click', (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        onSelectBuilding(b);
      });

      poly.addTo(group);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    assessment,
    showPolygons,
    polygonOpacity,
    activeSeverities,
    selectedBuildingId,
    onSelectBuilding,
  ]);

  // Render sector grid overlay
  useEffect(() => {
    const group = zoneLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!showZones && !highlightZoneId) return;

    for (const z of assessment.zones) {
      const isHighlighted = highlightZoneId === z.zoneId;
      if (!showZones && !isHighlighted) continue;
      const { x0, y0, x1, y1 } = z.boundsPx;
      const rect = L.polygon(
        [toLatLng(x0, y0), toLatLng(x1, y0), toLatLng(x1, y1), toLatLng(x0, y1)],
        {
          color: isHighlighted ? '#36D6F5' : 'rgba(255,255,255,0.45)',
          weight: isHighlighted ? 2.5 : 1,
          dashArray: isHighlighted ? undefined : '4 4',
          fillColor:
            z.priorityTier === 'Critical'
              ? '#EF4444'
              : z.priorityTier === 'Elevated'
                ? '#FF9F43'
                : 'transparent',
          fillOpacity: isHighlighted ? 0.18 : z.priorityTier === 'Critical' ? 0.08 : 0.04,
          interactive: false,
        },
      );
      rect.bindTooltip(`${z.zoneLabel} · Score ${z.normalizedScore}`, {
        permanent: isHighlighted,
        direction: 'center',
        className: 'sitescan-tooltip',
      });
      rect.addTo(group);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessment, showZones, highlightZoneId]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    const isGeo = Boolean(assessment.georeferenced && assessment.bounds);
    const bounds: L.LatLngBoundsExpression =
      isGeo && assessment.bounds
        ? [
            [assessment.bounds.south, assessment.bounds.west],
            [assessment.bounds.north, assessment.bounds.east],
          ]
        : [
            [0, 0],
            [assessment.height, assessment.width],
          ];
    map.fitBounds(bounds, { padding: [10, 10] });
  };

  return (
    <div className={`relative w-full overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#060B16] ${heightClass}`}>
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label={
          assessment.georeferenced
            ? 'Georeferenced satellite map with clickable building damage polygons'
            : 'Image-coordinate satellite workspace with clickable building damage polygons'
        }
      />

      {/* Crisp Zoom & Reset Controls */}
      <div className="pointer-events-auto absolute right-3 top-3 z-[400] flex flex-col gap-1 rounded-lg border border-white/15 bg-[#080E1B]/85 p-1 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Zoom in"
          className="rounded p-1.5 text-slate-200 transition-colors hover:bg-white/12 hover:text-white"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Zoom out"
          className="rounded p-1.5 text-slate-200 transition-colors hover:bg-white/12 hover:text-white"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Fit image to frame"
          className="rounded p-1.5 text-slate-200 transition-colors hover:bg-white/12 hover:text-white"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      {/* Live coordinate readout */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] inline-flex items-center gap-2 rounded-md border border-white/15 bg-[#080E1B]/85 px-2.5 py-1 font-mono text-[11px] tabular-nums text-slate-200 backdrop-blur-sm">
        <Crosshair className="h-3 w-3 text-[#36D6F5]" />
        <span>{cursorReadout}</span>
      </div>
    </div>
  );
}
