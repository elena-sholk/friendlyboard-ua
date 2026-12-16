let currentFontSize = 100; // у відсотках
let isReadingGuideActive = false;
let isLaserPointerActive = false;

// Параметри прямокутного прожектора-лупи
let spotlightWidth = 520;
let spotlightHeight = 180;
let spotlightLeft = Math.round((window.innerWidth - 520) / 2);
let spotlightTop = Math.round((window.innerHeight - 180) / 2);
let spotlightZoom = 1.0;
let spotlightDimEnabled = true;

let isDraggingSpotlight = false;
let isResizingSpotlight = false;
let spotStartX = 0;
let spotStartY = 0;
let startBoxLeft = 0;
let startBoxTop = 0;
let startBoxWidth = 0;
let startBoxHeight = 0;

// Параметри лазерної указки
let laserCanvas = null;
let laserCtx = null;
let laserTrail = [];
let laserAnimFrame = null;

// Зміна розміру шрифту на всій дошці
function changeFontSize(delta) {
  currentFontSize += delta;
  if (currentFontSize < 80) currentFontSize = 80;
  if (currentFontSize > 150) currentFontSize = 150;
  document.documentElement.style.fontSize = currentFontSize + '%';
}

// Перемикач монохромного режиму
function toggleMonochrome() {
  document.body.classList.toggle('monochrome-mode');
  const btn = document.getElementById('btn-monochrome');
  if (btn) btn.classList.toggle('active');
}

// =========================================================
// 1. ПРЯМОКУТНИЙ ПРОЖЕКТОР-ЛУПА
// =========================================================

function ensureSpotlightDOM() {
  const guide = document.getElementById('reading-guide');
  if (!guide || guide.dataset.upgraded === 'true') return guide;

  guide.dataset.upgraded = 'true';
  guide.className = 'magnifier-spotlight hidden';
  guide.innerHTML = `
    <div class="magnifier-toolbar" id="magnifier-toolbar">
      <span class="mag-title" title="Потягніть за цю панель, щоб перемістити">🔦 Прожектор</span>
      <div class="mag-controls">
        <button type="button" onclick="changeSpotlightOpticalZoom(-0.2)" title="Зменшити наближення">🔍−</button>
        <span id="mag-zoom-label">1.0x</span>
        <button type="button" onclick="changeSpotlightOpticalZoom(0.2)" title="Збільшити всередині рамки">🔍+</button>
        <span class="mag-sep"></span>
        <button type="button" id="mag-dim-btn" class="active" onclick="toggleSpotlightDim()" title="Сіренький фон навколо">🌓</button>
        <button type="button" id="mag-laser-btn" onclick="toggleLaserPointer()" title="Лазерна указка зі слідом">🔴 Указка</button>
        <span class="mag-sep"></span>
        <button type="button" onclick="toggleReadingGuide()" title="Закрити (Esc)">✕</button>
      </div>
    </div>
    <div class="magnifier-lens-viewport" id="magnifier-lens-viewport">
      <div class="magnifier-lens-stage" id="magnifier-lens-stage"></div>
    </div>
    <div class="magnifier-resize-handle" id="magnifier-resize-handle" title="Потягніть, щоб розтягнути рамку"></div>
  `;

  // Перетягування рамки за верхню панель
  const toolbar = document.getElementById('magnifier-toolbar');
  toolbar.addEventListener('pointerdown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    isDraggingSpotlight = true;
    spotStartX = e.clientX;
    spotStartY = e.clientY;
    startBoxLeft = spotlightLeft;
    startBoxTop = spotlightTop;
    toolbar.setPointerCapture(e.pointerId);
  });

  toolbar.addEventListener('pointermove', (e) => {
    if (!isDraggingSpotlight) return;
    const dx = e.clientX - spotStartX;
    const dy = e.clientY - spotStartY;
    spotlightLeft = Math.max(8, Math.min(window.innerWidth - spotlightWidth - 8, startBoxLeft + dx));
    spotlightTop = Math.max(42, Math.min(window.innerHeight - spotlightHeight - 8, startBoxTop + dy));
    applySpotlightGeometry();
  });

  toolbar.addEventListener('pointerup', () => {
    isDraggingSpotlight = false;
  });

  // Розтягування рамки у будь-який бік
  const resizer = document.getElementById('magnifier-resize-handle');
  resizer.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    isResizingSpotlight = true;
    spotStartX = e.clientX;
    spotStartY = e.clientY;
    startBoxWidth = spotlightWidth;
    startBoxHeight = spotlightHeight;
    resizer.setPointerCapture(e.pointerId);
  });

  resizer.addEventListener('pointermove', (e) => {
    if (!isResizingSpotlight) return;
    const dx = e.clientX - spotStartX;
    const dy = e.clientY - spotStartY;
    spotlightWidth = Math.max(240, Math.min(window.innerWidth - spotlightLeft - 10, startBoxWidth + dx));
    spotlightHeight = Math.max(80, Math.min(window.innerHeight - spotlightTop - 10, startBoxHeight + dy));
    applySpotlightGeometry();
  });

  resizer.addEventListener('pointerup', () => {
    isResizingSpotlight = false;
  });

  return guide;
}

