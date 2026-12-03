import React, { useEffect, useRef } from 'react';
import { Download, X } from 'lucide-react';
import type { ColorErgonomicsResult, FaceErgonomicsResult } from '../lib/ergonomics';

interface ReportCardModalProps {
  open: boolean;
  onClose: () => void;
  color: ColorErgonomicsResult;
  face: FaceErgonomicsResult;
}

export const ReportCardModal: React.FC<ReportCardModalProps> = ({
  open,
  onClose,
  color,
  face,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 900;
    const H = 1120;
    canvas.width = W;
    canvas.height = H;

    // 背景
    ctx.fillStyle = '#F6F4EF';
    ctx.fillRect(0, 0, W, H);

    // 頂部漸層品牌列
    const grad = ctx.createLinearGradient(0, 0, W, 160);
    grad.addColorStop(0, '#0F766E');
    grad.addColorStop(1, '#181A1F');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 168);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
    ctx.fillText('ColorFit1 人因色彩與臉型報告卡', 48, 76);

    ctx.fillStyle = '#CCFBF1';
    ctx.font = '500 20px "Noto Sans TC", sans-serif';
    ctx.fillText('CIE L*a*b* 色彩空間 × 臉部三庭五眼與黃金比例人體計測', 48, 118);

    // 主卡片白底
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(40, 200, W - 80, 860, 24);
    ctx.fill();
    ctx.strokeStyle = '#E3DFD5';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 總結區塊
    ctx.fillStyle = '#D96B43';
    ctx.font = '700 22px "Noto Sans TC", sans-serif';
    ctx.fillText(color.seasonLabel, 76, 260);

    ctx.fillStyle = '#181A1F';
    ctx.font = '800 42px "Noto Sans TC", sans-serif';
    ctx.fillText(face.shapeLabel, 76, 318);

    // 綜合分數圓章
    ctx.fillStyle = '#E6F6F4';
    ctx.beginPath();
    ctx.arc(W - 130, 286, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F766E';
    ctx.font = '800 40px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${face.overallHarmonyScore}`, W - 130, 294);
    ctx.font = '600 15px "Noto Sans TC", sans-serif';
    ctx.fillText('人因指數', W - 130, 322);
    ctx.textAlign = 'left';

    // 四大指標框
    const metrics = [
      { k: '三庭比例', v: `${face.threeThirdsPct[0]} : ${face.threeThirdsPct[1]} : ${face.threeThirdsPct[2]}` },
      { k: '黃金長寬比 (φ 1.618)', v: `${face.aspectRatio}（契合 ${face.goldenRatioScore}%）` },
      { k: '左右對稱度', v: `${face.symmetryScore}%` },
      { k: '膚色 CIE L*a*b*', v: `L* ${color.lab.l} / a* ${color.lab.a} / b* ${color.lab.b}` },
    ];

    metrics.forEach((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = 76 + col * 384;
      const by = 368 + row * 102;
      ctx.fillStyle = '#FAF9F5';
      ctx.beginPath();
      ctx.roundRect(bx, by, 364, 84, 14);
      ctx.fill();
      ctx.strokeStyle = '#E3DFD5';
      ctx.stroke();

      ctx.fillStyle = '#7C818E';
      ctx.font = '600 16px "Noto Sans TC", sans-serif';
      ctx.fillText(m.k, bx + 18, by + 30);

      ctx.fillStyle = '#181A1F';
      ctx.font = '700 22px "JetBrains Mono", "Noto Sans TC", sans-serif';
      ctx.fillText(m.v, bx + 18, by + 64);
    });

    // 膚色樣本列
    ctx.fillStyle = color.hex;
    ctx.beginPath();
    ctx.roundRect(76, 594, 72, 72, 16);
    ctx.fill();
    ctx.strokeStyle = '#CFC9BC';
    ctx.stroke();

    ctx.fillStyle = '#181A1F';
    ctx.font = '700 22px "Noto Sans TC", sans-serif';
    ctx.fillText(`採樣膚色：${color.undertoneLabel}（${color.hex}）`, 168, 624);
    ctx.fillStyle = '#535865';
    ctx.font = '500 18px "Noto Sans TC", sans-serif';
    ctx.fillText(`ITA° 膚色分類角：${color.lab.ita}° · ${color.itaCategory}`, 168, 656);

    // 推薦色票
    ctx.fillStyle = '#181A1F';
    ctx.font = '700 22px "Noto Sans TC", sans-serif';
    ctx.fillText('個人推薦人因色票', 76, 720);

    color.recommendedPalette.forEach((swatch, i) => {
      const sx = 76 + i * 126;
      ctx.fillStyle = swatch.hex;
      ctx.beginPath();
      ctx.roundRect(sx, 742, 112, 86, 14);
      ctx.fill();
      ctx.strokeStyle = '#E3DFD5';
      ctx.stroke();

      ctx.fillStyle = '#181A1F';
      ctx.font = '700 15px "Noto Sans TC", sans-serif';
      ctx.fillText(swatch.name, sx, 852);
      ctx.fillStyle = '#7C818E';
      ctx.font = '500 13px "JetBrains Mono", sans-serif';
      ctx.fillText(swatch.hex, sx, 874);
    });

    // 建議摘要
    ctx.fillStyle = '#181A1F';
    ctx.font = '700 22px "Noto Sans TC", sans-serif';
    ctx.fillText('眼鏡與視覺構圖重點建議', 76, 932);
    ctx.fillStyle = '#535865';
    ctx.font = '500 17px "Noto Sans TC", sans-serif';
    ctx.fillText(`• ${face.eyewearTips[0]}`, 76, 968);
    ctx.fillText(`• ${face.framingTips[0]}`, 76, 1002);
    ctx.fillText(`• 建議現場照明色溫：${color.lightingKelvin}`, 76, 1036);

    ctx.fillStyle = '#7C818E';
    ctx.font = '500 14px "JetBrains Mono", sans-serif';
    ctx.fillText(`ColorFit1 Ergonomics Lab · ${new Date().toLocaleDateString('zh-TW')}`, 48, 1094);
  }, [open, color, face]);

  if (!open) return null;

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `ColorFit1-人因報告卡-${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <strong>匯出 ColorFit1 個人人因報告卡（PNG）</strong>
          <button
            type="button"
            className="btn"
            style={{ padding: '6px 8px' }}
            onClick={onClose}
            aria-label="關閉"
          >
            <X size={16} />
          </button>
        </div>
        <div className="modal-body" style={{ textAlign: 'center' }}>
          <canvas
            ref={canvasRef}
            style={{
              width: '100%',
              maxHeight: '62vh',
              objectFit: 'contain',
              borderRadius: 12,
              border: '1px solid #e3dfd5',
            }}
          />
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              關閉
            </button>
            <button type="button" className="btn btn-accent" onClick={handleDownload}>
              <Download size={16} />
              下載高畫質 PNG 卡片
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
