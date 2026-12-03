# ColorFit1 — 色彩與臉型比例人因工程互動系統

**ColorFit1** 是一套專為展覽與簡報現場互動打造的「色彩人因 × 臉部人體計測（Anthropometry）」雙平台系統，包含：

- **`web/`**：基於 React + TypeScript + Vite + MediaPipe Face Landmarker 的**瀏覽器即時互動展示網頁**（可部署至 GitHub Pages，觀眾免安裝、手機掃碼即可體驗）。
- **`app/`**：基於 React Native + Expo (TypeScript) 的**跨平台原生手機 App**，支援手機相機即時取景、相簿上傳分析與互動量測調校。
- **`shared/`**：跨平台共用的人因工程核心演算法模組（`ergonomics.ts`）。

---

## 核心人因工程與科學指標

1. **即時臉部 478 點 3D 網格偵測與人體計測（Web 端支援即時鏡頭與照片上傳）**
   - **三庭比例（Three Facial Thirds）**：量測上庭、中庭、下庭百分比並與古典理想比例 `1 : 1 : 1` 比對。
   - **五眼比例（Five-Eye Horizontal Rule）**：以平均單眼寬度為基準，量測雙側太陽穴留白與眼距和諧度。
   - **黃金比例（Golden Ratio, φ ≈ 1.618）與 fWHR**：計算臉部長寬比、臉部寬高比（Facial Width-to-Height Ratio）與左右對稱度。
   - **六大臉型分類與配飾人因建議**：分類鵝蛋臉、圓形臉、方形臉、心形臉、長形臉、菱形臉，提供眼鏡框型幾何互補與領口構圖建議。

2. **CIE L\*a\*b\* 色彩空間與個人膚色人因分析**
   - 透過臉部特徵點自動避開背景、眉毛與雙唇，於額頭與雙頰多邊形區域進行去極值中位數膚色採樣。
   - 依 D65 標準光源將 sRGB 轉換至 **CIE L\*a\*b\***（明度 $L^*$、紅綠軸 $a^*$、黃藍軸 $b^*$、彩度 $C^*$、色相角 $h^\circ$）。
   - 計算 **ITA°（Individual Typology Angle）** 個人膚色分類角、冷暖底調（Warm / Cool / Neutral）與**四季個人色彩（春／夏／秋／冬）**。
   - 提供個人推薦色票、建議避開色票、最適色溫（Kelvin）與視覺舒適度建議。

3. **展覽與簡報互動功能**
   - **HUD 即時標線圖層切換**：可自由開關「三庭五眼標線」、「黃金比例外框」、「膚色採樣區」與「特徵點網格」。
   - **觀眾掃碼體驗 QR Code**：內建現場投螢幕 QR Code 視窗，方便觀眾直接用手機掃描開啟。
   - **一鍵匯出分析報告卡（PNG）**：將現場量測數據與個人色票輸出成高畫質分享卡片。
   - **互動示範模式**：即使現場無攝影機，亦可切換四組標準人因範例或即時微調參數與觀眾解說原理。

---

## 專案目錄結構

```text
ColorFit1/
├── shared/
│   └── ergonomics.ts          # 共用色彩與臉型人因工程演算法
├── web/                       # 互動展示網頁 (Vite + React + MediaPipe)
├── app/                       # 原生手機 App (React Native + Expo)
└── .github/workflows/
    └── deploy-pages.yml       # 自動部署 web/ 至 GitHub Pages
```

---

## 快速啟動指南

### 1. 啟動互動網頁（`web/`）

```bash
cd web
npm install
npm run dev
```

建置正式版：

```bash
npm run build
```

### 2. 啟動原生手機 App（`app/`）

```bash
cd app
npm install
npx expo start
```

使用手機安裝 **Expo Go**（iOS App Store / Google Play）掃描終端機顯示的 QR Code 即可在實機上執行。

---

## 隱私與資安說明

所有臉部特徵點偵測與膚色採樣計算皆**完全在裝置本機端（瀏覽器 WebAssembly / 手機端）進行**，不會將觀眾照片或影像上傳至任何遠端伺服器。
