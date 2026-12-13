let timerTotalSeconds = 300; // За замовчуванням 5 хвилин (300 сек)
let timerRemainingSeconds = 300;
let timerInterval = null;
let isTimerRunning = false;

function updateTimerDisplay() {
  const display = document.getElementById('timer-display');
  const progressBar = document.getElementById('timer-progress-bar');

  if (!display) return;

  const minutes = Math.floor(timerRemainingSeconds / 60);
  const seconds = timerRemainingSeconds % 60;

  display.innerText = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // Оновлюємо візуальну шкалу прогресу
  if (progressBar && timerTotalSeconds > 0) {
    const percentage = (timerRemainingSeconds / timerTotalSeconds) * 100;
    progressBar.style.width = percentage + '%';

    // Змінюємо колір шкали, коли залишається менше 20% часу
    if (percentage <= 20) {
      progressBar.style.backgroundColor = '#e67e22'; // М'який помаранчевий
    } else {
      progressBar.style.backgroundColor = 'var(--primary-color)';
    }
  }
}

// Додавання або віднімання часу (у секундах)
function adjustTimer(secondsDelta) {
  if (isTimerRunning) return; // Не змінюємо під час роботи

  timerTotalSeconds += secondsDelta;
  if (timerTotalSeconds < 60) timerTotalSeconds = 60; // Мінімум 1 хвилина
  if (timerTotalSeconds > 3600) timerTotalSeconds = 3600; // Максимум 60 хвилин

  timerRemainingSeconds = timerTotalSeconds;
  updateTimerDisplay();
}

function startTimer() {
  if (isTimerRunning) return;
  if (timerRemainingSeconds <= 0) {
    timerRemainingSeconds = timerTotalSeconds;
  }

  isTimerRunning = true;
  speakUkrainian("Таймер запущено");

  timerInterval = setInterval(() => {
    if (timerRemainingSeconds > 0) {
      timerRemainingSeconds--;
      updateTimerDisplay();
    } else {
      // Час вийшов
      pauseTimer();
      playSoftBell();
      speakUkrainian("Час виконання завдання вичерпано");
    }
  }, 1000);
}

function pauseTimer() {
  isTimerRunning = false;
  clearInterval(timerInterval);
}

function resetTimer() {
  pauseTimer();
  timerRemainingSeconds = timerTotalSeconds;
  updateTimerDisplay();
}

// М'який приємний дзвіночок через Web Audio API (працює повністю офлайн без MP3!)
function playSoftBell() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, ctx.currentTime); // Частота спокою 528 Гц
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 2);
  } catch (e) {
    console.log("Аудіо-контекст не підтримується", e);
  }
}