function toggleReadingGuide() {
  const guide = ensureSpotlightDOM();
  if (!guide) return;

  isReadingGuideActive = !isReadingGuideActive;
  const btn = document.getElementById('btn-reading-guide');

  if (isReadingGuideActive) {
    spotlightZoom = 1.0;
    const label = document.getElementById('mag-zoom-label');
    if (label) label.textContent = '1.0x';

    spotlightLeft = Math.round((window.innerWidth - spotlightWidth) / 2);
    spotlightTop = Math.round((window.innerHeight - spotlightHeight) / 2);

    guide.classList.remove('hidden');
    if (btn) btn.classList.add('active');
    applySpotlightGeometry();
  } else {
    guide.classList.add('hidden');
    if (btn) btn.classList.remove('active');
    clearLensStage();
  }
}

function changeSpotlightOpticalZoom(delta) {
  spotlightZoom = Math.min(2.2, Math.max(1.0, +(spotlightZoom + delta).toFixed(1)));
  const label = document.getElementById('mag-zoom-label');
  if (label) label.textContent = spotlightZoom.toFixed(1) + 'x';

  if (spotlightZoom > 1.0) {
    buildLensSnapshot();
  } else {
    clearLensStage();
  }
  applySpotlightGeometry();
}

function buildLensSnapshot() {
  const stage = document.getElementById('magnifier-lens-stage');
  const board = document.getElementById('board-canvas');
  if (!stage || !board) return;

  const boardRect = board.getBoundingClientRect();
  stage.innerHTML = '';

  const computedBoardStyle = window.getComputedStyle(board);
  stage.style.background = computedBoardStyle.background || '#f8fafc';
  stage.style.width = boardRect.width + 'px';
  stage.style.height = boardRect.height + 'px';
  stage.dataset.boardOffsetX = boardRect.left;
  stage.dataset.boardOffsetY = boardRect.top;

  const clone = board.cloneNode(true);
  clone.removeAttribute('id');
  clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  clone.style.position = 'relative';
  clone.style.top = '0';
  clone.style.left = '0';
  clone.style.width = '100%';
  clone.style.height = '100%';
  clone.style.margin = '0';
  clone.style.pointerEvents = 'none';

  stage.appendChild(clone);
}

function clearLensStage() {
  const stage = document.getElementById('magnifier-lens-stage');
  if (stage) stage.innerHTML = '';
}

function applySpotlightGeometry() {
  const guide = document.getElementById('reading-guide');
  const viewport = document.getElementById('magnifier-lens-viewport');
  const stage = document.getElementById('magnifier-lens-stage');
  if (!guide) return;

  guide.style.left = spotlightLeft + 'px';
  guide.style.top = spotlightTop + 'px';
  guide.style.width = spotlightWidth + 'px';
  guide.style.height = spotlightHeight + 'px';

  if (!viewport || !stage) return;

  if (spotlightZoom <= 1.0) {
    viewport.style.display = 'none';
    guide.classList.remove('zoom-active');
  } else {
    viewport.style.display = 'block';
    guide.classList.add('zoom-active');

    const offsetX = parseFloat(stage.dataset.boardOffsetX || '0');
    const offsetY = parseFloat(stage.dataset.boardOffsetY || '0');
    const centerInBoardX = (spotlightLeft + spotlightWidth / 2) - offsetX;
    const centerInBoardY = (spotlightTop + spotlightHeight / 2) - offsetY;

    const tx = (spotlightWidth / 2) - centerInBoardX * spotlightZoom;
    const ty = (spotlightHeight / 2) - centerInBoardY * spotlightZoom;

    stage.style.transformOrigin = '0 0';
    stage.style.transform = `translate(${tx}px, ${ty}px) scale(${spotlightZoom})`;
  }
}

