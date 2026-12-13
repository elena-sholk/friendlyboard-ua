// ==========================================================================
// ВІДЖЕТ «СВІТЛОФОР ТИШІ ТА РОЗУМНИЙ ШУМОМІР» (WEB AUDIO API)
// ==========================================================================

const NOISE_MODES = {
  silence: {
    threshold: 28,
    rule: '🤫 Працюємо самостійно в тиші. Якщо потрібна допомога — підніми руку.',
    color: '#ef4444'
  },
  whisper: {
    threshold: 48,
    rule: '🗣️ Говоримо пошепки лише зі своїм сусідом по парті.',
    color: '#f59e0b'
  },
  groups: {
    threshold: 68,
    rule: '💬 Обговорюємо завдання в групі дружнім, спокійним голосом.',
    color: '#10b981'
  },
  free: {
    threshold: 88,
    rule: '🎉 Вільне спілкування та обмін враженнями!',
    color: '#3b82f6'
  }
};

let currentNoiseMode = 'silence';
let noiseStream = null;
let noiseAudioCtx = null;
let noiseAnalyser = null;
let noiseAnimFrame = null;
let noiseIsRunning = false;

let noiseBellEnabled = true;
let overLimitSeconds = 0;
let lastBellTimestamp = 0;

let quietStreakSeconds = 0;
let quietStarsCount = 0;
let noiseSecondTimer = null;

function setNoiseMode(modeKey, btnEl) {
  currentNoiseMode = modeKey;
  const config = NOISE_MODES[modeKey];
  if (!config) return;

  document.querySelectorAll('.noise-mode-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  const banner = document.getElementById('noise-rule-banner');
  const thresholdLine = document.getElementById('noise-threshold-line');

  if (banner) banner.textContent = config.rule;
  if (thresholdLine) thresholdLine.style.left = `${config.threshold}%`;

  overLimitSeconds = 0;
}

function toggleNoiseBell() {
  noiseBellEnabled = !noiseBellEnabled;
  const btn = document.getElementById('noise-bell-toggle');
  if (btn) {
    btn.textContent = noiseBellEnabled ? '🔔 Сигнал: Увімк.' : '🔕 Сигнал: Вимк.';
  }
}

function playGentleNoiseWarning() {
  if (!noiseBellEnabled) return;
  const nowMs = Date.now();
  // Захист від спаму: дзвіночок лунає не частіше ніж раз на 15 секунд
  if (nowMs - lastBellTimestamp < 15000) return;
  lastBellTimestamp = nowMs;

  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = typeof ensureAudioContext === 'function' ? ensureAudioContext() : new Ctx();
  if (!ctx) return;

  const now = ctx.currentTime;
  [587.33, 440.0].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.25);

    gain.gain.setValueAtTime(0.001, now + idx * 0.25);
    gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.25 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.25 + 0.85);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.25);
    osc.stop(now + idx * 0.25 + 0.9);
  });
}

async function toggleNoiseMonitor() {
  if (noiseIsRunning) {
    stopNoiseMonitor();
  } else {
    await startNoiseMonitor();
  }
}

