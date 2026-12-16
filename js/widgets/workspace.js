// ==========================================================================
// КЕРУВАННЯ СТОРІНКАМИ УРОКУ ТА ФОНОМ РОБОЧОГО ПОЛОТНА
// ==========================================================================

window.isResettingBoard = false;

let boardPages = [];
try {
  boardPages = JSON.parse(localStorage.getItem('friendlyboard_pages')) || [];
} catch (e) {
  boardPages = [];
}

if (!Array.isArray(boardPages) || boardPages.length === 0) {
  boardPages = [
    {
      id: 1,
      title: 'Сторінка 1',
      lessonDate: '',
      lessonWorkType: 'Класна робота',
      lessonTopic: '',
      lessonExtraNote: '',
      background: 'linear-gradient(135deg, #e0f2fe, #fef9c3)',
      widgets: {},
      textWidgets: [],
      mediaWidgets: [],
      drawingData: null
    }
  ];
}

let currentPageIdx = 0;

function applyBackgroundStyle(bgValue) {
  if (!bgValue) return;

  const canvas = document.getElementById('board-canvas');
  const targets = [document.body, canvas].filter(Boolean);

  const formattedBg = (bgValue.startsWith('data:image') || bgValue.startsWith('url('))
    ? (bgValue.startsWith('url(') ? bgValue : `url('${bgValue}') center / cover no-repeat fixed`)
    : bgValue;

  targets.forEach(el => {
    el.style.setProperty('background', formattedBg, 'important');
  });
}

function setBoardBackground(bgValue) {
  if (!boardPages[currentPageIdx]) return;
  boardPages[currentPageIdx].background = bgValue;
  applyBackgroundStyle(bgValue);
  savePagesToStorage();
}

function uploadCustomBackground(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    setBoardBackground(e.target.result);
  };
  reader.readAsDataURL(file);
}

function captureCurrentPageState() {
  if (window.isResettingBoard || !boardPages[currentPageIdx]) return;

  // Зберігаємо всі поля зошита (дата, вид роботи, тема, додаткова нотатка)
  const dateField = document.getElementById('notebook-date');
  const workTypeField = document.getElementById('notebook-worktype');
  const topicField = document.getElementById('lesson-topic-input');
  const extraNoteField = document.getElementById('lesson-extra-note');

  if (dateField) {
    boardPages[currentPageIdx].lessonDate = dateField.textContent.trim();
  }
  if (workTypeField) {
    boardPages[currentPageIdx].lessonWorkType = workTypeField.textContent.trim();
  }
  if (topicField) {
    boardPages[currentPageIdx].lessonTopic = topicField.textContent.trim();
  }
  if (extraNoteField) {
    boardPages[currentPageIdx].lessonExtraNote = extraNoteField.innerHTML;
  }

  // 1. Зберігаємо стандартні віджети (ігноруємо динамічні: текст, медіа, ШІ)
  const widgetStates = {};
  document.querySelectorAll('.widget').forEach(w => {
    if (
      !w.id ||
      w.id === 'widget-background' ||
      w.classList.contains('text-box-widget') ||
      w.classList.contains('media-widget') ||
      w.classList.contains('ai-spawned-widget')
    ) return;

    const body = w.querySelector('.widget-body');

    widgetStates[w.id] = {
      visible: !w.classList.contains('hidden'),
      collapsed: body ? body.classList.contains('hidden') : false,
      top: w.style.top || '',
      left: w.style.left || '',
      transform: w.style.transform || '',
      width: w.style.width || '',
      height: w.style.height || '',
      zoom: body ? (body.style.zoom || '') : '',
      fontSize: body ? (body.style.fontSize || '') : ''
    };
  });
  boardPages[currentPageIdx].widgets = widgetStates;

  // 2. Зберігаємо текстові написи
  const savedTexts = [];
  document.querySelectorAll('.text-box-widget').forEach(tw => {
    const editor = tw.querySelector('.text-widget-editor');
    savedTexts.push({
      id: tw.id,
      top: tw.style.top || '90px',
      left: tw.style.left || '140px',
      width: tw.style.width || '380px',
      height: tw.style.height || '210px',
      bgColor: tw.style.backgroundColor || '#ffffff',
      fontSize: editor ? parseInt(editor.style.fontSize || '24', 10) : 24,
      fontFamily: editor ? (editor.style.fontFamily || "'Nunito', sans-serif") : "'Nunito', sans-serif",
      textColor: editor ? (editor.style.color || '#1e293b') : '#1e293b',
      textAlign: editor ? (editor.style.textAlign || 'left') : 'left',
      html: editor ? editor.innerHTML : ''
    });
  });
  boardPages[currentPageIdx].textWidgets = savedTexts;

  // 3. Зберігаємо вікна матеріалів (.media-widget) із посиланнями
  const savedMedia = [];
  document.querySelectorAll('.media-widget').forEach(mw => {
    const urlInput = mw.querySelector('input[type="text"]');
    const originalUrl = mw.dataset.originalUrl || (urlInput ? urlInput.value.trim() : '');
    savedMedia.push({
      id: mw.id,
      top: mw.style.top || '60px',
      left: mw.style.left || '60px',
      width: mw.style.width || '',
      height: mw.style.height || '',
      originalUrl: originalUrl
    });
  });
  boardPages[currentPageIdx].mediaWidgets = savedMedia;

  // 4. Зберігаємо малюнок
  if (typeof getDrawingStateData === 'function') {
    boardPages[currentPageIdx].drawingData = getDrawingStateData();
  }

  savePagesToStorage();
}

