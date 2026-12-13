// Отримуємо ідентифікатор поточної сторінки з workspace.js
function getActiveTrackerPageId() {
  if (typeof boardPages !== 'undefined' && boardPages[currentPageIdx]) {
    return boardPages[currentPageIdx].id;
  }
  return 'default_page';
}

// Завантаження даних журналу для конкретної сторінки
function loadTrackerPageData() {
  const pageId = getActiveTrackerPageId();
  const allData = JSON.parse(localStorage.getItem('friendlyboard_tracker_pages')) || {};
  const baseNames = JSON.parse(localStorage.getItem('friendlyboard_base_students')) || [];
  
  if (!allData[pageId]) {
    allData[pageId] = {
      collapsed: false,
      students: baseNames.map(name => ({
        name: name,
        stars: 0,
        warn: 0
      }))
    };
    localStorage.setItem('friendlyboard_tracker_pages', JSON.stringify(allData));
  }
  return allData[pageId];
}

// Збереження даних журналу для поточної сторінки
function saveTrackerPageData(pageData) {
  const pageId = getActiveTrackerPageId();
  const allData = JSON.parse(localStorage.getItem('friendlyboard_tracker_pages')) || {};
  allData[pageId] = pageData;
  localStorage.setItem('friendlyboard_tracker_pages', JSON.stringify(allData));
}

// Показати/сховати поле редагування списку
function toggleTrackerSetup() {
  const setupBox = document.getElementById('tracker-setup-box');
  setupBox.classList.toggle('hidden');
  
  if (!setupBox.classList.contains('hidden')) {
    const pageData = loadTrackerPageData();
    document.getElementById('tracker-names-input').value = pageData.students.map(s => s.name).join('\n');
  }
}

// Збереження введеного списку учнів
function saveTrackerStudents() {
  const rawText = document.getElementById('tracker-names-input').value;
  const names = rawText.split('\n').map(line => line.trim()).filter(line => line.length > 0);

  if (names.length === 0) {
    alert("Введіть хоча б одне прізвище та ім'я!");
    return;
  }

  localStorage.setItem('friendlyboard_base_students', JSON.stringify(names));

  const currentData = loadTrackerPageData();
  const oldMap = {};
  currentData.students.forEach(s => { oldMap[s.name] = s; });

  currentData.students = names.map(name => oldMap[name] || {
    name: name,
    stars: 0,
    warn: 0
  });

  saveTrackerPageData(currentData);
  document.getElementById('tracker-setup-box').classList.add('hidden');
  renderTrackerTable();
}

// Зміна кількості зірочок або знаків "Увага"
function updateStudentMark(index, field, delta, event) {
  if (event) event.stopPropagation(); // Щоб клік по кнопці не закривав панель на сенсорному екрані

  const pageData = loadTrackerPageData();
  if (!pageData.students[index]) return;

  const newValue = (pageData.students[index][field] || 0) + delta;
  pageData.students[index][field] = Math.max(0, newValue);

  saveTrackerPageData(pageData);
  renderTrackerTable(index); // Залишаємо активним рядок цього учня для зручності
}

// Обнулити всі відмітки на поточній сторінці
function resetCurrentPageMarks() {
  if (!confirm("Очистити всі зірочки та позначки «Увага» на цій сторінці?")) return;
  const pageData = loadTrackerPageData();
  pageData.students.forEach(s => {
    s.stars = 0;
    s.warn = 0;
  });
  saveTrackerPageData(pageData);
  renderTrackerTable();
}

// Згортання та розгортання списку
function toggleTrackerCollapse() {
  const pageData = loadTrackerPageData();
  pageData.collapsed = !pageData.collapsed;
  saveTrackerPageData(pageData);
  applyTrackerCollapseState(pageData.collapsed);
}

function applyTrackerCollapseState(isCollapsed) {
  const body = document.getElementById('tracker-body');
  const btn = document.getElementById('tracker-collapse-btn');
  if (!body || !btn) return;

  if (isCollapsed) {
    body.classList.add('hidden');
    btn.textContent = '▼ Розгорнути';
  } else {
    body.classList.remove('hidden');
    btn.textContent = '▲ Згорнути';
  }
}

// Підсвічування/відкриття меню дій при кліку на рядок (зручно для сенсорної дошки та планшета)
function selectTrackerRow(rowElement) {
  const wasActive = rowElement.classList.contains('active-row');
  document.querySelectorAll('.tracker-row').forEach(r => r.classList.remove('active-row'));
  if (!wasActive) {
    rowElement.classList.add('active-row');
  }
}

// Відмальовування чистої таблиці учнів
function renderTrackerTable(activeIndex = -1) {
  const tbody = document.getElementById('tracker-tbody');
  if (!tbody) return;

  const pageData = loadTrackerPageData();
  applyTrackerCollapseState(pageData.collapsed);

  if (pageData.students.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="2" style="text-align: center; padding: 16px; opacity: 0.75;">
          Список порожній. Натисніть <b>✏️</b> вгорі, щоб додати учнів.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = pageData.students.map((st, idx) => {
    const starsCount = st.stars || 0;
    const warnCount = st.warn || 0;

    // Відображаємо ТІЛЬКИ ті відмітки, які вже є в учня
    const starsBadge = starsCount > 0 
      ? `<span class="badge-stars" title="Зірочок: ${starsCount}">${starsCount <= 5 ? '⭐'.repeat(starsCount) : `⭐×${starsCount}`}</span>` 
      : '';
      
    const warnBadge = warnCount > 0 
      ? `<span class="badge-warn" title="Увага: ${warnCount}">${warnCount === 1 ? '⚠️' : `⚠️×${warnCount}`}</span>` 
      : '';

    const isActiveClass = idx === activeIndex ? 'active-row' : '';

    return `
      <tr class="tracker-row ${isActiveClass}" onclick="selectTrackerRow(this)">
        <td class="tracker-student-cell">
          <span class="tracker-student-name">${st.name}</span>
          <span class="tracker-earned-badges">${starsBadge}${warnBadge}</span>
        </td>
        <td class="tracker-hover-cell">
          <div class="tracker-quick-menu">
            <button class="q-btn q-star-add" onclick="updateStudentMark(${idx}, 'stars', 1, event)" title="Додати зірочку">+⭐</button>
            ${starsCount > 0 ? `<button class="q-btn q-star-sub" onclick="updateStudentMark(${idx}, 'stars', -1, event)" title="Прибрати зірочку">-⭐</button>` : ''}
            <button class="q-btn q-warn-add" onclick="updateStudentMark(${idx}, 'warn', 1, event)" title="Поставити знак «Увага»">+⚠️</button>
            ${warnCount > 0 ? `<button class="q-btn q-warn-sub" onclick="updateStudentMark(${idx}, 'warn', -1, event)" title="Прибрати знак «Увага»">-⚠️</button>` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.addEventListener('DOMContentLoaded', () => {
  renderTrackerTable();
});