// =========================================================
// МОДУЛЬ «УКРИТТЯ» (М'який сигнал + 2-разова озвучка + контроль)
// =========================================================

const EVACUATION_TRACKS = [
  'assets/audio/evacuation1.m4a',
  'assets/audio/evacuation2.m4a',
  'assets/audio/evacuation3.m4a'
];

let safetyAudio = null;
let safetyMutedByDefault = false;
let safetyPlayCount = 0;
const SAFETY_MAX_REPEATS = 2; // Рівно 2 рази у циклі
let lastSafetyTrackIndex = -1;

let safetyRepeatTimeout = null;
let safetyIntroTimeout = null;
let safetyTimerInterval = null;
let safetySeconds = 0;
let safetyWakeLock = null;

// Відкриття / закриття віджета укриття
function openSafetyShelterMode() {
  const widget = document.getElementById('widget-safety');
  if (!widget) return;

  const isCurrentlyHidden = widget.classList.contains('hidden');
  if (typeof toggleWidget === 'function') {
    toggleWidget('widget-safety');
  } else {
    widget.classList.toggle('hidden');
  }

  if (isCurrentlyHidden) {
    startSafetyTimer();
    requestSafetyWakeLock();

    if (!safetyMutedByDefault) {
      startEvacuationSequence();
    } else {
      setSafetyStatus('🔇 Відкрито без звуку. Натисніть «Озвучити», якщо потрібно.');
      updateSafetyControlsUI('stopped');
    }
  } else {
    stopSafetyShelterMode();
  }
}

// Повна зупинка при закритті віджета
function stopSafetyShelterMode() {
  stopEvacuationVoice();
  stopSafetyTimer();
  releaseSafetyWakeLock();
}

// М'який спокійний звуковий сигнал перед початком мовлення
function playGentleAttentionChime() {
  try {
    // Якщо доступний генератор зі звукового віджета — використовуємо спокійний дзвін тиші
    if (typeof playSchoolSignal === 'function') {
      playSchoolSignal('bowl');
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Теплий м'який акорд (До - Мі - Соль)
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);

      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.12 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 1.4);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 1.45);
    });
  } catch (e) {
    // Якщо браузер блокує звук до кліку — ігноруємо
  }
}

// Запуск повного циклу: спокійний сигнал -> 2 повтори випадкової озвучки
function startEvacuationSequence() {
  stopEvacuationVoice();
  safetyPlayCount = 0;

  // Обираємо випадковий трек (не такий, як минулого разу)
  let nextIndex;
  do {
    nextIndex = Math.floor(Math.random() * EVACUATION_TRACKS.length);
  } while (EVACUATION_TRACKS.length > 1 && nextIndex === lastSafetyTrackIndex);
  lastSafetyTrackIndex = nextIndex;

  safetyAudio = new Audio(EVACUATION_TRACKS[nextIndex]);

  // Подія завершення одного програвання
  safetyAudio.onended = () => {
    if (safetyPlayCount < SAFETY_MAX_REPEATS) {
      setSafetyStatus(`Пауза перед повтором (прозвучало ${safetyPlayCount} з ${SAFETY_MAX_REPEATS})...`);
      safetyRepeatTimeout = setTimeout(() => {
        playNextSafetyRepeat();
      }, 3000); // 3 секунди спокійної паузи між повторами
    } else {
      setSafetyStatus('✅ Інструкцію озвучено двічі. Прямуємо в укриття.');
      updateSafetyControlsUI('stopped');
    }
  };

  setSafetyStatus('🔔 Звуковий сигнал уваги...');
  updateSafetyControlsUI('playing');
  playGentleAttentionChime();

  // Через 1.5 секунди після дзвіночка вмикається голос
  safetyIntroTimeout = setTimeout(() => {
    playNextSafetyRepeat();
  }, 1500);
}

function playNextSafetyRepeat() {
  if (!safetyAudio) return;
  safetyPlayCount++;
  safetyAudio.currentTime = 0;

  safetyAudio.play()
    .then(() => {
      setSafetyStatus(`🎙️ Озвучка інструкції (повтор ${safetyPlayCount} із ${SAFETY_MAX_REPEATS})`);
      updateSafetyControlsUI('playing');
    })
    .catch(() => {
      setSafetyStatus('Натисніть «Озвучити», щоб увімкнути голосовий супровід.');
      updateSafetyControlsUI('stopped');
    });
}

