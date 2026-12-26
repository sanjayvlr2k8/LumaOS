/* LumaOS — AI Vision Studio Controller */
(function () {
  'use strict';

  const CDN = {
    tfjs: 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
    cocoSsd: 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js',
    mobilenet: 'https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js',
    blazeface: 'https://cdn.jsdelivr.net/npm/@tensorflow-models/blazeface@0.1.0/dist/blazeface.min.js',
  };

  const MODE_META = {
    objects: {
      chip: 'OBJECT DETECTION',
      title: 'Object Detections',
      modelName: 'COCO-SSD Object Detector',
      key: 'cocoSsd',
    },
    classify: {
      chip: 'IMAGE CLASSIFICATION',
      title: 'Top-5 Classifications',
      modelName: 'MobileNet Classifier',
      key: 'mobilenet',
    },
    faces: {
      chip: 'FACE DETECTION',
      title: 'Detected Faces',
      modelName: 'BlazeFace Detector',
      key: 'blazeface',
    },
    cv: {
      chip: 'OFFLINE CV LAB',
      title: 'Computer Vision Filters',
      modelName: 'Built-in CV Engine (Offline)',
      key: null,
    },
  };

  const BOX_COLORS = [
    '#38bdf8', '#34d399', '#fbbf24', '#a78bfa', '#fb7185', '#22d3ee', '#fb923c', '#4ade80',
  ];

  // ---------- DOM References ----------
  const el = {
    viewport: document.getElementById('viewport'),
    video: document.getElementById('video'),
    uploadedImage: document.getElementById('uploadedImage'),
    demoCanvas: document.getElementById('demoCanvas'),
    overlayCanvas: document.getElementById('overlayCanvas'),
    asciiCanvas: document.getElementById('asciiCanvas'),
    shutterFlash: document.getElementById('shutterFlash'),
    hudTop: document.getElementById('hudTop'),
    hudBottom: document.getElementById('hudBottom'),
    hudModeChip: document.getElementById('hudModeChip'),
    hudFreezeChip: document.getElementById('hudFreezeChip'),
    hudMotionChip: document.getElementById('hudMotionChip'),
    hudTicker: document.getElementById('hudTicker'),
    idleOverlay: document.getElementById('idleOverlay'),
    idleError: document.getElementById('idleError'),
    dropOverlay: document.getElementById('dropOverlay'),

    sourceBadge: document.getElementById('sourceBadge'),
    sourceBadgeText: document.getElementById('sourceBadgeText'),
    fpsValue: document.getElementById('fpsValue'),
    latencyValue: document.getElementById('latencyValue'),

    startCamBtn: document.getElementById('startCamBtn'),
    startUploadBtn: document.getElementById('startUploadBtn'),
    startDemoBtn: document.getElementById('startDemoBtn'),
    uploadTopBtn: document.getElementById('uploadTopBtn'),
    imageInput: document.getElementById('imageInput'),

    captureBtn: document.getElementById('captureBtn'),
    freezeBtn: document.getElementById('freezeBtn'),
    mirrorBtn: document.getElementById('mirrorBtn'),
    switchCamBtn: document.getElementById('switchCamBtn'),
    stopBtn: document.getElementById('stopBtn'),

    modeTabs: Array.from(document.querySelectorAll('.mode-tab')),
    panels: {
      objects: document.getElementById('panel-objects'),
      classify: document.getElementById('panel-classify'),
      faces: document.getElementById('panel-faces'),
      cv: document.getElementById('panel-cv'),
    },

    backendBadge: document.getElementById('backendBadge'),
    modelDot: document.getElementById('modelDot'),
    modelName: document.getElementById('modelName'),
    modelDetail: document.getElementById('modelDetail'),
    modelProgress: document.getElementById('modelProgress'),
    retryModelBtn: document.getElementById('retryModelBtn'),

    sceneSummary: document.getElementById('sceneSummary'),
    copySummaryBtn: document.getElementById('copySummaryBtn'),
    resultsTitle: document.getElementById('resultsTitle'),
    resultsMeta: document.getElementById('resultsMeta'),

    confSlider: document.getElementById('confSlider'),
    confValue: document.getElementById('confValue'),
    objectFilter: document.getElementById('objectFilter'),
    objectsList: document.getElementById('objectsList'),
    classifyList: document.getElementById('classifyList'),
    showLandmarks: document.getElementById('showLandmarks'),
    blurFaces: document.getElementById('blurFaces'),
    privacyStyle: document.getElementById('privacyStyle'),
    facesList: document.getElementById('facesList'),

    cvFilterChips: Array.from(document.querySelectorAll('#cvFilterChips .chip')),
    motionSlider: document.getElementById('motionSlider'),
    motionSensValue: document.getElementById('motionSensValue'),
    motionPct: document.getElementById('motionPct'),
    motionBar: document.getElementById('motionBar'),
    statBright: document.getElementById('statBright'),
    statContrast: document.getElementById('statContrast'),
    statSharp: document.getElementById('statSharp'),
    statWarmth: document.getElementById('statWarmth'),

    paletteSwatches: document.getElementById('paletteSwatches'),
    eventLog: document.getElementById('eventLog'),
    clearLogBtn: document.getElementById('clearLogBtn'),

    snapStrip: document.getElementById('snapStrip'),
    snapCount: document.getElementById('snapCount'),
    clearSnapsBtn: document.getElementById('clearSnapsBtn'),

    snapModal: document.getElementById('snapModal'),
    modalBackdrop: document.getElementById('modalBackdrop'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    snapModalTitle: document.getElementById('snapModalTitle'),
    snapModalMeta: document.getElementById('snapModalMeta'),
    snapModalImg: document.getElementById('snapModalImg'),
    snapModalSummary: document.getElementById('snapModalSummary'),
    downloadSnapLink: document.getElementById('downloadSnapLink'),
    copySnapBtn: document.getElementById('copySnapBtn'),
    deleteSnapBtn: document.getElementById('deleteSnapBtn'),

    toast: document.getElementById('toast'),
  };

  // ---------- Offscreen Work Canvases ----------
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 160;
  sampleCanvas.height = 90;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const filterCanvas = document.createElement('canvas');
  filterCanvas.width = 320;
  filterCanvas.height = 180;
  const filterCtx = filterCanvas.getContext('2d', { willReadFrequently: true });

  const freezeCanvas = document.createElement('canvas');
  const freezeCtx = freezeCanvas.getContext('2d');

  // ---------- Application State ----------
  const state = {
    source: 'idle', // 'idle' | 'camera' | 'image' | 'demo'
    mode: 'objects', // 'objects' | 'classify' | 'faces' | 'cv'
    facingMode: 'user',
    mirrored: true,
    frozen: false,
    stream: null,
    rafId: null,
    demoStartTime: 0,
    uploadedUrl: null,

    // Controls
    confidence: 0.5,
    objectFilter: '',
    showLandmarks: true,
    blurFaces: false,
    privacyStyle: 'blur',
    cvFilter: 'none',
    motionSensitivity: 65,

    // AI models
    loadedScripts: new Set(),
    models: {
      cocoSsd: null,
      mobilenet: null,
      blazeface: null,
    },
    modelErrors: {},
    modelLoading: null,
    isInferring: false,
    lastInferenceAt: 0,
    lastAnalysisAt: 0,

    // Latest results
    objects: [],
    classes: [],
    faces: [],
    analysis: null,
    motionPct: 0,
    prevMotionData: null,
    lastLatencyMs: 0,
    summaryText: '',

    // Logging debounce
    seenObjects: new Set(),
    lastFaceCount: 0,
    lastMotionLogAt: 0,

    // FPS tracking
    fpsFrames: 0,
    fpsLastAt: performance.now(),

    // Snapshots
    snapshots: [],
    activeSnapId: null,
    toastTimer: null,
  };

  // ---------- Utilities ----------
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2200);
  }

  function addLog(message) {
    const empty = el.eventLog.querySelector('.log-empty');
    if (empty) empty.remove();
    const now = new Date();
    const time = now.toTimeString().slice(0, 8);
    const li = document.createElement('li');
    li.innerHTML = `<span class="log-time">${time}</span><span class="log-msg"></span>`;
    li.querySelector('.log-msg').textContent = message;
    el.eventLog.prepend(li);
    while (el.eventLog.children.length > 25) {
      el.eventLog.removeChild(el.eventLog.lastChild);
    }
  }

  function colorForLabel(label) {
    let hash = 0;
    for (let i = 0; i < label.length; i++) {
      hash = (hash * 31 + label.charCodeAt(i)) | 0;
    }
    return BOX_COLORS[Math.abs(hash) % BOX_COLORS.length];
  }

  function getSourceDimensions() {
    if (state.frozen && freezeCanvas.width > 0) {
      return { w: freezeCanvas.width, h: freezeCanvas.height, el: freezeCanvas };
    }
    if (state.source === 'camera' && el.video.videoWidth > 0) {
      return { w: el.video.videoWidth, h: el.video.videoHeight, el: el.video };
    }
    if (state.source === 'image' && el.uploadedImage.naturalWidth > 0) {
      return { w: el.uploadedImage.naturalWidth, h: el.uploadedImage.naturalHeight, el: el.uploadedImage };
    }
    if (state.source === 'demo' && el.demoCanvas.width > 0) {
      return { w: el.demoCanvas.width, h: el.demoCanvas.height, el: el.demoCanvas };
    }
    return null;
  }

  function getMediaDrawRect(srcW, srcH, viewW, viewH) {
    const srcRatio = srcW / srcH;
    const viewRatio = viewW / viewH;
    let w, h, x, y;
    if (srcRatio > viewRatio) {
      w = viewW;
      h = viewW / srcRatio;
      x = 0;
      y = (viewH - h) / 2;
    } else {
      h = viewH;
      w = viewH * srcRatio;
      x = (viewW - w) / 2;
      y = 0;
    }
    return { x, y, w, h, scaleX: w / srcW, scaleY: h / srcH };
  }

  function isMirroredActive() {
    return state.source === 'camera' && state.mirrored;
  }

  function syncCanvasSize(canvas) {
    const rect = el.viewport.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    return { width: targetW, height: targetH, dpr };
  }

  // ---------- Dynamic Script & Model Loader ----------
  function loadScript(url) {
    if (state.loadedScripts.has(url)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.crossOrigin = 'anonymous';
      const timeout = setTimeout(() => {
        script.remove();
        reject(new Error('Script load timed out (check internet connection).'));
      }, 18000);
      script.onload = () => {
        clearTimeout(timeout);
        state.loadedScripts.add(url);
        resolve();
      };
      script.onerror = () => {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('Failed to reach model CDN. Offline CV Lab still works!'));
      };
      document.head.appendChild(script);
    });
  }

  function setModelStatus(kind, detail, showRetry = false) {
    const meta = MODE_META[state.mode];
    el.modelName.textContent = meta.modelName;
    el.modelDetail.textContent = detail;
    el.modelDot.className = `status-dot dot-${kind}`;
    el.modelProgress.hidden = kind !== 'loading';
    el.retryModelBtn.hidden = !showRetry;
  }

  async function ensureModelForMode(mode) {
    const meta = MODE_META[mode];
    if (!meta.key) {
      el.backendBadge.textContent = 'OFFLINE OK';
      setModelStatus('ready', 'Running built-in browser CV engine — no network needed.');
      return true;
    }

    if (state.models[meta.key]) {
      const backend = window.tf ? window.tf.getBackend().toUpperCase() : 'READY';
      el.backendBadge.textContent = backend;
      setModelStatus('ready', 'Model loaded and running locally on your device.');
      return true;
    }

    if (state.source === 'idle') {
      el.backendBadge.textContent = 'STANDBY';
      setModelStatus('idle', 'Start camera, upload photo, or try demo feed to load.');
      return false;
    }

    if (state.modelLoading === meta.key) {
      setModelStatus('loading', 'Downloading neural network weights…');
      return false;
    }

    state.modelLoading = meta.key;
    delete state.modelErrors[meta.key];
    el.backendBadge.textContent = 'LOADING';
    setModelStatus('loading', 'Loading TensorFlow.js & model weights (first run only)…');

    try {
      await loadScript(CDN.tfjs);
      if (window.tf && window.tf.ready) {
        await window.tf.ready();
      }
      await loadScript(CDN[meta.key]);

      let loaded;
      if (meta.key === 'cocoSsd') {
        loaded = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
      } else if (meta.key === 'mobilenet') {
        loaded = await window.mobilenet.load({ version: 2, alpha: 1.0 });
      } else if (meta.key === 'blazeface') {
        loaded = await window.blazeface.load();
      }

      state.models[meta.key] = loaded;
      const backend = window.tf ? window.tf.getBackend().toUpperCase() : 'READY';
      state.modelLoading = null;

      if (MODE_META[state.mode].key === meta.key) {
        el.backendBadge.textContent = backend;
        setModelStatus('ready', 'Ready — running locally on your device.');
      }
      addLog(`Loaded ${meta.modelName} (${backend})`);

      // If analyzing a static photo, run immediately
      if (state.source === 'image' || state.frozen) {
        runInference(true);
      }
      return true;
    } catch (err) {
      state.modelLoading = null;
      state.modelErrors[meta.key] = err.message || 'Unable to load AI model.';
      if (MODE_META[state.mode].key === meta.key) {
        el.backendBadge.textContent = 'OFFLINE';
        setModelStatus('error', state.modelErrors[meta.key], true);
      }
      addLog(`Model load failed: ${meta.modelName}`);
      return false;
    }
  }

  // ---------- Source Management ----------
  function updateSourceUI() {
    const active = state.source !== 'idle';
    el.idleOverlay.hidden = active;
    el.hudTop.hidden = !active;
    el.hudBottom.hidden = !active;
    el.captureBtn.disabled = !active;
    el.stopBtn.disabled = !active;
    el.freezeBtn.disabled = state.source === 'idle' || state.source === 'image';
    el.switchCamBtn.disabled = state.source !== 'camera';

    el.video.classList.toggle('is-visible', state.source === 'camera');
    el.video.classList.toggle('is-mirrored', isMirroredActive());
    el.uploadedImage.classList.toggle('is-visible', state.source === 'image');
    el.demoCanvas.classList.toggle('is-visible', state.source === 'demo');
    el.mirrorBtn.classList.toggle('is-toggled', state.mirrored);
    el.hudFreezeChip.hidden = !state.frozen;
    el.freezeBtn.textContent = state.frozen ? 'Resume' : 'Freeze';
    el.freezeBtn.classList.toggle('is-toggled', state.frozen);

    el.sourceBadge.className = 'pill';
    if (state.source === 'camera') {
      el.sourceBadge.classList.add('pill-live');
      el.sourceBadgeText.textContent = 'Live Camera';
    } else if (state.source === 'image') {
      el.sourceBadge.classList.add('pill-image');
      el.sourceBadgeText.textContent = 'Image Mode';
    } else if (state.source === 'demo') {
      el.sourceBadge.classList.add('pill-demo');
      el.sourceBadgeText.textContent = 'Demo Feed';
    } else {
      el.sourceBadge.classList.add('pill-idle');
      el.sourceBadgeText.textContent = 'Camera Off';
    }

    el.hudModeChip.textContent = MODE_META[state.mode].chip;
    if (!active) {
      el.asciiCanvas.hidden = true;
      el.fpsValue.textContent = '--';
      el.latencyValue.textContent = '--';
      const ctx = el.overlayCanvas.getContext('2d');
      ctx.clearRect(0, 0, el.overlayCanvas.width, el.overlayCanvas.height);
    }
  }

  function stopStream() {
    if (state.stream) {
      state.stream.getTracks().forEach((t) => t.stop());
      state.stream = null;
    }
    el.video.srcObject = null;
  }

  function stopLoop() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function stopAll() {
    stopLoop();
    stopStream();
    if (state.uploadedUrl) {
      URL.revokeObjectURL(state.uploadedUrl);
      state.uploadedUrl = null;
    }
    state.source = 'idle';
    state.frozen = false;
    state.objects = [];
    state.classes = [];
    state.faces = [];
    state.prevMotionData = null;
    state.motionPct = 0;
    state.seenObjects.clear();
    state.lastFaceCount = 0;
    el.hudMotionChip.hidden = true;
    el.idleError.hidden = true;
    updateSourceUI();
    renderInspectorLists();
    setModelStatus(
      MODE_META[state.mode].key ? 'idle' : 'ready',
      MODE_META[state.mode].key
        ? 'Start camera, upload photo, or try demo feed to load.'
        : 'Running built-in browser CV engine — no network needed.'
    );
  }

  async function startCamera(facing = state.facingMode) {
    el.idleError.hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      el.idleError.textContent =
        'Camera API is unavailable here. Open via http://localhost (run Launch-App.bat) or use Upload Image / Try Demo Feed.';
      el.idleError.hidden = false;
      return;
    }

    stopAll();
    state.facingMode = facing;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      state.stream = stream;
      el.video.srcObject = stream;
      await el.video.play();
      state.source = 'camera';
      state.mirrored = facing === 'user';
      updateSourceUI();
      addLog(`Camera started (${facing === 'user' ? 'front' : 'rear'})`);
      ensureModelForMode(state.mode);
      startLoop();
    } catch (err) {
      const msg =
        err.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access in your browser bar, or try Upload Image / Demo Feed.'
          : err.name === 'NotFoundError'
          ? 'No camera found on this device. Use Upload Image or Try Demo Feed instead.'
          : `Could not start camera: ${err.message}`;
      el.idleError.textContent = msg;
      el.idleError.hidden = false;
      addLog('Camera error: ' + err.name);
    }
  }

  function startDemoFeed() {
    stopAll();
    el.demoCanvas.width = 960;
    el.demoCanvas.height = 540;
    state.source = 'demo';
    state.demoStartTime = performance.now();
    window.LensCV.drawDemoScene(el.demoCanvas, 0);
    updateSourceUI();
    addLog('Started synthetic demo feed');
    ensureModelForMode(state.mode);
    startLoop();
  }

  function loadUploadedFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      showToast('Please choose a valid image file.');
      return;
    }
    stopAll();
    const url = URL.createObjectURL(file);
    state.uploadedUrl = url;
    el.uploadedImage.onload = () => {
      state.source = 'image';
      state.prevMotionData = null;
      updateSourceUI();
      addLog(`Loaded image: ${file.name}`);
      runImageAnalysis();
      renderOverlayFrame();
      ensureModelForMode(state.mode).then((ok) => {
        if (ok) runInference(true);
      });
    };
    el.uploadedImage.onerror = () => {
      showToast('Failed to decode that image.');
      stopAll();
    };
    el.uploadedImage.src = url;
  }

  function toggleFreeze() {
    if (state.source === 'idle' || state.source === 'image') return;
    if (!state.frozen) {
      const src = getSourceDimensions();
      if (!src) return;
      freezeCanvas.width = src.w;
      freezeCanvas.height = src.h;
      freezeCtx.drawImage(src.el, 0, 0, src.w, src.h);
      state.frozen = true;
      addLog('Frame frozen for inspection');
    } else {
      state.frozen = false;
      addLog('Live feed resumed');
    }
    updateSourceUI();
    renderOverlayFrame();
  }

  // ---------- Analysis & Inference ----------
  function runImageAnalysis() {
    const src = getSourceDimensions();
    if (!src) return;
    sampleCtx.drawImage(src.el, 0, 0, sampleCanvas.width, sampleCanvas.height);
    const sample = sampleCtx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height);
    state.analysis = window.LensCV.analyzeFrame(sample);

    // Motion check (skip for static uploaded images)
    if (state.source !== 'image' && !state.frozen) {
      const { motionPct, nextPrev } = window.LensCV.computeMotionOnly(
        sample,
        state.prevMotionData,
        state.motionSensitivity
      );
      if (state.mode !== 'cv' || state.cvFilter !== 'motion') {
        state.prevMotionData = nextPrev;
        state.motionPct = motionPct;
      }
      const alert = state.motionPct > 18;
      el.hudMotionChip.hidden = !(alert && state.mode === 'cv');
      if (alert && state.mode === 'cv' && performance.now() - state.lastMotionLogAt > 5000) {
        state.lastMotionLogAt = performance.now();
        addLog(`Motion spike detected (${Math.round(state.motionPct)}%)`);
      }
    } else {
      state.motionPct = 0;
      el.hudMotionChip.hidden = true;
    }

    updateStatsAndPalette();
    updateSummary();
  }

  async function runInference(force = false) {
    if (state.isInferring) return;
    const meta = MODE_META[state.mode];
    if (!meta.key || !state.models[meta.key]) return;
    const src = getSourceDimensions();
    if (!src) return;

    const now = performance.now();
    const minInterval = state.mode === 'classify' ? 280 : 120;
    if (!force && now - state.lastInferenceAt < minInterval) return;

    state.isInferring = true;
    state.lastInferenceAt = now;
    const start = performance.now();

    try {
      const model = state.models[meta.key];
      if (state.mode === 'objects') {
        const preds = await model.detect(src.el, 15, 0.15);
        state.objects = preds;
        // Log newly seen objects above threshold
        const visible = getFilteredObjects();
        const currentSet = new Set(visible.map((o) => o.class));
        currentSet.forEach((cls) => {
          if (!state.seenObjects.has(cls)) {
            addLog(`Spotted: ${cls}`);
          }
        });
        state.seenObjects = currentSet;
      } else if (state.mode === 'classify') {
        const preds = await model.classify(src.el, 5);
        state.classes = preds;
      } else if (state.mode === 'faces') {
        const preds = await model.estimateFaces(src.el, false);
        state.faces = preds || [];
        if (state.faces.length !== state.lastFaceCount) {
          if (state.faces.length > 0) {
            addLog(`Face count: ${state.faces.length}`);
          }
          state.lastFaceCount = state.faces.length;
        }
      }

      state.lastLatencyMs = Math.round(performance.now() - start);
      el.latencyValue.textContent = `${state.lastLatencyMs}ms`;
      renderInspectorLists();
      updateSummary();
      if (state.source === 'image' || state.frozen) {
        renderOverlayFrame();
      }
    } catch (err) {
      console.warn('Inference error:', err);
    } finally {
      state.isInferring = false;
    }
  }

  function getFilteredObjects() {
    const query = state.objectFilter.trim().toLowerCase();
    return state.objects.filter((o) => {
      if (o.score < state.confidence) return false;
      if (query && !o.class.toLowerCase().includes(query)) return false;
      return true;
    });
  }

  // ---------- Rendering Loop ----------
  function startLoop() {
    stopLoop();
    const tick = (now) => {
      if (state.source === 'idle' || state.source === 'image') {
        state.rafId = null;
        return;
      }

      if (state.source === 'demo' && !state.frozen) {
        window.LensCV.drawDemoScene(el.demoCanvas, (now - state.demoStartTime) / 1000);
      }

      // FPS counter
      state.fpsFrames++;
      if (now - state.fpsLastAt >= 650) {
        const fps = Math.round((state.fpsFrames * 1000) / (now - state.fpsLastAt));
        el.fpsValue.textContent = String(fps);
        state.fpsFrames = 0;
        state.fpsLastAt = now;
      }

      // Color / lighting / motion analysis (~5 Hz)
      if (now - state.lastAnalysisAt > 200) {
        state.lastAnalysisAt = now;
        runImageAnalysis();
      }

      // Render overlay / CV effects
      renderOverlayFrame();

      // Run AI model asynchronously
      if (!state.frozen) {
        runInference(false);
      }

      state.rafId = requestAnimationFrame(tick);
    };
    state.rafId = requestAnimationFrame(tick);
  }

  function renderOverlayFrame() {
    const src = getSourceDimensions();
    if (!src) return;

    const { width, height, dpr } = syncCanvasSize(el.overlayCanvas);
    const ctx = el.overlayCanvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    const rect = getMediaDrawRect(src.w, src.h, width, height);
    const mirrored = isMirroredActive();

    // Hide ASCII layer unless active
    const useAscii = state.mode === 'cv' && state.cvFilter === 'ascii';
    el.asciiCanvas.hidden = !useAscii;

    // If frozen, paint frozen frame underneath overlays
    if (state.frozen && !useAscii) {
      ctx.save();
      if (mirrored) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(freezeCanvas, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    }

    // Mode: Offline CV Lab filters
    if (state.mode === 'cv' && state.cvFilter !== 'none') {
      filterCtx.drawImage(src.el, 0, 0, filterCanvas.width, filterCanvas.height);
      const raw = filterCtx.getImageData(0, 0, filterCanvas.width, filterCanvas.height);

      if (useAscii) {
        syncCanvasSize(el.asciiCanvas);
        if (mirrored) {
          // Flip source rows lightly via offscreen canvas for mirrored ASCII
          filterCtx.save();
          filterCtx.clearRect(0, 0, filterCanvas.width, filterCanvas.height);
          filterCtx.translate(filterCanvas.width, 0);
          filterCtx.scale(-1, 1);
          filterCtx.drawImage(src.el, 0, 0, filterCanvas.width, filterCanvas.height);
          filterCtx.restore();
          const flipped = filterCtx.getImageData(0, 0, filterCanvas.width, filterCanvas.height);
          window.LensCV.renderAscii(flipped, el.asciiCanvas, rect);
        } else {
          window.LensCV.renderAscii(raw, el.asciiCanvas, rect);
        }
        return;
      }

      const result = window.LensCV.applyFilter(
        state.cvFilter,
        raw,
        state.prevMotionData,
        state.motionSensitivity
      );
      if (state.cvFilter === 'motion' && result.nextPrev) {
        state.prevMotionData = result.nextPrev;
        state.motionPct = result.motionPct;
        updateMotionMeter();
      }

      filterCtx.putImageData(result.imageData, 0, 0);
      ctx.save();
      if (mirrored) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(filterCanvas, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
      return;
    }

    // Mode: Object Detection boxes
    if (state.mode === 'objects') {
      const visible = getFilteredObjects();
      ctx.lineWidth = Math.max(2, 2.2 * dpr);
      ctx.font = `600 ${Math.round(12 * dpr)}px 'Segoe UI', system-ui, sans-serif`;

      visible.forEach((pred) => {
        const [bx, by, bw, bh] = pred.bbox;
        const w = bw * rect.scaleX;
        const h = bh * rect.scaleY;
        const x = mirrored ? rect.x + rect.w - (bx + bw) * rect.scaleX : rect.x + bx * rect.scaleX;
        const y = rect.y + by * rect.scaleY;
        const color = colorForLabel(pred.class);

        // Soft fill
        ctx.fillStyle = color + '1A';
        ctx.fillRect(x, y, w, h);

        // Crisp border
        ctx.strokeStyle = color;
        ctx.strokeRect(x, y, w, h);

        // Corner accent ticks
        const tick = Math.min(16 * dpr, w * 0.25, h * 0.25);
        ctx.lineWidth = Math.max(3, 3.5 * dpr);
        ctx.beginPath();
        ctx.moveTo(x, y + tick); ctx.lineTo(x, y); ctx.lineTo(x + tick, y);
        ctx.moveTo(x + w - tick, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + tick);
        ctx.moveTo(x, y + h - tick); ctx.lineTo(x, y + h); ctx.lineTo(x + tick, y + h);
        ctx.moveTo(x + w - tick, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - tick);
        ctx.stroke();
        ctx.lineWidth = Math.max(2, 2.2 * dpr);

        // Label tag
        const label = `${pred.class} ${Math.round(pred.score * 100)}%`;
        const padX = 7 * dpr;
        const textW = ctx.measureText(label).width;
        const tagH = 21 * dpr;
        const tagY = Math.max(rect.y, y - tagH - 2 * dpr);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x, tagY, textW + padX * 2, tagH, 5 * dpr);
        ctx.fill();
        ctx.fillStyle = '#061018';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + padX, tagY + tagH / 2 + 0.5 * dpr);
      });
    }

    // Mode: Faces + Landmarks + Privacy Blur
    if (state.mode === 'faces') {
      state.faces.forEach((face, idx) => {
        const tl = face.topLeft;
        const br = face.bottomRight;
        const rawX = tl[0];
        const rawY = tl[1];
        const rawW = br[0] - tl[0];
        const rawH = br[1] - tl[1];

        const w = rawW * rect.scaleX;
        const h = rawH * rect.scaleY;
        const x = mirrored ? rect.x + rect.w - (rawX + rawW) * rect.scaleX : rect.x + rawX * rect.scaleX;
        const y = rect.y + rawY * rect.scaleY;
        const prob = Array.isArray(face.probability) ? face.probability[0] : face.probability || 0;

        if (state.blurFaces) {
          drawPrivacyMask(ctx, src, rawX, rawY, rawW, rawH, x, y, w, h, mirrored, dpr);
        } else {
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = Math.max(2, 2.2 * dpr);
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 8 * dpr);
          ctx.stroke();

          if (state.showLandmarks && Array.isArray(face.landmarks)) {
            face.landmarks.forEach((pt, pIdx) => {
              const lx = mirrored ? rect.x + rect.w - pt[0] * rect.scaleX : rect.x + pt[0] * rect.scaleX;
              const ly = rect.y + pt[1] * rect.scaleY;
              ctx.fillStyle = pIdx < 2 ? '#38bdf8' : pIdx === 2 ? '#fbbf24' : '#fb7185';
              ctx.beginPath();
              ctx.arc(lx, ly, 3.6 * dpr, 0, Math.PI * 2);
              ctx.fill();
            });
          }
        }

        // Badge
        const label = `Face #${idx + 1} ${Math.round(prob * 100)}%`;
        ctx.font = `600 ${Math.round(11.5 * dpr)}px 'Segoe UI', system-ui, sans-serif`;
        const tw = ctx.measureText(label).width;
        const th = 20 * dpr;
        const ty = Math.max(rect.y, y - th - 4 * dpr);
        ctx.fillStyle = state.blurFaces ? '#a78bfa' : '#34d399';
        ctx.beginPath();
        ctx.roundRect(x, ty, tw + 12 * dpr, th, 5 * dpr);
        ctx.fill();
        ctx.fillStyle = '#061018';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + 6 * dpr, ty + th / 2);
      });
    }
  }

  function drawPrivacyMask(ctx, src, rawX, rawY, rawW, rawH, x, y, w, h, mirrored, dpr) {
    const padX = rawW * 0.14;
    const padY = rawH * 0.16;
    const sx = Math.max(0, rawX - padX);
    const sy = Math.max(0, rawY - padY);
    const sw = Math.min(src.w - sx, rawW + padX * 2);
    const sh = Math.min(src.h - sy, rawH + padY * 2);
    const dx = x - w * 0.14;
    const dy = y - h * 0.16;
    const dw = w * 1.28;
    const dh = h * 1.32;

    if (state.privacyStyle === 'blur') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 14 * dpr);
      ctx.clip();
      ctx.filter = `blur(${Math.round(18 * dpr)}px)`;
      if (mirrored) {
        ctx.translate(dx + dw, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(src.el, sx, sy, sw, sh, 0, dy, dw, dh);
      } else {
        ctx.drawImage(src.el, sx, sy, sw, sh, dx, dy, dw, dh);
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.7)';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 14 * dpr);
      ctx.stroke();
    } else if (state.privacyStyle === 'pixel') {
      const tiny = document.createElement('canvas');
      tiny.width = 10;
      tiny.height = 10;
      const tctx = tiny.getContext('2d');
      tctx.drawImage(src.el, sx, sy, sw, sh, 0, 0, 10, 10);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 10 * dpr);
      ctx.clip();
      if (mirrored) {
        ctx.translate(dx + dw, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(tiny, 0, dy, dw, dh);
      } else {
        ctx.drawImage(tiny, dx, dy, dw, dh);
      }
      ctx.restore();
    } else {
      // Neon visor mask across upper-mid face
      const visorY = y + h * 0.24;
      const visorH = h * 0.28;
      const grad = ctx.createLinearGradient(x, visorY, x + w, visorY);
      grad.addColorStop(0, '#0ea5e9');
      grad.addColorStop(0.5, '#a855f7');
      grad.addColorStop(1, '#34d399');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.04, visorY, w * 1.08, visorH, 10 * dpr);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.06, visorY + visorH * 0.3);
      ctx.lineTo(x + w * 0.94, visorY + visorH * 0.3);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Inspector UI Updates ----------
  function updateMotionMeter() {
    const pct = Math.round(state.motionPct);
    el.motionPct.textContent = `${pct}%`;
    el.motionBar.style.width = `${Math.min(100, pct)}%`;
  }

  function updateStatsAndPalette() {
    const a = state.analysis;
    if (!a) return;
    el.statBright.textContent = a.brightnessLabel;
    el.statContrast.textContent = a.contrastLabel;
    el.statSharp.textContent = a.sharpnessLabel;
    el.statWarmth.textContent = a.warmthLabel;
    updateMotionMeter();

    if (a.palette && a.palette.length > 0) {
      el.paletteSwatches.innerHTML = '';
      a.palette.forEach((p) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'swatch';
        btn.title = `${p.name} (${p.hex}) — click to copy`;
        btn.innerHTML = `<div class="swatch-color" style="background:${p.hex}"></div><span class="swatch-hex">${p.hex}</span>`;
        btn.addEventListener('click', () => {
          navigator.clipboard?.writeText(p.hex).catch(() => {});
          showToast(`Copied ${p.hex} (${p.name})`);
        });
        el.paletteSwatches.appendChild(btn);
      });
    }
  }

  function updateSummary() {
    const text = window.LensCV.buildSceneSummary({
      mode: state.mode,
      objects: getFilteredObjects(),
      classes: state.classes,
      faces: state.faces,
      analysis: state.analysis,
      motionPct: state.motionPct,
    });
    state.summaryText = text;
    el.sceneSummary.textContent = text;
    el.hudTicker.textContent = text;
  }

  function renderInspectorLists() {
    if (state.mode === 'objects') {
      const visible = getFilteredObjects().sort((a, b) => b.score - a.score);
      el.resultsMeta.textContent = `${visible.length} item${visible.length === 1 ? '' : 's'}`;
      if (visible.length === 0) {
        el.objectsList.innerHTML = `<div class="empty-hint">${
          state.source === 'idle'
            ? 'Detected objects and confidence scores will show here.'
            : 'No objects above current confidence threshold.'
        }</div>`;
        return;
      }
      el.objectsList.innerHTML = visible
        .map((o) => {
          const pct = Math.round(o.score * 100);
          const color = colorForLabel(o.class);
          return `<div class="result-item">
            <div class="result-item-head">
              <span class="result-label"><span class="color-dot" style="background:${color}"></span>${escapeHtml(o.class)}</span>
              <span class="result-score">${pct}%</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${color}"></div></div>
          </div>`;
        })
        .join('');
    } else if (state.mode === 'classify') {
      el.resultsMeta.textContent = `${state.classes.length} labels`;
      if (state.classes.length === 0) {
        el.classifyList.innerHTML = `<div class="empty-hint">Scene classifications will appear here.</div>`;
        return;
      }
      el.classifyList.innerHTML = state.classes
        .map((c) => {
          const pct = Math.max(1, Math.round(c.probability * 100));
          const label = c.className.split(',')[0];
          return `<div class="result-item">
            <div class="result-item-head">
              <span class="result-label">${escapeHtml(label)}</span>
              <span class="result-score">${pct}%</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          </div>`;
        })
        .join('');
    } else if (state.mode === 'faces') {
      el.resultsMeta.textContent = `${state.faces.length} face${state.faces.length === 1 ? '' : 's'}`;
      if (state.faces.length === 0) {
        el.facesList.innerHTML = `<div class="empty-hint">No faces detected in the current frame.</div>`;
        return;
      }
      el.facesList.innerHTML = state.faces
        .map((f, i) => {
          const prob = Array.isArray(f.probability) ? f.probability[0] : f.probability || 0;
          const pct = Math.round(prob * 100);
          return `<div class="result-item">
            <div class="result-item-head">
              <span class="result-label"><span class="color-dot" style="background:#34d399"></span>Face #${i + 1}${state.blurFaces ? ' (masked)' : ''}</span>
              <span class="result-score">${pct}%</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          </div>`;
        })
        .join('');
    } else {
      el.resultsMeta.textContent = state.cvFilter.toUpperCase();
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));
  }

  // ---------- Mode Switching ----------
  function setMode(mode) {
    if (!MODE_META[mode]) return;
    state.mode = mode;

    el.modeTabs.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    Object.entries(el.panels).forEach(([key, panel]) => {
      panel.hidden = key !== mode;
    });

    el.resultsTitle.textContent = MODE_META[mode].title;
    el.hudModeChip.textContent = MODE_META[mode].chip;
    el.asciiCanvas.hidden = !(mode === 'cv' && state.cvFilter === 'ascii' && state.source !== 'idle');
    el.hudMotionChip.hidden = true;

    renderInspectorLists();
    if (state.source !== 'idle') {
      ensureModelForMode(mode);
      updateSummary();
      renderOverlayFrame();
      if (state.source === 'image' || state.frozen) {
        runInference(true);
      }
    } else {
      setModelStatus(
        MODE_META[mode].key ? 'idle' : 'ready',
        MODE_META[mode].key
          ? 'Start camera, upload photo, or try demo feed to load.'
          : 'Running built-in browser CV engine — no network needed.'
      );
      el.backendBadge.textContent = MODE_META[mode].key ? 'STANDBY' : 'OFFLINE OK';
    }
  }

  // ---------- Snapshot Capture & Gallery ----------
  function captureSnapshot() {
    const src = getSourceDimensions();
    if (!src) return;

    // Flash animation
    el.shutterFlash.classList.add('is-flashing');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => el.shutterFlash.classList.remove('is-flashing'));
    });

    const out = document.createElement('canvas');
    out.width = src.w;
    out.height = src.h;
    const ctx = out.getContext('2d');
    const useAscii = state.mode === 'cv' && state.cvFilter === 'ascii';

    if (useAscii) {
      ctx.fillStyle = '#05090e';
      ctx.fillRect(0, 0, out.width, out.height);
      const ovRect = getMediaDrawRect(src.w, src.h, el.asciiCanvas.width, el.asciiCanvas.height);
      ctx.drawImage(el.asciiCanvas, ovRect.x, ovRect.y, ovRect.w, ovRect.h, 0, 0, out.width, out.height);
    } else {
      // Base image
      ctx.save();
      if (isMirroredActive()) {
        ctx.translate(out.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(src.el, 0, 0, out.width, out.height);
      ctx.restore();

      // Overlay annotations cropped accurately from overlayCanvas
      const ovRect = getMediaDrawRect(src.w, src.h, el.overlayCanvas.width, el.overlayCanvas.height);
      ctx.drawImage(
        el.overlayCanvas,
        ovRect.x, ovRect.y, ovRect.w, ovRect.h,
        0, 0, out.width, out.height
      );
    }

    const dataUrl = out.toDataURL('image/png');
    const snap = {
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      dataUrl,
      mode: state.mode,
      modeLabel: MODE_META[state.mode].chip,
      timestamp: new Date().toLocaleTimeString(),
      summary: state.summaryText || 'Snapshot captured from LumaOS.',
      dims: `${out.width}×${out.height}`,
    };
    state.snapshots.unshift(snap);
    renderGallery();
    addLog(`Captured ${state.mode} snapshot`);
    showToast('Snapshot saved to gallery!');
  }

  function renderGallery() {
    el.snapCount.textContent = String(state.snapshots.length);
    el.clearSnapsBtn.hidden = state.snapshots.length === 0;
    if (state.snapshots.length === 0) {
      el.snapStrip.innerHTML = `<p class="snap-empty">Captured snapshots with AI annotations will appear here.</p>`;
      return;
    }
    el.snapStrip.innerHTML = '';
    state.snapshots.forEach((snap) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'snap-thumb';
      btn.title = `${snap.modeLabel} — ${snap.timestamp}`;
      btn.innerHTML = `<img src="${snap.dataUrl}" alt="Snapshot"><span class="snap-thumb-tag">${snap.mode.toUpperCase()}</span>`;
      btn.addEventListener('click', () => openSnapModal(snap.id));
      el.snapStrip.appendChild(btn);
    });
  }

  function openSnapModal(id) {
    const snap = state.snapshots.find((s) => s.id === id);
    if (!snap) return;
    state.activeSnapId = id;
    el.snapModalTitle.textContent = `${snap.modeLabel} Snapshot`;
    el.snapModalMeta.textContent = `${snap.timestamp} • ${snap.dims}`;
    el.snapModalImg.src = snap.dataUrl;
    el.snapModalSummary.textContent = snap.summary;
    el.downloadSnapLink.href = snap.dataUrl;
    el.downloadSnapLink.download = `lumaos-${snap.mode}-${Date.now()}.png`;
    el.snapModal.hidden = false;
  }

  function closeSnapModal() {
    el.snapModal.hidden = true;
    state.activeSnapId = null;
  }

  async function copyActiveSnapshot() {
    const snap = state.snapshots.find((s) => s.id === state.activeSnapId);
    if (!snap) return;
    try {
      const res = await fetch(snap.dataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('Snapshot copied to clipboard!');
    } catch {
      showToast('Clipboard copy blocked — use Download PNG.');
    }
  }

  // ---------- Event Wiring ----------
  el.startCamBtn.addEventListener('click', () => startCamera(state.facingMode));
  el.startDemoBtn.addEventListener('click', startDemoFeed);
  el.startUploadBtn.addEventListener('click', () => el.imageInput.click());
  el.uploadTopBtn.addEventListener('click', () => el.imageInput.click());
  el.imageInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) loadUploadedFile(file);
    e.target.value = '';
  });

  el.captureBtn.addEventListener('click', captureSnapshot);
  el.freezeBtn.addEventListener('click', toggleFreeze);
  el.mirrorBtn.addEventListener('click', () => {
    state.mirrored = !state.mirrored;
    updateSourceUI();
    renderOverlayFrame();
  });
  el.switchCamBtn.addEventListener('click', () => {
    if (state.source !== 'camera') return;
    const next = state.facingMode === 'user' ? 'environment' : 'user';
    startCamera(next);
  });
  el.stopBtn.addEventListener('click', stopAll);

  el.modeTabs.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  el.retryModelBtn.addEventListener('click', () => ensureModelForMode(state.mode));

  el.confSlider.addEventListener('input', () => {
    const val = Number(el.confSlider.value);
    state.confidence = val / 100;
    el.confValue.textContent = `${val}%`;
    renderInspectorLists();
    updateSummary();
    if (state.source === 'image' || state.frozen) renderOverlayFrame();
  });

  el.objectFilter.addEventListener('input', () => {
    state.objectFilter = el.objectFilter.value;
    renderInspectorLists();
    if (state.source === 'image' || state.frozen) renderOverlayFrame();
  });

  el.showLandmarks.addEventListener('change', () => {
    state.showLandmarks = el.showLandmarks.checked;
    if (state.source === 'image' || state.frozen) renderOverlayFrame();
  });

  el.blurFaces.addEventListener('change', () => {
    state.blurFaces = el.blurFaces.checked;
    renderInspectorLists();
    if (state.source === 'image' || state.frozen) renderOverlayFrame();
  });

  el.privacyStyle.addEventListener('change', () => {
    state.privacyStyle = el.privacyStyle.value;
    if (state.source === 'image' || state.frozen) renderOverlayFrame();
  });

  el.cvFilterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.cvFilter = chip.dataset.filter;
      el.cvFilterChips.forEach((c) => c.classList.toggle('is-active', c === chip));
      if (state.source !== 'idle') renderOverlayFrame();
      renderInspectorLists();
    });
  });

  el.motionSlider.addEventListener('input', () => {
    state.motionSensitivity = Number(el.motionSlider.value);
    el.motionSensValue.textContent = `${state.motionSensitivity}%`;
  });

  el.copySummaryBtn.addEventListener('click', () => {
    if (!state.summaryText) return;
    navigator.clipboard?.writeText(state.summaryText).catch(() => {});
    showToast('Scene summary copied!');
  });

  el.clearLogBtn.addEventListener('click', () => {
    el.eventLog.innerHTML = `<li class="log-empty">No events recorded yet.</li>`;
  });

  el.clearSnapsBtn.addEventListener('click', () => {
    state.snapshots = [];
    renderGallery();
  });

  el.closeModalBtn.addEventListener('click', closeSnapModal);
  el.modalBackdrop.addEventListener('click', closeSnapModal);
  el.copySnapBtn.addEventListener('click', copyActiveSnapshot);
  el.deleteSnapBtn.addEventListener('click', () => {
    if (!state.activeSnapId) return;
    state.snapshots = state.snapshots.filter((s) => s.id !== state.activeSnapId);
    renderGallery();
    closeSnapModal();
  });

  // Drag & drop image anywhere onto viewport
  let dragDepth = 0;
  el.viewport.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    el.dropOverlay.hidden = false;
  });
  el.viewport.addEventListener('dragover', (e) => e.preventDefault());
  el.viewport.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) el.dropOverlay.hidden = true;
  });
  el.viewport.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    el.dropOverlay.hidden = true;
    const file = e.dataTransfer?.files?.[0];
    if (file) loadUploadedFile(file);
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && !el.snapModal.hidden) {
      closeSnapModal();
    } else if (e.key === '1') {
      setMode('objects');
    } else if (e.key === '2') {
      setMode('classify');
    } else if (e.key === '3') {
      setMode('faces');
    } else if (e.key === '4') {
      setMode('cv');
    } else if (e.code === 'Space' && state.source !== 'idle' && el.snapModal.hidden) {
      e.preventDefault();
      captureSnapshot();
    } else if ((e.key === 'f' || e.key === 'F') && !el.freezeBtn.disabled) {
      toggleFreeze();
    } else if (e.key === 'm' || e.key === 'M') {
      state.mirrored = !state.mirrored;
      updateSourceUI();
      renderOverlayFrame();
    }
  });

  window.addEventListener('resize', () => {
    if (state.source !== 'idle') renderOverlayFrame();
  });

  window.addEventListener('beforeunload', stopStream);

  // Initial state
  updateSourceUI();
})();
