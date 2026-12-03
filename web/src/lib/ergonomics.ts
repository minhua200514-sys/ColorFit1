/**
 * ColorFit1 — 色彩與臉型比例人因工程核心演算法
 * 涵蓋：CIE L*a*b* 色彩空間轉換、ITA° 膚色分類角、冷暖調與四季色彩分析、
 * 三庭五眼人體計測比例、黃金比例 (φ = 1.618)、左右對稱度、臉型分類與視覺人因建議。
 */

export interface RGBColor {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255
}

export interface CIELabColor {
  l: number; // L* 明度 (0-100)
  a: number; // a* 紅(+)綠(-)軸
  b: number; // b* 黃(+)藍(-)軸
  chroma: number; // C* 彩度
  hueAngle: number; // h° 色相角 (0-360)
  ita: number; // ITA° 個人膚色分類角 (Chardon et al.)
}

export type UndertoneType = 'warm' | 'cool' | 'neutral';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

export interface PaletteSwatch {
  name: string;
  hex: string;
  role: string;
}

export interface ColorErgonomicsResult {
  rgb: RGBColor;
  hex: string;
  lab: CIELabColor;
  itaCategory: string;
  undertone: UndertoneType;
  undertoneLabel: string;
  season: SeasonType;
  seasonLabel: string;
  seasonSubtitle: string;
  contrastLevel: '高對比' | '中對比' | '柔和低對比';
  visualComfortTip: string;
  recommendedPalette: PaletteSwatch[];
  avoidPalette: PaletteSwatch[];
  lightingKelvin: string;
}

export interface FacialRawMeasurements {
  /** 上庭高度（髮際線估算點至眉心） */
  upperThird: number;
  /** 中庭高度（眉心至鼻底） */
  middleThird: number;
  /** 下庭高度（鼻底至下巴底） */
  lowerThird: number;
  /** 五眼橫向五區段（左外緣、左眼寬、眼距、右眼寬、右外緣） */
  fiveEyes: [number, number, number, number, number];
  /** 額頭寬度 */
  foreheadWidth: number;
  /** 顴骨寬度（臉部最寬處） */
  cheekboneWidth: number;
  /** 下顎角寬度 */
  jawWidth: number;
  /** 臉部總長度（髮際線至下巴） */
  faceLength: number;
  /** 上臉高度（眉心至上唇上緣，用於 fWHR） */
  upperFaceHeight: number;
  /** 左右對稱度原始分數 (0-100) */
  symmetryScore: number;
}

export type FaceShapeType =
  | 'oval'
  | 'round'
  | 'square'
  | 'heart'
  | 'oblong'
  | 'diamond';

export interface FaceErgonomicsResult {
  shape: FaceShapeType;
  shapeLabel: string;
  shapeEnglish: string;
  shapeSummary: string;
  /** 三庭百分比 [上庭, 中庭, 下庭] */
  threeThirdsPct: [number, number, number];
  threeThirdsScore: number;
  threeThirdsNote: string;
  /** 五眼相對於單眼寬度的倍率 [左外, 左眼, 眼距, 右眼, 右外] */
  fiveEyesRatio: [number, number, number, number, number];
  fiveEyesScore: number;
  fiveEyesNote: string;
  /** 臉部長寬比 (Length / Cheekbone Width) */
  aspectRatio: number;
  /** 黃金比例 φ (1.618) 契合度 (0-100) */
  goldenRatioScore: number;
  /** fWHR 臉部寬高比（人因與視覺印象常用指標） */
  fwhr: number;
  /** 左右對稱度 (0-100) */
  symmetryScore: number;
  /** 額寬/顴寬、下顎寬/顴寬 */
  foreheadToCheek: number;
  jawToCheek: number;
  /** 綜合人因平衡指數 (0-100) */
  overallHarmonyScore: number;
  /** 眼鏡框型與人因配戴建議 */
  eyewearTips: string[];
  /** 領口與視覺構圖建議 */
  framingTips: string[];
}

