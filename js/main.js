// ==========================================================================
// 1. ІНІЦІАЛІЗАЦІЯ ДОШКИ ПРИ ЗАВАНТАЖЕННІ СТОРІНКИ
// ==========================================================================
let widgetOffset = 0;

document.addEventListener('DOMContentLoaded', () => {
  updateNotebookDate();
  setInterval(updateNotebookDate, 60000);

  if (typeof makeWidgetsDraggable === 'function') {
    makeWidgetsDraggable();
  }

  initAllClassroomscreenWidgets();
  const observer = new MutationObserver(() => {
    initAllClassroomscreenWidgets();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  initDraggableMascot();
  initLessonTopicField();

  const savedStudents = localStorage.getItem('friendlyboard_students');
  if (savedStudents && document.getElementById('students-input')) {
    document.getElementById('students-input').value = savedStudents;
  }

  const savedMascot = localStorage.getItem('friendlyboard_mascot');
  if (savedMascot && typeof mascots !== 'undefined' && mascots[savedMascot]) {
    if (typeof currentMascotKey !== 'undefined') currentMascotKey = savedMascot;
    const avatar = document.getElementById('mascot-avatar');
    if (avatar) avatar.innerText = mascots[savedMascot].icon;
  }
});

// ==========================================================================
// 2. ШКІЛЬНА ШАПКА: УКРАЇНСЬКА ДАТА ПРОПИСОМ ТА ПОЛЕ ТЕМИ УРОКУ
// ==========================================================================
function updateNotebookDate() {
  const dateEl = document.getElementById('notebook-date');
  if (!dateEl) return;

  const daysInWords = [
    '', 'Перше', 'Друге', 'Третє', 'Четверте', 'П’яте',
    'Шосте', 'Сьоме', 'Восьме', 'Дев’яте', 'Десяте',
    'Одинадцяте', 'Дванадцяте', 'Тринадцяте', 'Чотирнадцяте', 'П’ятнадцяте',
    'Шістнадцяте', 'Сімнадцяте', 'Вісімнадцяте', 'Дев’ятнадцяте', 'Двадцяте',
    'Двадцять перше', 'Двадцять друге', 'Двадцять третє', 'Двадцять четверте', 'Двадцять п’яте',
    'Двадцять шосте', 'Двадцять сьоме', 'Двадцять восьме', 'Двадцять дев’яте', 'Тридцяте',
    'Тридцять перше'
  ];

  const monthsGenitive = [
    'січня', 'лютого', 'березня', 'квітня', 'травня', 'червня',
    'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'
  ];

  const now = new Date();
  const dayWord = daysInWords[now.getDate()] || now.getDate();
  const monthWord = monthsGenitive[now.getMonth()];

  dateEl.textContent = `${dayWord} ${monthWord}`;
}

function initLessonTopicField() {
  const topicField = document.getElementById('lesson-topic-input');
  if (!topicField) return;

  topicField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      topicField.blur();
    }
  });

  topicField.addEventListener('blur', () => {
    const topic = topicField.textContent.trim();
    const mascotInput = document.getElementById('mascot-prompt-input');
    if (topic && mascotInput && !mascotInput.value.trim()) {
      mascotInput.value = topic;
    }
    if (topic && typeof updateTopicHintsInBackground === 'function') {
      updateTopicHintsInBackground(topic);
    }
  });
}

// ==========================================================================
// 3. ЗМІНА КОЛЬОРОВОЇ ТЕМИ ДОШКИ
// ==========================================================================
function setTheme(themeName) {
  document.body.classList.remove('theme-warm', 'theme-dark');
  if (themeName !== 'default') {
    document.body.classList.add(`theme-${themeName}`);
  }
}

// ==========================================================================
// 4. КЕРУВАННЯ ВІКНАМИ-ВІДЖЕТАМИ (ВІДКРИТТЯ, ЗАКРИТТЯ, ПРІОРИТЕТ ШАРУ)
// ==========================================================================
function toggleWidget(id) {
  const widget = document.getElementById(id);
  if (!widget) return;

  if (widget.classList.contains('hidden')) {
    openWidget(id);
  } else {
    closeWidget(id);
  }
}

