// ==========================================================================
// ВІДЖЕТ «ТЕКСТ»: ДОВІЛЬНІ ТЕКСТОВІ НАПИСИ НА ДОШЦІ + ГОЛОСОВИЙ ВВІД
// ==========================================================================
let textWidgetCounter = 0;
let activeSpeechRecognition = null;
let activeDictationWinId = null;
let savedTextSelectionRange = null;

// Зберігаємо поточне виділення тексту всередині редактора перед відкриттям палітри кольорів
function saveCurrentTextSelection(winId) {
  const editor = document.getElementById(`${winId}-editor`);
  const sel = window.getSelection();
  if (editor && sel && sel.rangeCount > 0) {
    const range = sel.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer) && !range.collapsed) {
      savedTextSelectionRange = range.cloneRange();
      return;
    }
  }
  savedTextSelectionRange = null;
}

function createTextWidget(savedData = null) {
  textWidgetCounter++;
  const winId = savedData?.id || `widget-text-${Date.now()}-${textWidgetCounter}`;
  const board = document.getElementById('board-canvas') || document.body;

  const win = document.createElement('div');
  win.id = winId;
  win.className = 'widget text-box-widget';

  const offset = (textWidgetCounter % 6) * 26;
  win.style.top = savedData?.top || `${90 + offset}px`;
  win.style.left = savedData?.left || `${140 + offset}px`;
  win.style.width = savedData?.width || '430px';
  win.style.height = savedData?.height || '230px';

  const fontSize = savedData?.fontSize || '24';
  const fontFamily = savedData?.fontFamily || "'Nunito', sans-serif";
  const textColor = savedData?.textColor || '#1e293b';
  const bgColor = savedData?.bgColor || '#ffffff';
  const textAlign = savedData?.textAlign || 'left';
  const htmlContent = savedData?.html || '';

  const isPropysy = fontFamily.includes('Propysy') || fontFamily.includes('Caveat');
  const lineHeight = savedData?.lineHeight || (isPropysy ? '2.05' : '1.45');

  win.style.backgroundColor = bgColor;

  win.innerHTML = `
    <div class="widget-header text-widget-header">
      <div class="text-toolbar" onpointerdown="event.stopPropagation()">
        <select class="txt-tool-select" onchange="changeTextWidgetFont('${winId}', this.value)" title="Вибір шрифту">
          <option value="'Nunito', sans-serif" ${!isPropysy ? 'selected' : ''}>Друкований</option>
          <option value="'Propysy', 'Marck Script', cursive" ${isPropysy ? 'selected' : ''}>Прописний</option>
        </select>

        <button class="txt-tool-btn" onclick="stepTextWidgetSize('${winId}', -2)" title="Менший шрифт">A-</button>
        <span class="txt-size-badge" id="${winId}-size">${fontSize}</span>
        <button class="txt-tool-btn" onclick="stepTextWidgetSize('${winId}', 2)" title="Більший шрифт">A+</button>

        <button class="txt-tool-btn" onclick="stepTextWidgetLineHeight('${winId}', -0.15)" title="Зменшити міжрядковий інтервал">↕-</button>
        <button class="txt-tool-btn" onclick="stepTextWidgetLineHeight('${winId}', 0.15)" title="Збільшити міжрядковий інтервал">↕+</button>

        <button class="txt-tool-btn" onclick="execTextWidgetCmd('bold')" title="Жирний"><b>Ж</b></button>
        <button class="txt-tool-btn" onclick="execTextWidgetCmd('italic')" title="Курсив"><i>К</i></button>
        <button class="txt-tool-btn" onclick="execTextWidgetCmd('underline')" title="Підкреслений"><u>П</u></button>

        <button class="txt-tool-btn" onclick="alignTextWidget('${winId}', 'left')" title="По лівому краю">⬅</button>
        <button class="txt-tool-btn" onclick="alignTextWidget('${winId}', 'center')" title="По центру">↔</button>

        <button
          id="${winId}-mic-btn"
          class="txt-tool-btn"
          onclick="toggleTextWidgetVoice('${winId}')"
          title="Голосовий ввід тексту українською (натисніть і диктуйте)"
          style="display: inline-flex; align-items: center; gap: 3px;"
        >
          <i class="ph-duotone ph-microphone" style="color: #dc2626; font-size: 0.95rem;"></i>
        </button>

        <input
          type="color"
          class="txt-color-picker"
          value="${textColor}"
          onpointerdown="saveCurrentTextSelection('${winId}')"
          oninput="changeTextWidgetColor('${winId}', this.value)"
          title="Колір виділеного тексту (або всього напису, якщо нічого не виділено)"
        >
        <button class="txt-bg-dot" style="background:#ffffff;" onclick="changeTextWidgetBg('${winId}', '#ffffff')" title="Білий фон"></button>
        <button class="txt-bg-dot" style="background:#fef9c3;" onclick="changeTextWidgetBg('${winId}', '#fef9c3')" title="Жовтий стікер"></button>
        <button class="txt-bg-dot" style="background:#dcfce7;" onclick="changeTextWidgetBg('${winId}', '#dcfce7')" title="М'ятний фон"></button>
        <button class="txt-bg-dot" style="background:#dbeafe;" onclick="changeTextWidgetBg('${winId}', '#dbeafe')" title="Блакитний фон"></button>
        <button class="txt-bg-dot txt-bg-transparent" onclick="changeTextWidgetBg('${winId}', 'rgba(255,255,255,0.72)')" title="Напівпрозорий фон">◫</button>
      </div>
      <button class="btn-close" onclick="removeTextWidget('${winId}')" title="Видалити напис">✕</button>
    </div>

    <div class="widget-body text-widget-body">
      <div
        id="${winId}-editor"
        class="text-widget-editor"
        contenteditable="true"
        spellcheck="false"
        data-placeholder="Натисніть і введіть текст або скористайтеся мікрофоном..."
        style="font-size: ${fontSize}px; font-family: ${fontFamily}; color: ${textColor}; text-align: ${textAlign}; line-height: ${lineHeight}; padding-top: ${isPropysy ? '12px' : '4px'};"
      >${htmlContent}</div>
    </div>
  `;

  board.appendChild(win);

  win.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    document.querySelectorAll('.text-box-widget').forEach((w) => w.classList.remove('is-editing'));
    win.classList.add('is-editing');
  });

  const editor = win.querySelector('.text-widget-editor');
  if (editor) {
    editor.addEventListener('input', () => {
      if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
    });
    if (!savedData) {
      setTimeout(() => editor.focus(), 30);
    }
  }

  if (typeof bringWidgetToFront === 'function') {
    bringWidgetToFront(win);
  }
  if (typeof captureCurrentPageState === 'function') {
    captureCurrentPageState();
  }

  return win;
}

