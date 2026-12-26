/* LumaOS — Offline Computer Vision Engine & Demo Scene Generator */
(function (global) {
  'use strict';

  const ASCII_RAMP = ' .:-=+*#%@';

  const COLOR_NAMES = [
    { name: 'black', rgb: [18, 20, 24] },
    { name: 'charcoal', rgb: [56, 62, 74] },
    { name: 'slate gray', rgb: [112, 124, 140] },
    { name: 'silver', rgb: [185, 194, 204] },
    { name: 'white', rgb: [242, 244, 247] },
    { name: 'red', rgb: [215, 56, 64] },
    { name: 'coral', rgb: [238, 118, 102] },
    { name: 'orange', rgb: [235, 134, 48] },
    { name: 'amber', rgb: [240, 188, 56] },
    { name: 'yellow', rgb: [245, 224, 78] },
    { name: 'olive', rgb: [122, 134, 60] },
    { name: 'green', rgb: [52, 168, 98] },
    { name: 'teal', rgb: [38, 158, 156] },
    { name: 'cyan', rgb: [56, 189, 248] },
    { name: 'sky blue', rgb: [96, 165, 250] },
    { name: 'blue', rgb: [42, 92, 210] },
    { name: 'navy', rgb: [26, 44, 98] },
    { name: 'purple', rgb: [132, 78, 202] },
    { name: 'pink', rgb: [232, 114, 168] },
    { name: 'beige', rgb: [214, 190, 156] },
    { name: 'brown', rgb: [122, 78, 48] },
  ];

  function rgbToHex(r, g, b) {
    return (
      '#' +
      [r, g, b]
        .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()
    );
  }

  function nameColor(r, g, b) {
    let best = COLOR_NAMES[0];
    let bestDist = Infinity;
    for (let i = 0; i < COLOR_NAMES.length; i++) {
      const c = COLOR_NAMES[i].rgb;
      const dr = r - c[0];
      const dg = g - c[1];
      const db = b - c[2];
      const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
      if (d < bestDist) {
        bestDist = d;
        best = COLOR_NAMES[i];
      }
    }
    return best.name;
  }

  /**
   * Extract dominant colors (top 5) and frame quality stats from a small ImageData sample.
   */
  function analyzeFrame(imageData) {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const pixels = width * height;

    const buckets = new Map();
    let sumLuma = 0;
    let sumLumaSq = 0;
    let sumWarmth = 0;

    // 1. Luminance + color quantization (step by 2 for speed)
    const lumas = new Float32Array(pixels);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      lumas[p] = luma;
      sumLuma += luma;
      sumLumaSq += luma * luma;
      sumWarmth += r - b;

      if (p % 2 === 0) {
        const rq = (r >> 5) << 5;
        const gq = (g >> 5) << 5;
        const bq = (b >> 5) << 5;
        const key = (rq << 16) | (gq << 8) | bq;
        let entry = buckets.get(key);
        if (!entry) {
          entry = { count: 0, r: 0, g: 0, b: 0 };
          buckets.set(key, entry);
        }
        entry.count++;
        entry.r += r;
        entry.g += g;
        entry.b += b;
      }
    }

    const avgLuma = sumLuma / pixels;
    const variance = Math.max(0, sumLumaSq / pixels - avgLuma * avgLuma);
    const stdDev = Math.sqrt(variance);
    const warmth = sumWarmth / pixels;

    // 2. Simple Laplacian variance sharpness estimate
    let lapSum = 0;
    let lapSumSq = 0;
    let lapCount = 0;
    for (let y = 1; y < height - 1; y += 2) {
      const row = y * width;
      for (let x = 1; x < width - 1; x += 2) {
        const idx = row + x;
        const lap =
          lumas[idx - 1] +
          lumas[idx + 1] +
          lumas[idx - width] +
          lumas[idx + width] -
          4 * lumas[idx];
        lapSum += lap;
        lapSumSq += lap * lap;
        lapCount++;
      }
    }
    const lapMean = lapCount ? lapSum / lapCount : 0;
    const lapVar = lapCount ? Math.max(0, lapSumSq / lapCount - lapMean * lapMean) : 0;

    // 3. Pick 5 visually distinct dominant colors
    const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
    const palette = [];
    for (let i = 0; i < sorted.length && palette.length < 5; i++) {
      const e = sorted[i];
      const r = e.r / e.count;
      const g = e.g / e.count;
      const b = e.b / e.count;

      let tooClose = false;
      for (let j = 0; j < palette.length; j++) {
        const p = palette[j];
        const dist = Math.hypot(r - p.r, g - p.g, b - p.b);
        if (dist < 42) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose || sorted.length - i <= 5 - palette.length) {
        palette.push({
          r: Math.round(r),
          g: Math.round(g),
          b: Math.round(b),
          hex: rgbToHex(r, g, b),
          name: nameColor(r, g, b),
        });
      }
    }

    const brightnessLabel =
      avgLuma < 55 ? 'Dim' : avgLuma < 115 ? 'Low' : avgLuma < 185 ? 'Balanced' : 'Bright';
    const contrastLabel = stdDev < 28 ? 'Soft' : stdDev < 58 ? 'Normal' : 'High';
    const sharpnessLabel = lapVar < 90 ? 'Soft' : lapVar < 360 ? 'Clear' : 'Crisp';
    const warmthLabel = warmth > 18 ? 'Warm' : warmth < -18 ? 'Cool' : 'Neutral';

    return {
      palette,
      avgLuma,
      stdDev,
      lapVar,
      warmth,
      brightnessLabel,
      contrastLabel,
      sharpnessLabel,
      warmthLabel,
    };
  }

  /**
   * Apply real-time CV filter to ImageData and return processed ImageData + optional motion %.
   */
  function applyFilter(filter, imageData, prevFrameData, motionSensitivity) {
    const { data, width, height } = imageData;
    let motionPct = 0;

    if (filter === 'none' || filter === 'ascii') {
      return { imageData, motionPct: 0, nextPrev: null };
    }

    const out = new ImageData(width, height);
    const dst = out.data;

    if (filter === 'edges') {
      const gray = new Float32Array(width * height);
      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const i = y * width + x;
          const gx =
            -gray[i - width - 1] + gray[i - width + 1] -
            2 * gray[i - 1] + 2 * gray[i + 1] -
            gray[i + width - 1] + gray[i + width + 1];
          const gy =
            -gray[i - width - 1] - 2 * gray[i - width] - gray[i - width + 1] +
            gray[i + width - 1] + 2 * gray[i + width] + gray[i + width + 1];
          const mag = Math.min(255, Math.sqrt(gx * gx + gy * gy));
          const o = i * 4;
          const active = mag > 36 ? mag : 0;
          dst[o] = active * 0.22;
          dst[o + 1] = active * 0.85;
          dst[o + 2] = active;
          dst[o + 3] = 255;
        }
      }
      return { imageData: out, motionPct: 0, nextPrev: null };
    }

    if (filter === 'motion') {
      const threshold = Math.max(8, 108 - motionSensitivity);
      const nextPrev = new Uint8ClampedArray(data.length);
      nextPrev.set(data);
      let moved = 0;
      const total = width * height;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;

        if (prevFrameData && prevFrameData.length === data.length) {
          const diff =
            (Math.abs(r - prevFrameData[i]) +
              Math.abs(g - prevFrameData[i + 1]) +
              Math.abs(b - prevFrameData[i + 2])) / 3;
          if (diff > threshold) {
            moved++;
            const heat = Math.min(1, (diff - threshold) / 55);
            dst[i] = Math.min(255, 210 + heat * 45);
            dst[i + 1] = Math.min(255, 65 + (1 - heat) * 140);
            dst[i + 2] = Math.round((1 - heat) * 110);
            dst[i + 3] = 255;
          } else {
            const dim = luma * 0.3;
            dst[i] = dim * 0.7;
            dst[i + 1] = dim * 0.85;
            dst[i + 2] = dim * 1.15;
            dst[i + 3] = 255;
          }
        } else {
          dst[i] = r * 0.4;
          dst[i + 1] = g * 0.45;
          dst[i + 2] = b * 0.6;
          dst[i + 3] = 255;
        }
      }
      motionPct = Math.min(100, (moved / total) * 100);
      return { imageData: out, motionPct, nextPrev };
    }

    if (filter === 'thermal') {
      for (let i = 0; i < data.length; i += 4) {
        const t = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        let r, g, b;
        if (t < 0.25) {
          const k = t / 0.25;
          r = 10 + k * 55;
          g = 8 + k * 10;
          b = 45 + k * 140;
        } else if (t < 0.55) {
          const k = (t - 0.25) / 0.3;
          r = 65 + k * 170;
          g = 18 + k * 35;
          b = 185 - k * 120;
        } else if (t < 0.8) {
          const k = (t - 0.55) / 0.25;
          r = 235 + k * 20;
          g = 53 + k * 165;
          b = 65 - k * 55;
        } else {
          const k = (t - 0.8) / 0.2;
          r = 255;
          g = 218 + k * 37;
          b = 10 + k * 235;
        }
        dst[i] = r;
        dst[i + 1] = g;
        dst[i + 2] = b;
        dst[i + 3] = 255;
      }
      return { imageData: out, motionPct: 0, nextPrev: null };
    }

    if (filter === 'night') {
      for (let i = 0; i < data.length; i += 4) {
        const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const grain = (Math.random() - 0.5) * 20;
        const boosted = Math.max(0, Math.min(255, luma * 1.45 + 18 + grain));
        const scan = ((i / 4 / width) | 0) % 3 === 0 ? 0.86 : 1;
        dst[i] = boosted * 0.18 * scan;
        dst[i + 1] = boosted * scan;
        dst[i + 2] = boosted * 0.32 * scan;
        dst[i + 3] = 255;
      }
      return { imageData: out, motionPct: 0, nextPrev: null };
    }

    if (filter === 'pixelate') {
      const block = 6;
      for (let y = 0; y < height; y += block) {
        for (let x = 0; x < width; x += block) {
          let r = 0, g = 0, b = 0, count = 0;
          for (let dy = 0; dy < block && y + dy < height; dy++) {
            for (let dx = 0; dx < block && x + dx < width; dx++) {
              const idx = ((y + dy) * width + (x + dx)) * 4;
              r += data[idx];
              g += data[idx + 1];
              b += data[idx + 2];
              count++;
            }
          }
          r = r / count;
          g = g / count;
          b = b / count;
          for (let dy = 0; dy < block && y + dy < height; dy++) {
            for (let dx = 0; dx < block && x + dx < width; dx++) {
              const idx = ((y + dy) * width + (x + dx)) * 4;
              dst[idx] = r;
              dst[idx + 1] = g;
              dst[idx + 2] = b;
              dst[idx + 3] = 255;
            }
          }
        }
      }
      return { imageData: out, motionPct: 0, nextPrev: null };
    }

    return { imageData, motionPct: 0, nextPrev: null };
  }

  /**
   * Compute motion percentage cheaply for background alerts even when not in motion-map filter.
   */
  function computeMotionOnly(imageData, prevFrameData, motionSensitivity) {
    const data = imageData.data;
    if (!prevFrameData || prevFrameData.length !== data.length) {
      const copy = new Uint8ClampedArray(data.length);
      copy.set(data);
      return { motionPct: 0, nextPrev: copy };
    }
    const threshold = Math.max(8, 108 - motionSensitivity);
    let moved = 0;
    const total = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      const diff =
        (Math.abs(data[i] - prevFrameData[i]) +
          Math.abs(data[i + 1] - prevFrameData[i + 1]) +
          Math.abs(data[i + 2] - prevFrameData[i + 2])) / 3;
      if (diff > threshold) moved++;
    }
    const nextPrev = new Uint8ClampedArray(data.length);
    nextPrev.set(data);
    return { motionPct: Math.min(100, (moved / total) * 100), nextPrev };
  }

  /**
   * Render live colored ASCII art directly onto a target canvas.
   */
  function renderAscii(sourceImageData, targetCanvas, drawRect) {
    const ctx = targetCanvas.getContext('2d');
    const w = targetCanvas.width;
    const h = targetCanvas.height;
    ctx.fillStyle = '#05090e';
    ctx.fillRect(0, 0, w, h);

    const sw = sourceImageData.width;
    const sh = sourceImageData.height;
    const data = sourceImageData.data;

    const cols = Math.min(100, Math.max(48, Math.floor(drawRect.w / 9)));
    const rows = Math.max(24, Math.floor((cols * (drawRect.h / drawRect.w)) * 0.56));
    const cellW = drawRect.w / cols;
    const cellH = drawRect.h / rows;

    ctx.font = `${Math.max(8, Math.floor(cellH * 1.05))}px Consolas, ui-monospace, monospace`;
    ctx.textBaseline = 'top';

    for (let r = 0; r < rows; r++) {
      const sy = Math.min(sh - 1, Math.floor((r / rows) * sh));
      for (let c = 0; c < cols; c++) {
        const sx = Math.min(sw - 1, Math.floor((c / cols) * sw));
        const idx = (sy * sw + sx) * 4;
        const rr = data[idx];
        const gg = data[idx + 1];
        const bb = data[idx + 2];
        const luma = (0.299 * rr + 0.587 * gg + 0.114 * bb) / 255;
        const ch = ASCII_RAMP[Math.min(ASCII_RAMP.length - 1, Math.floor(luma * ASCII_RAMP.length))];
        if (ch === ' ') continue;
        ctx.fillStyle = `rgb(${Math.min(255, rr + 24)},${Math.min(255, gg + 24)},${Math.min(255, bb + 24)})`;
        ctx.fillText(ch, drawRect.x + c * cellW, drawRect.y + r * cellH);
      }
    }
  }

  /**
   * Build a human-friendly scene description from AI outputs + lighting + palette.
   */
  function buildSceneSummary({ mode, objects, classes, faces, analysis, motionPct }) {
    const parts = [];

    if (mode === 'objects') {
      if (objects && objects.length > 0) {
        const counts = {};
        objects.forEach((o) => {
          counts[o.class] = (counts[o.class] || 0) + 1;
        });
        const items = Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([label, count]) => `${count} ${label}${count > 1 && !label.endsWith('s') ? 's' : ''}`);
        parts.push(`Detected ${joinList(items)}.`);
      } else {
        parts.push('No objects detected above the current confidence threshold.');
      }
    } else if (mode === 'classify') {
      if (classes && classes.length > 0) {
        const top = classes[0];
        const pct = Math.round(top.probability * 100);
        const label = top.className.split(',')[0];
        parts.push(`Scene looks most like "${label}" (${pct}% confidence).`);
      } else {
        parts.push('Analyzing visual scene with MobileNet…');
      }
    } else if (mode === 'faces') {
      const count = faces ? faces.length : 0;
      if (count > 0) {
        parts.push(`Tracking ${count} face${count > 1 ? 's' : ''} with facial landmarks.`);
      } else {
        parts.push('No faces currently detected in frame.');
      }
    } else {
      if (motionPct > 12) {
        parts.push(`Active motion detected (${Math.round(motionPct)}% frame change).`);
      } else {
        parts.push('Live computer vision inspection active with calm scene motion.');
      }
    }

    if (analysis) {
      parts.push(`${analysis.brightnessLabel}, ${analysis.warmthLabel.toLowerCase()}-toned lighting with ${analysis.sharpnessLabel.toLowerCase()} focus.`);
      if (analysis.palette && analysis.palette.length >= 2) {
        const uniqueNames = [];
        for (const p of analysis.palette) {
          if (!uniqueNames.includes(p.name)) uniqueNames.push(p.name);
          if (uniqueNames.length === 3) break;
        }
        parts.push(`Dominant colors: ${joinList(uniqueNames)}.`);
      }
    }

    return parts.join(' ');
  }

  function joinList(items) {
    if (items.length <= 1) return items[0] || '';
    if (items.length === 2) return `${items[0]} and ${items[1]}`;
    return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
  }

  /**
   * Procedural animated Demo Feed canvas so users without a webcam can immediately try all features.
   */
  function drawDemoScene(canvas, timeSec) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');

    // Warm studio gradient backdrop
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#10203a');
    bg.addColorStop(0.55, '#19354d');
    bg.addColorStop(1, '#263445');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle studio floor horizon
    const floorY = h * 0.72;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
    floorGrad.addColorStop(0, '#3a2d24');
    floorGrad.addColorStop(1, '#1d1612');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, w, h - floorY);

    // Soft window light beam
    const glow = ctx.createRadialGradient(w * 0.22, h * 0.22, 10, w * 0.22, h * 0.22, w * 0.42);
    glow.addColorStop(0, 'rgba(255, 224, 150, 0.32)');
    glow.addColorStop(1, 'rgba(255, 224, 150, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Framed wall art
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(w * 0.62, h * 0.16, w * 0.2, h * 0.28);
    const art = ctx.createLinearGradient(w * 0.63, h * 0.17, w * 0.81, h * 0.42);
    art.addColorStop(0, '#fb7185');
    art.addColorStop(0.5, '#fbbf24');
    art.addColorStop(1, '#38bdf8');
    ctx.fillStyle = art;
    ctx.fillRect(w * 0.63, h * 0.175, w * 0.18, h * 0.25);

    // Floating geometric orb (gives crisp motion signal)
    const orbX = w * (0.28 + 0.18 * Math.sin(timeSec * 1.1));
    const orbY = h * (0.34 + 0.08 * Math.cos(timeSec * 1.7));
    const orbGrad = ctx.createRadialGradient(orbX - 10, orbY - 10, 4, orbX, orbY, 44);
    orbGrad.addColorStop(0, '#fef08a');
    orbGrad.addColorStop(0.6, '#38bdf8');
    orbGrad.addColorStop(1, 'rgba(14, 165, 233, 0.15)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(orbX, orbY, 42, 0, Math.PI * 2);
    ctx.fill();

    // Stylized table + coffee mug + laptop silhouette
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(w * 0.12, floorY - 12, w * 0.34, 18);
    // Laptop
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(w * 0.16, floorY - 12);
    ctx.lineTo(w * 0.18, floorY - 88);
    ctx.lineTo(w * 0.34, floorY - 88);
    ctx.lineTo(w * 0.36, floorY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(w * 0.19, floorY - 80, w * 0.14, 60);

    // Coffee mug
    ctx.fillStyle = '#f97316';
    ctx.fillRect(w * 0.39, floorY - 52, 34, 40);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w * 0.39 + 34, floorY - 32, 11, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    // Steam waves
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2.5;
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      const sx = w * 0.39 + 10 + s * 14;
      for (let y = 0; y < 32; y += 4) {
        const dx = Math.sin(timeSec * 3.5 + y * 0.25 + s) * 5;
        if (y === 0) ctx.moveTo(sx + dx, floorY - 58 - y);
        else ctx.lineTo(sx + dx, floorY - 58 - y);
      }
      ctx.stroke();
    }

    // Friendly moving potted plant
    const sway = Math.sin(timeSec * 1.4) * 8;
    const potX = w * 0.78;
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(potX - 18 + sway * 0.6, floorY - 96, 18, 42, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(potX + 18 + sway * 0.7, floorY - 102, 18, 46, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.ellipse(potX + sway * 0.5, floorY - 118, 16, 48, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c2410c';
    ctx.beginPath();
    ctx.moveTo(potX - 30, floorY - 58);
    ctx.lineTo(potX + 30, floorY - 58);
    ctx.lineTo(potX + 22, floorY + 2);
    ctx.lineTo(potX - 22, floorY + 2);
    ctx.closePath();
    ctx.fill();

    // Moving robot/avatar badge so face/motion demos feel alive
    const botX = w * (0.56 + 0.07 * Math.cos(timeSec * 0.85));
    const botY = floorY - 100 + Math.sin(timeSec * 2.1) * 8;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(botX - 42, botY - 40, 84, 72, 22);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(botX - 30, botY - 24, 60, 32, 10);
    ctx.fill();
    // Glowing eyes
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(botX - 13, botY - 8, 6, 0, Math.PI * 2);
    ctx.arc(botX + 13, botY - 8, 6, 0, Math.PI * 2);
    ctx.fill();
    // Friendly smile
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(botX, botY + 12, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Subtle watermark label
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 13px Consolas, ui-monospace, monospace';
    ctx.fillText('SYNTHETIC DEMO FEED — NO WEBCAM ACTIVE', 20, h - 18);
  }

  global.LensCV = {
    analyzeFrame,
    applyFilter,
    computeMotionOnly,
    renderAscii,
    buildSceneSummary,
    drawDemoScene,
  };
})(window);