function openWidget(id) {
  const widget = document.getElementById(id);
  if (!widget) return;

  if (widget.classList.contains('hidden')) {
    widget.classList.remove('hidden');

    // Обчислюємо поточну видиму зону екрана з урахуванням прокрутки вниз
    const scrollOffset = window.scrollY || window.pageYOffset || 0;
    const currentTop = parseInt(widget.style.top || '0', 10);

    // Якщо віджет ще не відкривали або він залишився далеко вгорі/знизу поза екраном — ставимо перед очима
    const isOutOfView = !widget.style.top || currentTop < scrollOffset || currentTop > scrollOffset + window.innerHeight - 150;

    if (isOutOfView) {
      widget.style.top = `${scrollOffset + 80 + widgetOffset}px`;
      if (!widget.style.left || widget.style.left === '') {
        widget.style.left = `${80 + widgetOffset}px`;
      }
      widgetOffset += 30;
      if (widgetOffset > 150) widgetOffset = 0;
    }
  }

  bringWidgetToFront(widget);
}

function closeWidget(id) {
  const widget = document.getElementById(id);
  if (!widget) return;

  if (id === 'widget-breathing' && typeof stopBreathing === 'function') stopBreathing();
  if (id === 'widget-noise' && typeof stopNoiseMeter === 'function') stopNoiseMeter();
  widget.classList.add('hidden');
}

function bringWidgetToFront(targetWidget) {
  document.querySelectorAll('.widget').forEach(w => {
    w.style.zIndex = '100';
  });
  if (targetWidget) {
    targetWidget.style.zIndex = '200';
  }
}

// ==========================================================================
// 5. ПЕРЕТЯГУВАНИЙ МАСКОТ ПО ВСЬОМУ РОБОЧОМУ ПРОСТОРУ ДОШКИ
// ==========================================================================
function initDraggableMascot() {
  const container = document.getElementById('mascot-container');
  const avatar = document.getElementById('mascot-avatar');
  if (!container || !avatar) return;

  let isDragging = false;
  let hasMoved = false;
  let startX = 0;
  let startY = 0;
  let startLeft = 0;
  let startTop = 0;

  avatar.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    hasMoved = false;
    startX = e.clientX;
    startY = e.clientY;

    const rect = container.getBoundingClientRect();
    container.style.right = 'auto';
    container.style.bottom = 'auto';
    container.style.left = `${rect.left}px`;
    container.style.top = `${rect.top}px`;

    startLeft = rect.left;
    startTop = rect.top;
    avatar.setPointerCapture(e.pointerId);
  });

  avatar.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      hasMoved = true;
    }

    if (hasMoved) {
      const maxLeft = window.innerWidth - container.offsetWidth - 10;
      const maxTop = window.innerHeight - container.offsetHeight - 10;
      const nextLeft = Math.max(10, Math.min(maxLeft, startLeft + dx));
      const nextTop = Math.max(60, Math.min(maxTop, startTop + dy));

      container.style.left = `${nextLeft}px`;
      container.style.top = `${nextTop}px`;
    }
  });

  avatar.addEventListener('pointerup', (e) => {
    if (!isDragging) return;
    isDragging = false;
    avatar.releasePointerCapture(e.pointerId);

    if (!hasMoved && typeof interactWithMascot === 'function') {
      interactWithMascot();
    }
  });
}