async function startNoiseMonitor() {
  const statusText = document.getElementById('noise-status-text');
  const toggleBtn = document.getElementById('noise-toggle-btn');

  try {
    noiseStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    const Ctx = window.AudioContext || window.webkitAudioContext;
    noiseAudioCtx = new Ctx();
    const source = noiseAudioCtx.createMediaStreamSource(noiseStream);

    noiseAnalyser = noiseAudioCtx.createAnalyser();
    noiseAnalyser.fftSize = 256;
    noiseAnalyser.smoothingTimeConstant = 0.8;
    source.connect(noiseAnalyser);

    noiseIsRunning = true;
    overLimitSeconds = 0;
    quietStreakSeconds = 0;

    if (toggleBtn) toggleBtn.textContent = '⏹️ Зупинити шумомір';
    if (statusText) statusText.textContent = '🟢 Рівень у нормі';

    let latestPercent = 0;
    const dataArray = new Uint8Array(noiseAnalyser.frequencyBinCount);

    const updateMeter = () => {
      if (!noiseIsRunning) return;
      noiseAnalyser.getByteFrequencyData(dataArray);

      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      const avg = sum / dataArray.length;
      // Нормалізуємо чутливість для шкільного класу (0–100%)
      latestPercent = Math.min(100, Math.round((avg / 115) * 100));

      const barFill = document.getElementById('noise-bar-fill');
      const percentEl = document.getElementById('noise-db-percent');
      const threshold = NOISE_MODES[currentNoiseMode].threshold;

      if (barFill) {
        barFill.style.width = `${latestPercent}%`;
        if (latestPercent <= threshold * 0.8) {
          barFill.style.backgroundColor = '#22c55e'; // Зелений — чудово
        } else if (latestPercent <= threshold) {
          barFill.style.backgroundColor = '#eab308'; // Жовтий — на межі
        } else {
          barFill.style.backgroundColor = '#ef4444'; // Червоний — занадто гучно
        }
      }

      if (percentEl) percentEl.textContent = `${latestPercent}%`;
      if (statusText) {
        if (latestPercent > threshold) {
          statusText.textContent = '🔴 Занадто гучно для цього режиму!';
        } else if (latestPercent > threshold * 0.8) {
          statusText.textContent = '🟡 Наближаємось до межі...';
        } else {
          statusText.textContent = '🟢 Клас тримає чудовий ритм';
        }
      }

      noiseAnimFrame = requestAnimationFrame(updateMeter);
    };

    updateMeter();

    // Раз на секунду перевіряємо тривалість шуму та нараховуємо зірочки тиші
    noiseSecondTimer = setInterval(() => {
      if (!noiseIsRunning) return;
      const threshold = NOISE_MODES[currentNoiseMode].threshold;

      if (latestPercent > threshold) {
        overLimitSeconds++;
        quietStreakSeconds = 0;
        // Якщо шум тримається довше 3 секунд — м'яко нагадуємо дзвіночком
        if (overLimitSeconds >= 3) {
          playGentleNoiseWarning();
          overLimitSeconds = 0;
        }
      } else {
        overLimitSeconds = 0;
        quietStreakSeconds++;
        // Кожні 60 секунд спокійної роботи — +1 зірочка тиші
        if (quietStreakSeconds >= 60) {
          quietStreakSeconds = 0;
          quietStarsCount++;
          const starsEl = document.getElementById('noise-stars-count');
          if (starsEl) starsEl.textContent = quietStarsCount;
        }
      }
    }, 1000);
  } catch (err) {
    if (statusText) {
      statusText.textContent = '⚠️ Немає доступу до мікрофона';
    }
  }
}

function stopNoiseMonitor() {
  noiseIsRunning = false;

  if (noiseAnimFrame) {
    cancelAnimationFrame(noiseAnimFrame);
    noiseAnimFrame = null;
  }
  if (noiseSecondTimer) {
    clearInterval(noiseSecondTimer);
    noiseSecondTimer = null;
  }
  if (noiseStream) {
    noiseStream.getTracks().forEach(track => track.stop());
    noiseStream = null;
  }
  if (noiseAudioCtx) {
    noiseAudioCtx.close().catch(() => {});
    noiseAudioCtx = null;
  }

  const barFill = document.getElementById('noise-bar-fill');
  const percentEl = document.getElementById('noise-db-percent');
  const statusText = document.getElementById('noise-status-text');
  const toggleBtn = document.getElementById('noise-toggle-btn');

  if (barFill) {
    barFill.style.width = '0%';
    barFill.style.backgroundColor = '#22c55e';
  }
  if (percentEl) percentEl.textContent = '0%';
  if (statusText) statusText.textContent = '🎙️ Мікрофон вимкнено';
  if (toggleBtn) toggleBtn.textContent = '🎙️ Увімкнути контроль шуму';
}