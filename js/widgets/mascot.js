// ==========================================================================
// 1. НАЛАШТУВАННЯ ПЕРСОНАЖІВ ТА БАЗОВІ ПІДКАЗКИ МАСКОТА
// ==========================================================================
const mascots = {
  owl: { icon: '🦉', name: 'Совенятко Рада', greeting: 'Привіт! Я Совенятко Рада. Введи тему уроку — і я підказуватиму цікаві факти!' },
  fox: { icon: '🦊', name: 'Лисеня Затишок', greeting: 'Привіт! Я Лисеня Затишок. Допоможу пояснити складне простими словами!' },
  cat: { icon: '🐱', name: 'Котик Мурчик', greeting: 'Мур-мяу! Готовий створити візуальні картки, малюнок чи веселу вікторину!' },
  dog: { icon: '🐶', name: 'Песик Патрон', greeting: 'Гав! Тримаймо стрій — створимо чіткий покроковий план уроку!' }
};

let currentMascotKey = localStorage.getItem('friendlyboard_mascot') || 'owl';
let mascotTimeout = null;
let mascotIdleInterval = null;
let selectedQuizCount = 5;
let generatedAiWindowCounter = 0;

let currentLessonTopic = '';
let topicSpecificPhrases = [];

const generalMascotPhrases = [
  '💡 Порада: велике завдання легше виконати, якщо розбити його на 3 кроки.',
  '💧 Зроби ковток водички — мозок любить свіжість!',
  '🌟 Помилки — це просто сходинки до нових знань!',
  '👀 Відірви погляд від екрана на 10 секунд і подивись у вікно.',
  '🤝 Посміхнися сусіду по парті — разом вчитися веселіше!',
  '🧠 Цікавий факт: мозок людини створює нові зв’язки щоразу, коли ти вчиш щось нове!'
];

// ==========================================================================
// 2. ЗВУКОВІ ЕФЕКТИ ДЛЯ ВІКТОРИНИ (WEB AUDIO API)
// ==========================================================================
function playQuizSound(type) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === 'correct') {
      [523.25, 659.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.14, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.36);
      });
    } else if (type === 'wrong') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(185, now + 0.25);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'finish') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.1);
        gain.gain.setValueAtTime(0.13, now + i * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.1);
        osc.stop(now + i * 0.1 + 0.52);
      });
    }
  } catch (e) {}
}

// ==========================================================================
// 3. КЕРУВАННЯ API-КЛЮЧЕМ, ПЕРСОНАЖЕМ ТА ПАНЕЛЛЮ ПОМІЧНИКА
// ==========================================================================
function getMascotApiKey() {
  return (localStorage.getItem('friendlyboard_gemini_key') || '').trim();
}

function saveMascotApiKey() {
  const input = document.getElementById('mascot-api-key-input');
  if (!input) return;
  const key = input.value.trim();
  if (!key) {
    alert('Введіть коректний API-ключ!');
    return;
  }
  localStorage.setItem('friendlyboard_gemini_key', key);
  localStorage.removeItem('friendlyboard_gemini_model');
  document.getElementById('mascot-key-box').classList.add('hidden');
  showMascotMessage('✅ Ключ збережено! Тепер я готовий допомагати на уроці!');
}

function toggleMascotKeySetup() {
  const box = document.getElementById('mascot-key-box');
  if (!box) return;
  box.classList.toggle('hidden');
  const input = document.getElementById('mascot-api-key-input');
  if (input) input.value = getMascotApiKey();
}

function selectMascot(key) {
  if (!mascots[key]) return;
  currentMascotKey = key;
  localStorage.setItem('friendlyboard_mascot', key);

  const avatar = document.getElementById('mascot-avatar');
  if (avatar) avatar.innerText = mascots[key].icon;

  const titleEl = document.getElementById('mascot-panel-title');
  if (titleEl) titleEl.innerText = `${mascots[key].icon} ${mascots[key].name}`;

  const picker = document.getElementById('mascot-picker');
  if (picker) picker.classList.add('hidden');

  showMascotMessage(mascots[key].greeting);
}

function toggleMascotPicker(e) {
  if (e) e.stopPropagation();
  const picker = document.getElementById('mascot-picker');
  if (picker) picker.classList.toggle('hidden');
}