function restorePageState(pageIndex) {
  const page = boardPages[pageIndex];
  if (!page) return;

  applyBackgroundStyle(page.background);

  // Відновлюємо записи зошита
  const dateField = document.getElementById('notebook-date');
  const workTypeField = document.getElementById('notebook-worktype');
  const topicField = document.getElementById('lesson-topic-input');
  const extraNoteField = document.getElementById('lesson-extra-note');

  if (dateField && page.lessonDate) {
    dateField.textContent = page.lessonDate;
  }
  if (workTypeField) {
    workTypeField.textContent = page.lessonWorkType || 'Класна робота';
  }
  if (topicField) {
    topicField.textContent = page.lessonTopic || '';
  }
  if (extraNoteField) {
    extraNoteField.innerHTML = page.lessonExtraNote || '';
  }

  // Очищаємо попередні динамічні картки тексту та медіа
  document.querySelectorAll('.text-box-widget').forEach(tw => tw.remove());
  document.querySelectorAll('.media-widget').forEach(mw => mw.remove());

  document.querySelectorAll('.widget').forEach(w => {
    if (
      !w.id ||
      w.id === 'widget-background' ||
      w.classList.contains('media-widget') ||
      w.classList.contains('ai-spawned-widget')
    ) return;

    const saved = page.widgets ? page.widgets[w.id] : null;
    const body = w.querySelector('.widget-body');

    if (saved) {
      if (w.id === 'widget-lesson-header') {
        w.classList.remove('hidden');
      } else {
        if (saved.visible) w.classList.remove('hidden');
        else w.classList.add('hidden');
      }

      if (saved.top) w.style.top = saved.top;
      if (saved.left) w.style.left = saved.left;
      if (saved.transform !== undefined) w.style.transform = saved.transform;
      if (saved.width) w.style.width = saved.width;
      if (saved.height) w.style.height = saved.height;

      if (body) {
        body.style.zoom = saved.zoom || '';
        body.style.fontSize = saved.fontSize || '';
        w.dataset.contentZoom = saved.zoom || '1';

        if (saved.collapsed) body.classList.add('hidden');
        else body.classList.remove('hidden');
      }

      if (w.id === 'widget-lesson-header') {
        const collapseBtn = document.getElementById('notebook-collapse-btn');
        if (collapseBtn) collapseBtn.textContent = saved.collapsed ? '▼' : '▲';
      }
    } else {
      if (w.id === 'widget-lesson-header') {
        w.classList.remove('hidden');
        if (body) body.classList.remove('hidden');
      } else {
        w.classList.add('hidden');
        if (body) body.style.zoom = '';
        w.dataset.contentZoom = '1';
      }
    }
  });

  // Відновлюємо текстові блоки
  if (Array.isArray(page.textWidgets) && typeof createTextWidget === 'function') {
    page.textWidgets.forEach(item => createTextWidget(item));
  }

  // Відновлюємо вікна матеріалів (.media-widget)
  if (Array.isArray(page.mediaWidgets) && typeof createMediaWidget === 'function') {
    page.mediaWidgets.forEach(item => createMediaWidget(item));
  }

  // Відновлюємо малюнок
  if (typeof restoreDrawingStateData === 'function') {
    restoreDrawingStateData(page.drawingData || null);
  }

  updatePageIndicator();

  if (typeof renderTrackerTable === 'function') {
    renderTrackerTable();
  }
}

