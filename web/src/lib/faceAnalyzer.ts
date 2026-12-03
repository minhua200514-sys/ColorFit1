import {
  FaceLandmarker,
  FilesetResolver,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision';
import type { FacialRawMeasurements, RGBColor } from './ergonomics';

export interface OverlayOptions {
  showThirds: boolean;
  showFiveEyes: boolean;
  showGoldenFrame: boolean;
  showSkinZones: boolean;
}

export interface DetectionOutput {
  landmarks: NormalizedLandmark[];
  measurements: FacialRawMeasurements;
  skinRgb: RGBColor;
  sampleCenters: { label: string; x: number; y: number; r: number }[];
}

const WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let videoLandmarker: FaceLandmarker | null = null;
let imageLandmarker: FaceLandmarker | null = null;
let filesetPromise: ReturnType<typeof FilesetResolver.forVisionTasks> | null = null;

async function getFileset() {
  if (!filesetPromise) {
    filesetPromise = FilesetResolver.forVisionTasks(WASM_CDN);
  }
  return filesetPromise;
}

export async function getVideoLandmarker(): Promise<FaceLandmarker> {
  if (videoLandmarker) return videoLandmarker;
  const vision = await getFileset();
  videoLandmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: 'GPU',
    },
    runningMode: 'VIDEO',
    numFaces: 1,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  return videoLandmarker;
}

export async function getImageLandmarker(): Promise<FaceLandmarker> {
  if (imageLandmarker) return imageLandmarker;
  const vision = await getFileset();
  imageLandmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: 'GPU',
    },
    runningMode: 'IMAGE',
    numFaces: 1,
    minFaceDetectionConfidence: 0.45,
  });
  return imageLandmarker;
}

interface Pt {
  x: number;
  y: number;
}

