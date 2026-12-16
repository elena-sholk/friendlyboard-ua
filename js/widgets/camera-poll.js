// =========================================================
// ВІДЖЕТ «СКАНЕР-ОПИТУВАННЯ» (Кольорові картки + Маркери A/B/C/D)
// 100% офлайн, без зовнішніх бібліотек
// =========================================================

let camPollStream = null;
let camPollAnimId = null;
let camPollRunning = false;
let camPollMode = 'colors'; // 'colors' | 'cards'

// Результати для режиму кольорів (поточний зріз кадру або зафіксований)
let colorCounts = { green: 0, yellow: 0, red: 0, blue: 0 };
let colorPollFrozen = false;

// Власні варіанти відповідей вчителя для кожного кольору
const customColorMeanings = {
  green: '',
  yellow: '',
  red: '',
  blue: ''
};

// Результати для індивідуальних карток A/B/C/D: Map(studentId -> 'A'|'B'|'C'|'D')
const scannedCardsMap = new Map();

// Прихований canvas для обробки зображення
const pollProcCanvas = document.createElement('canvas');
const pollProcCtx = pollProcCanvas.getContext('2d', { willReadFrequently: true });

// Збереження введеного вчителем варіанту прямо з поля біля кольору
function setColorMeaningInput(colorKey, value) {
  customColorMeanings[colorKey] = value;
}

// Відкриття / закриття віджета
function openCameraPollWidget() {
  const widget = document.getElementById('widget-camera-poll');
  if (!widget) return;

  const isCurrentlyHidden = widget.classList.contains('hidden');
  if (typeof toggleWidget === 'function') {
    toggleWidget('widget-camera-poll');
  } else {
    widget.classList.toggle('hidden');
  }

  if (!isCurrentlyHidden) {
    stopCameraPoll();
  } else {
    updateCameraPollChart(true);
  }
}

// Перемикання між режимами: Кольорові картки / Індивідуальні картки A-B-C-D
function setCameraPollMode(mode) {
  camPollMode = mode;
  colorPollFrozen = false;

  const btnColors = document.getElementById('cp-mode-colors');
  const btnCards = document.getElementById('cp-mode-cards');
  const printBtn = document.getElementById('cp-print-btn');
  const freezeBtn = document.getElementById('cp-freeze-btn');
  const hintEl = document.getElementById('cp-mode-hint');

  if (btnColors) btnColors.classList.toggle('active', mode === 'colors');
  if (btnCards) btnCards.classList.toggle('active', mode === 'cards');
  if (printBtn) printBtn.style.display = mode === 'cards' ? 'inline-flex' : 'none';
  if (freezeBtn) freezeBtn.style.display = mode === 'colors' ? 'inline-flex' : 'none';

  if (hintEl) {
    hintEl.textContent =
      mode === 'colors'
        ? 'Підніміть кольорові картки: 🟢 Усе зрозуміло • 🟡 Є питання • 🔴 Потрібна допомога • 🔵 Хочу відповісти'
        : 'Поверніть картку потрібною літерою (A, B, C або D) догори та покажіть у камеру';
  }

  resetCameraPollData();
}

// Скидання результатів опитування
function resetCameraPollData() {
  colorCounts = { green: 0, yellow: 0, red: 0, blue: 0 };
  colorPollFrozen = false;
  scannedCardsMap.clear();

  const freezeBtn = document.getElementById('cp-freeze-btn');
  if (freezeBtn) {
    freezeBtn.innerHTML = '<i class="ph-duotone ph-camera"></i> Зафіксувати кадр';
    freezeBtn.classList.remove('active');
  }

  updateCameraPollChart(true);
}

// Зафіксувати / відновити сканування в режимі кольорів
function toggleFreezeColorPoll() {
  colorPollFrozen = !colorPollFrozen;
  const freezeBtn = document.getElementById('cp-freeze-btn');
  if (freezeBtn) {
    freezeBtn.innerHTML = colorPollFrozen
      ? '<i class="ph-duotone ph-play"></i> Продовжити сканування'
      : '<i class="ph-duotone ph-camera"></i> Зафіксувати кадр';
    freezeBtn.classList.toggle('active', colorPollFrozen);
  }
}

