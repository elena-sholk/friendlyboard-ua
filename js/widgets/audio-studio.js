// ==========================================================================
// ВІДЖЕТ «МУЗИКА І ЗВУКИ»: ШКІЛЬНІ СИГНАЛИ + ЖИВІ ФОНОВІ МЕЛОДІЇ (MP3)
// ==========================================================================
let audioCtx = null;
let builtInAudioPlayer = new Audio();
builtInAudioPlayer.loop = true;

let activeTrackSrc = null;
let customAudioElement = null;

function ensureAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// ==========================================================================
// 1. КОРОТКІ ШКІЛЬНІ СИГНАЛИ В ОДИН КЛІК (WEB AUDIO API)
// ==========================================================================
function playSchoolSignal(type) {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (type === 'attention') {
    // «Увага, клас!» — м'який тризвук арфи
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.linearRampToValueAtTime(0.22, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.14 + 1.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 1.15);
    });
  } else if (type === 'praise') {
    // «Молодці!» — світлий радісний акорд
    [587.33, 739.99, 880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      gain.gain.setValueAtTime(0.18, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.7);
    });
  } else if (type === 'warning') {
    // «Хвилинка до кінця» — два спокійних дзвіночки
    [659.25, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.35);

      gain.gain.setValueAtTime(0.2, now + idx * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.35 + 0.9);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.35);
      osc.stop(now + idx * 0.35 + 0.95);
    });
  } else if (type === 'bowl') {
    // «Дзвін тиші» — глибока співаюча чаша з обертонами
    [261.63, 523.25, 784.88].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const peak = idx === 0 ? 0.25 : 0.08 / idx;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 3.4);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 3.5);
    });
  }
}

// ==========================================================================
// 2. ВБУДОВАНІ MP3-МЕЛОДІЇ З ПАПКИ assets/audio/
// ==========================================================================
function toggleBuiltInTrack(src, btnEl) {
  const wasSame = activeTrackSrc === src && !builtInAudioPlayer.paused;
  stopAllAmbientSounds();

  if (wasSame) return;

  // Зупиняємо власний трек вчителя, якщо він зараз грав
  if (customAudioElement && !customAudioElement.paused) {
    customAudioElement.pause();
  }

  const slider = document.getElementById('ambient-volume-slider');
  builtInAudioPlayer.volume = slider ? parseFloat(slider.value) : 0.35;
  builtInAudioPlayer.src = encodeURI(src);

  builtInAudioPlayer.play().catch(() => {
    stopAllAmbientSounds();
    alert(`Не вдалося знайти файл "${src}". Перевірте, чи лежить він у папці assets/audio/.`);
  });

  activeTrackSrc = src;
  if (btnEl) btnEl.classList.add('active');
}

function stopAllAmbientSounds() {
  activeTrackSrc = null;
  builtInAudioPlayer.pause();
  builtInAudioPlayer.currentTime = 0;
  document.querySelectorAll('.ambient-sound-btn').forEach(b => b.classList.remove('active'));
}

function setAmbientVolume(val) {
  const volume = parseFloat(val);
  builtInAudioPlayer.volume = volume;
  if (customAudioElement) {
    customAudioElement.volume = volume;
  }
}

// ==========================================================================
// 3. ВЛАСНИЙ АУДІОФАЙЛ ВЧИТЕЛЯ З КОМП'ЮТЕРА
// ==========================================================================
function loadCustomTeacherAudio(event) {
  const file = event.target.files[0];
  if (!file) return;

  stopAllAmbientSounds();

  const playerBox = document.getElementById('custom-audio-player-box');
  const titleEl = document.getElementById('custom-audio-title');
  const audioEl = document.getElementById('teacher-custom-audio');

  if (audioEl && playerBox) {
    customAudioElement = audioEl;
    audioEl.src = URL.createObjectURL(file);
    const slider = document.getElementById('ambient-volume-slider');
    if (slider) audioEl.volume = parseFloat(slider.value);

    if (titleEl) titleEl.textContent = `🎶 ${file.name}`;
    playerBox.classList.remove('hidden');
    audioEl.play();
  }
}