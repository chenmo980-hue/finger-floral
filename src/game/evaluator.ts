import { getColorById, getFinishLabel, getShapeLabel, isSeasonalCharm } from './catalog';
import { NAIL_TEX_H, NAIL_TEX_W, NAIL_UV_BOUNDS, traceNailPath } from './nailGeometry';
import { EvaluationBreakdown, HandCareState, NailShape, NailSummary, SalonOrder } from './types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  // Weighted perceptual RGB distance (max ~765)
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

/**
 * Analyzes an offscreen nail paint canvas against the exact nail silhouette mask
 * to measure true coverage percentage, dominant painted RGB hex, and art/glitter coverage.
 */
export function analyzeNailCanvases(
  polishCanvas: HTMLCanvasElement,
  artCanvas: HTMLCanvasElement,
  glitterCanvas: HTMLCanvasElement,
  shape: NailShape
): {
  coverage: number;
  dominantHex: string | null;
  hasFrenchOrArt: boolean;
  glitterAmount: number;
} {
  // Build mask on a small scratch canvas for fast accurate sampling
  const sw = 60;
  const sh = 85;
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = sw;
  maskCanvas.height = sh;
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) {
    return { coverage: 0, dominantHex: null, hasFrenchOrArt: false, glitterAmount: 0 };
  }

  const unitW = sw / NAIL_UV_BOUNDS.width;
  const unitH = sh / NAIL_UV_BOUNDS.height;
  mCtx.translate(-NAIL_UV_BOUNDS.minX * unitW, -NAIL_UV_BOUNDS.minY * unitH);
  traceNailPath(mCtx, shape, unitW, unitH);
  mCtx.fillStyle = '#000';
  mCtx.fill();
  const maskData = mCtx.getImageData(0, 0, sw, sh).data;

  // Downsample polish canvas
  const pSample = document.createElement('canvas');
  pSample.width = sw;
  pSample.height = sh;
  const pCtx = pSample.getContext('2d')!;
  pCtx.drawImage(polishCanvas, 0, 0, NAIL_TEX_W, NAIL_TEX_H, 0, 0, sw, sh);
  const pData = pCtx.getImageData(0, 0, sw, sh).data;

  // Downsample art canvas
  const aSample = document.createElement('canvas');
  aSample.width = sw;
  aSample.height = sh;
  const aCtx = aSample.getContext('2d')!;
  aCtx.drawImage(artCanvas, 0, 0, NAIL_TEX_W, NAIL_TEX_H, 0, 0, sw, sh);
  const aData = aCtx.getImageData(0, 0, sw, sh).data;

  // Downsample glitter canvas
  const gSample = document.createElement('canvas');
  gSample.width = sw;
  gSample.height = sh;
  const gCtx = gSample.getContext('2d')!;
  gCtx.drawImage(glitterCanvas, 0, 0, NAIL_TEX_W, NAIL_TEX_H, 0, 0, sw, sh);
  const gData = gCtx.getImageData(0, 0, sw, sh).data;

  let insidePixels = 0;
  let paintedPixels = 0;
  let artPixels = 0;
  let glitterPixels = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;

  for (let i = 3; i < maskData.length; i += 4) {
    if (maskData[i] > 128) {
      insidePixels++;
      const pa = pData[i];
      const aa = aData[i];
      const ga = gData[i];
      if (pa > 65 || aa > 75) {
        paintedPixels++;
      }
      if (pa > 65) {
        rSum += pData[i - 3];
        gSum += pData[i - 2];
        bSum += pData[i - 1];
      }
      if (aa > 65) {
        artPixels++;
      }
      if (ga > 50) {
        glitterPixels++;
      }
    }
  }

  if (insidePixels === 0) {
    return { coverage: 0, dominantHex: null, hasFrenchOrArt: false, glitterAmount: 0 };
  }

  // Slightly generous scaling so 88%+ real fill registers as a clean 100% manicure
  const rawCoverage = (paintedPixels / insidePixels) * 100;
  const coverage = Math.min(100, Math.round(rawCoverage * 1.12));

  let dominantHex: string | null = null;
  if (paintedPixels > insidePixels * 0.08 && (rSum + gSum + bSum > 0)) {
    const count = Math.max(1, paintedPixels);
    const r = Math.min(255, Math.round(rSum / count));
    const g = Math.min(255, Math.round(gSum / count));
    const b = Math.min(255, Math.round(bSum / count));
    dominantHex = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  const hasFrenchOrArt = artPixels > insidePixels * 0.035;
  const glitterAmount = Math.min(100, Math.round((glitterPixels / insidePixels) * 260));

  return { coverage, dominantHex, hasFrenchOrArt, glitterAmount };
}

