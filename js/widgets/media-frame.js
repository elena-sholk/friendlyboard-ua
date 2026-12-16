let mediaWindowCounter = 0;

// Головна функція, яка створює нове вікно матеріалів (може приймати збережені дані)
function createMediaWidget(savedData = null) {
  mediaWindowCounter++;
  const widgetId = (savedData && savedData.id) ? savedData.id : `widget-media-${mediaWindowCounter}`;
  const canvas = document.getElementById('board-canvas');
  if (!canvas) return;

  // Оновлюємо лічильник, щоб нові вікна не дублювали ID після завантаження файлу
  const idMatch = widgetId.match(/widget-media-(\d+)/);
  if (idMatch) {
    const num = parseInt(idMatch[1], 10);
    if (num >= mediaWindowCounter) mediaWindowCounter = num;
  }

  const widget = document.createElement('div');
  widget.id = widgetId;
  widget.className = 'widget media-widget';

  const offset = (mediaWindowCounter % 6) * 25;
  widget.style.top = (savedData && savedData.top) ? savedData.top : `${50 + offset}px`;
  widget.style.left = (savedData && savedData.left) ? savedData.left : `${50 + offset}px`;
  widget.style.zIndex = 100 + mediaWindowCounter;

  widget.innerHTML = `
    <div class="widget-header">
      <span>📺 Матеріал уроку #${mediaWindowCounter}</span>
      <button class="btn-close" onclick="removeMediaWidget('${widgetId}')" title="Видалити вікно">✕</button>
    </div>
    <div class="widget-body media-widget-body" onpointerdown="event.stopPropagation()">
      
      <!-- Панель завантаження посилання або локального файлу -->
      <div class="media-setup" id="${widgetId}-setup">
        <p class="media-hint">Вставте посилання (YouTube, Google Презентація, тест) або оберіть файл із комп'ютера (PDF, зображення, відео):</p>
        
        <div class="media-input-group">
          <input type="text" id="${widgetId}-url" placeholder="https://..." />
          <button class="btn-primary" onclick="loadMediaFromUrl('${widgetId}')">Відкрити</button>
        </div>

        <div class="media-divider">або локальний файл (працює без інтернету)</div>

        <label class="btn-secondary file-upload-label">
          📂 Обрати файл (PDF / Картинка / Відео)
          <input type="file" accept=".pdf,image/*,video/*" onchange="loadMediaFromFile('${widgetId}', this)" hidden />
        </label>
      </div>

      <!-- Контейнер для відображення самого контенту -->
      <div class="media-content hidden" id="${widgetId}-content">
        <div class="media-toolbar">
          <button class="btn-small" onclick="resetMediaWidget('${widgetId}')">🔄 Змінити матеріал</button>
          <span class="resize-tip">↘ Тягніть за правий нижній кут, щоб змінити розмір</span>
        </div>
        <div class="media-viewer" id="${widgetId}-viewer"></div>
      </div>

    </div>
  `;

  canvas.appendChild(widget);

  if (typeof makeWidgetsDraggable === 'function') {
    makeWidgetsDraggable();
  }

  // Якщо відновлюємо збережене посилання з .fboard або іншої сторінки
  if (savedData && savedData.originalUrl) {
    const input = document.getElementById(`${widgetId}-url`);
    if (input) input.value = savedData.originalUrl;
    loadMediaFromUrl(widgetId);
    if (savedData.width) widget.style.width = savedData.width;
    if (savedData.height) widget.style.height = savedData.height;
  } else if (savedData) {
    if (savedData.width) widget.style.width = savedData.width;
    if (savedData.height) widget.style.height = savedData.height;
  }
}