function interactWithMascot() {
  const panel = document.getElementById('mascot-ai-panel');
  const bubble = document.getElementById('mascot-bubble');
  if (!panel) return;

  if (bubble) bubble.classList.add('hidden');
  panel.classList.toggle('hidden');

  const titleEl = document.getElementById('mascot-panel-title');
  if (titleEl && mascots[currentMascotKey]) {
    titleEl.innerText = `${mascots[currentMascotKey].icon} ${mascots[currentMascotKey].name}`;
  }

  const promptInput = document.getElementById('mascot-prompt-input');
  const headerTopic = document.getElementById('lesson-topic-input');
  if (promptInput && !promptInput.value.trim() && headerTopic && headerTopic.textContent.trim()) {
    promptInput.value = headerTopic.textContent.trim();
  }

  if (!panel.classList.contains('hidden')) {
    requestAnimationFrame(clampMascotIntoViewport);
  }
}

function closeMascotAiPanel() {
  const panel = document.getElementById('mascot-ai-panel');
  if (panel) panel.classList.add('hidden');
}

function showMascotMessage(message, duration = 6500) {
  const bubble = document.getElementById('mascot-bubble');
  const text = document.getElementById('mascot-text');
  const avatar = document.getElementById('mascot-avatar');
  if (!bubble || !text || !avatar) return;

  text.innerText = message;
  bubble.classList.remove('hidden');

  avatar.classList.add('mascot-talking');
  setTimeout(() => avatar.classList.remove('mascot-talking'), 600);

  clearTimeout(mascotTimeout);
  mascotTimeout = setTimeout(() => {
    bubble.classList.add('hidden');
  }, duration);
}

function setMascotQuizCount(count, btnEl) {
  selectedQuizCount = count;
  document.querySelectorAll('.quiz-count-chip').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
}

// ==========================================================================
// 4. ВЗАЄМОДІЯ З GEMINI API ТА ТЕМАТИЧНІ ПІДКАЗКИ ДО УРОКУ
// ==========================================================================
async function requestMascotGemini(promptText) {
  const apiKey = getMascotApiKey();
  if (!apiKey) {
    toggleMascotKeySetup();
    throw new Error('Спочатку вставте API-ключ у налаштуваннях (⚙️).');
  }
  if (!navigator.onLine) {
    throw new Error("Немає з'єднання з інтернетом.");
  }

  let modelPath = localStorage.getItem('friendlyboard_gemini_model');
  if (!modelPath || modelPath.includes('2.5-flash') || modelPath.includes('3.8') || modelPath.includes('tts')) {
    modelPath = 'models/gemini-3.5-flash-lite';
  }

  let response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/${modelPath}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: promptText }] }] })
    }
  );

  let data = await response.json();

  if (!response.ok) {
    const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const listData = await listRes.json();
    const valid = (listData.models || []).filter(m =>
      m.name.includes('gemini') &&
      !m.name.includes('tts') &&
      !m.name.includes('audio') &&
      !m.name.includes('embedding') &&
      !m.name.includes('imagen') &&
      m.name !== 'models/gemini-2.5-flash' &&
      m.supportedGenerationMethods?.includes('generateContent')
    );
    const fallback = valid.find(m => m.name.includes('flash-lite') || m.name.includes('flash')) || valid[0];
    if (fallback) {
      modelPath = fallback.name;
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${modelPath}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: promptText }] }] })
        }
      );
      data = await response.json();
    }
  }

  if (!response.ok) {
    localStorage.removeItem('friendlyboard_gemini_model');
    throw new Error(data.error ? data.error.message : `Помилка ${response.status}`);
  }

  const parts = data?.candidates?.[0]?.content?.parts || [];
  const textPart = parts.find(p => typeof p.text === 'string');
  if (!textPart || !textPart.text) {
    throw new Error('Порожня відповідь від моделі. Спробуйте ще раз.');
  }

  localStorage.setItem('friendlyboard_gemini_model', modelPath);
  return textPart.text;
}

async function updateTopicHintsInBackground(topic) {
  const cleanTopic = topic.trim();
  if (!cleanTopic || cleanTopic === currentLessonTopic || !navigator.onLine || !getMascotApiKey()) {
    return;
  }
  currentLessonTopic = cleanTopic;

  try {
    const prompt = `Пиши грамотною, живою українською мовою без помилок і англійських слів.
Для шкільного уроку з теми "${cleanTopic}" придумай 5 коротких, дружніх підказок або цікавих фактів для учнів (до 12 слів кожна, з емодзі на початку).
Поверни СУВОРО JSON-масив рядків без markdown:
["💡 Підказка 1", "🌟 Цікавий факт 2", "🧠 Порада 3"]`;

    let raw = await requestMascotGemini(prompt);
    raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      topicSpecificPhrases = parsed;
    }
  } catch (e) {}
}