// Запуск камери для сканування
async function startCameraPoll() {
  const video = document.getElementById('cp-video');
  const overlay = document.getElementById('cp-start-overlay');
  const statusEl = document.getElementById('cp-status');
  if (!video) return;

  if (statusEl) statusEl.textContent = 'Вмикаємо камеру...';

  try {
    if (!camPollStream) {
      camPollStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'environment' },
        audio: false
      });
    }
    video.srcObject = camPollStream;
    await video.play();
    if (overlay) overlay.classList.add('hidden');
    if (statusEl) statusEl.textContent = 'Камера активна. Наведіть на картки учнів.';

    camPollRunning = true;
    cancelAnimationFrame(camPollAnimId);
    cameraPollLoop();
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = 'Не вдалося відкрити камеру. Перевірте дозвіл у браузері.';
    }
  }
}

// Зупинка камери при закритті віджета
function stopCameraPoll() {
  camPollRunning = false;
  cancelAnimationFrame(camPollAnimId);
  if (camPollStream) {
    camPollStream.getTracks().forEach((t) => t.stop());
    camPollStream = null;
  }
  const video = document.getElementById('cp-video');
  if (video) video.srcObject = null;
  const overlay = document.getElementById('cp-start-overlay');
  if (overlay) overlay.classList.remove('hidden');
}

// Основний цикл розпізнавання
function cameraPollLoop() {
  if (!camPollRunning) return;

  const video = document.getElementById('cp-video');
  const canvas = document.getElementById('cp-canvas');
  if (!video || !canvas || video.readyState < 2) {
    camPollAnimId = requestAnimationFrame(cameraPollLoop);
    return;
  }

  const ctx = canvas.getContext('2d');
  if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
    canvas.width = canvas.clientWidth || 480;
    canvas.height = canvas.clientHeight || 300;
  }

  const W = canvas.width;
  const H = canvas.height;
  ctx.drawImage(video, 0, 0, W, H);

  if (camPollMode === 'colors') {
    if (!colorPollFrozen) {
      detectColorCardsInFrame(video, ctx, W, H);
    }
  } else {
    detectArucoLikeCardsInFrame(video, ctx, W, H);
  }

  camPollAnimId = requestAnimationFrame(cameraPollLoop);
}