function toggleSpotlightDim() {
  spotlightDimEnabled = !spotlightDimEnabled;
  const guide = document.getElementById('reading-guide');
  const dimBtn = document.getElementById('mag-dim-btn');
  if (guide) guide.classList.toggle('no-dim', !spotlightDimEnabled);
  if (dimBtn) dimBtn.classList.toggle('active', spotlightDimEnabled);
}

// =========================================================
// 2. ЛАЗЕРНА УКАЗКА ЗІ СВІТЛОВИМ ШЛЕЙФОМ
// =========================================================

function ensureLaserCanvas() {
  if (laserCanvas) return laserCanvas;
  laserCanvas = document.createElement('canvas');
  laserCanvas.id = 'laser-pointer-canvas';
  laserCanvas.style.cssText = `
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    z-index: 9600;
    pointer-events: none;
    display: none;
  `;
  document.body.appendChild(laserCanvas);
  laserCtx = laserCanvas.getContext('2d');

  const resizeLaser = () => {
    laserCanvas.width = window.innerWidth;
    laserCanvas.height = window.innerHeight;
  };
  resizeLaser();
  window.addEventListener('resize', resizeLaser);

  return laserCanvas;
}

function toggleLaserPointer() {
  ensureLaserCanvas();
  isLaserPointerActive = !isLaserPointerActive;

  const magLaserBtn = document.getElementById('mag-laser-btn');
  const headerLaserBtn = document.getElementById('btn-laser-pointer');

  if (magLaserBtn) magLaserBtn.classList.toggle('active', isLaserPointerActive);
  if (headerLaserBtn) headerLaserBtn.classList.toggle('active', isLaserPointerActive);

  if (isLaserPointerActive) {
    laserTrail = [];
    laserCanvas.style.display = 'block';
    document.body.classList.add('laser-cursor-mode');
    renderLaserLoop();
  } else {
    laserCanvas.style.display = 'none';
    document.body.classList.remove('laser-cursor-mode');
    if (laserAnimFrame) {
      cancelAnimationFrame(laserAnimFrame);
      laserAnimFrame = null;
    }
    laserTrail = [];
  }
}

document.addEventListener('pointermove', (e) => {
  if (!isLaserPointerActive) return;
  laserTrail.push({
    x: e.clientX,
    y: e.clientY,
    time: performance.now()
  });
});

function renderLaserLoop() {
  if (!isLaserPointerActive || !laserCtx) return;

  const now = performance.now();
  const maxAge = 750; // Слід зникає через 0.75 секунди
  laserTrail = laserTrail.filter((pt) => now - pt.time < maxAge);

  laserCtx.clearRect(0, 0, laserCanvas.width, laserCanvas.height);

  if (laserTrail.length > 1) {
    for (let i = 1; i < laserTrail.length; i++) {
      const p1 = laserTrail[i - 1];
      const p2 = laserTrail[i];
      const age = now - p2.time;
      const life = Math.max(0, 1 - age / maxAge);

      laserCtx.beginPath();
      laserCtx.moveTo(p1.x, p1.y);
      laserCtx.lineTo(p2.x, p2.y);
      laserCtx.strokeStyle = `rgba(239, 68, 68, ${life * 0.85})`;
      laserCtx.lineWidth = Math.max(2, life * 8);
      laserCtx.lineCap = 'round';
      laserCtx.stroke();
    }
  }

  // Яскраве світне ядро лазерної точки на кінці курсора
  if (laserTrail.length > 0) {
    const head = laserTrail[laserTrail.length - 1];
    laserCtx.beginPath();
    laserCtx.arc(head.x, head.y, 7, 0, Math.PI * 2);
    laserCtx.fillStyle = 'rgba(239, 68, 68, 0.35)';
    laserCtx.fill();

    laserCtx.beginPath();
    laserCtx.arc(head.x, head.y, 3.5, 0, Math.PI * 2);
    laserCtx.fillStyle = '#ffffff';
    laserCtx.fill();
  }

  laserAnimFrame = requestAnimationFrame(renderLaserLoop);
}

// Клавіша Esc вимикає активний прожектор або указку
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (isLaserPointerActive) toggleLaserPointer();
    if (isReadingGuideActive) toggleReadingGuide();
  }
});