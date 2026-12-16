// =========================================================
// МОДУЛЬ «ФІЗХВИЛИНКА: ЛОВЕЦЬ КУЛЬОК» (AR-гра через камеру)
// =========================================================

let warmupStream = null;
let warmupAnimId = null;
let warmupTimerId = null;
let warmupIsRunning = false;

let warmupScore = 0;
let warmupTimeLeft = 45;
let warmupDuration = 45;

let warmupBubbles = [];
let warmupParticles = [];
let warmupLastSpawn = 0;

// Допоміжний прихований canvas для розпізнавання руху (низька роздільність для швидкості)
const motionCanvas = document.createElement('canvas');
const motionCtx = motionCanvas.getContext('2d', { willReadFrequently: true });
const MOTION_W = 160;
const MOTION_H = 120;
motionCanvas.width = MOTION_W;
motionCanvas.height = MOTION_H;
let prevFrameData = null;

const BUBBLE_COLORS = [
  { fill: 'rgba(56, 189, 248, 0.72)', stroke: '#0284c7', pop: '#38bdf8' },
  { fill: 'rgba(244, 114, 182, 0.72)', stroke: '#db2777', pop: '#f472b6' },
  { fill: 'rgba(74, 222, 128, 0.72)', stroke: '#16a34a', pop: '#4ade80' },
  { fill: 'rgba(250, 204, 21, 0.75)', stroke: '#ca8a04', pop: '#facc15' },
  { fill: 'rgba(167, 139, 250, 0.72)', stroke: '#7c3aed', pop: '#a78bfa' }
];

// Відкриття / закриття віджета фізхвилинки
function openWarmupGameWidget() {
  const widget = document.getElementById('widget-warmup');
  if (!widget) return;

  const isCurrentlyHidden = widget.classList.contains('hidden');
  if (typeof toggleWidget === 'function') {
    toggleWidget('widget-warmup');
  } else {
    widget.classList.toggle('hidden');
  }

  if (!isCurrentlyHidden) {
    stopWarmupGame();
  }
}

// Зміна тривалості раунду (45 або 60 сек)
function setWarmupDuration(sec, btnEl) {
  warmupDuration = sec;
  if (!warmupIsRunning) {
    warmupTimeLeft = sec;
    updateWarmupHUD();
  }
  document.querySelectorAll('.warmup-dur-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
}

// Запуск камери та ігрового циклу
async function startWarmupGame() {
  const video = document.getElementById('warmup-video');
  const canvas = document.getElementById('warmup-canvas');
  const statusEl = document.getElementById('warmup-status-msg');
  const overlayEl = document.getElementById('warmup-start-overlay');
  if (!video || !canvas) return;

  if (overlayEl) overlayEl.classList.add('hidden');
  if (statusEl) statusEl.textContent = 'Підключаємо камеру...';

  // Скидаємо параметри гри
  warmupScore = 0;
  warmupTimeLeft = warmupDuration;
  warmupBubbles = [];
  warmupParticles = [];
  prevFrameData = null;
  updateWarmupHUD();

  try {
    if (!warmupStream) {
      warmupStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });
    }
    video.srcObject = warmupStream;
    await video.play();
    if (statusEl) statusEl.textContent = 'Махайте руками, щоб ловити кульки!';
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = 'Камеру не знайдено — лопайте кульки дотиком по екрану!';
    }
  }

  warmupIsRunning = true;
  warmupLastSpawn = performance.now();

  // Таймер зворотного відліку
  clearInterval(warmupTimerId);
  warmupTimerId = setInterval(() => {
    if (!warmupIsRunning) return;
    warmupTimeLeft--;
    updateWarmupHUD();
    if (warmupTimeLeft <= 0) {
      finishWarmupGame();
    }
  }, 1000);

  // Дозволяємо також лопання кліком/дотиком по полотну
  canvas.onpointerdown = (e) => {
    if (!warmupIsRunning) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;
    popBubblesAtPoint(px, py, 45);
  };

  cancelAnimationFrame(warmupAnimId);
  warmupLoop(performance.now());
}