function toPt(lm: NormalizedLandmark, w: number, h: number): Pt {
  return { x: lm.x * w, y: lm.y * h };
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function centroid(landmarks: NormalizedLandmark[], indices: number[], w: number, h: number): Pt {
  let sx = 0;
  let sy = 0;
  for (const idx of indices) {
    sx += landmarks[idx].x * w;
    sy += landmarks[idx].y * h;
  }
  return { x: sx / indices.length, y: sy / indices.length };
}

/**
 * 估算髮際線頂點（MediaPipe landmark 10 位於額頭上緣，沿著臉部中軸線略微上延以貼近解剖學 Trichion）
 */
function estimateHairline(landmarks: NormalizedLandmark[], w: number, h: number): Pt {
  const topForehead = toPt(landmarks[10], w, h);
  const glabella = toPt(landmarks[9], w, h);
  const dx = topForehead.x - glabella.x;
  const dy = topForehead.y - glabella.y;
  return {
    x: topForehead.x + dx * 0.22,
    y: topForehead.y + dy * 0.22,
  };
}

/**
 * 由 478 點臉部特徵點計算完整人體計測數值
 */
export function extractFacialMeasurements(
  landmarks: NormalizedLandmark[],
  w: number,
  h: number
): FacialRawMeasurements {
  const hairline = estimateHairline(landmarks, w, h);
  const glabella = toPt(landmarks[9], w, h);
  const subnasale = toPt(landmarks[2], w, h);
  const menton = toPt(landmarks[152], w, h);
  const upperLip = toPt(landmarks[13], w, h);

  // 三庭距離
  const upperThird = dist(hairline, glabella);
  const middleThird = dist(glabella, subnasale);
  const lowerThird = dist(subnasale, menton);

  // 五眼六點
  const pLeftEdge = toPt(landmarks[234], w, h);
  const pLeftEyeOut = toPt(landmarks[33], w, h);
  const pLeftEyeIn = toPt(landmarks[133], w, h);
  const pRightEyeIn = toPt(landmarks[362], w, h);
  const pRightEyeOut = toPt(landmarks[263], w, h);
  const pRightEdge = toPt(landmarks[454], w, h);

  const fiveEyes: [number, number, number, number, number] = [
    dist(pLeftEdge, pLeftEyeOut),
    dist(pLeftEyeOut, pLeftEyeIn),
    dist(pLeftEyeIn, pRightEyeIn),
    dist(pRightEyeIn, pRightEyeOut),
    dist(pRightEyeOut, pRightEdge),
  ];

  // 橫向臉部寬度
  const foreheadWidth = dist(toPt(landmarks[54], w, h), toPt(landmarks[284], w, h));
  const cheekboneWidth = dist(pLeftEdge, pRightEdge);
  const jawWidth = dist(toPt(landmarks[172], w, h), toPt(landmarks[397], w, h));
  const faceLength = dist(hairline, menton);
  const upperFaceHeight = dist(glabella, upperLip);

  // 左右對稱度（以眉心→下巴中軸線計算多組對稱點之垂直距離差異）
  const axisX = menton.x - glabella.x;
  const axisY = menton.y - glabella.y;
  const axisLen = Math.max(1, Math.hypot(axisX, axisY));
  const perpDist = (p: Pt) =>
    Math.abs((p.x - glabella.x) * axisY - (p.y - glabella.y) * axisX) / axisLen;

  const pairs: [number, number][] = [
    [33, 263],
    [133, 362],
    [234, 454],
    [172, 397],
    [61, 291],
  ];

  let totalRelDiff = 0;
  for (const [lIdx, rIdx] of pairs) {
    const dl = perpDist(toPt(landmarks[lIdx], w, h));
    const dr = perpDist(toPt(landmarks[rIdx], w, h));
    const avg = Math.max(1, (dl + dr) / 2);
    totalRelDiff += Math.abs(dl - dr) / avg;
  }
  const meanAsym = totalRelDiff / pairs.length;
  const symmetryScore = Math.max(55, Math.min(99, 100 - meanAsym * 130));

  return {
    upperThird,
    middleThird,
    lowerThird,
    fiveEyes,
    foreheadWidth,
    cheekboneWidth,
    jawWidth,
    faceLength,
    upperFaceHeight,
    symmetryScore,
  };
}

/**
 * 於額頭與雙頰安全皮膚區域進行去極值中位數採樣，降低反光與陰影誤差
 */
export function sampleSkinColorFromCanvas(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  w: number,
  h: number
): { rgb: RGBColor; sampleCenters: { label: string; x: number; y: number; r: number }[] } {
  const cheekWidth = dist(toPt(landmarks[234], w, h), toPt(landmarks[454], w, h));
  const radius = Math.max(4, Math.round(cheekWidth * 0.055));

  const foreheadCenter = toPt(landmarks[151], w, h);
  const leftCheekCenter = centroid(landmarks, [50, 101, 118, 205], w, h);
  const rightCheekCenter = centroid(landmarks, [280, 330, 347, 425], w, h);

  const sampleCenters = [
    { label: '額頭採樣區', x: foreheadCenter.x, y: foreheadCenter.y, r: radius },
    { label: '左頰採樣區', x: leftCheekCenter.x, y: leftCheekCenter.y, r: radius },
    { label: '右頰採樣區', x: rightCheekCenter.x, y: rightCheekCenter.y, r: radius },
  ];

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (const c of sampleCenters) {
    const x0 = Math.max(0, Math.floor(c.x - c.r));
    const y0 = Math.max(0, Math.floor(c.y - c.r));
    const sw = Math.min(w - x0, Math.ceil(c.r * 2));
    const sh = Math.min(h - y0, Math.ceil(c.r * 2));
    if (sw <= 1 || sh <= 1) continue;

    const imgData = ctx.getImageData(x0, y0, sw, sh).data;
    for (let i = 0; i < imgData.length; i += 4) {
      const r = imgData[i];
      const g = imgData[i + 1];
      const b = imgData[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      // 過濾過暗陰影與高光過曝點
      if (luma >= 38 && luma <= 245) {
        rs.push(r);
        gs.push(g);
        bs.push(b);
      }
    }
  }

  if (rs.length < 6) {
    return {
      rgb: { r: 215, g: 172, b: 145 },
      sampleCenters,
    };
  }

  const trimmedMean = (arr: number[]) => {
    arr.sort((a, b) => a - b);
    const start = Math.floor(arr.length * 0.2);
    const end = Math.max(start + 1, Math.floor(arr.length * 0.8));
    let sum = 0;
    for (let i = start; i < end; i++) sum += arr[i];
    return Math.round(sum / (end - start));
  };

  return {
    rgb: {
      r: trimmedMean(rs),
      g: trimmedMean(gs),
      b: trimmedMean(bs),
    },
    sampleCenters,
  };
}

/**
 * 繪製展覽級高質感 HUD 人因量測標線疊加層
 */
export function drawErgonomicsOverlay(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  sampleCenters: { label: string; x: number; y: number; r: number }[],
  skinHex: string,
  threeThirdsPct: [number, number, number],
  options: OverlayOptions,
  w: number,
  h: number,
  mirrorText = false
) {
  const hairline = estimateHairline(landmarks, w, h);
  const glabella = toPt(landmarks[9], w, h);
  const subnasale = toPt(landmarks[2], w, h);
  const menton = toPt(landmarks[152], w, h);

  const pLeftEdge = toPt(landmarks[234], w, h);
  const pRightEdge = toPt(landmarks[454], w, h);
  const pForeLeft = toPt(landmarks[54], w, h);
  const pForeRight = toPt(landmarks[284], w, h);
  const pJawLeft = toPt(landmarks[172], w, h);
  const pJawRight = toPt(landmarks[397], w, h);

  const leftBound = Math.min(pLeftEdge.x, pRightEdge.x) - 24;
  const rightBound = Math.max(pLeftEdge.x, pRightEdge.x) + 24;

  const drawLabel = (text: string, x: number, y: number, bg = 'rgba(15, 23, 42, 0.78)', color = '#F8FAFC') => {
    ctx.save();
    ctx.font = '600 12px "JetBrains Mono", "Noto Sans TC", sans-serif';
    if (mirrorText) {
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      const metrics = ctx.measureText(text);
      const padX = 7;
      const boxW = metrics.width + padX * 2;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(-boxW / 2, -11, boxW, 20, 6);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, -1);
    } else {
      const metrics = ctx.measureText(text);
      const padX = 7;
      const boxW = metrics.width + padX * 2;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(x - boxW / 2, y - 11, boxW, 20, 6);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y - 1);
    }
    ctx.restore();
  };

  // 1. 黃金比例外框與寬度卡尺
  if (options.showGoldenFrame) {
    ctx.save();
    // 臉部中軸線
    ctx.strokeStyle = 'rgba(13, 148, 136, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(hairline.x, hairline.y - 10);
    ctx.lineTo(menton.x, menton.y + 10);
    ctx.stroke();

    // 額寬、顴寬、下顎寬水平量尺
    ctx.setLineDash([]);
    const calipers: [Pt, Pt, string][] = [
      [pForeLeft, pForeRight, 'rgba(56, 189, 248, 0.85)'],
      [pLeftEdge, pRightEdge, 'rgba(13, 148, 136, 0.95)'],
      [pJawLeft, pJawRight, 'rgba(217, 107, 67, 0.88)'],
    ];
    for (const [a, b, stroke] of calipers) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      for (const p of [a, b]) {
        ctx.fillStyle = stroke;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 黃金比例外框四角準星
    const minY = hairline.y;
    const maxY = menton.y;
    const minX = Math.min(pLeftEdge.x, pRightEdge.x);
    const maxX = Math.max(pLeftEdge.x, pRightEdge.x);
    const corner = 18;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2.2;
    const drawCorner = (cx: number, cy: number, dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx + dx * corner, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * corner);
      ctx.stroke();
    };
    drawCorner(minX, minY, 1, 1);
    drawCorner(maxX, minY, -1, 1);
    drawCorner(minX, maxY, 1, -1);
    drawCorner(maxX, maxY, -1, -1);
    ctx.restore();
  }

  // 2. 三庭水平線
  if (options.showThirds) {
    ctx.save();
    const ys = [hairline.y, glabella.y, subnasale.y, menton.y];
    ctx.strokeStyle = 'rgba(20, 184, 166, 0.92)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    for (const y of ys) {
      ctx.beginPath();
      ctx.moveTo(leftBound, y);
      ctx.lineTo(rightBound, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const labelX = mirrorText ? leftBound - 38 : rightBound + 38;
    const clampedLabelX = Math.max(46, Math.min(w - 46, labelX));
    drawLabel(`上庭 ${threeThirdsPct[0]}%`, clampedLabelX, (ys[0] + ys[1]) / 2);
    drawLabel(`中庭 ${threeThirdsPct[1]}%`, clampedLabelX, (ys[1] + ys[2]) / 2);
    drawLabel(`下庭 ${threeThirdsPct[2]}%`, clampedLabelX, (ys[2] + ys[3]) / 2);
    ctx.restore();
  }

  // 3. 五眼垂直線
  if (options.showFiveEyes) {
    ctx.save();
    const eyeIndices = [234, 33, 133, 362, 263, 454];
    const eyeYTop = glabella.y - 18;
    const eyeYBot = subnasale.y - 6;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    for (const idx of eyeIndices) {
      const pt = toPt(landmarks[idx], w, h);
      ctx.beginPath();
      ctx.moveTo(pt.x, eyeYTop);
      ctx.lineTo(pt.x, eyeYBot);
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. 膚色採樣區標記
  if (options.showSkinZones) {
    ctx.save();
    for (const c of sampleCenters) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r + 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = skinHex;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(13, 148, 136, 0.95)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
