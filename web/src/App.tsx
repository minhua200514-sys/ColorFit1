import React, { useCallback, useMemo, useState } from 'react';
import {
  DEMO_PRESETS,
  analyzeColorErgonomics,
  analyzeFaceErgonomics,
  type FacialRawMeasurements,
  type RGBColor,
} from './lib/ergonomics';
import { HeaderBar } from './components/HeaderBar';
import { CameraStage, type StageMode } from './components/CameraStage';
import { AnalysisDashboard } from './components/AnalysisDashboard';
import { ReportCardModal } from './components/ReportCardModal';

export const App: React.FC = () => {
  // 預設進入「互動示範」讓觀眾一打開網頁就能立即看到豐富數據，同時一鍵切換「即時相機」或「上傳照片」
  const [mode, setMode] = useState<StageMode>('demo');
  const [skinRgb, setSkinRgb] = useState<RGBColor>(DEMO_PRESETS[0].skinRgb);
  const [measurements, setMeasurements] = useState<FacialRawMeasurements>(
    DEMO_PRESETS[0].measurements
  );
  const [reportOpen, setReportOpen] = useState(false);

  const handleUpdateData = useCallback((rgb: RGBColor, m: FacialRawMeasurements) => {
    setSkinRgb(rgb);
    setMeasurements(m);
  }, []);

  const colorResult = useMemo(() => analyzeColorErgonomics(skinRgb), [skinRgb]);
  const faceResult = useMemo(() => analyzeFaceErgonomics(measurements), [measurements]);

  return (
    <div className="app-shell">
      <HeaderBar onOpenReport={() => setReportOpen(true)} />

      <main className="main-workspace">
        <CameraStage
          mode={mode}
          onModeChange={setMode}
          skinRgb={skinRgb}
          measurements={measurements}
          onUpdateData={handleUpdateData}
        />
        <AnalysisDashboard color={colorResult} face={faceResult} />
      </main>

      <footer className="footer-bar">
        ColorFit1 — 色彩空間（CIE L*a*b* / ITA°）與臉部人體計測（三庭五眼 / φ 黃金比例）人因工程互動專案 · 本機即時運算保障隱私
      </footer>

      <ReportCardModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        color={colorResult}
        face={faceResult}
      />
    </div>
  );
};

export default App;
