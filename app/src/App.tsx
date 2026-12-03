import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import {
  DEMO_PRESETS,
  analyzeColorErgonomics,
  analyzeFaceErgonomics,
  hexToRgb,
  rgbToHex,
  type FacialRawMeasurements,
  type RGBColor,
} from './lib/ergonomics';

type TabKey = 'capture' | 'calibrate' | 'report';

const SKIN_CALIBRATION_SWATCHES = [
  { name: '亮白冷粉', hex: '#F0D0C8' },
  { name: '象牙暖白', hex: '#F1D4BA' },
  { name: '自然暖調', hex: '#E5BA9A' },
  { name: '柔粉中性', hex: '#E0B8B0' },
  { name: '陽光小麥', hex: '#C69168' },
  { name: '健康暖棕', hex: '#AD754F' },
  { name: '冷調褐肌', hex: '#B4887D' },
  { name: '深邃古銅', hex: '#86583E' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('capture');
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [showGuideLines, setShowGuideLines] = useState(true);
  const cameraRef = useRef<CameraView | null>(null);

  const [activePresetId, setActivePresetId] = useState<string>(DEMO_PRESETS[0].id);
  const [skinRgb, setSkinRgb] = useState<RGBColor>(DEMO_PRESETS[0].skinRgb);
  const [measurements, setMeasurements] = useState<FacialRawMeasurements>(
    DEMO_PRESETS[0].measurements
  );

  const colorResult = useMemo(() => analyzeColorErgonomics(skinRgb), [skinRgb]);
  const faceResult = useMemo(() => analyzeFaceErgonomics(measurements), [measurements]);

  const handleOpenCamera = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    setPhotoUri(null);
    setCameraOpen(true);
  };

  const handleTakePicture = async () => {
    if (!cameraRef.current) return;
    const shot = await cameraRef.current.takePictureAsync({ quality: 0.85 });
    if (shot?.uri) {
      setPhotoUri(shot.uri);
      setCameraOpen(false);
    }
  };

  const handlePickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setPhotoUri(res.assets[0].uri);
      setCameraOpen(false);
    }
  };

  const adjustMetric = (key: 'faceLength' | 'jawWidth' | 'foreheadWidth' | 'eyeGap', delta: number) => {
    setMeasurements((prev) => {
      if (key === 'eyeGap') {
        const nextGap = Math.max(0.75, Math.min(1.35, Number((prev.fiveEyes[2] + delta).toFixed(2))));
        return {
          ...prev,
          fiveEyes: [prev.fiveEyes[0], prev.fiveEyes[1], nextGap, prev.fiveEyes[3], prev.fiveEyes[4]],
        };
      }
      const bounds: Record<'faceLength' | 'jawWidth' | 'foreheadWidth', [number, number]> = {
        faceLength: [160, 240],
        jawWidth: [85, 138],
        foreheadWidth: [95, 140],
      };
      const [min, max] = bounds[key];
      return {
        ...prev,
        [key]: Math.max(min, Math.min(max, prev[key] + delta)),
      };
    });
  };

  const applyPreset = (id: string) => {
    const found = DEMO_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setActivePresetId(found.id);
    setSkinRgb(found.skinRgb);
    setMeasurements(found.measurements);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />

      {/* 頂部品牌列 */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandBadgeBox}>
            <Text style={styles.brandBadgeText}>CF1</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandTitle}>ColorFit1 人因色彩 × 臉型 App</Text>
            <Text style={styles.brandSub}>CIE L*a*b* 色彩空間 · 三庭五眼與黃金比例量測</Text>
          </View>
        </View>

        {/* 三頁籤切換 */}
        <View style={styles.tabBar}>
          {(
            [
              { key: 'capture', label: '相機量測' },
              { key: 'calibrate', label: '比例與膚色' },
              { key: 'report', label: '人因報告' },
            ] as { key: TabKey; label: string }[]
          ).map((tab) => (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[styles.tabBtn, activeTab === tab.key && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* 頁籤一：相機與照片對位取景 */}
        {activeTab === 'capture' && (
          <View style={styles.card}>
            <View style={styles.cardHeadRow}>
              <Text style={styles.cardTitle}>正面人像人體計測導引框</Text>
              <Pressable
                onPress={() => setShowGuideLines((v) => !v)}
                style={[styles.chip, showGuideLines && styles.chipActive]}
              >
                <Text style={[styles.chipText, showGuideLines && styles.chipTextActive]}>
                  {showGuideLines ? '隱藏標線' : '顯示三庭五眼'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.cameraStage}>
              {cameraOpen ? (
                <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="front" />
              ) : photoUri ? (
                <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              ) : (
                <View style={styles.emptyStage}>
                  <Text style={styles.emptyTitle}>啟動前鏡頭或選取正面照</Text>
                  <Text style={styles.emptyDesc}>
                    請於均勻自然光線下平視鏡頭，將額頭、眉心、鼻底與下巴對齊三庭虛線。
                  </Text>
                </View>
              )}

              {/* 三庭五眼與黃金比例透明對位線 */}
              {showGuideLines && (
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <View style={styles.ovalGuide} />
                  <View style={[styles.hGuideLine, { top: '20%' }]} />
                  <View style={[styles.hGuideLine, { top: '42%' }]} />
                  <View style={[styles.hGuideLine, { top: '64%' }]} />
                  <View style={[styles.hGuideLine, { top: '86%' }]} />
                  <View style={styles.vMidLine} />
                  <View style={styles.guideLabelBox}>
                    <Text style={styles.guideLabelText}>三庭 1:1:1 人因導引框</Text>
                  </View>
                </View>
              )}
            </View>

            <View style={styles.actionRow}>
              {cameraOpen ? (
                <>
                  <Pressable style={[styles.btn, styles.btnPrimary]} onPress={handleTakePicture}>
                    <Text style={styles.btnPrimaryText}>拍攝鎖定畫面</Text>
                  </Pressable>
                  <Pressable style={styles.btn} onPress={() => setCameraOpen(false)}>
                    <Text style={styles.btnText}>關閉鏡頭</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable style={[styles.btn, styles.btnPrimary]} onPress={handleOpenCamera}>
                    <Text style={styles.btnPrimaryText}>開啟前鏡頭</Text>
                  </Pressable>
                  <Pressable style={styles.btn} onPress={handlePickImage}>
                    <Text style={styles.btnText}>從相簿選取</Text>
                  </Pressable>
                </>
              )}
            </View>

            {/* 快速跳轉摘要列 */}
            <View style={styles.quickSummary}>
              <View style={[styles.skinDot, { backgroundColor: colorResult.hex }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.quickTitle}>
                  {faceResult.shapeLabel} · {colorResult.seasonLabel}
                </Text>
                <Text style={styles.quickSub}>
                  人因指數 {faceResult.overallHarmonyScore} 分 ｜ 黃金長寬比 {faceResult.aspectRatio}
                </Text>
              </View>
              <Pressable style={styles.miniAction} onPress={() => setActiveTab('report')}>
                <Text style={styles.miniActionText}>看報告</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* 頁籤二：互動比例與膚色調校 */}
        {activeTab === 'calibrate' && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>快速切換展覽示範範例</Text>
              <View style={styles.presetGrid}>
                {DEMO_PRESETS.map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => applyPreset(p.id)}
                    style={[styles.presetCard, activePresetId === p.id && styles.presetCardActive]}
                  >
                    <View style={[styles.presetSwatch, { backgroundColor: rgbToHex(p.skinRgb) }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.presetName}>{p.name}</Text>
                      <Text style={styles.presetTag}>{p.tagline}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>膚色採樣對照（CIE L*a*b* 即時運算）</Text>
              <View style={styles.swatchRow}>
                {SKIN_CALIBRATION_SWATCHES.map((sw) => {
                  const active = colorResult.hex === sw.hex;
                  return (
                    <Pressable
                      key={sw.hex}
                      onPress={() => setSkinRgb(hexToRgb(sw.hex))}
                      style={[styles.skinChoice, active && styles.skinChoiceActive]}
                    >
                      <View style={[styles.skinChoiceColor, { backgroundColor: sw.hex }]} />
                      <Text style={styles.skinChoiceName}>{sw.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.metaText}>
                目前採樣：{colorResult.hex} ｜ L* {colorResult.lab.l} / a* {colorResult.lab.a} / b*{' '}
                {colorResult.lab.b} ｜ ITA° {colorResult.lab.ita}°
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>臉部幾何比例微調</Text>
              {[
                {
                  key: 'faceLength' as const,
                  label: '臉部長寬比',
                  val: `${faceResult.aspectRatio} (φ 1.618)`,
                  step: 6,
                },
                {
                  key: 'jawWidth' as const,
                  label: '下顎／顴骨比',
                  val: `${faceResult.jawToCheek}`,
                  step: 5,
                },
                {
                  key: 'foreheadWidth' as const,
                  label: '額頭／顴骨比',
                  val: `${faceResult.foreheadToCheek}`,
                  step: 5,
                },
                {
                  key: 'eyeGap' as const,
                  label: '五眼內眼距倍率',
                  val: `${faceResult.fiveEyesRatio[2].toFixed(2)}x`,
                  step: 0.05,
                },
              ].map((row) => (
                <View key={row.key} style={styles.stepperRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stepperLabel}>{row.label}</Text>
                    <Text style={styles.stepperVal}>{row.val}</Text>
                  </View>
                  <View style={styles.stepperBtns}>
                    <Pressable
                      style={styles.stepCircle}
                      onPress={() => adjustMetric(row.key, -row.step)}
                    >
                      <Text style={styles.stepSymbol}>−</Text>
                    </Pressable>
                    <Pressable
                      style={styles.stepCircle}
                      onPress={() => adjustMetric(row.key, row.step)}
                    >
                      <Text style={styles.stepSymbol}>＋</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        {/* 頁籤三：完整個人人因報告 */}
        {activeTab === 'report' && (
          <>
            <View style={[styles.card, styles.heroCard]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.seasonBadge}>{colorResult.seasonLabel}</Text>
                <Text style={styles.heroTitle}>{faceResult.shapeLabel}</Text>
                <Text style={styles.heroDesc}>{faceResult.shapeSummary}</Text>
              </View>
              <View style={styles.scoreBadge}>
                <Text style={styles.scoreBig}>{faceResult.overallHarmonyScore}</Text>
                <Text style={styles.scoreCaption}>人因指數</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>三庭五眼與黃金比例數據</Text>
              <View style={styles.kpiRow}>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiLbl}>長寬比</Text>
                  <Text style={styles.kpiNum}>{faceResult.aspectRatio}</Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiLbl}>黃金契合</Text>
                  <Text style={styles.kpiNum}>{faceResult.goldenRatioScore}%</Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiLbl}>fWHR</Text>
                  <Text style={styles.kpiNum}>{faceResult.fwhr}</Text>
                </View>
                <View style={styles.kpiTile}>
                  <Text style={styles.kpiLbl}>對稱度</Text>
                  <Text style={styles.kpiNum}>{faceResult.symmetryScore}%</Text>
                </View>
              </View>

              <Text style={styles.subHead}>
                三庭比例（{faceResult.threeThirdsPct[0]}% : {faceResult.threeThirdsPct[1]}% :{' '}
                {faceResult.threeThirdsPct[2]}%）
              </Text>
              <View style={styles.thirdBar}>
                <View
                  style={[
                    styles.thirdSeg,
                    { flex: faceResult.threeThirdsPct[0], backgroundColor: '#0F766E' },
                  ]}
                >
                  <Text style={styles.thirdSegTxt}>上 {faceResult.threeThirdsPct[0]}%</Text>
                </View>
                <View
                  style={[
                    styles.thirdSeg,
                    { flex: faceResult.threeThirdsPct[1], backgroundColor: '#0D9488' },
                  ]}
                >
                  <Text style={styles.thirdSegTxt}>中 {faceResult.threeThirdsPct[1]}%</Text>
                </View>
                <View
                  style={[
                    styles.thirdSeg,
                    { flex: faceResult.threeThirdsPct[2], backgroundColor: '#D96B43' },
                  ]}
                >
                  <Text style={styles.thirdSegTxt}>下 {faceResult.threeThirdsPct[2]}%</Text>
                </View>
              </View>
              <Text style={styles.bodyNote}>{faceResult.threeThirdsNote}</Text>
              <Text style={styles.bodyNote}>{faceResult.fiveEyesNote}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>CIE L*a*b* 個人推薦色票</Text>
              <Text style={styles.bodyNote}>
                {colorResult.undertoneLabel} · {colorResult.itaCategory}
              </Text>
              <View style={styles.paletteGrid}>
                {colorResult.recommendedPalette.map((item) => (
                  <View key={item.hex} style={styles.paletteItem}>
                    <View style={[styles.paletteColor, { backgroundColor: item.hex }]} />
                    <Text style={styles.paletteName}>{item.name}</Text>
                    <Text style={styles.paletteHex}>{item.hex}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.bodyNote}>{colorResult.visualComfortTip}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>眼鏡框型與視覺人因建議</Text>
              {faceResult.eyewearTips.map((tip, idx) => (
                <Text key={`e-${idx}`} style={styles.bulletItem}>
                  • {tip}
                </Text>
              ))}
              {faceResult.framingTips.map((tip, idx) => (
                <Text key={`f-${idx}`} style={styles.bulletItem}>
                  • {tip}
                </Text>
              ))}
              <View style={styles.lightingBanner}>
                <Text style={styles.lightingText}>建議環境光色溫：{colorResult.lightingKelvin}</Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F4EF',
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E3DFD5',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 12,
  },
  brandBadgeBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadgeText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#181A1F',
  },
  brandSub: {
    fontSize: 11.5,
    color: '#535865',
    marginTop: 2,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#F0EDE6',
    padding: 4,
    borderRadius: 12,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#535865',
  },
  tabTextActive: {
    color: '#0F766E',
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 34,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E3DFD5',
  },
  cardHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#181A1F',
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CFC9BC',
    backgroundColor: '#FAF9F5',
  },
  chipActive: {
    backgroundColor: '#E6F6F4',
    borderColor: '#0D9488',
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#535865',
  },
  chipTextActive: {
    color: '#0F766E',
  },
  cameraStage: {
    height: 360,
    borderRadius: 14,
    backgroundColor: '#13161D',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyStage: {
    paddingHorizontal: 26,
    alignItems: 'center',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptyDesc: {
    color: '#CBD5E1',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  ovalGuide: {
    position: 'absolute',
    top: '18%',
    left: '21%',
    right: '21%',
    bottom: '13%',
    borderRadius: 140,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(45, 212, 191, 0.85)',
  },
  hGuideLine: {
    position: 'absolute',
    left: '14%',
    right: '14%',
    height: 1,
    backgroundColor: 'rgba(20, 184, 166, 0.72)',
  },
  vMidLine: {
    position: 'absolute',
    top: '14%',
    bottom: '10%',
    left: '50%',
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  guideLabelBox: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.76)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  guideLabelText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CFC9BC',
    backgroundColor: '#FAF9F5',
  },
  btnPrimary: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#181A1F',
  },
  btnPrimaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  quickSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FAF9F5',
    borderWidth: 1,
    borderColor: '#E3DFD5',
  },
  skinDot: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  quickTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#181A1F',
  },
  quickSub: {
    fontSize: 11.5,
    color: '#535865',
    marginTop: 2,
  },
  miniAction: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#181A1F',
  },
  miniActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  presetGrid: {
    gap: 8,
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E3DFD5',
    backgroundColor: '#FAF9F5',
  },
  presetCardActive: {
    backgroundColor: '#E6F6F4',
    borderColor: '#0D9488',
  },
  presetSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  presetName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#181A1F',
  },
  presetTag: {
    fontSize: 11.5,
    color: '#535865',
    marginTop: 2,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  skinChoice: {
    width: '23%',
    alignItems: 'center',
    padding: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E3DFD5',
    backgroundColor: '#FAF9F5',
  },
  skinChoiceActive: {
    borderColor: '#0D9488',
    backgroundColor: '#E6F6F4',
  },
  skinChoiceColor: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginBottom: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  skinChoiceName: {
    fontSize: 11,
    color: '#181A1F',
    fontWeight: '600',
  },
  metaText: {
    fontSize: 12,
    color: '#535865',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0EDE6',
  },
  stepperLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#181A1F',
  },
  stepperVal: {
    fontSize: 12,
    color: '#0F766E',
    marginTop: 2,
  },
  stepperBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  stepCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0EDE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSymbol: {
    fontSize: 18,
    fontWeight: '700',
    color: '#181A1F',
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F4FAF9',
  },
  seasonBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D96B43',
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#181A1F',
  },
  heroDesc: {
    fontSize: 12.5,
    color: '#535865',
    marginTop: 5,
    lineHeight: 19,
  },
  scoreBadge: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBig: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  scoreCaption: {
    fontSize: 10,
    color: '#CCFBF1',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: '#FAF9F5',
    borderRadius: 10,
    padding: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E3DFD5',
  },
  kpiLbl: {
    fontSize: 11,
    color: '#7C818E',
  },
  kpiNum: {
    fontSize: 15,
    fontWeight: '800',
    color: '#181A1F',
    marginTop: 3,
  },
  subHead: {
    fontSize: 13,
    fontWeight: '700',
    color: '#181A1F',
    marginBottom: 8,
  },
  thirdBar: {
    flexDirection: 'row',
    height: 28,
    borderRadius: 9,
    overflow: 'hidden',
    marginBottom: 10,
  },
  thirdSeg: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thirdSegTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  bodyNote: {
    fontSize: 12.5,
    color: '#535865',
    lineHeight: 19,
    marginBottom: 6,
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 10,
  },
  paletteItem: {
    width: '31%',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E3DFD5',
    backgroundColor: '#FFFFFF',
  },
  paletteColor: {
    height: 38,
  },
  paletteName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#181A1F',
    paddingHorizontal: 6,
    paddingTop: 5,
  },
  paletteHex: {
    fontSize: 10,
    color: '#7C818E',
    paddingHorizontal: 6,
    paddingBottom: 6,
  },
  bulletItem: {
    fontSize: 13,
    color: '#535865',
    lineHeight: 20,
    marginBottom: 6,
  },
  lightingBanner: {
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FDF0EB',
  },
  lightingText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#9A3412',
  },
});
