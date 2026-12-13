// ==========================================================================
// ВІДЖЕТ «ТЕКСТ»: ДОВІЛЬНІ ТЕКСТОВІ НАПИСИ НА ДОШЦІ (ЯК У CLASSROOMSCREEN)
// ==========================================================================
let textWidgetCounter = 0;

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
  win.style.width = savedData?.width || '380px';
  win.style.height = savedData?.height || '210px';

  const fontSize = savedData?.fontSize || '24';
  const fontFamily = savedData?.fontFamily || "'Nunito', sans-serif";
  const textColor = savedData?.textColor || '#1e293b';
  const bgColor = savedData?.bgColor || '#ffffff';
  const textAlign = savedData?.textAlign || 'left';
  const htmlContent = savedData?.html || '';

  win.style.backgroundColor = bgColor;

  win.innerHTML = `
    <div class="widget-header text-widget-header">
      <div class="text-toolbar" onpointerdown="event.stopPropagation()">
        <select class="txt-tool-select" onchange="changeTextWidgetFont('${winId}', this.value)" title="Шрифт">
          <option value="'Nunito', sans-serif" ${fontFamily.includes('Nunito') ? 'selected' : ''}>Друкований</option>
          <option value="'Caveat', cursive" ${fontFamily.includes('Caveat') ? 'selected' : ''}>Прописний</option>
        </select>

        <button class="txt-tool-btn" onclick="stepTextWidgetSize('${winId}', -2)" title="Менший шрифт">A-</button>
        <span class="txt-size-badge" id="${winId}-size">${fontSize}</span>
        <button class="txt-tool-btn" onclick="stepTextWidgetSize('${winId}', 2)" title="Більший шрифт">A+</button>

        <button class="txt-tool-btn" onclick="execTextWidgetCmd('bold')" title="Жирний"><b>Ж</b></button>
        <button class="txt-tool-btn" onclick="execTextWidgetCmd('italic')" title="Курсив"><i>К</i></button>
        <button class="txt-tool-btn" onclick="execTextWidgetCmd('underline')" title="Підкреслений"><u>П</u></button>

        <button class="txt-tool-btn" onclick="alignTextWidget('${winId}', 'left')" title="По лівому краю">⬅</button>
        <button class="txt-tool-btn" onclick="alignTextWidget('${winId}', 'center')" title="По центру">↔</button>

        <input type="color" class="txt-color-picker" value="${textColor}" oninput="changeTextWidgetColor('${winId}', this.value)" title="Колір літер">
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
        data-placeholder="Натисніть і введіть текст для учнів..."
        style="font-size: ${fontSize}px; font-family: ${fontFamily}; color: ${textColor}; text-align: ${textAlign};"
      >${htmlContent}</div>
    </div>
  `;

  board.appendChild(win);
win.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    document.querySelectorAll('.text-box-widget').forEach(w => w.classList.remove('is-editing'));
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

function execTextWidgetCmd(command) {
  document.execCommand(command, false, null);
  if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
}

function changeTextWidgetFont(winId, fontValue) {
  const editor = document.getElementById(`${winId}-editor`);
  if (editor) {
    editor.style.fontFamily = fontValue;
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

function alignTextWidget(winId, align) {
  const editor = document.getElementById(`${winId}-editor`);
  if (editor) {
    editor.style.textAlign = align;
    if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
  }
}

function changeTextWidgetColor(winId, color) {
  const editor = document.getElementById(`${winId}-editor`);
  if (editor) {
    editor.style.color = color;
    if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
  }
}

function changeTextWidgetBg(winId, bg) {
  const win = document.getElementById(winId);
  if (win) {
    win.style.backgroundColor = bg;
    if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
  }
}

function removeTextWidget(winId) {
  const win = document.getElementById(winId);
  if (win) {
    win.remove();
    if (typeof captureCurrentPageState === 'function') captureCurrentPageState();
  }
}

// При натисканні на порожнє місце дошки ховаємо панелі налаштувань усіх текстових написів
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.text-box-widget')) {
    document.querySelectorAll('.text-box-widget').forEach(w => w.classList.remove('is-editing'));
  }
});