// 1. Завантаження за посиланням (YouTube, Shorts, Google Docs/Slides)
function loadMediaFromUrl(widgetId) {
  const input = document.getElementById(`${widgetId}-url`);
  let url = input.value.trim();

  if (!url) {
    alert("Будь ласка, вставте посилання!");
    return;
  }

  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }

  const originalUrl = url;
  const widget = document.getElementById(widgetId);
  if (widget) {
    widget.dataset.originalUrl = originalUrl;
  }

  if (url.includes('youtube.com/watch?v=')) {
    const videoId = url.split('v=')[1].split('&')[0];
    url = `https://www.youtube.com/embed/${videoId}`;
  } else if (url.includes('youtu.be/')) {
    const videoId = url.split('youtu.be/')[1].split('?')[0];
    url = `https://www.youtube.com/embed/${videoId}`;
  } else if (url.includes('youtube.com/shorts/')) {
    const videoId = url.split('shorts/')[1].split('?')[0];
    url = `https://www.youtube.com/embed/${videoId}`;
  }

  if (url.includes('docs.google.com') && url.includes('/edit')) {
    url = url.replace('/edit', '/preview');
  }

  const viewer = document.getElementById(`${widgetId}-viewer`);
  viewer.innerHTML = `<iframe src="${url}" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;

  const toolbar = document.querySelector(`#${widgetId}-content .media-toolbar`);
  if (toolbar) {
    toolbar.innerHTML = `
      <button class="btn-small" onclick="resetMediaWidget('${widgetId}')">🔄 Змінити</button>
      <a href="${originalUrl}" target="_blank" class="btn-small" style="text-decoration: none;">↗ У новій вкладці</a>
      <span class="resize-tip">↘ Тягніть за кут</span>
    `;
  }

  showMediaViewer(widgetId);
}

// 2. Завантаження локального файлу з комп'ютера чи телефона (PDF, зображення, відео)
function loadMediaFromFile(widgetId, inputElement) {
  const file = inputElement.files && inputElement.files[0];
  if (!file) return;

  const widget = document.getElementById(widgetId);
  if (widget) {
    delete widget.dataset.originalUrl;
  }

  const fileUrl = URL.createObjectURL(file);
  const viewer = document.getElementById(`${widgetId}-viewer`);
  const toolbar = document.querySelector(`#${widgetId}-content .media-toolbar`);

  if (file.type.startsWith('image/')) {
    viewer.innerHTML = `<img src="${fileUrl}" alt="${file.name}" style="width: 100%; height: 100%; object-fit: contain; display: block;" />`;
  } else if (file.type.startsWith('video/')) {
    viewer.innerHTML = `<video src="${fileUrl}" controls style="width: 100%; height: 100%; object-fit: contain; background: #000;"></video>`;
  } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    viewer.innerHTML = `<iframe src="${fileUrl}" style="width: 100%; height: 100%; border: none;"></iframe>`;
  } else {
    alert('Підтримуються зображення, відео та PDF-файли.');
    return;
  }

  if (toolbar) {
    toolbar.innerHTML = `
      <button class="btn-small" onclick="resetMediaWidget('${widgetId}')">🔄 Змінити</button>
      <a href="${fileUrl}" target="_blank" class="btn-small" style="text-decoration: none;">↗ Відкрити окремо</a>
      <span class="resize-tip">↘ Тягніть за кут</span>
    `;
  }

  showMediaViewer(widgetId);
}

// Перемикання інтерфейсу з налаштувань на перегляд
function showMediaViewer(widgetId) {
  document.getElementById(`${widgetId}-setup`).classList.add('hidden');
  document.getElementById(`${widgetId}-content`).classList.remove('hidden');

  const widget = document.getElementById(widgetId);
  widget.style.width = '560px';
  widget.style.height = '420px';
}

// Повернення до вибору іншого файлу/посилання
function resetMediaWidget(widgetId) {
  const viewer = document.getElementById(`${widgetId}-viewer`);
  const mediaEl = viewer.querySelector('img, video, iframe');
  if (mediaEl && mediaEl.src && mediaEl.src.startsWith('blob:')) {
    URL.revokeObjectURL(mediaEl.src);
  }

  viewer.innerHTML = '';
  document.getElementById(`${widgetId}-content`).classList.add('hidden');
  document.getElementById(`${widgetId}-setup`).classList.remove('hidden');

  const widget = document.getElementById(widgetId);
  if (widget) {
    delete widget.dataset.originalUrl;
    widget.style.width = '360px';
    widget.style.height = 'auto';
  }
}

// Видалення вікна при натисканні на хрестик
function removeMediaWidget(widgetId) {
  resetMediaWidget(widgetId);
  const widget = document.getElementById(widgetId);
  if (widget) {
    widget.remove();
  }
}