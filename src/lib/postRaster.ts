import type { Assessment } from '../types/sitescan';

const rasterCache = new Map<string, string>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a 100% pixel-aligned post-disaster raster from the pre-disaster satellite image
 * for bundled Demo Mode sample pairs so Pre/Post/Split/Swipe sliders align to the exact pixel.
 * Uploaded user pairs return their real uploaded postImageUrl unchanged.
 */
export async function getAlignedPostRasterUrl(assessment: Assessment): Promise<string> {
  if (assessment.postSynthesisType === 'none') {
    return assessment.postImageUrl;
  }
  const cacheKey = `${assessment.sampleId || assessment.id}:${assessment.postSynthesisType}`;
  const cached = rasterCache.get(cacheKey);
  if (cached) return cached;

  try {
    const img = await loadImage(assessment.preImageUrl);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || assessment.width;
    canvas.height = img.naturalHeight || assessment.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return assessment.postImageUrl;

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const w = canvas.width;
    const h = canvas.height;
    const rand = seededRand(assessment.postSynthesisType.length * 919);

    if (assessment.postSynthesisType === 'flood') {
      // Cool overcast atmospheric grade
      ctx.fillStyle = 'rgba(28, 44, 58, 0.22)';
      ctx.fillRect(0, 0, w, h);

      // Coastal turbid inundation surge sweeping inland from the harbor (right border)
      const grad = ctx.createLinearGradient(w * 0.36, 0, w, 0);
      grad.addColorStop(0, 'rgba(72, 92, 96, 0)');
      grad.addColorStop(0.32, 'rgba(76, 98, 96, 0.22)');
      grad.addColorStop(0.68, 'rgba(66, 88, 86, 0.56)');
      grad.addColorStop(1, 'rgba(42, 68, 72, 0.65)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Floodwater accumulation in low-elevation eastern street corridors
      ctx.fillStyle = 'rgba(84, 102, 95, 0.48)';
      ctx.fillRect(w * 0.58, h * 0.48, w * 0.25, h * 0.08);
      ctx.fillRect(w * 0.65, h * 0.16, w * 0.025, h * 0.8);
      ctx.fillRect(w * 0.51, h * 0.52, w * 0.022, h * 0.44);

      // Debris & roof displacement signatures inside major/destroyed footprints
      for (const b of assessment.buildings) {
        if (b.damageClass === 'no-damage') continue;
        const [x0, y0] = b.polygon[0];
        const bw = b.polygon[2][0] - x0;
        const bh = b.polygon[2][1] - y0;
        if (b.damageClass === 'destroyed') {
          ctx.fillStyle = 'rgba(58, 52, 46, 0.82)';
          ctx.fillRect(x0 - 4, y0 - 4, bw + 8, bh + 8);
          for (let i = 0; i < 24; i++) {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 126, 114, 0.85)' : 'rgba(92, 82, 72, 0.9)';
            ctx.fillRect(
              x0 - 5 + rand() * (bw + 10),
              y0 - 5 + rand() * (bh + 10),
              2 + rand() * 5,
              2 + rand() * 4,
            );
          }
        } else if (b.damageClass === 'major-damage') {
          ctx.fillStyle = 'rgba(72, 94, 92, 0.52)';
          ctx.fillRect(x0 - 6, y0 - 6, bw + 12, bh + 12);
          ctx.fillStyle = 'rgba(42, 48, 52, 0.55)';
          ctx.fillRect(x0 + bw * 0.15, y0 + bh * 0.2, bw * 0.5, bh * 0.45);
        }
      }
    } else if (assessment.postSynthesisType === 'earthquake') {
      // Dusty seismic aftermath grade
      ctx.fillStyle = 'rgba(148, 142, 134, 0.2)';
      ctx.fillRect(0, 0, w, h);

      // Localized concrete rubble & dust plumes over collapsed urban footprints
      for (const b of assessment.buildings) {
        if (b.damageClass === 'no-damage') continue;
        const [x0, y0] = b.polygon[0];
        const bw = b.polygon[2][0] - x0;
        const bh = b.polygon[2][1] - y0;
        if (b.damageClass === 'destroyed') {
          // Soft dust halo into street
          const rGrad = ctx.createRadialGradient(
            x0 + bw / 2,
            y0 + bh / 2,
            bw * 0.15,
            x0 + bw / 2,
            y0 + bh / 2,
            Math.max(bw, bh) * 0.85,
          );
          rGrad.addColorStop(0, 'rgba(168, 162, 154, 0.92)');
          rGrad.addColorStop(0.65, 'rgba(128, 122, 114, 0.58)');
          rGrad.addColorStop(1, 'rgba(128, 122, 114, 0)');
          ctx.fillStyle = rGrad;
          ctx.fillRect(x0 - 24, y0 - 24, bw + 48, bh + 48);

          // High-contrast fragmented slab rubble
          for (let i = 0; i < 60; i++) {
            const shade = 75 + Math.floor(rand() * 125);
            ctx.fillStyle = `rgba(${shade}, ${shade - 4}, ${shade - 9}, 0.88)`;
            ctx.fillRect(
              x0 - 6 + rand() * (bw + 12),
              y0 - 6 + rand() * (bh + 12),
              3 + rand() * 8,
              2 + rand() * 6,
            );
          }
        } else if (b.damageClass === 'major-damage') {
          ctx.fillStyle = 'rgba(112, 108, 102, 0.55)';
          ctx.fillRect(x0, y0, bw * 0.72, bh * 0.68);
          for (let i = 0; i < 22; i++) {
            const shade = 95 + Math.floor(rand() * 90);
            ctx.fillStyle = `rgba(${shade}, ${shade - 4}, ${shade - 8}, 0.75)`;
            ctx.fillRect(x0 + rand() * bw, y0 + rand() * bh, 2 + rand() * 6, 2 + rand() * 5);
          }
        } else {
          ctx.fillStyle = 'rgba(160, 152, 140, 0.25)';
          ctx.fillRect(x0, y0, bw, bh);
        }
      }
    } else if (assessment.postSynthesisType === 'wildfire') {
      // Diagonal burn scar sweeping from upper-right pine ridge
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(w * 0.14, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h * 0.72);
      ctx.quadraticCurveTo(w * 0.52, h * 0.44, w * 0.14, 0);
      ctx.closePath();
      const scarGrad = ctx.createLinearGradient(w * 0.85, h * 0.08, w * 0.25, h * 0.6);
      scarGrad.addColorStop(0, 'rgba(22, 19, 17, 0.78)');
      scarGrad.addColorStop(0.55, 'rgba(42, 34, 28, 0.62)');
      scarGrad.addColorStop(1, 'rgba(84, 68, 56, 0.18)');
      ctx.fillStyle = scarGrad;
      ctx.fill();
      ctx.restore();

      // Ash / smoke haze tint
      ctx.fillStyle = 'rgba(72, 62, 54, 0.16)';
      ctx.fillRect(0, 0, w, h);

      // Scorched structure footprints
      for (const b of assessment.buildings) {
        if (b.damageClass === 'no-damage') continue;
        const [x0, y0] = b.polygon[0];
        const bw = b.polygon[2][0] - x0;
        const bh = b.polygon[2][1] - y0;
        if (b.damageClass === 'destroyed') {
          ctx.fillStyle = 'rgba(26, 23, 21, 0.9)';
          ctx.fillRect(x0 - 4, y0 - 4, bw + 8, bh + 8);
          for (let i = 0; i < 20; i++) {
            const c = 110 + Math.floor(rand() * 80);
            ctx.fillStyle = `rgba(${c}, ${c - 6}, ${c - 10}, 0.65)`;
            ctx.fillRect(x0 - 3 + rand() * (bw + 6), y0 - 3 + rand() * (bh + 6), 2 + rand() * 5, 2 + rand() * 4);
          }
        } else if (b.damageClass === 'major-damage') {
          ctx.fillStyle = 'rgba(46, 36, 30, 0.72)';
          ctx.fillRect(x0, y0, bw, bh);
        } else {
          ctx.fillStyle = 'rgba(78, 68, 60, 0.34)';
          ctx.fillRect(x0, y0, bw, bh);
        }
      }
    }

    const url = canvas.toDataURL('image/jpeg', 0.92);
    rasterCache.set(cacheKey, url);
    return url;
  } catch {
    return assessment.postImageUrl;
  }
}