function switchBoardPage(direction) {
  captureCurrentPageState();
  const nextIdx = currentPageIdx + direction;
  if (nextIdx >= 0 && nextIdx < boardPages.length) {
    currentPageIdx = nextIdx;
    restorePageState(currentPageIdx);
  }
}

function createNewBoardPage() {
  captureCurrentPageState();
  const newNumber = boardPages.length + 1;
  const currentWorkType = document.getElementById('notebook-worktype')?.textContent.trim() || 'Класна робота';
  const currentTopic = document.getElementById('lesson-topic-input')?.textContent.trim() || '';

  boardPages.push({
    id: Date.now(),
    title: `Сторінка ${newNumber}`,
    lessonDate: '',
    lessonWorkType: currentWorkType,
    lessonTopic: currentTopic,
    lessonExtraNote: '',
    background: boardPages[currentPageIdx].background,
    widgets: {},
    textWidgets: [],
    mediaWidgets: [],
    drawingData: null
  });
  currentPageIdx = boardPages.length - 1;
  restorePageState(currentPageIdx);
}

function updatePageIndicator() {
  const indicator = document.getElementById('page-indicator');
  if (indicator) {
    indicator.textContent = `${currentPageIdx + 1} / ${boardPages.length}`;
  }
}

function savePagesToStorage() {
  if (window.isResettingBoard) return;
  try {
    localStorage.setItem('friendlyboard_pages', JSON.stringify(boardPages));
  } catch (e) {
    console.warn('Файл занадто великий для локального сховища браузера.');
  }
}

window.addEventListener('beforeunload', () => {
  if (!window.isResettingBoard) {
    captureCurrentPageState();
  }
});

window.addEventListener('DOMContentLoaded', () => {
  restorePageState(currentPageIdx);
});

// ==========================================================================
// ВИПАДАЮЧЕ МЕНЮ СТИЛІВ ТА ЗБЕРЕЖЕННЯ / ВІДКРИТТЯ УРОКУ У ФАЙЛІ (.FBOARD)
// ==========================================================================

const SITE_THEME_CLASSES = [
  'theme-warm',
  'theme-dark',
  'theme-cosmos',
  'theme-jungle',
  'theme-candy',
  'theme-ocean'
];

function toggleThemeMenu(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById('theme-dropdown-menu');
  if (menu) menu.classList.toggle('hidden');
}

function applySiteTheme(themeName) {
  document.body.classList.remove(...SITE_THEME_CLASSES);

  document.body.style.removeProperty('background');
  const canvas = document.getElementById('board-canvas');
  if (canvas) canvas.style.removeProperty('background');

  if (themeName && themeName !== 'default') {
    document.body.classList.add(themeName);
  }

  localStorage.setItem('friendlyboard_site_theme', themeName || 'default');
  updateThemeMenuActiveState();

  const menu = document.getElementById('theme-dropdown-menu');
  if (menu) menu.classList.add('hidden');
}

function toggleMonochromeMode() {
  document.body.classList.toggle('monochrome-mode');
  const isMono = document.body.classList.contains('monochrome-mode');
  localStorage.setItem('friendlyboard_monochrome', isMono ? 'true' : 'false');
  updateThemeMenuActiveState();
}

function updateThemeMenuActiveState() {
  const currentTheme = localStorage.getItem('friendlyboard_site_theme') || 'default';
  const isMono = document.body.classList.contains('monochrome-mode');

  document.querySelectorAll('.theme-option').forEach(btn => {
    const t = btn.dataset.theme;
    if (t === 'monochrome') {
      btn.classList.toggle('active', isMono);
    } else {
      btn.classList.toggle('active', t === currentTheme);
    }
  });
}

document.addEventListener('click', (e) => {
  const wrapper = document.querySelector('.theme-dropdown-wrapper');
  const menu = document.getElementById('theme-dropdown-menu');
  if (menu && wrapper && !wrapper.contains(e.target)) {
    menu.classList.add('hidden');
  }
});

