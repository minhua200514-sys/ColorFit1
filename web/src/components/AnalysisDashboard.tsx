import React from 'react';
import {
  Palette,
  Compass,
  Glasses,
  Sun,
  Sparkles,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import type { ColorErgonomicsResult, FaceErgonomicsResult } from '../lib/ergonomics';

interface AnalysisDashboardProps {
  color: ColorErgonomicsResult;
  face: FaceErgonomicsResult;
}

export const AnalysisDashboard: React.FC<AnalysisDashboardProps> = ({ color, face }) => {
  return (
    <div className="dashboard-stack">
      {/* 1. 綜合判定總覽卡 */}
      <section className="panel-card">
        <div className="hero-summary">
          <div>
            <div className="season-pill">
              <Sparkles size={13} />
              {color.seasonLabel}
            </div>
            <h2 className="hero-title">{face.shapeLabel}</h2>
            <p className="hero-desc">{face.shapeSummary}</p>
          </div>
          <div
            className="score-ring"
            style={{ '--score': face.overallHarmonyScore } as React.CSSProperties}
            title="綜合人因平衡指數"
          >
            <div className="score-ring-inner">
              <span className="score-num">{face.overallHarmonyScore}</span>
              <span className="score-label">人因指數</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 臉部人體計測（三庭五眼與黃金比例） */}
      <section className="panel-card">
        <div className="panel-header">
          <h3 className="panel-title">
            <Compass size={17} color="#0D9488" />
            臉部人體計測與比例指標
          </h3>
          <span className="mono" style={{ fontSize: 12, color: '#535865' }}>
            {face.shapeEnglish}
          </span>
        </div>

        <div className="section-body">
          <div className="kpi-grid">
            <div className="kpi-box">
              <div className="kpi-label">臉部長寬比</div>
              <div className="kpi-val mono">{face.aspectRatio}</div>
              <div className="kpi-sub">黃金 φ ≈ 1.618</div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">黃金契合度</div>
              <div className="kpi-val mono">{face.goldenRatioScore}%</div>
              <div className="kpi-sub">幾何平衡評分</div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">寬高比 fWHR</div>
              <div className="kpi-val mono">{face.fwhr}</div>
              <div className="kpi-sub">人因視覺張力</div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">左右對稱度</div>
              <div className="kpi-val mono">{face.symmetryScore}%</div>
              <div className="kpi-sub">中軸對稱指標</div>
            </div>
          </div>

          {/* 三庭條形比例 */}
          <div className="proportion-block">
            <div className="proportion-head">
              <span>三庭比例（理想 33.3% : 33.3% : 33.3%）</span>
              <span className="mono" style={{ color: '#0D9488' }}>
                平衡度 {face.threeThirdsScore} 分
              </span>
            </div>
            <div className="segmented-bar">
              <div
                className="seg-item"
                style={{ width: `${face.threeThirdsPct[0]}%`, background: '#0F766E' }}
              >
                上庭 {face.threeThirdsPct[0]}%
              </div>
              <div
                className="seg-item"
                style={{ width: `${face.threeThirdsPct[1]}%`, background: '#0D9488' }}
              >
                中庭 {face.threeThirdsPct[1]}%
              </div>
              <div
                className="seg-item"
                style={{ width: `${face.threeThirdsPct[2]}%`, background: '#D96B43' }}
              >
                下庭 {face.threeThirdsPct[2]}%
              </div>
            </div>
            <p className="insight-note">{face.threeThirdsNote}</p>
          </div>

          {/* 五眼比例格 */}
          <div className="proportion-block" style={{ marginBottom: 0 }}>
            <div className="proportion-head">
              <span>五眼橫向比例（以單眼寬度為 1.00x）</span>
              <span className="mono" style={{ color: '#0D9488' }}>
                和諧度 {face.fiveEyesScore} 分
              </span>
            </div>
            <div className="five-eyes-grid">
              {[
                { label: '左外留白', val: face.fiveEyesRatio[0], hi: false },
                { label: '左眼寬', val: face.fiveEyesRatio[1], hi: true },
                { label: '內眼距', val: face.fiveEyesRatio[2], hi: false },
                { label: '右眼寬', val: face.fiveEyesRatio[3], hi: true },
                { label: '右外留白', val: face.fiveEyesRatio[4], hi: false },
              ].map((cell) => (
                <div key={cell.label} className={`eye-cell ${cell.hi ? 'highlight' : ''}`}>
                  <div className="eye-val mono">{cell.val.toFixed(2)}x</div>
                  <div className="eye-lbl">{cell.label}</div>
                </div>
              ))}
            </div>
            <p className="insight-note">{face.fiveEyesNote}</p>
          </div>
        </div>
      </section>

      {/* 3. CIE L*a*b* 色彩空間與四季個人色彩 */}
      <section className="panel-card">
        <div className="panel-header">
          <h3 className="panel-title">
            <Palette size={17} color="#D96B43" />
            CIE L*a*b* 膚色色彩科學與個人色票
          </h3>
          <span className="mono" style={{ fontSize: 12, color: '#535865' }}>
            D65 標準光源
          </span>
        </div>

        <div className="section-body">
          <div className="skin-banner">
            <div className="skin-orb" style={{ background: color.hex }} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 15 }}>{color.undertoneLabel}</strong>
                <span className="mono" style={{ fontSize: 12, color: '#535865' }}>
                  {color.hex} · RGB({color.rgb.r}, {color.rgb.g}, {color.rgb.b})
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: '#535865', marginTop: 4 }}>
                ITA° 分類：{color.itaCategory} ｜ 建議對比：{color.contrastLevel}
              </div>
            </div>
          </div>

          {/* L* a* b* C* h° 數據列 */}
          <div className="lab-grid">
            <div className="lab-pill">
              <span>L* 明度</span>
              <strong className="mono">{color.lab.l}</strong>
            </div>
            <div className="lab-pill">
              <span>a* 紅綠軸</span>
              <strong className="mono">{color.lab.a > 0 ? `+${color.lab.a}` : color.lab.a}</strong>
            </div>
            <div className="lab-pill">
              <span>b* 黃藍軸</span>
              <strong className="mono">{color.lab.b > 0 ? `+${color.lab.b}` : color.lab.b}</strong>
            </div>
            <div className="lab-pill">
              <span>h° 色相角</span>
              <strong className="mono">{color.lab.hueAngle}°</strong>
            </div>
            <div className="lab-pill">
              <span>ITA° 膚色角</span>
              <strong className="mono">{color.lab.ita}°</strong>
            </div>
          </div>

          <p className="insight-note" style={{ marginBottom: 14 }}>
            {color.visualComfortTip}
          </p>

          {/* 推薦色彩 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              fontWeight: 700,
              marginBottom: 9,
            }}
          >
            <CheckCircle2 size={15} color="#0D9488" />
            最佳人因和諧推薦色票
          </div>
          <div className="swatch-grid" style={{ marginBottom: 16 }}>
            {color.recommendedPalette.map((s) => (
              <div key={s.hex} className="swatch-card">
                <div className="swatch-color" style={{ background: s.hex }} />
                <div className="swatch-info">
                  <div className="swatch-name">{s.name}</div>
                  <div className="swatch-meta mono">
                    {s.hex} · {s.role}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 建議避開色票 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              fontWeight: 700,
              marginBottom: 9,
            }}
          >
            <Ban size={15} color="#DC2626" />
            建議謹慎使用（易產生氣色落差或視覺疲勞）
          </div>
          <div className="swatch-grid">
            {color.avoidPalette.map((s) => (
              <div key={s.hex} className="swatch-card">
                <div className="swatch-color" style={{ background: s.hex, height: 32 }} />
                <div className="swatch-info">
                  <div className="swatch-name">{s.name}</div>
                  <div className="swatch-meta">{s.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. 人因配戴與現場環境光建議 */}
      <section className="panel-card">
        <div className="panel-header">
          <h3 className="panel-title">
            <Glasses size={17} color="#0D9488" />
            視覺人因造型與照明建議
          </h3>
        </div>
        <div className="section-body" style={{ display: 'grid', gap: 14 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
              眼鏡框型與臉部幾何互補
            </div>
            <ul className="tips-list">
              {face.eyewearTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>

          <div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
              領口線條與鏡頭構圖人因
            </div>
            <ul className="tips-list">
              {face.framingTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '11px 14px',
              borderRadius: 12,
              background: '#fdf0eb',
              color: '#9a3412',
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            <Sun size={16} />
            <span>建議展演／視訊環境照明色溫：{color.lightingKelvin}</span>
          </div>
        </div>
      </section>
    </div>
  );
};
