import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, Download, X, Sparkles, MonitorSmartphone } from 'lucide-react';

interface HeaderBarProps {
  onOpenReport: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({ onOpenReport }) => {
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [customUrl, setCustomUrl] = useState(() => window.location.href);

  useEffect(() => {
    if (!qrOpen) return;
    QRCode.toDataURL(customUrl || window.location.href, {
      width: 260,
      margin: 2,
      color: { dark: '#181A1F', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [qrOpen, customUrl]);

  return (
    <>
      <header className="top-header">
        <div className="top-header-inner">
          <div className="brand-group">
            <div className="brand-mark">CF1</div>
            <div>
              <h1 className="brand-title">
                ColorFit1
                <span className="brand-badge">人因工程互動展演</span>
              </h1>
              <p className="brand-sub">
                色彩空間（CIE L*a*b*）× 臉部人體計測（三庭五眼・黃金比例 φ）
              </p>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setCustomUrl(window.location.href);
                setQrOpen(true);
              }}
            >
              <QrCode size={16} />
              觀眾掃碼體驗
            </button>
            <button type="button" className="btn btn-primary" onClick={onOpenReport}>
              <Download size={16} />
              匯出分析報告卡
            </button>
          </div>
        </div>
      </header>

      {qrOpen && (
        <div className="modal-backdrop" onClick={() => setQrOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MonitorSmartphone size={18} color="#0D9488" />
                現場觀眾手機掃碼互動
              </strong>
              <button
                type="button"
                className="btn"
                style={{ padding: '6px 8px' }}
                onClick={() => setQrOpen(false)}
                aria-label="關閉視窗"
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: 'center' }}>
              <p style={{ margin: '0 0 14px', fontSize: 13.5, color: '#535865', lineHeight: 1.6 }}>
                簡報投影時可展示此 QR Code，讓現場觀眾以手機開啟 ColorFit1 即時量測自己的臉型比例與個人色彩。
              </p>
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="ColorFit1 QR Code"
                  style={{
                    width: 230,
                    height: 230,
                    borderRadius: 14,
                    border: '1px solid #e3dfd5',
                    padding: 8,
                    background: '#fff',
                  }}
                />
              )}
              <div style={{ marginTop: 14, textAlign: 'left' }}>
                <label
                  htmlFor="qr-url-input"
                  style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#535865', marginBottom: 6 }}
                >
                  QR Code 目標網址（部署至 GitHub Pages 後會自動帶入公開網址）
                </label>
                <input
                  id="qr-url-input"
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  className="mono"
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: 10,
                    border: '1px solid #cfc9bc',
                    fontSize: 12,
                  }}
                />
              </div>
              <div
                style={{
                  marginTop: 12,
                  fontSize: 12,
                  color: '#0f766e',
                  background: '#e6f6f4',
                  padding: '8px 12px',
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Sparkles size={14} />
                所有影像分析皆於本機瀏覽器運算，不回傳雲端伺服器
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