// ==========================================================================
// 5. СТВОРЕННЯ ДИНАМІЧНИХ ШІ-КАРТОК, ІЛЮСТРАЦІЙ ТА ВІКТОРИНИ НА ДОШЦІ
// ==========================================================================
function spawnAiBoardWindow(title, bodyHtml, width = '460px') {
  generatedAiWindowCounter++;
  const winId = `ai-generated-widget-${generatedAiWindowCounter}`;
  const board = document.getElementById('board-canvas') || document.body;

  const win = document.createElement('div');
  win.id = winId;
  win.className = 'widget ai-spawned-widget';
  win.style.width = width;

  const offset = (generatedAiWindowCounter % 5) * 28;
  win.style.top = `${50 + offset}px`;
  win.style.left = `${110 + offset}px`;

  win.innerHTML = `
    <div class="widget-header ai-spawned-header">
      <span>${title}</span>
      <button class="btn-close" onclick="document.getElementById('${winId}').remove()" title="Закрити картку">✕</button>
    </div>
    <div class="widget-body ai-spawned-body">
      ${bodyHtml}
    </div>
  `;

  board.appendChild(win);
  if (typeof bringWidgetToFront === 'function') bringWidgetToFront(win);
  return win;
}

async function runMascotAiAction(actionType) {
  const inputEl = document.getElementById('mascot-prompt-input');
  const statusEl = document.getElementById('mascot-ai-status');
  const headerTopicEl = document.getElementById('lesson-topic-input');

  const userText = (inputEl ? inputEl.value.trim() : '') || (headerTopicEl ? headerTopicEl.textContent.trim() : '');

  if (!userText && actionType !== 'warmup') {
    alert('Введіть запитання або тему уроку у полі помічника чи в шапці дошки!');
    return;
  }

  if (userText) updateTopicHintsInBackground(userText);
  const topicForWarmup = userText || currentLessonTopic || 'уважність та гарний настрій на уроці';

  if (statusEl) {
    statusEl.classList.remove('hidden');
    statusEl.innerText = `✨ ${mascots[currentMascotKey].name} готує матеріал...`;
  }

  try {
    if (actionType === 'ask_text') {
      // Вільний запит учителя — відповідь одразу створюється як редаговане текстове вікно на дошці!
      const prompt = `Пиши грамотною українською мовою для шкільного уроку. Дай чітку, корисну та готову для показу учням відповідь на запит учителя: "${userText}". Не пиши вступних фраз на кшталт "Ось відповідь", одразу пиши сам зміст (текст, завдання, приклади чи пояснення).`;
      const reply = await requestMascotGemini(prompt);
      const formattedHtml = reply
        .trim()
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
        .replace(/\n/g, '<br>');

      if (typeof createTextWidget === 'function') {
        createTextWidget({
          html: formattedHtml,
          width: '480px',
          height: '260px',
          fontSize: '22'
        });
      } else {
        spawnAiBoardWindow(`📝 ${userText.slice(0, 28)}`, `<div class="ai-inclusive-text">${formattedHtml}</div>`, '480px');
      }
    } else if (actionType === 'illustration') {
      // Генерація наочної векторної ілюстрації або навчальної схеми (SVG) прямо на дошку
      const prompt = `Ти дизайнер освітньої інфографіки для дітей. Створи яскраву, зрозумілу та охайну векторну ілюстрацію або навчальну схему у форматі SVG на тему: "${userText}".
Вимоги:
1. Використовуй viewBox="0 0 600 380" width="100%" height="auto".
2. Світлий приємний фон (наприклад #f8fafc або м'який градієнт), округлі форми, гармонійні кольори, великі чіткі підписи українською мовою (font-family="sans-serif", font-weight="bold").
3. Поверни ЛИШЕ чистий код <svg ...>...</svg> без жодних пояснень чи markdown-обгорток.`;

      let rawSvg = await requestMascotGemini(prompt);
      rawSvg = rawSvg.replace(/```xml/gi, '').replace(/```svg/gi, '').replace(/```/g, '').trim();
      const svgStart = rawSvg.indexOf('<svg');
      const svgEnd = rawSvg.lastIndexOf('</svg>');
      if (svgStart === -1 || svgEnd === -1) {
        throw new Error('Не вдалося сформувати малюнок. Спробуйте уточнити запит.');
      }
      const cleanSvg = rawSvg.slice(svgStart, svgEnd + 6);

      const svgContainerHtml = `
        <div style="background:#ffffff; border-radius:12px; padding:8px; border:1px solid #e2e8f0; display:flex; justify-content:center; align-items:center;">
          ${cleanSvg}
        </div>
      `;
      spawnAiBoardWindow(`🎨 Ілюстрація: ${userText.slice(0, 26)}`, svgContainerHtml, '540px');
    } else if (actionType === 'quiz') {
      const prompt = `Пиши грамотною літературною українською мовою. Ти вчитель Нової української школи. Створи ${selectedQuizCount} цікавих тестових запитань з теми: "${userText}".
Поверни відповідь СУВОРО у форматі чистого JSON-масиву без жодних додаткових слів чи markdown:
[{"question":"Текст запитання?","options":["Варіант 1","Варіант 2","Варіант 3"],"correct":0}]`;

      let raw = await requestMascotGemini(prompt);
      raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const questions = JSON.parse(raw);
      createQuizBoardWindow(userText, questions);
    } else if (actionType === 'cards') {
      const prompt = `Пиши грамотною українською мовою. Ти вчитель початкової та базової школи. Розбий тему або правило "${userText}" на 3 або 4 яскраві візуальні картки-підказки для дітей.
Поверни відповідь СУВОРО у форматі чистого JSON-масиву без markdown:
[{"emoji":"🔒","title":"Короткий заголовок (2-3 слова)","text":"Просте пояснення одним коротким реченням."}]`;

      let raw = await requestMascotGemini(prompt);
      raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const cards = JSON.parse(raw);

      const cardsHtml = `
        <div class="ai-visual-cards-grid">
          ${cards.map(c => `
            <div class="ai-visual-card">
              <div class="ai-vcard-emoji">${c.emoji || '📌'}</div>
              <div class="ai-vcard-title">${c.title}</div>
              <div class="ai-vcard-text">${c.text}</div>
            </div>
          `).join('')}
        </div>
      `;
      spawnAiBoardWindow(`🃏 Візуальні картки: ${userText.slice(0, 28)}`, cardsHtml, '540px');
    } else if (actionType === 'steps') {
      const prompt = `Пиши грамотною українською мовою. Ти асистент вчителя. Перетвори це завдання або тему "${userText}" на чіткий покроковий алгоритм дій для учня (3-4 кроки).
Поверни відповідь СУВОРО у форматі чистого JSON-масиву без markdown:
[{"step":1,"emoji":"👀","action":"Що саме зробити на цьому кроці простими словами"}]`;

      let raw = await requestMascotGemini(prompt);
      raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const steps = JSON.parse(raw);

      const stepsHtml = `
        <div class="ai-steps-list">
          ${steps.map(s => `
            <div class="ai-step-item" onclick="this.classList.toggle('step-done')">
              <span class="ai-step-num">Крок ${s.step}</span>
              <span class="ai-step-emoji">${s.emoji || '✅'}</span>
              <span class="ai-step-text">${s.action}</span>
            </div>
          `).join('')}
          <div class="ai-steps-hint">💡 Натискай на крок, щоб позначити його виконаним</div>
        </div>
      `;
      spawnAiBoardWindow('🪜 Покроковий план', stepsHtml, '440px');
    } else if (actionType === 'simplify') {
      const prompt = `Пиши грамотною літературною українською мовою без англійських слів. Зроби цей текст максимально доступним, легким для читання та зрозумілим для всіх школярів: використай короткі речення, прості слова, виділи головні поняття через **жирний текст**. Текст: "${userText}"`;
      const reply = await requestMascotGemini(prompt);
      const formatted = reply.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
      spawnAiBoardWindow('🧩 Коротко і зрозуміло', `<div class="ai-inclusive-text">${formatted}</div>`, '460px');
    } else if (actionType === 'explain') {
      const prompt = `Пиши грамотною літературною українською мовою без англійських слів і суржику. Поясни тему або запитання "${userText}" дуже простою, дружньою мовою для школярів у 3-4 коротких реченнях із яскравим життєвим прикладом. Важливі слова виділи через **жирний шрифт**.`;
      const reply = await requestMascotGemini(prompt);
      const formatted = reply.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
      spawnAiBoardWindow(`💡 Простими словами: ${userText.slice(0, 25)}`, `<div class="ai-inclusive-text">${formatted}</div>`, '450px');
    } else if (actionType === 'warmup') {
      const prompt = `Пиши природною, грамотною українською мовою. НЕ складай віршів і НЕ римуй!
Придумай 4 веселі, зрозумілі фізичні вправи-рухи для розминки дітей у класі за темою "${topicForWarmup}".
Поверни СУВОРО JSON-масив із 4 об'єктів без markdown:
[{"emoji":"🙆‍♂️","title":"Назва руху (2 слова)","action":"Чітка і весела команда, що саме зробити тілом, руками чи очима (1 коротке речення)."}]`;

      let raw = await requestMascotGemini(prompt);
      raw = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
      const exercises = JSON.parse(raw);

      const warmupHtml = `
        <div class="ai-steps-list">
          ${exercises.map(ex => `
            <div class="ai-step-item">
              <span class="ai-step-emoji" style="font-size:1.5rem;">${ex.emoji || '🏃'}</span>
              <div>
                <div style="font-weight:700; color:var(--primary-color);">${ex.title}</div>
                <div style="font-size:0.98rem;">${ex.action}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
      spawnAiBoardWindow(`🏃 Руханка: ${topicForWarmup.slice(0, 25)}`, warmupHtml, '450px');
    }

    if (statusEl) statusEl.classList.add('hidden');
    closeMascotAiPanel();
    showMascotMessage('Готово! Я додав матеріал на дошку ✨', 4000);
  } catch (err) {
    if (statusEl) {
      statusEl.innerHTML = `<span style="color:#b91c1c;">⚠️ ${err.message}</span>`;
    }
  }
}

function createQuizBoardWindow(topic, questions) {
  const win = spawnAiBoardWindow(`🎮 Вікторина: ${topic.slice(0, 26)}`, '', '520px');
  const body = win.querySelector('.widget-body');

  let qIdx = 0;
  let score = 0;
  const letters = ['А', 'Б', 'В', 'Г'];
  const colors = ['q-color-0', 'q-color-1', 'q-color-2', 'q-color-3'];

  function renderStep() {
    if (qIdx >= questions.length) {
      playQuizSound('finish');
      body.innerHTML = `
        <div class="big-quiz-finish">
          <div class="big-quiz-trophy">🏆</div>
          <h3>Вікторину завершено!</h3>
          <p class="big-quiz-score">Правильних відповідей: <b>${score} з ${questions.length}</b></p>
          <button class="btn-primary big-quiz-restart" id="restart-btn">🔄 Зіграти ще раз</button>
        </div>
      `;
      body.querySelector('#restart-btn').onclick = () => {
        qIdx = 0;
        score = 0;
        renderStep();
      };
      return;
    }

    const item = questions[qIdx];
    body.innerHTML = `
      <div class="big-quiz-container">
        <div class="big-quiz-top">
          <span>Запитання <b>${qIdx + 1}</b> з <b>${questions.length}</b></span>
          <span class="big-quiz-stars">⭐ ${score}</span>
        </div>
        <div class="big-quiz-question">${item.question}</div>
        <div class="big-quiz-options">
          ${item.options.map((opt, idx) => `
            <button class="big-quiz-btn ${colors[idx % 4]}" data-idx="${idx}">
              <span class="big-quiz-badge">${letters[idx] || idx + 1}</span>
              <span class="big-quiz-opt-text">${opt}</span>
            </button>
          `).join('')}
        </div>
        <div class="big-quiz-footer"></div>
      </div>
    `;

    const optButtons = body.querySelectorAll('.big-quiz-btn');
    optButtons.forEach(btn => {
      btn.onclick = () => {
        const chosen = parseInt(btn.getAttribute('data-idx'));
        optButtons.forEach(b => (b.disabled = true));

        if (chosen === item.correct) {
          btn.classList.add('is-correct');
          score++;
          playQuizSound('correct');
        } else {
          btn.classList.add('is-wrong');
          if (optButtons[item.correct]) {
            optButtons[item.correct].classList.add('is-correct');
          }
          playQuizSound('wrong');
        }

        const footer = body.querySelector('.big-quiz-footer');
        const nextBtn = document.createElement('button');
        nextBtn.className = 'btn-primary big-quiz-next';
        nextBtn.innerText = qIdx === questions.length - 1 ? '🏆 Підсумок' : 'Наступне ➔';
        nextBtn.onclick = () => {
          qIdx++;
          renderStep();
        };
        footer.appendChild(nextBtn);
      };
    });
  }

  renderStep();
}

// ==========================================================================
// 6. АВТО-КОРЕКЦІЯ МЕЖ ЕКРАНА, СИНХРОНІЗАЦІЯ ТЕМИ ТА ПЕРЕТЯГУВАННЯ МАСКОТА
// ==========================================================================
function clampMascotIntoViewport() {
  const container = document.querySelector('.mascot-container');
  if (!container) return;

  const rect = container.getBoundingClientRect();
  let left = rect.left;
  let top = rect.top;
  let changed = false;

  if (left < 8) { left = 8; changed = true; }
  if (top < 8) { top = 8; changed = true; }
  if (left + rect.width > window.innerWidth - 8) {
    left = Math.max(8, window.innerWidth - rect.width - 8);
    changed = true;
  }
  if (top + rect.height > window.innerHeight - 8) {
    top = Math.max(8, window.innerHeight - rect.height - 8);
    changed = true;
  }

  if (changed) {
    container.style.left = `${left}px`;
    container.style.top = `${top}px`;
    container.style.right = 'auto';
    container.style.bottom = 'auto';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const avatar = document.getElementById('mascot-avatar');
  if (avatar && mascots[currentMascotKey]) {
    avatar.innerText = mascots[currentMascotKey].icon;
    avatar.classList.add('mascot-idle-breathe');
  }

  const promptInput = document.getElementById('mascot-prompt-input');
  if (promptInput) {
    promptInput.addEventListener('blur', () => {
      if (promptInput.value.trim()) {
        updateTopicHintsInBackground(promptInput.value.trim());
      }
    });
    promptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        runMascotAiAction('ask_text');
      }
    });
  }

  // Автоматичне зчитування теми уроку з верхньої панелі («Класна робота»)
  const headerTopicEl = document.getElementById('lesson-topic-input');
  if (headerTopicEl) {
    const syncHeaderTopic = () => {
      const topic = headerTopicEl.textContent.trim();
      if (topic && topic !== currentLessonTopic) {
        if (promptInput) promptInput.value = topic;
        updateTopicHintsInBackground(topic);
        showMascotMessage(`Запам’ятав тему: «${topic}»! Готовий допомагати 📚`, 4500);
      }
    };

    headerTopicEl.addEventListener('blur', syncHeaderTopic);
    headerTopicEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        headerTopicEl.blur();
      }
    });
  }

  mascotIdleInterval = setInterval(() => {
    const panel = document.getElementById('mascot-ai-panel');
    if (panel && panel.classList.contains('hidden')) {
      const pool = (navigator.onLine && topicSpecificPhrases.length > 0)
        ? topicSpecificPhrases
        : generalMascotPhrases;

      const phrase = pool[Math.floor(Math.random() * pool.length)];
      showMascotMessage(phrase, 6500);
    }
  }, 45000);

  // Розумне перетягування маскота (і за фігурку, і за заголовок відкритої панелі)
  const container = document.querySelector('.mascot-container');
  if (container) {
    let dragging = false;
    let moved = false;
    let offsetX = 0;
    let offsetY = 0;

    container.addEventListener('pointerdown', (e) => {
      const isHandle = e.target.closest('.mascot-avatar, .mascot-panel-header, .mascot-bubble');
      if (!isHandle || e.target.closest('button, input, textarea')) return;

      dragging = true;
      moved = false;
      const rect = container.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      moved = true;

      const rect = container.getBoundingClientRect();
      let newLeft = e.clientX - offsetX;
      let newTop = e.clientY - offsetY;

      newLeft = Math.max(8, Math.min(window.innerWidth - rect.width - 8, newLeft));
      newTop = Math.max(8, Math.min(window.innerHeight - rect.height - 8, newTop));

      container.style.left = `${newLeft}px`;
      container.style.top = `${newTop}px`;
      container.style.right = 'auto';
      container.style.bottom = 'auto';
    });

    window.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        container.addEventListener('click', (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
        }, { capture: true, once: true });
      }
    });
  }
});