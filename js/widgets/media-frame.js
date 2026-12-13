let mediaWindowCounter = 0;

// Головна функція, яка створює нове вікно матеріалів
function createMediaWidget() {
  mediaWindowCounter++;
  const widgetId = `widget-media-${mediaWindowCounter}`;
  const canvas = document.getElementById('board-canvas');

  // Створюємо контейнер вікна
  const widget = document.createElement('div');
  widget.id = widgetId;
  widget.className = 'widget media-widget';
  
  // Зсуваємо кожне нове вікно трохи вбік, щоб вони не накладалися рівно одне на одне
  const offset = (mediaWindowCounter % 6) * 25;
  widget.style.top = (50 + offset) + 'px';
  widget.style.left = (50 + offset) + 'px';
  widget.style.zIndex = 100 + mediaWindowCounter;

  widget.innerHTML = `
    <div class="widget-header">
      <span>📺 Матеріал уроку #${mediaWindowCounter}</span>
      <button class="btn-close" onclick="removeMediaWidget('${widgetId}')" title="Видалити вікно">✕</button>
    </div>
    <div class="widget-body media-widget-body">
      
      <!-- Панель завантаження посилання або локального файлу -->
      <div class="media-setup" id="${widgetId}-setup">
        <p class="media-hint">Вставте посилання (YouTube, Google Презентація, тест) або оберіть файл із комп'ютера (PDF, зображення):</p>
        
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

  // Робимо нове вікно рухомим (використовуємо вашу існуючу функцію)
  if (typeof makeWidgetsDraggable === 'function') {
    makeWidgetsDraggable();
  }
}

// 1. Завантаження за посиланням (з автоматичною адаптацією YouTube та Google Диску)
function loadMediaFromUrl(widgetId) {
  const input = document.getElementById(`${widgetId}-url`);
  let url = input.value.trim();

  if (!url) {
    alert("Будь ласка, вставте посилання!");
    return;
  }

  // Додаємо https://, якщо користувач забув
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }

  // Перетворюємо звичайне посилання YouTube на формат для вбудовування (embed)
  if (url.includes('youtube.com/watch?v=')) {
    const videoId = url.split('v=')[1].split('&')[0];
    url = `https://www.youtube.com/embed/${videoId}`;
  } else if (url.includes('youtu.be/')) {
    const videoId = url.split('youtu.be/')[1].split('?')[0];
    url = `https://www.youtube.com/embed/${videoId}`;
  }

  // Перетворюємо посилання Google Docs/Slides на режим перегляду
  if (url.includes('docs.google.com') && url.includes('/edit')) {
    url = url.replace('/edit', '/preview');
  }

  const viewer = document.getElementById(`${widgetId}-viewer`);
  viewer.innerHTML = `<iframe src="${url}" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;

  showMediaViewer(widgetId);
}

// 2. Завантаження локального файлу з комп'ютера (PDF, фото, відео — працює 100% офлайн!)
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

  // 1. Обробка звичайних посилань YouTube, коротких youtu.be та YouTube Shorts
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

  // 2. Перетворення Google Docs / Slides / Forms на режим перегляду
  if (url.includes('docs.google.com') && url.includes('/edit')) {
    url = url.replace('/edit', '/preview');
  }

  const viewer = document.getElementById(`${widgetId}-viewer`);
  viewer.innerHTML = `<iframe src="${url}" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;

  // Оновлюємо верхню панель вікна: додаємо кнопку запасного відкриття в новій вкладці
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

// Перемикання інтерфейсу з налаштувань на перегляд
function showMediaViewer(widgetId) {
  document.getElementById(`${widgetId}-setup`).classList.add('hidden');
  document.getElementById(`${widgetId}-content`).classList.remove('hidden');
  
  // Збільшуємо початковий розмір вікна для зручного перегляду
  const widget = document.getElementById(widgetId);
  widget.style.width = '560px';
  widget.style.height = '420px';
}

// Повернення до вибору іншого файлу/посилання
function resetMediaWidget(widgetId) {
  document.getElementById(`${widgetId}-viewer`).innerHTML = '';
  document.getElementById(`${widgetId}-content`).classList.add('hidden');
  document.getElementById(`${widgetId}-setup`).classList.remove('hidden');
  
  const widget = document.getElementById(widgetId);
  widget.style.width = '360px';
  widget.style.height = 'auto';
}

// Видалення вікна при натисканні на хрестик
function removeMediaWidget(widgetId) {
  const widget = document.getElementById(widgetId);
  if (widget) {
    widget.remove();
  }
}