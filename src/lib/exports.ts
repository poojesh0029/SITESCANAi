import type { Assessment } from '../types/sitescan';
import { downloadAuthenticatedFile } from './apiClient';
import { DAMAGE_ORDER, DAMAGE_SCALE } from './damageScale';
import { getAlignedPostRasterUrl } from './postRaster';

export async function exportAssessmentServerFormat(
  assessmentId: string,
  format: 'csv' | 'geojson' | 'json',
): Promise<void> {
  await downloadAuthenticatedFile(
    `/api/reports/${encodeURIComponent(assessmentId)}/export/${format}`,
    `sitescan-${assessmentId}.${format}`,
  );
}

export async function exportAssessmentPngSnapshot(assessment: Assessment): Promise<void> {
  const postUrl = await getAlignedPostRasterUrl(assessment);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = postUrl;
  });

  const footerHeight = 96;
  const headerHeight = 68;
  const canvas = document.createElement('canvas');
  canvas.width = assessment.width;
  canvas.height = assessment.height + headerHeight + footerHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Header bar
  ctx.fillStyle = '#080E1B';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#F4F7FB';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`SiteScan — ${assessment.title}`, 24, 30);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '13px system-ui, sans-serif';
  const coordNote = assessment.georeferenced
    ? 'Coordinate Space: EPSG:4326 (WGS84)'
    : `Image-coordinate workspace (${assessment.width}×${assessment.height}px)`;
  ctx.fillText(
    `${assessment.mode.toUpperCase()} MODE  ·  ${assessment.locationLabel}  ·  ${coordNote}  ·  ${assessment.summary.totalBuildings} buildings`,
    24,
    52,
  );

  // Satellite image
  ctx.drawImage(img, 0, headerHeight, assessment.width, assessment.height);

  // Draw damage polygons
  for (const b of assessment.buildings) {
    const meta = DAMAGE_SCALE[b.damageClass];
    ctx.beginPath();
    b.polygon.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y + headerHeight);
      else ctx.lineTo(x, y + headerHeight);
    });
    ctx.closePath();
    ctx.fillStyle = `${meta.hex}55`;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = meta.strokeHex;
    ctx.stroke();
  }

  // Footer legend + disclaimer
  const fy = headerHeight + assessment.height;
  ctx.fillStyle = '#111B2D';
  ctx.fillRect(0, fy, canvas.width, footerHeight);

  let lx = 24;
  ctx.font = 'bold 13px system-ui, sans-serif';
  for (const cls of DAMAGE_ORDER) {
    const meta = DAMAGE_SCALE[cls];
    ctx.fillStyle = meta.hex;
    ctx.fillRect(lx, fy + 22, 14, 14);
    ctx.fillStyle = '#F4F7FB';
    const text = `${meta.label}: ${assessment.summary.counts[cls]}`;
    ctx.fillText(text, lx + 20, fy + 34);
    lx += ctx.measureText(text).width + 52;
  }

  ctx.fillStyle = '#FF9F43';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(
    'Decision-support only — SiteScan does not replace ground verification. Demo Mode outputs are illustrative.',
    24,
    fy + 72,
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `sitescan-${assessment.id}-overlay.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
