// Стан сформованих груп та лічильник кількості груп
let formedGroups = [];
let currentGroupCount = 2;

// Керування кількістю груп кнопками "-" та "+"
function changeGroupCount(delta) {
  currentGroupCount = Math.max(2, Math.min(10, currentGroupCount + delta));
  const display = document.getElementById('group-count-display');
  if (display) {
    display.textContent = currentGroupCount;
  }
}

// Отримання списку учнів із поля students-input
function getStudentsListFromInput() {
  const inputEl = document.getElementById('students-input');
  if (!inputEl) return [];
  return inputEl.value
    .split('\n')
    .map(name => name.trim())
    .filter(name => name.length > 0);
}

// Поділ учнів на групи (без гучної озвучки)
function generateGroups() {
  const rawNames = getStudentsListFromInput();

  if (rawNames.length < 2) {
    alert("Введіть принаймні 2 імена учнів (по одному на рядок).");
    return;
  }

  // Перемішуємо список (алгоритм Фішера — Єйтса)
  const shuffled = [...rawNames];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // Створюємо порожні картки груп
  formedGroups = Array.from({ length: currentGroupCount }, (_, idx) => ({
    id: idx,
    title: `Група ${idx + 1}`,
    members: [],
    stars: 0,
    warn: 0,
    collapsed: false
  }));

  // Рівномірно розподіляємо учнів по групах
  shuffled.forEach((student, index) => {
    formedGroups[index % currentGroupCount].members.push(student);
  });

  // Автоматично розширюємо вікно віджета по ширині та висоті, щоб усі учні були видимі
  const widgetEl = document.getElementById('widget-groups');
  if (widgetEl) {
    if (widgetEl.offsetWidth < 540) widgetEl.style.width = '640px';
    if (widgetEl.offsetHeight < 420) widgetEl.style.height = '440px';
  }

  renderGroupsBoard();
}

// Зміна командних балів (зірочки або знак Увага)
function updateGroupScore(groupIdx, field, delta, event) {
  if (event) event.stopPropagation();
  const grp = formedGroups[groupIdx];
  if (!grp) return;

  grp[field] = Math.max(0, (grp[field] || 0) + delta);
  renderGroupsBoard();
}

// Згортання / розгортання окремої картки групи
function toggleSingleGroupCollapse(groupIdx, event) {
  if (event) event.stopPropagation();
  const grp = formedGroups[groupIdx];
  if (!grp) return;

  grp.collapsed = !grp.collapsed;
  renderGroupsBoard();
}

// Drag & Drop: перетягування учня мишкою між групами
let draggedStudentData = null;

function onStudentDragStart(event, fromGroupIdx, memberIdx) {
  draggedStudentData = { fromGroupIdx, memberIdx };
  event.dataTransfer.effectAllowed = 'move';
}

function onGroupDragOver(event) {
  event.preventDefault();
  event.currentTarget.classList.add('group-drop-target');
}

function onGroupDragLeave(event) {
  event.currentTarget.classList.remove('group-drop-target');
}

function onGroupDrop(event, toGroupIdx) {
  event.preventDefault();
  event.currentTarget.classList.remove('group-drop-target');

  if (!draggedStudentData) return;
  const { fromGroupIdx, memberIdx } = draggedStudentData;
  draggedStudentData = null;

  if (fromGroupIdx === toGroupIdx) return;

  const [studentName] = formedGroups[fromGroupIdx].members.splice(memberIdx, 1);
  if (studentName) {
    formedGroups[toGroupIdx].members.push(studentName);
    renderGroupsBoard();
  }
}

// Кнопка швидкого перенесення учня в наступну групу (для сенсорного екрана)
function moveStudentToNextGroup(fromGroupIdx, memberIdx, event) {
  if (event) event.stopPropagation();
  if (formedGroups.length < 2) return;

  const toGroupIdx = (fromGroupIdx + 1) % formedGroups.length;
  const [studentName] = formedGroups[fromGroupIdx].members.splice(memberIdx, 1);
  if (studentName) {
    formedGroups[toGroupIdx].members.push(studentName);
    renderGroupsBoard();
  }
}

