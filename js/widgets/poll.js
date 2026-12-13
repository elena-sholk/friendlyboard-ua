let activePollRoomId = null;
let activePollListener = null;

function addPollOptionInput() {
  const list = document.getElementById('poll-options-list');
  if (!list || list.children.length >= 6) return;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'poll-input poll-opt-input';
  input.placeholder = `Варіант ${list.children.length + 1}`;
  list.appendChild(input);
}

function getVotePageUrl(roomId) {
  const baseUrl = window.location.href.split('?')[0].replace(/index\.html$/, '');
  return `${baseUrl}vote.html?room=${roomId}`;
}

function startLivePoll() {
  if (!window.fbDatabase) {
    alert('База даних Firebase ще не підключена.');
    return;
  }

  const question = document.getElementById('poll-question-input').value.trim() || 'Опитування класу';
  const options = Array.from(document.querySelectorAll('.poll-opt-input'))
    .map(inp => inp.value.trim())
    .filter(Boolean);

  if (options.length < 2) {
    alert('Додайте хоча б 2 варіанти відповіді.');
    return;
  }

  activePollRoomId = Math.floor(1000 + Math.random() * 9000).toString();
  const initialVotes = options.map(() => 0);

  const pollData = {
    question,
    options,
    votes: initialVotes,
    active: true,
    createdAt: Date.now()
  };

  window.fbDatabase.ref(`polls/${activePollRoomId}`).set(pollData).then(() => {
    document.getElementById('poll-setup-view').classList.add('hidden');
    document.getElementById('poll-live-view').classList.remove('hidden');

    document.getElementById('poll-room-code').textContent = activePollRoomId;
    document.getElementById('poll-live-question').textContent = question;

    const voteUrl = getVotePageUrl(activePollRoomId);
    document.getElementById('poll-qr-img').src =
      `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(voteUrl)}`;

    subscribeToPollResults(activePollRoomId);
  });
}

function subscribeToPollResults(roomId) {
  if (activePollListener) {
    activePollListener.off();
  }
  activePollListener = window.fbDatabase.ref(`polls/${roomId}`);
  activePollListener.on('value', (snapshot) => {
    const data = snapshot.val();
    if (!data) return;
    renderLivePollBars(data.options || [], data.votes || []);
  });
}

function renderLivePollBars(options, votes) {
  const container = document.getElementById('poll-results-bars');
  const totalEl = document.getElementById('poll-total-count');
  if (!container) return;

  const totalVotes = votes.reduce((sum, v) => sum + (Number(v) || 0), 0);
  if (totalEl) totalEl.textContent = totalVotes;

  const colors = ['#16a34a', '#0284c7', '#eab308', '#db2777', '#7c3aed', '#ea580c'];

  container.innerHTML = options.map((opt, idx) => {
    const count = Number(votes[idx]) || 0;
    const percent = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
    const color = colors[idx % colors.length];

    return `
      <div class="poll-bar-row">
        <div class="poll-bar-header">
          <span>${opt}</span>
          <span><strong>${count}</strong> (${percent}%)</span>
        </div>
        <div class="poll-bar-track">
          <div class="poll-bar-fill" style="width: ${percent}%; background: ${color};"></div>
        </div>
      </div>
    `;
  }).join('');
}

function resetLivePollVotes() {
  if (!activePollRoomId || !window.fbDatabase) return;
  window.fbDatabase.ref(`polls/${activePollRoomId}/options`).once('value').then(snap => {
    const opts = snap.val() || [];
    window.fbDatabase.ref(`polls/${activePollRoomId}/votes`).set(opts.map(() => 0));
  });
}

function stopAndEditPoll() {
  if (activePollListener) {
    activePollListener.off();
    activePollListener = null;
  }
  document.getElementById('poll-live-view').classList.add('hidden');
  document.getElementById('poll-setup-view').classList.remove('hidden');
}

function copyPollLink() {
  if (!activePollRoomId) return;
  const url = getVotePageUrl(activePollRoomId);
  navigator.clipboard.writeText(url).then(() => {
    alert('Посилання для учнів скопійовано в буфер обміну!');
  });
}