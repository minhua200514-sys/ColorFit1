import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Sliders,
  Pause,
  Play,
  RefreshCw,
  Eye,
  Ruler,
  ScanFace,
  Droplet,
  AlertCircle,
} from 'lucide-react';
import {
  DEMO_PRESETS,
  type FacialRawMeasurements,
  type RGBColor,
  analyzeFaceErgonomics,
  hexToRgb,
  rgbToHex,
} from '../lib/ergonomics';
import {
  drawErgonomicsOverlay,
  extractFacialMeasurements,
  getImageLandmarker,
  getVideoLandmarker,
  sampleSkinColorFromCanvas,
  type OverlayOptions,
} from '../lib/faceAnalyzer';

export type StageMode = 'camera' | 'photo' | 'demo';

interface CameraStageProps {
  mode: StageMode;
  onModeChange: (m: StageMode) => void;
  skinRgb: RGBColor;
  measurements: FacialRawMeasurements;
  onUpdateData: (rgb: RGBColor, m: FacialRawMeasurements, snapshotDataUrl?: string) => void;
}

export const CameraStage: React.FC<CameraStageProps> = ({
  mode,
  onModeChange,
  skinRgb,
  measurements,
  onUpdateData,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastAnalyzeTsRef = useRef<number>(0);

  const [cameraActive, setCameraActive] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [statusText, setStatusText] = useState('已就緒｜可啟動相機、上傳照片或使用互動示範');
  const [statusTone, setStatusTone] = useState<'idle' | 'live' | 'warn'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null);
  const [activePresetId, setActivePresetId] = useState<string>(DEMO_PRESETS[0].id);

  const [overlayOpts, setOverlayOpts] = useState<OverlayOptions>({
    showThirds: true,
    showFiveEyes: true,
    showGoldenFrame: true,
    showSkinZones: true,
  });

  const overlayOptsRef = useRef(overlayOpts);
  overlayOptsRef.current = overlayOpts;

  const frozenRef = useRef(frozen);
  frozenRef.current = frozen;

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setFrozen(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // 切換模式時清理相機
  useEffect(() => {
    if (mode !== 'camera') {
      stopCamera();
      setErrorMsg(null);
    }
    if (mode === 'demo') {
      setStatusText('互動示範模式｜可切換範例或拉動滑桿即時觀察人因數據變化');
      setStatusTone('live');
    } else if (mode === 'photo' && !uploadedImg) {
      setStatusText('請上傳正面自然光人像照片以執行 478 點分析');
      setStatusTone('idle');
    }
  }, [mode, stopCamera, uploadedImg]);

  // 啟動即時鏡頭偵測
  const startCamera = async () => {
    setErrorMsg(null);
    setStatusText('正在啟動攝影機與載入 MediaPipe 478 點模型...');
    setStatusTone('warn');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      const landmarker = await getVideoLandmarker();
      setCameraActive(true);
      setFrozen(false);
      setStatusText('即時偵測中｜請正對鏡頭並保持光線均勻');
      setStatusTone('live');

      const renderLoop = () => {
        if (!videoRef.current || !streamRef.current) return;
        const v = videoRef.current;
        const overlay = overlayCanvasRef.current;
        const sampler = sampleCanvasRef.current;

        if (v.readyState >= 2 && overlay && sampler && !frozenRef.current) {
          const w = v.videoWidth || 640;
          const h = v.videoHeight || 480;
          if (overlay.width !== w || overlay.height !== h) {
            overlay.width = w;
            overlay.height = h;
            sampler.width = w;
            sampler.height = h;
          }

          const sCtx = sampler.getContext('2d', { willReadFrequently: true });
          const oCtx = overlay.getContext('2d');
          if (sCtx && oCtx) {
            sCtx.drawImage(v, 0, 0, w, h);
            const now = performance.now();
            const res = landmarker.detectForVideo(v, now);
            oCtx.clearRect(0, 0, w, h);

            if (res.faceLandmarks && res.faceLandmarks.length > 0) {
              const lms = res.faceLandmarks[0];
              const m = extractFacialMeasurements(lms, w, h);
              const sampled = sampleSkinColorFromCanvas(sCtx, lms, w, h);
              const facePreview = analyzeFaceErgonomics(m);

              drawErgonomicsOverlay(
                oCtx,
                lms,
                sampled.sampleCenters,
                rgbToHex(sampled.rgb),
                facePreview.threeThirdsPct,
                overlayOptsRef.current,
                w,
                h,
                true
              );

              // 每 160ms 更新一次儀表板數據避免 UI 抖動
              if (now - lastAnalyzeTsRef.current > 160) {
                lastAnalyzeTsRef.current = now;
                onUpdateData(sampled.rgb, m);
              }
              setStatusText('已鎖定 478 臉部特徵點｜即時量測三庭五眼與 CIE L*a*b*');
              setStatusTone('live');
            } else {
              setStatusText('未偵測到正臉｜請將臉部移至畫面中央');
              setStatusTone('warn');
            }
          }
        }
        rafRef.current = requestAnimationFrame(renderLoop);
      };

      rafRef.current = requestAnimationFrame(renderLoop);
    } catch (err) {
      stopCamera();
      const msg =
        err instanceof Error
          ? err.message
          : '無法存取攝影機，請確認瀏覽器權限或切換至「上傳照片」／「互動示範」模式。';
      setErrorMsg(`相機啟動失敗：${msg}`);
      setStatusText('攝影機未啟用｜可改用上傳照片或互動示範');
      setStatusTone('warn');
    }
  };

  // 凍結／擷取目前相機畫面
  const toggleFreeze = () => {
    if (!cameraActive) return;
    if (!frozen && videoRef.current && overlayCanvasRef.current) {
      // 產生含標線之快照供匯出卡片使用
      const v = videoRef.current;
      const o = overlayCanvasRef.current;
      const snap = document.createElement('canvas');
      snap.width = o.width;
      snap.height = o.height;
      const ctx = snap.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.translate(snap.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(v, 0, 0, snap.width, snap.height);
        ctx.drawImage(o, 0, 0, snap.width, snap.height);
        ctx.restore();
        onUpdateData(skinRgb, measurements, snap.toDataURL('image/jpeg', 0.88));
      }
      setFrozen(true);
      setStatusText('已定格畫面｜可詳閱數據或匯出分析報告卡');
    } else {
      setFrozen(false);
      setStatusText('恢復即時偵測中');
    }
  };

  // 分析靜態上傳照片
  const analyzeUploadedPhoto = useCallback(
    async (img: HTMLImageElement, opts: OverlayOptions) => {
      const overlay = overlayCanvasRef.current;
      const sampler = sampleCanvasRef.current;
      if (!overlay || !sampler) return;

      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);

      overlay.width = w;
      overlay.height = h;
      sampler.width = w;
      sampler.height = h;

      const sCtx = sampler.getContext('2d', { willReadFrequently: true });
      const oCtx = overlay.getContext('2d');
      if (!sCtx || !oCtx) return;

      sCtx.clearRect(0, 0, w, h);
      sCtx.drawImage(img, 0, 0, w, h);
      oCtx.clearRect(0, 0, w, h);
      oCtx.drawImage(img, 0, 0, w, h);

      setStatusText('正在分析照片臉部 478 特徵點與膚色採樣...');
      setStatusTone('warn');
      setErrorMsg(null);

      try {
        const landmarker = await getImageLandmarker();
        const res = landmarker.detect(sampler);

        if (!res.faceLandmarks || res.faceLandmarks.length === 0) {
          setErrorMsg('照片中未偵測到清晰正面人臉，建議更換光線均勻、無遮擋的正面照片。');
          setStatusText('未偵測到正面人臉');
          setStatusTone('warn');
          return;
        }

        const lms = res.faceLandmarks[0];
        const m = extractFacialMeasurements(lms, w, h);
        const sampled = sampleSkinColorFromCanvas(sCtx, lms, w, h);
        const facePreview = analyzeFaceErgonomics(m);

        drawErgonomicsOverlay(
          oCtx,
          lms,
          sampled.sampleCenters,
          rgbToHex(sampled.rgb),
          facePreview.threeThirdsPct,
          opts,
          w,
          h,
          false
        );

        onUpdateData(sampled.rgb, m, overlay.toDataURL('image/jpeg', 0.88));
        setStatusText('照片分析完成｜已疊加三庭五眼與膚色採樣標線');
        setStatusTone('live');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '模型載入失敗，請確認網路連線。';
        setErrorMsg(`照片分析失敗：${msg}`);
        setStatusTone('warn');
      }
    },
    [onUpdateData]
  );

  // 照片模式下切換 HUD 圖層即時重繪
  useEffect(() => {
    if (mode === 'photo' && uploadedImg) {
      analyzeUploadedPhoto(uploadedImg, overlayOpts);
    }
  }, [mode, uploadedImg, overlayOpts, analyzeUploadedPhoto]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setUploadedImg(img);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  // 示範模式幾何人因圖解 SVG
  const renderDemoVisual = () => {
    const faceRes = analyzeFaceErgonomics(measurements);
    const skinHex = rgbToHex(skinRgb);
    const aspect = faceRes.aspectRatio;
    const rx = 108;
    const ry = Math.max(118, Math.min(168, rx * (aspect / 1.38)));
    const cx = 320;
    const cy = 240;
    const topY = cy - ry;
    const botY = cy + ry;
    const totalH = botY - topY;
    const y1 = topY + (totalH * faceRes.threeThirdsPct[0]) / 100;
    const y2 = y1 + (totalH * faceRes.threeThirdsPct[1]) / 100;

    // 依額寬/下顎寬微調臉部貝茲曲線
    const foreHalf = rx * Math.min(1.02, faceRes.foreheadToCheek);
    const jawHalf = rx * Math.min(1.02, faceRes.jawToCheek);

    const facePath = `
      M ${cx} ${topY}
      C ${cx + foreHalf * 0.92} ${topY}, ${cx + rx} ${cy - ry * 0.32}, ${cx + rx} ${cy}
      C ${cx + rx} ${cy + ry * 0.42}, ${cx + jawHalf} ${botY - ry * 0.16}, ${cx} ${botY}
      C ${cx - jawHalf} ${botY - ry * 0.16}, ${cx - rx} ${cy + ry * 0.42}, ${cx - rx} ${cy}
      C ${cx - rx} ${cy - ry * 0.32}, ${cx - foreHalf * 0.92} ${topY}, ${cx} ${topY}
      Z
    `;

    const eyeSpan = (rx * 2) / (faceRes.fiveEyesRatio.reduce((a, b) => a + b, 0) || 5);
    const leftEyeX = cx - eyeSpan * (faceRes.fiveEyesRatio[2] / 2 + faceRes.fiveEyesRatio[1] / 2);
    const rightEyeX = cx + eyeSpan * (faceRes.fiveEyesRatio[2] / 2 + faceRes.fiveEyesRatio[3] / 2);
    const eyeY = y1 + (y2 - y1) * 0.24;

    return (
      <svg
        viewBox="0 0 640 480"
        style={{ width: '100%', height: '100%', display: 'block' }}
        aria-label="人因臉型比例互動模型"
      >
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
          </pattern>
          <radialGradient id="faceGrad" cx="46%" cy="38%" r="65%">
            <stop offset="0%" stopColor={skinHex} stopOpacity="1" />
            <stop offset="100%" stopColor={skinHex} stopOpacity="0.82" />
          </radialGradient>
        </defs>

        <rect width="640" height="480" fill="url(#grid)" />

        {/* 臉部幾何輪廓 */}
        <path
          d={facePath}
          fill="url(#faceGrad)"
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="2"
        />

        {/* 五官人因示意線 */}
        <ellipse cx={leftEyeX} cy={eyeY} rx={eyeSpan * 0.45} ry={9} fill="rgba(24,26,31,0.18)" stroke="rgba(24,26,31,0.65)" strokeWidth="1.6" />
        <circle cx={leftEyeX} cy={eyeY} r={4.5} fill="#1E293B" />
        <ellipse cx={rightEyeX} cy={eyeY} rx={eyeSpan * 0.45} ry={9} fill="rgba(24,26,31,0.18)" stroke="rgba(24,26,31,0.65)" strokeWidth="1.6" />
        <circle cx={rightEyeX} cy={eyeY} r={4.5} fill="#1E293B" />

        {/* 眉弓、鼻樑與唇線 */}
        <path
          d={`M ${leftEyeX - eyeSpan * 0.5} ${y1 + 2} Q ${leftEyeX} ${y1 - 8} ${leftEyeX + eyeSpan * 0.45} ${y1 + 2}`}
          fill="none"
          stroke="rgba(24,26,31,0.55)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d={`M ${rightEyeX - eyeSpan * 0.45} ${y1 + 2} Q ${rightEyeX} ${y1 - 8} ${rightEyeX + eyeSpan * 0.5} ${y1 + 2}`}
          fill="none"
          stroke="rgba(24,26,31,0.55)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx} ${eyeY + 6} L ${cx} ${y2 - 5} M ${cx - 14} ${y2 - 2} Q ${cx} ${y2 + 6} ${cx + 14} ${y2 - 2}`}
          fill="none"
          stroke="rgba(24,26,31,0.45)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - 28} ${y2 + (botY - y2) * 0.36} Q ${cx} ${y2 + (botY - y2) * 0.46} ${cx + 28} ${y2 + (botY - y2) * 0.36}`}
          fill="none"
          stroke="rgba(180,75,75,0.55)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* HUD：黃金比例外框與中軸線 */}
        {overlayOpts.showGoldenFrame && (
          <g>
            <line x1={cx} y1={topY - 18} x2={cx} y2={botY + 18} stroke="#2DD4BF" strokeWidth="1.4" strokeDasharray="5 5" />
            <rect
              x={cx - rx}
              y={topY}
              width={rx * 2}
              height={totalH}
              fill="none"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
              strokeDasharray="3 4"
            />
            <line x1={cx - foreHalf} y1={topY + (y1 - topY) * 0.48} x2={cx + foreHalf} y2={topY + (y1 - topY) * 0.48} stroke="#38BDF8" strokeWidth="1.6" />
            <line x1={cx - rx} y1={cy} x2={cx + rx} y2={cy} stroke="#14B8A6" strokeWidth="1.8" />
            <line x1={cx - jawHalf} y1={botY - (botY - y2) * 0.42} x2={cx + jawHalf} y2={botY - (botY - y2) * 0.42} stroke="#F97316" strokeWidth="1.6" />
          </g>
        )}

        {/* HUD：三庭水平線 */}
        {overlayOpts.showThirds && (
          <g>
            {[topY, y1, y2, botY].map((y, idx) => (
              <line
                key={idx}
                x1={cx - rx - 34}
                y1={y}
                x2={cx + rx + 34}
                y2={y}
                stroke="#14B8A6"
                strokeWidth="1.6"
                strokeDasharray="6 4"
              />
            ))}
            {[
              { lbl: `上庭 ${faceRes.threeThirdsPct[0]}%`, y: (topY + y1) / 2 },
              { lbl: `中庭 ${faceRes.threeThirdsPct[1]}%`, y: (y1 + y2) / 2 },
              { lbl: `下庭 ${faceRes.threeThirdsPct[2]}%`, y: (y2 + botY) / 2 },
            ].map((item, i) => (
              <g key={i}>
                <rect x={cx + rx + 42} y={item.y - 11} width="84" height="22" rx="6" fill="rgba(15,23,42,0.85)" />
                <text x={cx + rx + 84} y={item.y + 4} textAnchor="middle" fill="#F8FAFC" fontSize="11.5" fontWeight="600">
                  {item.lbl}
                </text>
              </g>
            ))}
          </g>
        )}

        {/* HUD：五眼垂直線 */}
        {overlayOpts.showFiveEyes && (
          <g>
            {[
              cx - rx,
              leftEyeX - eyeSpan * 0.45,
              leftEyeX + eyeSpan * 0.45,
              rightEyeX - eyeSpan * 0.45,
              rightEyeX + eyeSpan * 0.45,
              cx + rx,
            ].map((x, idx) => (
              <line
                key={idx}
                x1={x}
                y1={eyeY - 36}
                x2={x}
                y2={eyeY + 38}
                stroke="#F59E0B"
                strokeWidth="1.4"
                strokeDasharray="4 4"
              />
            ))}
          </g>
        )}

        {/* HUD：膚色採樣點 */}
        {overlayOpts.showSkinZones && (
          <g>
            {[
              { x: cx, y: topY + (y1 - topY) * 0.55 },
              { x: cx - rx * 0.48, y: y1 + (y2 - y1) * 0.62 },
              { x: cx + rx * 0.48, y: y1 + (y2 - y1) * 0.62 },
            ].map((p, idx) => (
              <g key={idx}>
                <circle cx={p.x} cy={p.y} r="13" fill="none" stroke="#FFFFFF" strokeWidth="2" />
                <circle cx={p.x} cy={p.y} r="17" fill="none" stroke="#2DD4BF" strokeWidth="1.2" />
                <circle cx={p.x} cy={p.y} r="5" fill={skinHex} stroke="#fff" strokeWidth="1.2" />
              </g>
            ))}
          </g>
        )}
      </svg>
    );
  };

  const toggleOpt = (key: keyof OverlayOptions) => {
    setOverlayOpts((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectPreset = (presetId: string) => {
    const p = DEMO_PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    setActivePresetId(p.id);
    onUpdateData(p.skinRgb, p.measurements);
  };

  const updateDemoMeasure = (patch: Partial<FacialRawMeasurements>) => {
    onUpdateData(skinRgb, { ...measurements, ...patch });
  };

  return (
    <section className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">
          <ScanFace size={18} color="#0D9488" />
          互動量測取景台
        </h2>

        <div className="mode-tabs" role="tablist">
          <button
            type="button"
            className={`mode-tab ${mode === 'camera' ? 'active' : ''}`}
            onClick={() => onModeChange('camera')}
          >
            <Camera size={15} />
            即時相機
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'photo' ? 'active' : ''}`}
            onClick={() => onModeChange('photo')}
          >
            <Upload size={15} />
            上傳照片
          </button>
          <button
            type="button"
            className={`mode-tab ${mode === 'demo' ? 'active' : ''}`}
            onClick={() => onModeChange('demo')}
          >
            <Sliders size={15} />
            互動示範
          </button>
        </div>
      </div>

      {/* 主視窗 */}
      <div className="stage-viewport">
        <div className="stage-status-pill">
          <span className={`status-dot ${statusTone}`} />
          <span>{statusText}</span>
        </div>

        {/* 隱藏採樣畫布 */}
        <canvas ref={sampleCanvasRef} style={{ display: 'none' }} />

        {mode === 'camera' && (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="stage-video stage-mirrored"
              style={{ display: cameraActive ? 'block' : 'none' }}
            />
            <canvas
              ref={overlayCanvasRef}
              className="stage-canvas stage-mirrored"
              style={{ display: cameraActive ? 'block' : 'none' }}
            />
            {!cameraActive && (
              <div className="stage-placeholder">
                <Camera size={40} color="#2DD4BF" />
                <h3>啟動即時臉部人體計測</h3>
                <p>
                  系統將透過瀏覽器端 MediaPipe 478 點 3D 臉部模型即時量測您的三庭五眼比例、黃金比例與 CIE L*a*b* 膚色底調。
                </p>
                <button type="button" className="btn btn-accent" onClick={startCamera}>
                  <Camera size={16} />
                  開啟攝影機開始偵測
                </button>
                {errorMsg && (
                  <p style={{ marginTop: 14, color: '#FCA5A5', fontSize: 12.5 }}>
                    <AlertCircle size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                    {errorMsg}
                  </p>
                )}
              </div>
            )}
          </>
        )}

        {mode === 'photo' && (
          <>
            <canvas
              ref={overlayCanvasRef}
              className="stage-canvas"
              style={{
                display: uploadedImg ? 'block' : 'none',
                objectFit: 'contain',
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            {!uploadedImg && (
              <div className="stage-placeholder">
                <Upload size={40} color="#2DD4BF" />
                <h3>上傳正面人像進行人因分析</h3>
                <p>
                  建議選擇自然光線、正面平視且無瀏海完全遮額的照片，以獲得最準確的三庭五眼與膚色 CIELAB 數值。
                </p>
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} />
                  選擇本機照片
                </button>
              </div>
            )}
            {errorMsg && uploadedImg && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 14,
                  left: 14,
                  right: 14,
                  background: 'rgba(127,29,29,0.9)',
                  color: '#FEE2E2',
                  padding: '10px 14px',
                  borderRadius: 10,
                  fontSize: 12.5,
                }}
              >
                {errorMsg}
              </div>
            )}
          </>
        )}

        {mode === 'demo' && renderDemoVisual()}
      </div>

      {/* HUD 圖層切換列與操作按鈕 */}
      <div className="hud-bar">
        <div className="hud-toggles">
          <button
            type="button"
            className={`chip-toggle ${overlayOpts.showThirds ? 'on' : ''}`}
            onClick={() => toggleOpt('showThirds')}
          >
            <Ruler size={13} />
            三庭標線
          </button>
          <button
            type="button"
            className={`chip-toggle ${overlayOpts.showFiveEyes ? 'on' : ''}`}
            onClick={() => toggleOpt('showFiveEyes')}
          >
            <Eye size={13} />
            五眼標線
          </button>
          <button
            type="button"
            className={`chip-toggle ${overlayOpts.showGoldenFrame ? 'on' : ''}`}
            onClick={() => toggleOpt('showGoldenFrame')}
          >
            <ScanFace size={13} />
            黃金比例框
          </button>
          <button
            type="button"
            className={`chip-toggle ${overlayOpts.showSkinZones ? 'on' : ''}`}
            onClick={() => toggleOpt('showSkinZones')}
          >
            <Droplet size={13} />
            膚色採樣區
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {mode === 'camera' && cameraActive && (
            <>
              <button type="button" className="btn" onClick={toggleFreeze}>
                {frozen ? <Play size={14} /> : <Pause size={14} />}
                {frozen ? '恢復偵測' : '定格快照'}
              </button>
              <button type="button" className="btn" onClick={stopCamera}>
                關閉鏡頭
              </button>
            </>
          )}
          {mode === 'photo' && uploadedImg && (
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <RefreshCw size={14} />
              更換照片
            </button>
          )}
        </div>
      </div>

      {/* 示範模式：觀眾現場互動控制台 */}
      {mode === 'demo' && (
        <div className="demo-controls">
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
            選擇標準人因示範範例（或使用下方滑桿即時調整）
          </div>
          <div className="preset-grid">
            {DEMO_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`preset-btn ${activePresetId === p.id ? 'active' : ''}`}
                onClick={() => handleSelectPreset(p.id)}
              >
                <span className="preset-swatch" style={{ background: rgbToHex(p.skinRgb) }} />
                <div>
                  <div className="preset-name">{p.name}</div>
                  <div className="preset-tag">{p.tagline}</div>
                </div>
              </button>
            ))}
          </div>

          <div
            style={{
              borderTop: '1px solid #e3dfd5',
              paddingTop: 14,
              display: 'grid',
              gap: 4,
            }}
          >
            <div className="slider-row">
              <span>膚色採樣點</span>
              <input
                type="color"
                value={rgbToHex(skinRgb)}
                onChange={(e) => onUpdateData(hexToRgb(e.target.value), measurements)}
                style={{ width: '100%', height: 30, border: '1px solid #cfc9bc', borderRadius: 8 }}
              />
              <span className="mono" style={{ textAlign: 'right' }}>
                {rgbToHex(skinRgb)}
              </span>
            </div>

            <div className="slider-row">
              <span>臉部長度比例</span>
              <input
                type="range"
                min={160}
                max={240}
                value={Math.round(measurements.faceLength)}
                onChange={(e) => updateDemoMeasure({ faceLength: Number(e.target.value) })}
              />
              <span className="mono" style={{ textAlign: 'right' }}>
                {(measurements.faceLength / measurements.cheekboneWidth).toFixed(2)}
              </span>
            </div>

            <div className="slider-row">
              <span>下顎寬度比</span>
              <input
                type="range"
                min={85}
                max={136}
                value={Math.round(measurements.jawWidth)}
                onChange={(e) => updateDemoMeasure({ jawWidth: Number(e.target.value) })}
              />
              <span className="mono" style={{ textAlign: 'right' }}>
                {(measurements.jawWidth / measurements.cheekboneWidth).toFixed(2)}
              </span>
            </div>

            <div className="slider-row">
              <span>眼距寬度倍率</span>
              <input
                type="range"
                min={75}
                max={135}
                value={Math.round(measurements.fiveEyes[2] * 100)}
                onChange={(e) =>
                  updateDemoMeasure({
                    fiveEyes: [
                      measurements.fiveEyes[0],
                      measurements.fiveEyes[1],
                      Number(e.target.value) / 100,
                      measurements.fiveEyes[3],
                      measurements.fiveEyes[4],
                    ],
                  })
                }
              />
              <span className="mono" style={{ textAlign: 'right' }}>
                {measurements.fiveEyes[2].toFixed(2)}x
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