// ==========================================================================
// ГОЛОСОВИЙ ДИКТАНТ (WEB SPEECH API — УКРАЇНСЬКА МОВА)
// ==========================================================================
function toggleTextWidgetVoice(winId) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert('Ваш браузер не підтримує голосовий ввід. Спробуйте відкрити дошку у Google Chrome або Microsoft Edge.');
    return;
  }

  if (activeSpeechRecognition && activeDictationWinId === winId) {
    stopTextWidgetVoice();
    return;
  }

  if (activeSpeechRecognition) {
    stopTextWidgetVoice();
  }

  const editor = document.getElementById(`${winId}-editor`);
  const micBtn = document.getElementById(`${winId}-mic-btn`);
  if (!editor) return;

  const recognition = new SpeechRecognition();
  recognition.lang = 'uk-UA';
  recognition.interimResults = true;
  recognition.continuous = true;

  activeSpeechRecognition = recognition;
  activeDictationWinId = winId;

  const baseText = editor.innerText.trim();
  let finalTranscript = '';

  if (micBtn) {
    micBtn.style.background = '#fee2e2';
    micBtn.style.borderColor = '#ef4444';
    micBtn.innerHTML = '<i class="ph-duotone ph-record" style="color: #dc2626;"></i> <span style="font-size:0.7rem; color:#dc2626;">Слухаю...</span>';
  }

  recognition.onresult = (event) => {
    let interimTranscript = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += (finalTranscript ? ' ' : '') + piece.trim();
      } else {
        interimTranscript += piece;
      }
    }

    const combined = [baseText, finalTranscript, interimTranscript.trim()]
      .filter(Boolean)
      .join(' ');
    editor.innerText = combined;

    if (typeof captureCurrentPageState === 'function') {
      captureCurrentPageState();
    }
  };

  recognition.onerror = (event) => {
    if (event.error !== 'aborted') {
      console.warn('Помилка розпізнавання мовлення:', event.error);
    }
    stopTextWidgetVoice();
  };

  recognition.onend = () => {
    stopTextWidgetVoice();
  };

  try {
    recognition.start();
  } catch (e) {
    stopTextWidgetVoice();
  }
}