// =========================================================
// РЕЖИМ 1: РОЗПІЗНАВАННЯ КОЛЬОРОВИХ КАРТОК (🟢 🟡 🔴 🔵)
// =========================================================
function detectColorCardsInFrame(video, displayCtx, dispW, dispH) {
  const PW = 160;
  const PH = 120;
  pollProcCanvas.width = PW;
  pollProcCanvas.height = PH;
  pollProcCtx.drawImage(video, 0, 0, PW, PH);

  const imgData = pollProcCtx.getImageData(0, 0, PW, PH).data;
  const grid = new Array(PW * PH).fill(0);

  for (let i = 0; i < PW * PH; i++) {
    const r = imgData[i * 4];
    const g = imgData[i * 4 + 1];
    const b = imgData[i * 4 + 2];

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const diff = max - min;

    // Відсікаємо темний одяг, тіні та тьмяні відтінки — залишаємо лише яскраві картки
    if (max < 90 || diff < 70) continue;

    let hue = 0;
    if (max === r) hue = ((g - b) / diff) % 6;
    else if (max === g) hue = (b - r) / diff + 2;
    else hue = (r - g) / diff + 4;
    hue = Math.round(hue * 60);
    if (hue < 0) hue += 360;

    // 1 = Red, 2 = Yellow, 3 = Green, 4 = Blue
    if (hue >= 342 || hue <= 12) grid[i] = 1;
    else if (hue >= 40 && hue <= 64) grid[i] = 2;
    else if (hue >= 90 && hue <= 150) grid[i] = 3;
    else if (hue >= 198 && hue <= 238) grid[i] = 4;
  }

  const visited = new Uint8Array(PW * PH);
  const found = { green: 0, yellow: 0, red: 0, blue: 0 };
  const colorMeta = {
    1: { key: 'red', stroke: '#ef4444' },
    2: { key: 'yellow', stroke: '#eab308' },
    3: { key: 'green', stroke: '#22c55e' },
    4: { key: 'blue', stroke: '#3b82f6' }
  };

  for (let y = 0; y < PH; y++) {
    for (let x = 0; x < PW; x++) {
      const idx = y * PW + x;
      const cType = grid[idx];
      if (!cType || visited[idx]) continue;

      let count = 0;
      let minX = x, maxX = x, minY = y, maxY = y;
      const queue = [idx];
      visited[idx] = 1;

      while (queue.length > 0) {
        const curr = queue.pop();
        const cx = curr % PW;
        const cy = (curr / PW) | 0;
        count++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [curr - 1, curr + 1, curr - PW, curr + PW];
        for (let n of neighbors) {
          if (n >= 0 && n < PW * PH && !visited[n] && grid[n] === cType) {
            visited[n] = 1;
            queue.push(n);
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const aspect = bw / bh;
      const fillRatio = count / (bw * bh);

      // Фільтр картки: не занадто дрібна (від 22 пікс.), не велика як одяг (до 850 пікс.),
      // має форму прямокутника/квадрата та щільну заливку
      if (
        count >= 22 &&
        count <= 850 &&
        aspect >= 0.45 &&
        aspect <= 2.2 &&
        fillRatio >= 0.52
      ) {
        const meta = colorMeta[cType];
        found[meta.key]++;

        const rx = (minX / PW) * dispW;
        const ry = (minY / PH) * dispH;
        const rw = (bw / PW) * dispW;
        const rh = (bh / PH) * dispH;

        displayCtx.strokeStyle = meta.stroke;
        displayCtx.lineWidth = 3;
        displayCtx.strokeRect(rx, ry, rw, rh);
      }
    }
  }

  colorCounts = found;
  updateCameraPollChart(false);
}

// =========================================================
// РЕЖИМ 2: РОЗПІЗНАВАННЯ ІНДИВІДУАЛЬНИХ КАРТОК A / B / C / D
// =========================================================
function detectArucoLikeCardsInFrame(video, displayCtx, dispW, dispH) {
  const PW = 240;
  const PH = 180;
  pollProcCanvas.width = PW;
  pollProcCanvas.height = PH;
  pollProcCtx.drawImage(video, 0, 0, PW, PH);

  const data = pollProcCtx.getImageData(0, 0, PW, PH).data;
  const gray = new Uint8Array(PW * PH);
  let sum = 0;

  for (let i = 0; i < PW * PH; i++) {
    const lum = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8;
    gray[i] = lum;
    sum += lum;
  }

  const avgLum = sum / (PW * PH);
  const thresh = Math.max(60, Math.min(180, avgLum * 0.78));
  const binary = new Uint8Array(PW * PH);
  for (let i = 0; i < PW * PH; i++) {
    binary[i] = gray[i] < thresh ? 1 : 0;
  }

  const visited = new Uint8Array(PW * PH);
  for (let y = 2; y < PH - 2; y++) {
    for (let x = 2; x < PW - 2; x++) {
      const idx = y * PW + x;
      if (!binary[idx] || visited[idx]) continue;

      let count = 0;
      let minX = x, maxX = x, minY = y, maxY = y;
      const queue = [idx];
      visited[idx] = 1;

      while (queue.length > 0) {
        const curr = queue.pop();
        const cx = curr % PW;
        const cy = (curr / PW) | 0;
        count++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [curr - 1, curr + 1, curr - PW, curr + PW];
        for (let n of neighbors) {
          if (n >= 0 && n < PW * PH && !visited[n] && binary[n]) {
            visited[n] = 1;
            queue.push(n);
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const aspect = bw / bh;

      if (bw >= 16 && bw <= 95 && aspect > 0.75 && aspect < 1.33 && count > bw * bh * 0.35) {
        const decoded = decodeCardGrid(binary, PW, minX, minY, bw, bh);
        if (decoded) {
          scannedCardsMap.set(decoded.id, decoded.answer);
          updateCameraPollChart(true);

          const rx = (minX / PW) * dispW;
          const ry = (minY / PH) * dispH;
          const rw = (bw / PW) * dispW;
          const rh = (bh / PH) * dispH;

          displayCtx.strokeStyle = '#10b981';
          displayCtx.lineWidth = 3;
          displayCtx.strokeRect(rx, ry, rw, rh);

          displayCtx.fillStyle = '#10b981';
          displayCtx.fillRect(rx, ry - 22, 68, 22);
          displayCtx.fillStyle = '#ffffff';
          displayCtx.font = 'bold 13px sans-serif';
          displayCtx.fillText(`#${decoded.id}: ${decoded.answer}`, rx + 6, ry - 6);
        }
      }
    }
  }
}

function decodeCardGrid(binary, stride, minX, minY, bw, bh) {
  const cellW = bw / 6;
  const cellH = bh / 6;
  const m = Array.from({ length: 4 }, () => Array(4).fill(0));

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const sx = Math.floor(minX + (c + 1.5) * cellW);
      const sy = Math.floor(minY + (r + 1.5) * cellH);
      m[r][c] = binary[sy * stride + sx] ? 1 : 0;
    }
  }

  const corners = [
    { r: 0, c: 0, ans: 'A', rot: 0 },
    { r: 0, c: 3, ans: 'D', rot: 1 },
    { r: 3, c: 3, ans: 'C', rot: 2 },
    { r: 3, c: 0, ans: 'B', rot: 3 }
  ];

  const whiteCorners = corners.filter((pt) => m[pt.r][pt.c] === 0);
  if (whiteCorners.length !== 1) return null;

  const orientation = whiteCorners[0];
  const rotated = rotateMatrix4x4(m, orientation.rot);

  const bits = [
    rotated[1][1],
    rotated[1][2],
    rotated[2][1],
    rotated[2][2],
    rotated[0][1]
  ];
  const studentId = (bits[0] << 4) | (bits[1] << 3) | (bits[2] << 2) | (bits[3] << 1) | bits[4];
  if (studentId < 1 || studentId > 30) return null;

  return { id: studentId, answer: orientation.ans };
}

function rotateMatrix4x4(mat, times) {
  let res = mat.map((row) => [...row]);
  for (let t = 0; t < times; t++) {
    const next = Array.from({ length: 4 }, () => Array(4).fill(0));
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        next[3 - c][r] = res[r][c];
      }
    }
    res = next;
  }
  return res;
}

// =========================================================
// ОНОВЛЕННЯ ДІАГРАМИ РЕЗУЛЬТАТІВ У ВІДЖЕТІ
// =========================================================
function updateCameraPollChart(forceRebuild = false) {
  const container = document.getElementById('cp-results-bars');
  const totalBadge = document.getElementById('cp-total-count');
  if (!container) return;

  if (camPollMode === 'colors') {
    const total = colorCounts.green + colorCounts.yellow + colorCounts.red + colorCounts.blue;
    if (totalBadge) totalBadge.textContent = `У кадрі: ${total}`;

    const rows = [
      { key: 'green', base: '🟢 Зелений', val: colorCounts.green, color: '#22c55e' },
      { key: 'yellow', base: '🟡 Жовтий', val: colorCounts.yellow, color: '#eab308' },
      { key: 'red', base: '🔴 Червоний', val: colorCounts.red, color: '#ef4444' },
      { key: 'blue', base: '🔵 Синій', val: colorCounts.blue, color: '#3b82f6' }
    ];

    const existingStat = document.getElementById('cp-stat-green');
    if (existingStat && !forceRebuild) {
      rows.forEach((r) => {
        const pct = total > 0 ? Math.round((r.val / total) * 100) : 0;
        const statEl = document.getElementById(`cp-stat-${r.key}`);
        const barEl = document.getElementById(`cp-bar-${r.key}`);
        if (statEl) statEl.textContent = `${r.val} (${pct}%)`;
        if (barEl) barEl.style.width = `${pct}%`;
      });
      return;
    }

    container.innerHTML = rows
      .map((r) => {
        const pct = total > 0 ? Math.round((r.val / total) * 100) : 0;
        const safeVal = (customColorMeanings[r.key] || '').replace(/"/g, '&quot;');
        return `
          <div style="margin-bottom: 7px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:0.84rem; margin-bottom:3px;">
              <span style="white-space:nowrap; font-weight:600;">${r.base}</span>
              <input
                type="text"
                value="${safeVal}"
                placeholder="Варіант..."
                oninput="setColorMeaningInput('${r.key}', this.value)"
                onpointerdown="event.stopPropagation()"
                style="flex:1; min-width:0; padding:2px 6px; font-size:0.8rem; border:1px solid #cbd5e1; border-radius:6px; background:#ffffff; color:#1e293b; font-family:inherit;"
              />
              <strong id="cp-stat-${r.key}" style="white-space:nowrap;">${r.val} (${pct}%)</strong>
            </div>
            <div style="height:9px; background:#e2e8f0; border-radius:6px; overflow:hidden;">
              <div id="cp-bar-${r.key}" style="height:100%; width:${pct}%; background:${r.color}; transition: width 0.2s;"></div>
            </div>
          </div>
        `;
      })
      .join('');
  } else {
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    scannedCardsMap.forEach((ans) => {
      if (counts[ans] !== undefined) counts[ans]++;
    });
    const total = scannedCardsMap.size;
    if (totalBadge) totalBadge.textContent = `Зчитано карток: ${total}`;

    const rows = [
      { label: 'Варіант A', val: counts.A, color: '#3b82f6' },
      { label: 'Варіант B', val: counts.B, color: '#10b981' },
      { label: 'Варіант C', val: counts.C, color: '#f59e0b' },
      { label: 'Варіант D', val: counts.D, color: '#ec4899' }
    ];

    const scannedIds = Array.from(scannedCardsMap.keys()).sort((a, b) => a - b);

    container.innerHTML =
      rows
        .map((r) => {
          const pct = total > 0 ? Math.round((r.val / total) * 100) : 0;
          return `
            <div style="margin-bottom: 6px;">
              <div style="display:flex; justify-content:space-between; font-size:0.84rem; margin-bottom:2px;">
                <strong>${r.label}</strong>
                <span>${r.val} учн. (${pct}%)</span>
              </div>
              <div style="height:10px; background:#e2e8f0; border-radius:6px; overflow:hidden;">
                <div style="height:100%; width:${pct}%; background:${r.color}; transition: width 0.2s;"></div>
              </div>
            </div>
          `;
        })
        .join('') +
      (scannedIds.length > 0
        ? `<div style="margin-top:8px; font-size:0.78rem; color:#475569;">Зчитані номери учнів: <strong>${scannedIds.join(', ')}</strong></div>`
        : '');
  }
}

// =========================================================
// ГЕНЕРАТОР ДРУКОВАНИХ КАРТОК ДЛЯ КЛАСУ (1–30)
// =========================================================
function printStudentPollCards() {
  const win = window.open('', '_blank');
  if (!win) {
    alert('Дозвольте спливаючі вікна, щоб відкрити сторінку для друку карток.');
    return;
  }

  let cardsHtml = '';
  for (let id = 1; id <= 30; id++) {
    const m = [
      [0, (id >> 0) & 1, 1, 1],
      [(id >> 4) & 1, (id >> 3) & 1, 0, 1],
      [(id >> 2) & 1, (id >> 1) & 1, 1, 0],
      [1, 0, 1, 1]
    ];

    let cells = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        cells += `<div style="background:${m[r][c] ? '#000' : '#fff'};"></div>`;
      }
    }

    cardsHtml += `
      <div class="card">
        <div class="side top">A</div>
        <div class="side right">B</div>
        <div class="side bottom">C</div>
        <div class="side left">D</div>
        <div class="badge">Учень №${id}</div>
        <div class="marker-outer">
          <div class="marker-grid">${cells}</div>
        </div>
      </div>
    `;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="uk">
    <head>
      <meta charset="UTF-8">
      <title>Картки для опитування — FriendlyBoard UA</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 12mm; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12mm; }
        .card {
          position: relative;
          border: 1.5px dashed #94a3b8;
          height: 115mm;
          display: flex;
          align-items: center;
          justify-content: center;
          page-break-inside: avoid;
        }
        .side { position: absolute; font-size: 22pt; font-weight: 900; color: #0f172a; }
        .top { top: 6mm; left: 50%; transform: translateX(-50%); }
        .bottom { bottom: 6mm; left: 50%; transform: translateX(-50%) rotate(180deg); }
        .left { left: 6mm; top: 50%; transform: translateY(-50%) rotate(-90deg); }
        .right { right: 6mm; top: 50%; transform: translateY(-50%) rotate(90deg); }
        .badge { position: absolute; top: 5mm; left: 6mm; font-size: 10pt; color: #64748b; }
        .marker-outer {
          width: 66mm;
          height: 66mm;
          background: #000;
          padding: 11mm;
          box-sizing: border-box;
        }
        .marker-grid {
          width: 100%;
          height: 100%;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          grid-template-rows: repeat(4, 1fr);
        }
        @media print { .no-print { display: none; } }
      </style>
    </head>
    <body>
      <div class="no-print" style="margin-bottom: 12px;">
        <button onclick="window.print()" style="padding: 10px 18px; font-size: 15px; cursor: pointer;">🖨️ Друкувати картки (1–30)</button>
        <span style="margin-left: 10px; color: #475569;">Розріжте аркуші по пунктиру (по 2 картки на сторінку А4).</span>
      </div>
      <div class="grid">${cardsHtml}</div>
    </body>
    </html>
  `);
  win.document.close();
}