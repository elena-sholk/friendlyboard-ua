// Зберігаємо голоси учнів
let moodVotes = {
  happy: 0,    // Радісний / Бадьорий
  calm: 0,     // Спокійний
  tired: 0,    // Втомлений / Сонний
  anxious: 0   // Тривожний / Сумний
};

function voteMood(type) {
  if (moodVotes.hasOwnProperty(type)) {
    moodVotes[type]++;
    updateMoodDisplay();
  }
}

function resetMood() {
  moodVotes = { happy: 0, calm: 0, tired: 0, anxious: 0 };
  updateMoodDisplay();
  const adviceBox = document.getElementById('mood-advice');
  if (adviceBox) adviceBox.innerText = "Натисніть на смайл, щоб відмітити свій настрій";
}

function updateMoodDisplay() {
  const total = moodVotes.happy + moodVotes.calm + moodVotes.tired + moodVotes.anxious;

  // Оновлюємо лічильники та смужки прогресу
  for (const [key, count] of Object.entries(moodVotes)) {
    const countEl = document.getElementById(`mood-count-${key}`);
    const barEl = document.getElementById(`mood-bar-${key}`);
    
    if (countEl) countEl.innerText = count;
    if (barEl) {
      const percent = total > 0 ? Math.round((count / total) * 100) : 0;
      barEl.style.width = percent + '%';
    }
  }

  // Генеруємо м'яку педагогічну підказку на основі настрою класу
  const adviceBox = document.getElementById('mood-advice');
  if (!adviceBox || total === 0) return;

  if (moodVotes.anxious > total * 0.3) {
    adviceBox.innerText = "💡 Помітно тривожність. Рекомендуємо зробити 1 хв «Сенсорного дихання».";
  } else if (moodVotes.tired > total * 0.4) {
    adviceBox.innerText = "💡 Клас трохи втомився. Варто зробити коротку руханку або ковток води.";
  } else {
    adviceBox.innerText = "🌟 Чудовий настрій у класі! Можна переходити до цікавих завдань.";
  }
}