function stopTextWidgetVoice() {
  if (activeDictationWinId) {
    const micBtn = document.getElementById(`${activeDictationWinId}-mic-btn`);
    if (micBtn) {
      micBtn.style.background = '#ffffff';
      micBtn.style.borderColor = 'rgba(0, 0, 0, 0.14)';
      micBtn.innerHTML = '<i class="ph-duotone ph-microphone" style="color: #dc2626; font-size: 0.95rem;"></i>';
    }
  }

  if (activeSpeechRecognition) {
    try {
      activeSpeechRecognition.stop();
    } catch (e) {}
    activeSpeechRecognition = null;
  }
  activeDictationWinId = null;

  if (typeof captureCurrentPageState === 'function') {
    captureCurrentPageState();
  }
}

// ==========================================================================
// ФОРМАТУВАННЯ ТА КЕРУВАННЯ ТЕКСТОВИМ ВІДЖЕТОМ
// ==========================================================================
function execTextWidgetCmd(command) {
  document.execCommand(command, false, null);
  if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
}

function changeTextWidgetFont(winId, fontValue) {
  const editor = document.getElementById(`${winId}-editor`);
  if (editor) {
    editor.style.fontFamily = fontValue;
    const isPropysy = fontValue.includes('Propysy') || fontValue.includes('Caveat');
    editor.style.lineHeight = isPropysy ? '2.05' : '1.45';
    editor.style.paddingTop = isPropysy ? '12px' : '4px';
    if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
  }
}

function stepTextWidgetSize(winId, delta) {
  const editor = document.getElementById(`${winId}-editor`);
  const badge = document.getElementById(`${winId}-size`);
  if (!editor) return;

  const current = parseInt(editor.style.fontSize || '24', 10);
  const next = Math.max(14, Math.min(96, current + delta));
  editor.style.fontSize = `${next}px`;
  if (badge) badge.textContent = next;
  if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
}

function stepTextWidgetLineHeight(winId, delta) {
  const editor = document.getElementById(`${winId}-editor`);
  if (!editor) return;

  const current = parseFloat(editor.style.lineHeight || '1.45');
  const next = Math.max(1.1, Math.min(3.2, +(current + delta).toFixed(2)));
  editor.style.lineHeight = String(next);
  if (next >= 1.8) {
    editor.style.paddingTop = '12px';
  }
  if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
}

function alignTextWidget(winId, align) {
  const editor = document.getElementById(`${winId}-editor`);
  if (editor) {
    editor.style.textAlign = align;
    if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
  }
}

function changeTextWidgetColor(winId, color) {
  const editor = document.getElementById(`${winId}-editor`);
  if (!editor) return;

  const sel = window.getSelection();
  let activeRange = null;

  // Перевіряємо, чи є активне або збережене виділення фрагмента всередині цього редактора
  if (sel && sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
    activeRange = sel.getRangeAt(0);
  } else if (savedTextSelectionRange && editor.contains(savedTextSelectionRange.commonAncestorContainer)) {
    activeRange = savedTextSelectionRange;
    sel.removeAllRanges();
    sel.addRange(activeRange);
  }

  if (activeRange && !activeRange.collapsed) {
    // Фарбуємо ТІЛЬКИ виділений фрагмент (слово, склад чи орфограму)
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('foreColor', false, color);
    // Оновлюємо збережений діапазон, щоб можна було плавно підбирати відтінок у палітрі
    if (sel.rangeCount > 0) {
      savedTextSelectionRange = sel.getRangeAt(0).cloneRange();
    }
  } else {
    // Якщо нічого не виділено — змінюємо основний колір усього напису
    editor.style.color = color;
  }

  if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
}

function changeTextWidgetBg(winId, bg) {
  const win = document.getElementById(winId);
  if (win) {
    win.style.backgroundColor = bg;
    if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
  }
}

function removeTextWidget(winId) {
  if (activeDictationWinId === winId) {
    stopTextWidgetVoice();
  }
  const win = document.getElementById(winId);
  if (win) {
    win.remove();
    if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
  }
}

// При натисканні на порожнє місце дошки ховаємо панелі налаштувань усіх текстових написів
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.text-box-widget')) {
    document.querySelectorAll('.text-box-widget').forEach((w) => w.classList.remove('is-editing'));
  }
});