// Завершення раунду з підсумком
function finishWarmupGame() {
  warmupIsRunning = false;
  clearInterval(warmupTimerId);
  cancelAnimationFrame(warmupAnimId);

  playWarmupVictorySound();

  const overlayEl = document.getElementById('warmup-start-overlay');
  const titleEl = document.getElementById('warmup-overlay-title');
  const subEl = document.getElementById('warmup-overlay-sub');
  const startBtn = document.getElementById('warmup-start-btn');

  if (titleEl) titleEl.textContent = `🎉 Молодці! Зловлено кульок: ${warmupScore}`;
  if (subEl) subEl.textContent = 'Чудова розминка! Можна повертатися до уроку або зіграти ще раз.';
  if (startBtn) startBtn.innerHTML = '<i class="ph-duotone ph-arrows-clockwise"></i> Зіграти ще раз';
  if (overlayEl) overlayEl.classList.remove('hidden');
}

// Повна зупинка гри та вимкнення камери при закритті віджета
function stopWarmupGame() {
  warmupIsRunning = false;
  clearInterval(warmupTimerId);
  cancelAnimationFrame(warmupAnimId);

  if (warmupStream) {
    warmupStream.getTracks().forEach(track => track.stop());
    warmupStream = null;
  }

  const video = document.getElementById('warmup-video');
  if (video) video.srcObject = null;
  prevFrameData = null;
}

// Головний кадр анімації (відео + розпізнавання руху + кульки)
function warmupLoop(now) {
  if (!warmupIsRunning) return;

  const video = document.getElementById('warmup-video');
  const canvas = document.getElementById('warmup-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Підлаштовуємо розмір полотна під контейнер
  if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
    canvas.width = canvas.clientWidth || 640;
    canvas.height = canvas.clientHeight || 420;
  }

  const W = canvas.width;
  const H = canvas.height;

  // 1. Малюємо дзеркальне відео з камери або м'який фон
  ctx.clearRect(0, 0, W, H);
  let motionGrid = null;

  if (video && video.readyState >= 2) {
    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, W, H);
    ctx.restore();

    // Аналізуємо рух у дзеркальному відображенні
    motionCtx.save();
    motionCtx.translate(MOTION_W, 0);
    motionCtx.scale(-1, 1);
    motionCtx.drawImage(video, 0, 0, MOTION_W, MOTION_H);
    motionCtx.restore();

    const currFrame = motionCtx.getImageData(0, 0, MOTION_W, MOTION_H).data;
    if (prevFrameData) {
      motionGrid = currFrame;
    }
    // Зберігаємо копію поточного кадру для порівняння на наступному кроці
    if (!prevFrameData) {
      prevFrameData = new Uint8ClampedArray(currFrame);
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(1, '#dcfce7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // 2. Створюємо нові кульки кожні 0.85 секунди
  if (now - warmupLastSpawn > 850 && warmupBubbles.length < 9) {
    warmupLastSpawn = now;
    const radius = 26 + Math.random() * 14;
    const color = BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)];
    warmupBubbles.push({
      x: radius + 20 + Math.random() * (W - radius * 2 - 40),
      y: -radius,
      r: radius,
      vy: 1.5 + Math.random() * 1.6,
      wobblePhase: Math.random() * Math.PI * 2,
      color
    });
  }

  // 3. Оновлюємо та перевіряємо зіткнення кульок із рухом рук
  for (let i = warmupBubbles.length - 1; i >= 0; i--) {
    const b = warmupBubbles[i];
    b.y += b.vy;
    b.wobblePhase += 0.05;
    b.x += Math.sin(b.wobblePhase) * 0.9;

    // Видаляємо кульку, якщо вона впала за нижній край
    if (b.y - b.r > H) {
      warmupBubbles.splice(i, 1);
      continue;
    }

    // Перевіряємо рух камери в зоні цієї кульки
    if (motionGrid && prevFrameData && checkMotionInBubble(b, W, H, motionGrid, prevFrameData)) {
      spawnPopParticles(b.x, b.y, b.color.pop);
      playBubblePopSound();
      warmupScore++;
      updateWarmupHUD();
      warmupBubbles.splice(i, 1);
      continue;
    }

    // Малюємо мильну кульку з відблиском
    drawSoapBubble(ctx, b);
  }

  // Оновлюємо попередній кадр для наступного циклу
  if (motionGrid && prevFrameData) {
    prevFrameData.set(motionGrid);
  }

  // 4. Малюємо конфеті-частинки після лопання
  for (let i = warmupParticles.length - 1; i >= 0; i--) {
    const p = warmupParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.15;
    p.life -= 0.04;
    if (p.life <= 0) {
      warmupParticles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  warmupAnimId = requestAnimationFrame(warmupLoop);
}

// Перевірка інтенсивності руху пікселів усередині кола кульки
function checkMotionInBubble(bubble, canvasW, canvasH, curr, prev) {
  const scaleX = MOTION_W / canvasW;
  const scaleY = MOTION_H / canvasH;

  const cx = Math.floor(bubble.x * scaleX);
  const cy = Math.floor(bubble.y * scaleY);
  const rx = Math.max(3, Math.floor(bubble.r * scaleX));
  const ry = Math.max(3, Math.floor(bubble.r * scaleY));

  const minX = Math.max(0, cx - rx);
  const maxX = Math.min(MOTION_W - 1, cx + rx);
  const minY = Math.max(0, cy - ry);
  const maxY = Math.min(MOTION_H - 1, cy + ry);

  let changedPixels = 0;
  let totalPixels = 0;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const idx = (y * MOTION_W + x) * 4;
      const diff =
        Math.abs(curr[idx] - prev[idx]) +
        Math.abs(curr[idx + 1] - prev[idx + 1]) +
        Math.abs(curr[idx + 2] - prev[idx + 2]);

      totalPixels++;
      if (diff > 75) {
        changedPixels++;
      }
    }
  }

  // Якщо понад 22% пікселів у зоні кульки змінилися — рука торкнулася кульки!
  return totalPixels > 0 && changedPixels / totalPixels > 0.22;
}

