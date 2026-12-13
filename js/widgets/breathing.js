// ==========================================================================
// ВІДЖЕТ «СЕНСОРНЕ ДИХАННЯ»: САМОРЕГУЛЯЦІЯ ТА ЗНЯТТЯ СТРЕСУ ДЛЯ УЧНІВ
// ==========================================================================

const BREATHING_MODES = {
  calm: {
    name: 'Спокійне дихання (4-2-6)',
    phases: [
      { label: '🌬️ Повільний вдих носом...', seconds: 4, scale: 2.15, color: '#38bdf8', tone: 'up' },
      { label: '✨ Затримайте повітря...', seconds: 2, scale: 2.15, color: '#818cf8', tone: 'hold' },
      { label: '🍃 Довгий спокійний видих...', seconds: 6, scale: 1.0, color: '#4ade80', tone: 'down' }
    ]
  },
  box: {
    name: 'Дихання по квадрату (4-4-4-4)',
    phases: [
      { label: '🌬️ Вдих на 4 рахунки...', seconds: 4, scale: 2.15, color: '#38bdf8', tone: 'up' },
      { label: '⏸️ Пауза (тримаємо)...', seconds: 4, scale: 2.15, color: '#a78bfa', tone: 'hold' },
      { label: '🍃 Плавний видих...', seconds: 4, scale: 1.0, color: '#34d399', tone: 'down' },
      { label: '🌿 Відпочинок перед вдихом...', seconds: 4, scale: 1.0, color: '#94a3b8', tone: 'hold' }
    ]
  },
  balloon: {
    name: 'Надуваємо кульку (для 1–2 класу)',
    phases: [
      { label: '🎈 Надуваємо велику кульку!', seconds: 3, scale: 2.25, color: '#f472b6', tone: 'up' },
      { label: '✨ Тримаємо кульку...', seconds: 1, scale: 2.25, color: '#fb923c', tone: 'hold' },
      { label: '💨 Повільно здуваємо: ш-ш-ш...', seconds: 4, scale: 1.0, color: '#60a5fa', tone: 'down' }
    ]
  }
};

let currentBreathingMode = 'calm';
let breathingRunning = false;
let breathingTickInterval = null;
let breathingPhaseIdx = 0;
let breathingSecondsLeft = 0;
let breathingCompletedCycles = 0;
let breathingSoundEnabled = true;

function selectBreathingMode(modeKey, btnEl) {
  currentBreathingMode = modeKey;
  document.querySelectorAll('.breath-mode-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  if (breathingRunning) {
    stopBreathingExercise();
    startBreathingExercise();
  } else {
    const textEl = document.getElementById('breathing-text');
    if (textEl) textEl.textContent = BREATHING_MODES[modeKey].name;
  }
}

function toggleBreathingSound() {
  breathingSoundEnabled = !breathingSoundEnabled;
  const btn = document.getElementById('breathing-sound-toggle');
  if (btn) {
    btn.textContent = breathingSoundEnabled ? '🔔 Звук: Увімк.' : '🔕 Звук: Вимк.';
  }
}

function playBreathingCue(toneType, durationSec) {
  if (!breathingSoundEnabled) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;

  const ctx = typeof ensureAudioContext === 'function' ? ensureAudioContext() : new Ctx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';

  if (toneType === 'up') {
    osc.frequency.setValueAtTime(261.63, now);
    osc.frequency.exponentialRampToValueAtTime(392.0, now + durationSec);
  } else if (toneType === 'down') {
    osc.frequency.setValueAtTime(392.0, now);
    osc.frequency.exponentialRampToValueAtTime(220.0, now + durationSec);
  } else {
    osc.frequency.setValueAtTime(329.63, now);
  }

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.07, now + 0.15);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + Math.min(durationSec, 2.5));

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + Math.min(durationSec, 2.6));
}

function toggleBreathingExercise() {
  if (breathingRunning) {
    stopBreathingExercise();
  } else {
    startBreathingExercise();
  }
}

function startBreathingExercise() {
  breathingRunning = true;
  breathingPhaseIdx = 0;
  breathingCompletedCycles = 0;

  const startBtn = document.getElementById('breathing-start-btn');
  const cyclesEl = document.getElementById('breathing-cycles');
  if (startBtn) startBtn.textContent = '⏹️ Зупинити';
  if (cyclesEl) cyclesEl.textContent = 'Циклів: 0';

  runBreathingPhase();

  breathingTickInterval = setInterval(() => {
    if (!breathingRunning) return;
    breathingSecondsLeft--;

    const numEl = document.getElementById('breathing-timer-num');
    if (breathingSecondsLeft > 0) {
      if (numEl) numEl.textContent = breathingSecondsLeft;
    } else {
      const mode = BREATHING_MODES[currentBreathingMode];
      breathingPhaseIdx++;
      if (breathingPhaseIdx >= mode.phases.length) {
        breathingPhaseIdx = 0;
        breathingCompletedCycles++;
        if (cyclesEl) cyclesEl.textContent = `Циклів: ${breathingCompletedCycles}`;
      }
      runBreathingPhase();
    }
  }, 1000);
}

function runBreathingPhase() {
  const mode = BREATHING_MODES[currentBreathingMode];
  const phase = mode.phases[breathingPhaseIdx];
  breathingSecondsLeft = phase.seconds;

  const circle = document.getElementById('breathing-circle');
  const halo = document.getElementById('breathing-halo');
  const textEl = document.getElementById('breathing-text');
  const numEl = document.getElementById('breathing-timer-num');

  if (textEl) textEl.textContent = phase.label;
  if (numEl) numEl.textContent = phase.seconds;

  if (circle) {
    circle.style.transition = `transform ${phase.seconds}s ease-in-out, background-color 0.6s ease`;
    circle.style.transform = `scale(${phase.scale})`;
    circle.style.backgroundColor = phase.color;
  }

  if (halo) {
    halo.style.transition = `transform ${phase.seconds}s ease-in-out, opacity 0.6s ease`;
    halo.style.transform = `scale(${phase.scale * 1.18})`;
    halo.style.opacity = phase.scale > 1.2 ? '0.28' : '0.12';
  }

  playBreathingCue(phase.tone, phase.seconds);
}

function stopBreathingExercise() {
  breathingRunning = false;
  if (breathingTickInterval) {
    clearInterval(breathingTickInterval);
    breathingTickInterval = null;
  }

  const circle = document.getElementById('breathing-circle');
  const halo = document.getElementById('breathing-halo');
  const textEl = document.getElementById('breathing-text');
  const numEl = document.getElementById('breathing-timer-num');
  const startBtn = document.getElementById('breathing-start-btn');

  if (circle) {
    circle.style.transition = 'transform 0.5s ease, background-color 0.5s ease';
    circle.style.transform = 'scale(1)';
    circle.style.backgroundColor = '#81c784';
  }
  if (halo) {
    halo.style.transition = 'transform 0.5s ease, opacity 0.5s ease';
    halo.style.transform = 'scale(1)';
    halo.style.opacity = '0.15';
  }
  if (numEl) numEl.textContent = '🌿';
  if (textEl) textEl.textContent = 'Вправу завершено. Як ви себе почуваєте?';
  if (startBtn) startBtn.textContent = '▶️ Почати вправу';
}