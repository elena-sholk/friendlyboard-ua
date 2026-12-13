let currentFontSize = 100; // у відсотках
let isReadingGuideActive = false;

// Зміна розміру шрифту на всій дошці
function changeFontSize(delta) {
  currentFontSize += delta;
  if (currentFontSize < 80) currentFontSize = 80;
  if (currentFontSize > 150) currentFontSize = 150;

  document.documentElement.style.fontSize = currentFontSize + '%';
}

// Перемикач монохромного (чорно-білого) режиму
function toggleMonochrome() {
  document.body.classList.toggle('monochrome-mode');
  const btn = document.getElementById('btn-monochrome');
  if (btn) {
    btn.classList.toggle('active');
  }
}

// Перемикач лінійки для читання
function toggleReadingGuide() {
  isReadingGuideActive = !isReadingGuideActive;
  const guide = document.getElementById('reading-guide');
  const btn = document.getElementById('btn-reading-guide');

  if (isReadingGuideActive) {
    guide.classList.remove('hidden');
    if (btn) btn.classList.add('active');
    speakUkrainian("Лінійку для читання увімкнено");
  } else {
    guide.classList.add('hidden');
    if (btn) btn.classList.remove('active');
  }
}

// Відстеження руху мишки для лінійки читання
document.addEventListener('mousemove', (e) => {
  if (!isReadingGuideActive) return;
  const guide = document.getElementById('reading-guide');
  if (guide) {
    // Розміщуємо світлу смугу точно по центру курсора по вертикалі
    guide.style.top = (e.clientY - 25) + 'px';
  }
});