/**
 * Evaluates all 5 nails against the active SalonOrder with transparent, fair scoring.
 */
export function evaluateOrder(
  order: SalonOrder,
  nails: NailSummary[],
  snapshotDataUrl: string,
  handCare?: HandCareState
): EvaluationBreakdown {
  // 1. Coverage score (0..35)
  const avgCoverage = nails.reduce((sum, n) => sum + n.coverage, 0) / nails.length;
  const coverageScore = Math.round((avgCoverage / 100) * 35);

  // 2. Color Match score (0..30)
  const targetHexes = order.targetColorIds.map((id) => getColorById(id).hex);
  let colorMatchesSum = 0;
  for (const n of nails) {
    if (!n.dominantHex || n.coverage < 20) continue;
    let bestDist = 999;
    for (const th of targetHexes) {
      const d = colorDistance(n.dominantHex, th);
      if (d < bestDist) bestDist = d;
    }
    // Distance <= 115 is a strong color family match; <= 220 is partial match
    const nailColorRatio =
      bestDist <= 115 ? 1 : bestDist <= 260 ? Math.max(0.25, 1 - (bestDist - 115) / 180) : 0.15;
    colorMatchesSum += nailColorRatio;
  }
  const colorMatchPct = Math.round((colorMatchesSum / nails.length) * 100);
  const colorScore = Math.round((colorMatchesSum / nails.length) * 30);

  // 3. Shape + Finish + UV Cure score (0..20)
  const shapeMatchCount = nails.filter((n) => n.shape === order.targetShape).length;
  const finishMatchCount = nails.filter((n) => n.finish === order.targetFinish).length;
  const curedCount = nails.filter((n) => n.cured).length;
  const styleScore = Math.round(
    (shapeMatchCount / 5) * 8 + (finishMatchCount / 5) * 7 + (curedCount / 5) * 5
  );

  // 4. Decor / Charms / Glitter / Art score (0..15)
  let matchingCharms = 0;
  let anyCharms = 0;
  let artNails = 0;
  let glitterNails = 0;
  for (const n of nails) {
    anyCharms += n.charmCount;
    for (const ct of n.charmTypes) {
      if (order.requiredCharms.includes(ct)) {
        matchingCharms += 1;
      } else if (isSeasonalCharm(ct)) {
        matchingCharms += 0.75;
      }
    }
    if (n.hasFrenchOrArt) artNails++;
    if (n.glitterAmount >= 15) glitterNails++;
  }

  let decorScore = 0;
  const charmTarget = Math.max(1, order.minCharmsTotal);
  const charmPoints = Math.min(10, Math.round(((matchingCharms + anyCharms * 0.35) / charmTarget) * 10));
  decorScore += charmPoints;

  if (order.requireGlitter) {
    decorScore += Math.min(5, Math.round((glitterNails / 3) * 5));
  } else if (order.requireFrenchOrArt) {
    decorScore += Math.min(5, Math.round((artNails / 2) * 5));
  } else {
    decorScore += anyCharms >= charmTarget ? 5 : Math.min(5, Math.round((anyCharms / charmTarget) * 5));
  }
  decorScore = Math.min(15, decorScore);

  // 5. Hand Care SPA bonus (base 0..15 + Finger Yoga +8 = up to +23 extra points & up to +90 bonus coins)
  const oiledCount = handCare ? handCare.cuticleOiled.filter(Boolean).length : 0;
  const brightenedCount = handCare ? handCare.brightenedNails.filter(Boolean).length : 0;
  const creamPct = handCare ? Math.min(100, Math.round(handCare.creamProgress)) : 0;
  const yogaDone = Boolean(handCare?.yogaCompleted);
  const yogaStep = handCare?.yogaStep ?? 0;
  const handCareFull = Boolean(handCare && handCare.completed);
  const baseCareBonus = handCareFull
    ? 15
    : Math.round((creamPct / 100) * 5 + (oiledCount / 5) * 4 + (brightenedCount / 5) * 5);
  const yogaBonusPts = yogaDone ? 8 : Math.min(4, yogaStep);
  const handCareBonus = baseCareBonus + yogaBonusPts;
  const baseCareCoins = handCareFull ? 60 : Math.round((baseCareBonus / 15) * 45);
  const handCareCoins = baseCareCoins + (yogaDone ? 30 : yogaStep * 4);

  const baseScore = Math.min(100, coverageScore + colorScore + styleScore + decorScore);
  const totalScore = baseScore + handCareBonus;
  const stars: 1 | 2 | 3 = totalScore >= 84 ? 3 : totalScore >= 62 ? 2 : 1;
  const baseCoins =
    stars === 3
      ? order.rewardCoins
      : stars === 2
        ? Math.round(order.rewardCoins * 0.72)
        : Math.round(order.rewardCoins * 0.45);
  const coinsEarned = baseCoins + handCareCoins;

  const comment =
    handCareFull && yogaDone && stars === 3
      ? '“全套凝脂护理加指尖瑜伽舒展后，双手线条柔美得像杂志封面，美甲色泽更是高级显白！”'
      : handCareFull && stars === 3
        ? '“双手像刚做完顶级沙龙凝脂护理一样柔润透亮，美甲色泽更是高级显白，太惊艳了！”'
        : stars === 3
          ? '“天哪，这简直是我梦寐以求的本命美甲！光泽和配色都太显白高级了，下次还找你做！”'
          : stars === 2
            ? '“整体效果很漂亮温柔！如果色彩或小饰品再贴合一点心意，就完全满分啦～”'
            : '“谢谢你的用心绘制！记得把五根指甲都涂抹均匀、选对甲型并照灯固化哦。”';

  return {
    coverageScore,
    colorScore,
    styleScore,
    decorScore,
    handCareBonus,
    handCareCoins,
    totalScore,
    stars,
    coinsEarned,
    comment,
    details: [
      {
        label: '涂抹均匀度',
        valueText: `${Math.round(avgCoverage)}%`,
        passed: avgCoverage >= 75,
      },
      {
        label: '色系契合度',
        valueText: `${colorMatchPct}%`,
        passed: colorMatchPct >= 70,
      },
      {
        label: `甲型 · ${getShapeLabel(order.targetShape)}`,
        valueText: `${shapeMatchCount}/5 指`,
        passed: shapeMatchCount >= 4,
      },
      {
        label: `封层 · ${getFinishLabel(order.targetFinish)}`,
        valueText: `${finishMatchCount}/5 指 · 照灯 ${curedCount}/5`,
        passed: finishMatchCount >= 4 && curedCount >= 4,
      },
      {
        label: '饰品与细节',
        valueText: `${anyCharms} 枚饰品`,
        passed: decorScore >= 10,
      },
      {
        label: yogaDone ? '手部护理 · 含指尖瑜伽（加分）' : '手部凝脂护理（额外加分）',
        valueText:
          handCareFull && yogaDone
            ? `全套+瑜伽完成 · +${handCareBonus}分`
            : handCareFull
              ? `凝脂护理完成 · +${handCareBonus}分`
              : handCareBonus > 0
                ? `手霜 ${creamPct}% / 指缘 ${oiledCount}/5 / 亮白 ${brightenedCount}/5 / 瑜伽 ${yogaStep}/5 · +${handCareBonus}分`
                : '未护理 · +0分',
        passed: handCareFull || yogaDone,
      },
    ],
    snapshotDataUrl,
  };
}
