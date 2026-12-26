# LumaOS — AI Vision Studio

A privacy-first, 100% browser-based trial web app combining live camera capture with real on-device AI models and offline computer vision tools. No backend server, no API keys, and no video frames ever leave your device.

## Quick Start (Windows — Zero Dependencies)

Double-click **`Launch-App.bat`** inside this folder, or run in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\Start-LumaOS.ps1
```

This starts a tiny local HTTP server at `http://localhost:8765/` and opens LumaOS in your default browser. Serving over `localhost` ensures camera permissions (`getUserMedia`) work cleanly in Chrome, Edge, and Firefox.

> You can also open `index.html` directly, though some browsers restrict camera access on `file://` URLs.

## Features

- **Object Detection (`1`)** — Real-time bounding boxes via **COCO-SSD** (TensorFlow.js), confidence threshold slider, label filter, and live detection log.
- **Image Classification (`2`)** — Top-5 scene/object predictions via **MobileNet**.
- **Face Detection (`3`)** — Real-time face tracking + 6 facial landmarks via **BlazeFace**, with optional **Privacy Blur**, **Pixelate Mosaic**, or **Neon Visor Mask**.
- **Offline CV Lab (`4`)** — Works with **no internet connection**: Edge Detection (Sobel), Motion Heatmap & alert meter, Thermal Vision, Night Vision, Pixel Art, and colored **ASCII Art** camera view.
- **Smart Scene Summary** — Combines AI detections with lighting, warmth, sharpness, and dominant color names into a readable sentence.
- **Dominant Color Palette** — Live 5-swatch extractor (click any swatch to copy its hex code).
- **Try Without a Webcam** — Use **Upload / Drop Image** or the built-in animated **Try Demo Feed**.
- **Snapshots** — Capture annotated PNGs with shutter flash, preview in modal, copy to clipboard, or download.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `1` – `4` | Switch AI mode |
| `Space` | Capture snapshot |
| `F` | Freeze / resume frame |
| `M` | Toggle mirror mode |
| `Esc` | Close snapshot preview |

## Privacy & Architecture

- **Neural network models** (`@tensorflow/tfjs`, `coco-ssd`, `mobilenet`, `blazeface`) load lazily from jsDelivr CDN on first use of each mode. All inference runs locally via WebGL/CPU.
- **CV Lab filters, lighting metrics, color palette, and motion detection** run entirely offline using pure Canvas/JS in `cv-engine.js`.
- **Files**: `index.html`, `styles.css`, `cv-engine.js`, `app.js`, `Start-LumaOS.ps1`, `Launch-App.bat`.