// ==========================================================================
// 6. РЕСАЙЗ ЯК У CLASSROOMSCREEN (КУТИКИ МАСШТАБУЮТЬ, СТОРОНИ РОЗТЯГУЮТЬ)
// ==========================================================================
function enableClassroomscreenResize(widgetEl) {
  if (!widgetEl || widgetEl.dataset.csResizeReady === 'true') return;
  widgetEl.dataset.csResizeReady = 'true';

  widgetEl.addEventListener('pointerdown', () => {
    bringWidgetToFront(widgetEl);
  });

  const computedPos = window.getComputedStyle(widgetEl).position;
  if (computedPos === 'static') {
    widgetEl.style.position = 'absolute';
  }

  const handles = [
    { dir: 'n',  cls: 'w-resize-handle w-edge-n',   isCorner: false },
    { dir: 's',  cls: 'w-resize-handle w-edge-s',   isCorner: false },
    { dir: 'e',  cls: 'w-resize-handle w-edge-e',   isCorner: false },
    { dir: 'w',  cls: 'w-resize-handle w-edge-w',   isCorner: false },
    { dir: 'nw', cls: 'w-resize-handle w-corner-nw', isCorner: true },
    { dir: 'ne', cls: 'w-resize-handle w-corner-ne', isCorner: true },
    { dir: 'sw', cls: 'w-resize-handle w-corner-sw', isCorner: true },
    { dir: 'se', cls: 'w-resize-handle w-corner-se', isCorner: true }
  ];

  handles.forEach(h => {
    const el = document.createElement('div');
    el.className = h.cls;
    widgetEl.appendChild(el);

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      bringWidgetToFront(widgetEl);

      const startX = e.clientX;
      const startY = e.clientY;
      const startW = widgetEl.offsetWidth;
      const startH = widgetEl.offsetHeight;
      const startLeft = widgetEl.offsetLeft;
      const startTop = widgetEl.offsetTop;

      const body = widgetEl.querySelector('.widget-body');
      const startZoom = parseFloat(widgetEl.dataset.contentZoom || '1');

      const minW = 240;
      const minH = 150;

      function onPointerMove(moveEvent) {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        let newW = startW;
        let newH = startH;
        let newLeft = startLeft;
        let newTop = startTop;

        if (h.dir.includes('e')) {
          newW = Math.max(minW, startW + dx);
        }
        if (h.dir.includes('w')) {
          const possibleW = startW - dx;
          if (possibleW >= minW) {
            newW = possibleW;
            newLeft = startLeft + dx;
          }
        }
        if (h.dir.includes('s')) {
          newH = Math.max(minH, startH + dy);
        }
        if (h.dir.includes('n')) {
          const possibleH = startH - dy;
          if (possibleH >= minH) {
            newH = possibleH;
            newTop = startTop + dy;
          }
        }

        if (h.isCorner && body) {
          const ratio = newW / startW;
          const nextZoom = Math.max(0.7, Math.min(2.4, startZoom * ratio));
          widgetEl.dataset.contentZoom = nextZoom;
          body.style.zoom = nextZoom;

          newH = Math.max(minH, Math.round(startH * ratio));
          if (h.dir.includes('n')) {
            newTop = startTop + (startH - newH);
          }
        }

        widgetEl.style.width = `${newW}px`;
        widgetEl.style.height = `${newH}px`;
        widgetEl.style.left = `${newLeft}px`;
        widgetEl.style.top = `${newTop}px`;
      }

      function onPointerUp() {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
      }

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    });
  });
}

function initAllClassroomscreenWidgets() {
  document.querySelectorAll('.widget').forEach(enableClassroomscreenResize);
}

// Безпечна заглушка для старих віджетів
function speakUkrainian() {}
// КІНЕЦЬ ФАЙЛУ main.js

// ==========================================================================
// 7. ПОЯВА НОВИХ КАРТОК (ТЕКСТ, МЕДІА, ШІ) У ВИДИМІЙ ЗОНІ ПРИ ПРОКРУТЦІ
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('board-canvas');
  if (!canvas) return;

  const spawnObserver = new MutationObserver((mutations) => {
    const scrollOffset = window.scrollY || window.pageYOffset || 0;
    if (scrollOffset < 50) return; // Якщо ми на самому верху — залишаємо стандартні координати

    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === 1 && node.classList.contains('widget')) {
          // Зміщуємо нову картку вниз на величину прокрутки екрана
          const baseTop = parseInt(node.style.top || '90', 10);
          if (baseTop < scrollOffset) {
            node.style.top = `${scrollOffset + baseTop}px`;
          }
          if (typeof bringWidgetToFront === 'function') {
            bringWidgetToFront(node);
          }
        }
      });
    });
  });

  spawnObserver.observe(canvas, { childList: true });
});