// Випадковий вибір одного учня (без озвучки)
function pickRandomStudent() {
  const names = getStudentsListFromInput();
  const resultBox = document.getElementById('groups-result');
  if (!resultBox) return;

  if (names.length === 0) {
    alert("Введіть імена учнів у список!");
    return;
  }

  const chosen = names[Math.floor(Math.random() * names.length)];
  resultBox.innerHTML = `
    <div class="chosen-student-card">
      🎯 Відповідає: <strong>${chosen}</strong>
    </div>
  `;
}

// Відмальовування горизонтальної сітки груп
function renderGroupsBoard() {
  const resultBox = document.getElementById('groups-result');
  if (!resultBox) return;

  if (formedGroups.length === 0) {
    resultBox.innerHTML = '';
    return;
  }

  resultBox.innerHTML = `
    <div class="groups-hint">💡 Перетягніть ім'я мишкою між групами або натисніть <b>⇄</b> для корекції складу</div>
    <div class="groups-horizontal-grid">
      ${formedGroups.map((grp, gIdx) => {
        const starsBadge = grp.stars > 0 
          ? `<span class="grp-badge-stars">${grp.stars <= 4 ? '⭐'.repeat(grp.stars) : `⭐×${grp.stars}`}</span>` 
          : '';
        const warnBadge = grp.warn > 0 
          ? `<span class="grp-badge-warn">${grp.warn === 1 ? '⚠️' : `⚠️×${grp.warn}`}</span>` 
          : '';

        return `
          <div class="group-card" 
               ondragover="onGroupDragOver(event)" 
               ondragleave="onGroupDragLeave(event)" 
               ondrop="onGroupDrop(event, ${gIdx})">
            
            <div class="group-card-header" onclick="this.classList.toggle('show-controls')">
              <div class="group-title-area">
                <span class="group-name">${grp.title} <small>(${grp.members.length})</small></span>
                <span class="group-badges">${starsBadge}${warnBadge}</span>
              </div>

              <div class="group-header-right">
                <div class="group-quick-actions">
                  <button class="q-btn q-star-add" onclick="updateGroupScore(${gIdx}, 'stars', 1, event)" title="Додати зірочку групі">+⭐</button>
                  ${grp.stars > 0 ? `<button class="q-btn q-star-sub" onclick="updateGroupScore(${gIdx}, 'stars', -1, event)" title="Прибрати зірочку">-⭐</button>` : ''}
                  <button class="q-btn q-warn-add" onclick="updateGroupScore(${gIdx}, 'warn', 1, event)" title="Знак «Увага» групі">+⚠️</button>
                  ${grp.warn > 0 ? `<button class="q-btn q-warn-sub" onclick="updateGroupScore(${gIdx}, 'warn', -1, event)" title="Прибрати знак «Увага»">-⚠️</button>` : ''}
                </div>
                <button class="group-collapse-btn" onclick="toggleSingleGroupCollapse(${gIdx}, event)" title="Згорнути / розгорнути групу">
                  ${grp.collapsed ? '▼' : '▲'}
                </button>
              </div>
            </div>

            <ul class="group-members-list ${grp.collapsed ? 'hidden' : ''}">
              ${grp.members.map((member, mIdx) => `
                <li class="group-member-item" 
                    draggable="true" 
                    ondragstart="onStudentDragStart(event, ${gIdx}, ${mIdx})">
                  <span class="member-drag-handle">⋮⋮ ${member}</span>
                  <button class="member-move-btn" onclick="moveStudentToNextGroup(${gIdx}, ${mIdx}, event)" title="Перенести в наступну групу">⇄</button>
                </li>
              `).join('')}
            </ul>
          </div>
        `;
      }).join('')}
    </div>
  `;
}