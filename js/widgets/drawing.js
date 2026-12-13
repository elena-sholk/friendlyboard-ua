// ==========================================================================
// ВІДЖЕТ «МАЛЮВАННЯ»: ІНТЕРАКТИВНА МІНІ-ДОШКА ДЛЯ УРОКУ
// ==========================================================================
let drawingState = {
  color: '#1e293b',
  size: 4,
  tool: 'pen', // 'pen' або 'eraser'
  paper: 'plain', // 'plain', 'grid', 'lines'
  isDrawing: false
};

function initDrawingWidget() {
  const canvas = document.getElementById('drawing-canvas');
  if (!canvas || canvas.dataset.drawReady === 'true') return;
  canvas.dataset.drawReady = 'true';

  const ctx = canvas.getContext('2d');

  // Підлаштовуємо внутрішню роздільну здатність полотна без втрати малюнка
  function syncCanvasResolution() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    if (canvas.width !== Math.round(rect.width) || canvas.height !== Math.round(rect.height)) {
      const tempImg = canvas.width > 0 && canvas.height > 0 ? canvas.toDataURL() : null;
      canvas.width = Math.round(rect.width);
      canvas.height = Math.round(rect.height);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (tempImg) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0);
        img.src = tempImg;
      }
    }
  }

  // Відстежуємо зміну розміру вікна віджета
  const resizeObserver = new ResizeObserver(() => {
    syncCanvasResolution();
  });
  resizeObserver.observe(canvas);

  function getCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    syncCanvasResolution();

    drawingState.isDrawing = true;
    canvas.setPointerCapture(e.pointerId);

    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);

    // Малюємо крапку при одиночному торканні
    applyStrokeStyle(ctx);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drawingState.isDrawing) return;
    e.stopPropagation();

    const { x, y } = getCoords(e);
    applyStrokeStyle(ctx);
    ctx.lineTo(x, y);
    ctx.stroke();
  });

  function stopDrawing(e) {
    if (!drawingState.isDrawing) return;
    drawingState.isDrawing = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (err) {}
    ctx.closePath();

    if (typeof captureCurrentPageState === 'function') {
      captureCurrentPageState();
    }
  }

  canvas.addEventListener('pointerup', stopDrawing);
  canvas.addEventListener('pointercancel', stopDrawing);
}

function applyStrokeStyle(ctx) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (drawingState.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = Math.max(18, drawingState.size * 3.5);
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = drawingState.color;
    ctx.lineWidth = drawingState.size;
  }
}

function setDrawingColor(color, btnEl) {
  drawingState.tool = 'pen';
  drawingState.color = color;

  document.querySelectorAll('.draw-color-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.draw-tool-btn').forEach(b => b.classList.remove('active'));

  if (btnEl) btnEl.classList.add('active');
  const penBtn = document.getElementById('draw-tool-pen');
  if (penBtn) penBtn.classList.add('active');
}

function setDrawingSize(size, btnEl) {
  drawingState.size = size;
  document.querySelectorAll('.draw-size-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
}

function setDrawingTool(tool, btnEl) {
  drawingState.tool = tool;
  document.querySelectorAll('.draw-tool-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
}

function setDrawingPaper(paperType, btnEl) {
  drawingState.paper = paperType;
  const wrapper = document.getElementById('drawing-canvas-wrapper');
  if (!wrapper) return;

  wrapper.classList.remove('paper-plain', 'paper-grid', 'paper-lines');
  wrapper.classList.add(`paper-${paperType}`);

  document.querySelectorAll('.draw-paper-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  if (typeof captureCurrentPageState === 'function') {
    captureCurrentPageState();
  }
}

function clearDrawingCanvas() {
  const canvas = document.getElementById('drawing-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (typeof captureCurrentPageState === 'function') {
    captureCurrentPageState();
  }
}

function saveDrawingAsImage() {
  const canvas = document.getElementById('drawing-canvas');
  if (!canvas) return;

  // Створюємо тимчасове полотно з білим фоном, щоб малюнок зберігся охайно
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = canvas.width;
  exportCanvas.height = canvas.height;
  const eCtx = exportCanvas.getContext('2d');

  eCtx.fillStyle = '#ffffff';
  eCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  eCtx.drawImage(canvas, 0, 0);

  const link = document.createElement('a');
  link.download = `Малюнок_уроку_${new Date().toLocaleDateString('uk-UA')}.png`;
  link.href = exportCanvas.toDataURL('image/png');
  link.click();
}

// Збереження та відновлення малюнка для поточної сторінки уроку
function getDrawingStateData() {
  const canvas = document.getElementById('drawing-canvas');
  if (!canvas || canvas.width === 0) return null;
  return {
    dataUrl: canvas.toDataURL('image/png'),
    paper: drawingState.paper
  };
}

function restoreDrawingStateData(saved) {
  const canvas = document.getElementById('drawing-canvas');
  const wrapper = document.getElementById('drawing-canvas-wrapper');
  if (!canvas || !wrapper) return;

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const paperType = saved?.paper || 'plain';
  drawingState.paper = paperType;
  wrapper.classList.remove('paper-plain', 'paper-grid', 'paper-lines');
  wrapper.classList.add(`paper-${paperType}`);

  if (saved?.dataUrl) {
    const img = new Image();
    img.onload = () => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(img, 0, 0);
    };
    img.src = saved.dataUrl;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initDrawingWidget();
});