// Кнопка «Пауза / Продовжити»
function togglePauseEvacuationVoice() {
  if (!safetyAudio) {
    startEvacuationSequence();
    return;
  }

  // Якщо зараз триває вступний дзвіночок або 3-секундна пауза між повторами
  if (safetyIntroTimeout || safetyRepeatTimeout) {
    clearTimeout(safetyIntroTimeout);
    clearTimeout(safetyRepeatTimeout);
    safetyIntroTimeout = null;
    safetyRepeatTimeout = null;
    setSafetyStatus('⏸️ Озвучку поставлено на паузу.');
    updateSafetyControlsUI('paused');
    return;
  }

  if (safetyAudio.paused) {
    // Якщо трек ще не розпочався (була пауза на вступі) або стоїть на паузі
    if (safetyPlayCount === 0) {
      playNextSafetyRepeat();
    } else {
      safetyAudio.play();
      setSafetyStatus(`🎙️ Озвучка інструкції (повтор ${safetyPlayCount} із ${SAFETY_MAX_REPEATS})`);
      updateSafetyControlsUI('playing');
    }
  } else {
    safetyAudio.pause();
    setSafetyStatus('⏸️ Озвучку поставлено на паузу.');
    updateSafetyControlsUI('paused');
  }
}

// Кнопка «Вимкнути звук / Стоп»
function stopEvacuationVoice() {
  clearTimeout(safetyIntroTimeout);
  clearTimeout(safetyRepeatTimeout);
  safetyIntroTimeout = null;
  safetyRepeatTimeout = null;

  if (safetyAudio) {
    safetyAudio.pause();
    safetyAudio.currentTime = 0;
    safetyAudio = null;
  }
  safetyPlayCount = 0;
  setSafetyStatus('🔇 Звук вимкнено.');
  updateSafetyControlsUI('stopped');
}

// Перемикач «Автозвук при відкритті»
function toggleSafetyAutoMute() {
  safetyMutedByDefault = !safetyMutedByDefault;
  const muteBtn = document.getElementById('safety-automute-btn');
  if (muteBtn) {
    muteBtn.innerHTML = safetyMutedByDefault
      ? '<i class="ph-duotone ph-speaker-slash"></i> Автозвук: Вимк.'
      : '<i class="ph-duotone ph-speaker-high"></i> Автозвук: Увімк.';
  }
  if (safetyMutedByDefault) {
    stopEvacuationVoice();
  }
}

function setSafetyStatus(text) {
  const statusEl = document.getElementById('safety-audio-status');
  if (statusEl) statusEl.textContent = text;
}

// Оновлення вигляду кнопок керування
function updateSafetyControlsUI(state) {
  const pauseBtn = document.getElementById('safety-pause-btn');
  const stopBtn = document.getElementById('safety-stop-btn');
  if (!pauseBtn || !stopBtn) return;

  if (state === 'playing') {
    pauseBtn.innerHTML = '<i class="ph-duotone ph-pause"></i> Пауза';
    stopBtn.disabled = false;
    stopBtn.style.opacity = '1';
  } else if (state === 'paused') {
    pauseBtn.innerHTML = '<i class="ph-duotone ph-play"></i> Продовжити';
    stopBtn.disabled = false;
    stopBtn.style.opacity = '1';
  } else {
    pauseBtn.innerHTML = '<i class="ph-duotone ph-play"></i> Озвучити';
    stopBtn.disabled = true;
    stopBtn.style.opacity = '0.5';
  }
}

// Таймер перебування в укритті
function startSafetyTimer() {
  stopSafetyTimer();
  safetySeconds = 0;
  updateSafetyTimerDisplay();
  safetyTimerInterval = setInterval(() => {
    safetySeconds++;
    updateSafetyTimerDisplay();
  }, 1000);
}

function stopSafetyTimer() {
  if (safetyTimerInterval) {
    clearInterval(safetyTimerInterval);
    safetyTimerInterval = null;
  }
}

function updateSafetyTimerDisplay() {
  const el = document.getElementById('safety-timer-display');
  if (!el) return;
  const mins = String(Math.floor(safetySeconds / 60)).padStart(2, '0');
  const secs = String(safetySeconds % 60).padStart(2, '0');
  el.textContent = `${mins}:${secs}`;
}

// Заборона вимкнення екрана (Screen Wake Lock API)
async function requestSafetyWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      safetyWakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (err) {}
}

function releaseSafetyWakeLock() {
  if (safetyWakeLock) {
    safetyWakeLock.release().catch(() => {});
    safetyWakeLock = null;
  }
}