export interface FullErgonomicsReport {
  timestamp: string;
  color: ColorErgonomicsResult;
  face: FaceErgonomicsResult;
}

export const GOLDEN_RATIO = 1.618;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function rgbToHex({ r, g, b }: RGBColor): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): RGBColor {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 214, g: 170, b: 142 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * 將 sRGB (0-255) 精確轉換為 CIE L*a*b* (D65 標準光源) 與 ITA°
 */
export function rgbToCieLab({ r, g, b }: RGBColor): CIELabColor {
  const srgbToLin = (v: number) => {
    const c = clamp(v, 0, 255) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };

  const rl = srgbToLin(r);
  const gl = srgbToLin(g);
  const bl = srgbToLin(b);

  // sRGB to XYZ (D65)
  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = (0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl) / 1.0;
  const z = (0.0193339 * rl + 0.119192 * gl + 0.9503041 * bl) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  const l = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const bVal = 200 * (fy - fz);

  const chroma = Math.sqrt(a * a + bVal * bVal);
  let hueAngle = (Math.atan2(bVal, a) * 180) / Math.PI;
  if (hueAngle < 0) hueAngle += 360;

  // ITA° = arctan((L* - 50) / b*) * 180 / π
  const safeB = Math.abs(bVal) < 0.001 ? 0.001 : bVal;
  const ita = (Math.atan((l - 50) / safeB) * 180) / Math.PI;

  return {
    l: Number(l.toFixed(1)),
    a: Number(a.toFixed(1)),
    b: Number(bVal.toFixed(1)),
    chroma: Number(chroma.toFixed(1)),
    hueAngle: Number(hueAngle.toFixed(1)),
    ita: Number(ita.toFixed(1)),
  };
}

/**
 * 計算兩個 CIELAB 色彩的色差 ΔE76（人因視覺辨識度與舒適度參考）
 */
export function deltaE76(c1: CIELabColor, c2: CIELabColor): number {
  const dl = c1.l - c2.l;
  const da = c1.a - c2.a;
  const db = c1.b - c2.b;
  return Number(Math.sqrt(dl * dl + da * da + db * db).toFixed(1));
}

function classifyITA(ita: number): string {
  if (ita > 55) return '極白皙型 (Very Light, >55°)';
  if (ita > 41) return '明亮白皙型 (Light, 41°–55°)';
  if (ita > 28) return '自然明亮型 (Intermediate, 28°–41°)';
  if (ita > 10) return '健康小麥型 (Tan, 10°–28°)';
  if (ita > -30) return '深暖古銅型 (Brown, -30°–10°)';
  return '深邃濃郁型 (Dark, <-30°)';
}

const SEASON_PRESETS: Record<
  SeasonType,
  {
    label: string;
    subtitle: string;
    contrastLevel: '高對比' | '中對比' | '柔和低對比';
    lightingKelvin: string;
    visualComfortTip: string;
    recommendedPalette: PaletteSwatch[];
    avoidPalette: PaletteSwatch[];
  }
> = {
  spring: {
    label: '春季暖亮型（Spring）',
    subtitle: '高明度・暖黃底調・清透活潑',
    contrastLevel: '中對比',
    lightingKelvin: '4200K – 5000K 暖白自然光（CRI ≥ 90）',
    visualComfortTip:
      '膚色明度高且偏暖黃，搭配中高明度、清爽飽和的暖色可減少臉部陰影並提升視覺親和力；避免過暗灰濁色造成氣色沉重。',
    recommendedPalette: [
      { name: '珊瑚杏桃', hex: '#F28C72', role: '重點提亮' },
      { name: '暖象牙白', hex: '#F8F1E3', role: '基礎提氣色' },
      { name: '奶油鬱金香', hex: '#F2C96B', role: '焦點點綴' },
      { name: '嫩芽暖綠', hex: '#7CC589', role: '自然平衡' },
      { name: '晴空水藍', hex: '#5BC0CE', role: '清爽對比' },
      { name: '焦糖淺駝', hex: '#C68B59', role: '中性安定' },
    ],
    avoidPalette: [
      { name: '死白冷灰', hex: '#B8C2CC', role: '易顯蒼白' },
      { name: '深暗酒紫', hex: '#4B213A', role: '視覺過重' },
      { name: '極致純黑', hex: '#141414', role: '對比過強' },
    ],
  },
  summer: {
    label: '夏季冷柔型（Summer）',
    subtitle: '中高明度・冷粉底調・優雅低飽和',
    contrastLevel: '柔和低對比',
    lightingKelvin: '5000K – 5600K 柔白日光（CRI ≥ 90）',
    visualComfortTip:
      '膚色帶有柔和冷粉光澤，低彩度、微帶灰調的莫蘭迪冷色系與膚色 ΔE 過渡最平順，長時間觀看最具視覺舒緩與高級感。',
    recommendedPalette: [
      { name: '煙燻玫瑰粉', hex: '#D99AA8', role: '柔和提氣色' },
      { name: '霧霾寧靜藍', hex: '#7B9AB8', role: '視覺舒緩' },
      { name: '薰衣草紫霧', hex: '#A99BC7', role: '氣質協調' },
      { name: '海鹽薄荷灰', hex: '#9EC5BE', role: '清新平衡' },
      { name: '柔霧珍珠白', hex: '#F1F3F6', role: '清爽底色' },
      { name: '藍調冷灰', hex: '#6F7D8C', role: '沉穩收斂' },
    ],
    avoidPalette: [
      { name: '螢光橘黃', hex: '#FF8C00', role: '易顯暗黃' },
      { name: '高飽和芥末', hex: '#B88A00', role: '底調衝突' },
      { name: '厚重土棕', hex: '#6E4726', role: '壓低明度' },
    ],
  },
  autumn: {
    label: '秋季暖深型（Autumn）',
    subtitle: '中低明度・暖金底調・溫潤大地感',
    contrastLevel: '中對比',
    lightingKelvin: '3500K – 4500K 溫潤暖白光（CRI ≥ 90）',
    visualComfortTip:
      '膚色具溫厚金銅感，搭配大地色、橄欖綠與磚紅能形成自然的人因視覺層次，呈現穩重且耐看的色彩張力。',
    recommendedPalette: [
      { name: '赤陶磚紅', hex: '#B8523A', role: '主視覺焦點' },
      { name: '橄欖苔綠', hex: '#6A7A45', role: '自然平衡' },
      { name: '琥珀薑黃', hex: '#C98F32', role: '暖調提亮' },
      { name: '溫潤奶茶棕', hex: '#A87C58', role: '質感基底' },
      { name: '孔雀暖藍綠', hex: '#2E6F73', role: '互補聚焦' },
      { name: '燕麥暖米', hex: '#E6D8C3', role: '柔和反光' },
    ],
    avoidPalette: [
      { name: '冰藍螢光粉', hex: '#FF77C8', role: '色溫不協' },
      { name: '冷調青灰', hex: '#8FA2B3', role: '易顯疲倦' },
      { name: '高冷雪白', hex: '#FFFFFF', role: '反差刺眼' },
    ],
  },
  winter: {
    label: '冬季冷豔型（Winter）',
    subtitle: '鮮明對比・冷調基底・俐落現代感',
    contrastLevel: '高對比',
    lightingKelvin: '5200K – 6000K 俐落冷白光（CRI ≥ 92）',
    visualComfortTip:
      '適合清晰俐落的明暗對比與高純度寶石色調，能在簡報或展覽光線下強化五官立體輪廓與專業辨識度。',
    recommendedPalette: [
      { name: '皇家寶藍', hex: '#1F4E9E', role: '專業聚焦' },
      { name: '冷調酒紅莓', hex: '#9E1F4E', role: '鮮明氣色' },
      { name: '祖母冷翠綠', hex: '#0F7A63', role: '高級對比' },
      { name: '俐落雪霜白', hex: '#F7FAFC', role: '高反差提亮' },
      { name: '石墨深炭黑', hex: '#1D222B', role: '輪廓強化' },
      { name: '冰晶銀紫', hex: '#C7D3E8', role: '清爽點綴' },
    ],
    avoidPalette: [
      { name: '暖橘南瓜色', hex: '#D97236', role: '干擾冷調' },
      { name: '泛黃卡其', hex: '#C2AD7A', role: '削弱神采' },
      { name: '濁灰駝棕', hex: '#8F7B63', role: '缺乏俐落感' },
    ],
  },
};

/**
 * 根據採樣膚色 RGB 執行色彩人因分析
 */
export function analyzeColorErgonomics(rgb: RGBColor): ColorErgonomicsResult {
  const lab = rgbToCieLab(rgb);
  const hex = rgbToHex(rgb);
  const itaCategory = classifyITA(lab.ita);

  // 依據 CIE L*a*b* 色相角 h° 與 b* - a* 差值判斷冷暖調
  const warmthIndex = lab.b - lab.a * 0.85;
  let undertone: UndertoneType = 'neutral';
  if (lab.hueAngle >= 58 || warmthIndex >= 6.5) {
    undertone = 'warm';
  } else if (lab.hueAngle <= 50 || warmthIndex <= 2.2) {
    undertone = 'cool';
  }

  const undertoneLabel =
    undertone === 'warm'
      ? '暖色調（Warm Undertone）'
      : undertone === 'cool'
        ? '冷色調（Cool Undertone）'
        : '中性平衡調（Neutral Undertone）';

  // 判定四季個人色彩（中性調會依微傾向歸入最契合季節）
  const leansWarm = undertone === 'warm' || (undertone === 'neutral' && warmthIndex >= 4.3);
  const isLight = lab.l >= 61;

  let season: SeasonType;
  if (leansWarm && isLight) {
    season = 'spring';
  } else if (leansWarm && !isLight) {
    season = 'autumn';
  } else if (!leansWarm && isLight) {
    season = 'summer';
  } else {
    season = 'winter';
  }

  const preset = SEASON_PRESETS[season];

  return {
    rgb,
    hex,
    lab,
    itaCategory,
    undertone,
    undertoneLabel,
    season,
    seasonLabel: preset.label,
    seasonSubtitle: preset.subtitle,
    contrastLevel: preset.contrastLevel,
    visualComfortTip: preset.visualComfortTip,
    recommendedPalette: preset.recommendedPalette,
    avoidPalette: preset.avoidPalette,
    lightingKelvin: preset.lightingKelvin,
  };
}

/**
 * 根據臉部量測數據計算三庭五眼、黃金比例、fWHR 與臉型人因分析
 */
export function analyzeFaceErgonomics(m: FacialRawMeasurements): FaceErgonomicsResult {
  // 1. 三庭比例（理想 33.3% : 33.3% : 33.3%）
  const totalThirds = Math.max(0.001, m.upperThird + m.middleThird + m.lowerThird);
  const uPct = (m.upperThird / totalThirds) * 100;
  const mPct = (m.middleThird / totalThirds) * 100;
  const lPct = 100 - uPct - mPct;
  const threeThirdsPct: [number, number, number] = [
    Number(uPct.toFixed(1)),
    Number(mPct.toFixed(1)),
    Number(lPct.toFixed(1)),
  ];

  const thirdsDev =
    (Math.abs(uPct - 33.33) + Math.abs(mPct - 33.33) + Math.abs(lPct - 33.33)) / 3;
  const threeThirdsScore = Math.round(clamp(100 - thirdsDev * 4.2, 45, 99));

  let threeThirdsNote = '三庭分佈極為均衡，縱向視覺重心穩定。';
  if (uPct > 36.5) {
    threeThirdsNote = '上庭略長，視覺焦點偏向額部；可運用瀏海或鏡框上緣柔和比例。';
  } else if (mPct > 36.5) {
    threeThirdsNote = '中庭比例較突出，呈現成熟俐落感；適度增加橫向色彩視覺可更顯平衡。';
  } else if (lPct > 36.5) {
    threeThirdsNote = '下庭較修長，具穩重氣場；將色彩亮點置於領口偏高處可拉提視覺重心。';
  } else if (lPct < 29.5) {
    threeThirdsNote = '下庭較精巧，給人年輕親和印象；適合搭配 V 領延伸頸部線條。';
  }

  // 2. 五眼比例（以雙眼平均寬度為 1.0 基準）
  const avgEye = Math.max(0.001, (m.fiveEyes[1] + m.fiveEyes[3]) / 2);
  const fiveEyesRatio: [number, number, number, number, number] = [
    Number((m.fiveEyes[0] / avgEye).toFixed(2)),
    Number((m.fiveEyes[1] / avgEye).toFixed(2)),
    Number((m.fiveEyes[2] / avgEye).toFixed(2)),
    Number((m.fiveEyes[3] / avgEye).toFixed(2)),
    Number((m.fiveEyes[4] / avgEye).toFixed(2)),
  ];

  const eyesDev =
    (Math.abs(fiveEyesRatio[0] - 1) +
      Math.abs(fiveEyesRatio[2] - 1) +
      Math.abs(fiveEyesRatio[4] - 1)) /
    3;
  const fiveEyesScore = Math.round(clamp(100 - eyesDev * 52, 48, 99));

  let fiveEyesNote = '橫向五眼寬度均衡，眼距與太陽穴留白具良好人因和諧度。';
  if (fiveEyesRatio[2] > 1.18) {
    fiveEyesNote = '眼距略寬（舒展型），視覺印象親切開闊；選擇有鼻橋重點的鏡框可集中焦點。';
  } else if (fiveEyesRatio[2] < 0.85) {
    fiveEyesNote = '眼距偏集中（聚攏型），眼神銳利有神；鏡框兩側適度外展可增添橫向平衡。';
  } else if ((fiveEyesRatio[0] + fiveEyesRatio[4]) / 2 > 1.2) {
    fiveEyesNote = '眼尾至臉緣留白較寬，適合框面略寬或側邊微揚的眼鏡設計修飾輪廓。';
  }

  // 3. 黃金比例與長寬指標
  const safeCheek = Math.max(0.001, m.cheekboneWidth);
  const aspectRatio = Number((m.faceLength / safeCheek).toFixed(2));
  const fwhr = Number((safeCheek / Math.max(0.001, m.upperFaceHeight)).toFixed(2));
  const foreheadToCheek = Number((m.foreheadWidth / safeCheek).toFixed(2));
  const jawToCheek = Number((m.jawWidth / safeCheek).toFixed(2));

  // 與黃金比例 φ = 1.618 的契合度（考量亞洲人因臉型常見 1.42–1.65 區間）
  const phiDist = Math.abs(aspectRatio - GOLDEN_RATIO);
  const goldenRatioScore = Math.round(clamp(100 - phiDist * 68, 52, 99));
  const symmetryScore = Math.round(clamp(m.symmetryScore, 50, 99));

  // 4. 六大臉型分類
  let shape: FaceShapeType = 'oval';
  if (aspectRatio >= 1.56 && jawToCheek >= 0.78) {
    shape = 'oblong';
  } else if (aspectRatio <= 1.24) {
    shape = jawToCheek >= 0.84 ? 'square' : 'round';
  } else if (foreheadToCheek >= 0.92 && jawToCheek <= 0.76) {
    shape = 'heart';
  } else if (foreheadToCheek <= 0.82 && jawToCheek <= 0.78) {
    shape = 'diamond';
  } else if (jawToCheek >= 0.86 && foreheadToCheek >= 0.86) {
    shape = 'square';
  } else {
    shape = 'oval';
  }

  const shapeCatalog: Record<
    FaceShapeType,
    {
      label: string;
      en: string;
      summary: string;
      eyewear: string[];
      framing: string[];
    }
  > = {
    oval: {
      label: '鵝蛋臉（橢圓形）',
      en: 'Oval Face',
      summary: '臉長與顴骨寬度接近黃金比例，額頭與下顎過渡流暢，對多數幾何造型與色彩對比相容度最高。',
      eyewear: [
        '鏡框寬度與顴骨齊平即可，波士頓框、方圓混合框皆能維持自然比例',
        '鏡腳高度與眉骨對齊，避免過大鏡面遮蓋均衡的三庭結構',
      ],
      framing: [
        '圓領、V 領、方領皆適配，可優先以個人四季色彩決定視覺焦點',
        '鏡頭構圖建議平視視角（0° 仰俯角），最能呈現對稱美感',
      ],
    },
    round: {
      label: '圓形臉',
      en: 'Round Face',
      summary: '臉部線條柔和飽滿，長寬比偏近 1:1，給人親切友善的視覺人因感受。',
      eyewear: [
        '建議挑選帶俐落折角的方形、長方形或微貓眼鏡框，以幾何線條拉長縱向比例',
        '鼻橋位置偏高的鏡架可視覺拉升中庭立體感',
      ],
      framing: [
        'V 領、開襟襯衫與縱向延伸飾品能有效拉長臉部視覺比例',
        '選擇中高明度對比色塊於肩頸外側，可自然收斂臉緣輪廓',
      ],
    },
    square: {
      label: '方形臉',
      en: 'Square Face',
      summary: '額頭、顴骨與下顎寬度相近，下顎線條立體明確，傳遞專業、果斷且具信賴感的人因印象。',
      eyewear: [
        '適合圓框、橢圓框或細金屬波士頓框，運用柔和弧度中和下顎剛硬線條',
        '鏡框色系建議選擇與膚色低反差的暖棕、玫瑰金或霧銀色',
      ],
      framing: [
        '圓弧領、船型領、U 領與柔軟垂墜布料可柔和臉部轉折角度',
        '打光採 45° 柔光側照，可減少下顎角過強陰影',
      ],
    },
    heart: {
      label: '心形臉（倒三角）',
      en: 'Heart Face',
      summary: '額頭開闊、下巴精巧尖細，視覺重心集中於上半臉，展現靈動與創意特質。',
      eyewear: [
        '適合下半框較圓潤或無框／細框款式（如飛行員框、輕量圓框），平衡上下臉視覺重量',
        '避免上緣過度厚重或誇張外揚的粗框加重額部比例',
      ],
      framing: [
        '一字領、圓領與適度層次領口能為下半臉增加穩定視覺支撐',
        '明亮焦點色可放在鎖骨與胸前區域，導引視線向下平衡',
      ],
    },
    oblong: {
      label: '長形臉',
      en: 'Oblong Face',
      summary: '縱向臉長大於橫向寬度，輪廓修長優雅，展現理性沉穩的視覺氣質。',
      eyewear: [
        '建議選擇鏡面較深（上下高度足）的威靈頓框、大圓框或粗上緣眉框，有效縮短中庭視覺長度',
        '橫向裝飾元素與較醒目的鏡框色彩有助拓展橫向寬度感',
      ],
      framing: [
        '圓領、高領、船領與橫向條紋能自然增加橫向延伸感',
        '避免過深過窄的尖 V 領進一步拉長臉部比例',
      ],
    },
    diamond: {
      label: '菱形臉',
      en: 'Diamond Face',
      summary: '顴骨處最寬、額頭與下巴線條俐落收斂，立體度高且具有高度時尚辨識感。',
      eyewear: [
        '適合橢圓框、貓眼框或上緣強調設計的眉框，視覺加寬額部並柔化顴骨突出感',
        '鏡框總寬度略大於顴骨最寬處 2–4 mm 佩戴最舒適且修飾比例',
      ],
      framing: [
        '方領、船領或柔和抓皺領口有助平衡上下窄的輪廓結構',
        '柔霧質感色彩搭配局部高光打亮額頭與下巴，提升整體和諧度',
      ],
    },
  };

  const info = shapeCatalog[shape];

  const overallHarmonyScore = Math.round(
    threeThirdsScore * 0.3 +
      fiveEyesScore * 0.25 +
      goldenRatioScore * 0.25 +
      symmetryScore * 0.2
  );

  return {
    shape,
    shapeLabel: info.label,
    shapeEnglish: info.en,
    shapeSummary: info.summary,
    threeThirdsPct,
    threeThirdsScore,
    threeThirdsNote,
    fiveEyesRatio,
    fiveEyesScore,
    fiveEyesNote,
    aspectRatio,
    goldenRatioScore,
    fwhr,
    symmetryScore,
    foreheadToCheek,
    jawToCheek,
    overallHarmonyScore,
    eyewearTips: info.eyewear,
    framingTips: info.framing,
  };
}

/**
 * 展覽示範模式用的真實人體計測預設範例（便於未開相機時與觀眾即時互動）
 */
export interface DemoPreset {
  id: string;
  name: string;
  tagline: string;
  skinRgb: RGBColor;
  measurements: FacialRawMeasurements;
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'spring-oval',
    name: '範例 A｜春季暖亮 × 鵝蛋臉',
    tagline: '高明度暖黃肌・接近黃金比例 φ',
    skinRgb: { r: 229, g: 186, b: 154 },
    measurements: {
      upperThird: 33.0,
      middleThird: 33.8,
      lowerThird: 33.2,
      fiveEyes: [0.98, 1.0, 1.02, 1.0, 0.99],
      foreheadWidth: 122,
      cheekboneWidth: 138,
      jawWidth: 108,
      faceLength: 214,
      upperFaceHeight: 74,
      symmetryScore: 95,
    },
  },
  {
    id: 'summer-heart',
    name: '範例 B｜夏季冷柔 × 心形臉',
    tagline: '冷粉柔白肌・精巧下顎線條',
    skinRgb: { r: 224, g: 184, b: 176 },
    measurements: {
      upperThird: 35.4,
      middleThird: 34.2,
      lowerThird: 30.4,
      fiveEyes: [1.06, 1.0, 0.96, 1.0, 1.05],
      foreheadWidth: 130,
      cheekboneWidth: 138,
      jawWidth: 98,
      faceLength: 196,
      upperFaceHeight: 72,
      symmetryScore: 92,
    },
  },
  {
    id: 'autumn-square',
    name: '範例 C｜秋季暖深 × 方形臉',
    tagline: '溫潤小麥暖調・立體俐落輪廓',
    skinRgb: { r: 192, g: 141, b: 104 },
    measurements: {
      upperThird: 31.8,
      middleThird: 34.5,
      lowerThird: 33.7,
      fiveEyes: [1.08, 1.0, 1.04, 1.0, 1.07],
      foreheadWidth: 128,
      cheekboneWidth: 142,
      jawWidth: 126,
      faceLength: 190,
      upperFaceHeight: 71,
      symmetryScore: 93,
    },
  },
  {
    id: 'winter-oblong',
    name: '範例 D｜冬季冷豔 × 長形臉',
    tagline: '冷調俐落對比・修長三庭比例',
    skinRgb: { r: 194, g: 151, b: 142 },
    measurements: {
      upperThird: 34.8,
      middleThird: 35.6,
      lowerThird: 29.6,
      fiveEyes: [0.92, 1.0, 0.94, 1.0, 0.93],
      foreheadWidth: 118,
      cheekboneWidth: 132,
      jawWidth: 108,
      faceLength: 215,
      upperFaceHeight: 78,
      symmetryScore: 94,
    },
  },
];