window.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('friendlyboard_site_theme');
  if (savedTheme && savedTheme !== 'default') {
    document.body.classList.add(savedTheme);
  }
  if (localStorage.getItem('friendlyboard_monochrome') === 'true') {
    document.body.classList.add('monochrome-mode');
  }
  updateThemeMenuActiveState();
});

function exportLessonToFile() {
  captureCurrentPageState();

  // 1. Зчитуємо список учнів із генератора груп
  const studentsInputEl = document.getElementById('students-input');
  const rawStudentsText = studentsInputEl
    ? studentsInputEl.value
    : (localStorage.getItem('friendlyboard_students') || '');

  if (rawStudentsText.trim()) {
    localStorage.setItem('friendlyboard_students', rawStudentsText);
  }

  // 2. Зчитуємо дані журналу трекера (список класу + всі зірочки/позначки по сторінках)
  let trackerBaseStudents = [];
  let trackerPagesData = {};
  try {
    trackerBaseStudents = JSON.parse(localStorage.getItem('friendlyboard_base_students') || '[]');
    trackerPagesData = JSON.parse(localStorage.getItem('friendlyboard_tracker_pages') || '{}');
  } catch (e) {
    console.warn('Помилка читання даних трекера при експорті:', e);
  }

  const lessonPackage = {
    app: 'FriendlyBoard UA',
    version: '1.2',
    exportedAt: new Date().toISOString(),
    siteTheme: localStorage.getItem('friendlyboard_site_theme') || 'default',
    pages: boardPages,
    studentsText: rawStudentsText,
    formedGroups: (typeof formedGroups !== 'undefined' && Array.isArray(formedGroups)) ? formedGroups : [],
    trackerBaseStudents: trackerBaseStudents,
    trackerPages: trackerPagesData
  };

  const topicRaw = document.getElementById('lesson-topic-input')?.textContent.trim() || 'Урок';
  const safeFileName = topicRaw.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'Урок';

  const blob = new Blob([JSON.stringify(lessonPackage, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileName}.fboard`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function importLessonFromFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || !Array.isArray(data.pages) || data.pages.length === 0) {
        alert('Невірний формат файлу уроку.');
        return;
      }

      boardPages = data.pages;
      currentPageIdx = 0;
      savePagesToStorage();

      // 1. Відновлюємо список учнів у генераторі груп
      let restoredStudents = '';
      if (typeof data.studentsText === 'string') {
        restoredStudents = data.studentsText;
      } else if (Array.isArray(data.students)) {
        restoredStudents = data.students.join('\n');
      } else if (typeof data.students === 'string') {
        restoredStudents = data.students;
      }

      localStorage.setItem('friendlyboard_students', restoredStudents);
      const studentsInputEl = document.getElementById('students-input');
      if (studentsInputEl) {
        studentsInputEl.value = restoredStudents;
      }

      // 2. Відновлюємо сформовані команди та їхні зірочки
      if (Array.isArray(data.formedGroups) && typeof formedGroups !== 'undefined') {
        formedGroups = data.formedGroups;
        if (typeof renderGroupsBoard === 'function') {
          renderGroupsBoard();
        }
      }

      // 3. Відновлюємо список учнів і зірочки в журналі (трекері)
      if (Array.isArray(data.trackerBaseStudents)) {
        localStorage.setItem('friendlyboard_base_students', JSON.stringify(data.trackerBaseStudents));
      }
      if (data.trackerPages && typeof data.trackerPages === 'object') {
        localStorage.setItem('friendlyboard_tracker_pages', JSON.stringify(data.trackerPages));
      }

      if (data.siteTheme) {
        applySiteTheme(data.siteTheme);
      }

      restorePageState(0);
      alert(`Урок успішно завантажено! Відновлено сторінок: ${boardPages.length}.`);
    } catch (err) {
      alert('Не вдалося прочитати файл уроку. Перевірте, чи не пошкоджений файл.');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file);
}

function resetBoardWorkspace() {
  const confirmed = confirm('Очистити поточну дошку та розпочати новий чистий урок? Усі незбережені сторінки буде видалено.');
  if (!confirmed) return;

  window.isResettingBoard = true;

  Object.keys(localStorage).forEach((key) => {
    if (key.startsWith('friendlyboard_') || key.includes('board') || key.includes('pages')) {
      localStorage.removeItem(key);
    }
  });

  window.location.href = window.location.pathname;
}