function popBubblesAtPoint(px, py, hitRadius) {
  for (let i = warmupBubbles.length - 1; i >= 0; i--) {
    const b = warmupBubbles[i];
    const dist = Math.hypot(b.x - px, b.y - py);
    if (dist <= b.r + hitRadius) {
      spawnPopParticles(b.x, b.y, b.color.pop);
      playBubblePopSound();
      warmupScore++;
      updateWarmupHUD();
      warmupBubbles.splice(i, 1);
    }
  }
}

function drawSoapBubble(ctx, b) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fillStyle = b.color.fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = b.color.stroke;
  ctx.stroke();

  // Білий блік на кульці
  ctx.beginPath();
  ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fill();
  ctx.restore();
}

function spawnPopParticles(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
    const speed = 2 + Math.random() * 3.5;
    warmupParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      size: 3 + Math.random() * 3,
      color,
      life: 1.0
    });
  }
}

function updateWarmupHUD() {
  const scoreEl = document.getElementById('warmup-score-val');
  const timeEl = document.getElementById('warmup-time-val');
  if (scoreEl) scoreEl.textContent = warmupScore;
  if (timeEl) timeEl.textContent = warmupTimeLeft + ' с';
}

// Звук лопання кульки (Web Audio API)
function playBubblePopSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(780, ctx.currentTime + 0.09);

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
  } catch (e) {}
}

// Фінальний веселий акорд
function playWarmupVictorySound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1);
      gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.1);
      osc.stop(ctx.currentTime + i * 0.1 + 0.48);
    });
  } catch (e) {}
}