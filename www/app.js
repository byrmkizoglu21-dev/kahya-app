const STORAGE_KEY = 'kahya_os_state_v2';

function makeFallbackScene(title, accent) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 700">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0b0824"/>
        <stop offset="55%" stop-color="#231254"/>
        <stop offset="100%" stop-color="#090718"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="700" fill="url(#sky)"/>
    <circle cx="910" cy="180" r="76" fill="#f8fafc" opacity="0.9"/>
    <circle cx="910" cy="180" r="115" fill="${accent}" opacity="0.22"/>
    <polygon points="0,540 310,270 620,490 940,230 1200,450 1200,700 0,700" fill="#120d2e"/>
    <polygon points="0,610 250,410 540,580 860,360 1200,560 1200,700 0,700" fill="#090618"/>
    <text x="52" y="92" fill="#e9e4ff" font-size="26" font-family="sans-serif" opacity="0.7">${title}</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const SCENES = [
  {
    primary: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1400&q=80',
    fallback: makeFallbackScene('GECE ZİRVESİ & DOLUNAY', '#a855f7'),
    quote: 'Zirveye çıkan yol gece yürünür; gündüz herkes aynı manzaraya bakar.'
  },
  {
    primary: 'https://images.unsplash.com/photo-1475924156734-496f6cac6ec1?auto=format&fit=crop&w=1400&q=80',
    fallback: makeFallbackScene('UFUK ÇİZGİSİ & RİTİM', '#38bdf8'),
    quote: 'Kendi ritmini kuran, gürültünün içinde bile sarsılmaz.'
  },
  {
    primary: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=80',
    fallback: makeFallbackScene('SİSLİ DORUK & NETLİK', '#818cf8'),
    quote: 'Netlik, ertelemenin en kesin ilacıdır haşmetlim.'
  },
  {
    primary: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1400&q=80',
    fallback: makeFallbackScene('DERİN DALGA & DENGE', '#60a5fa'),
    quote: 'Küçük günlük tekrarlar, büyük yıl sonu tablosunu yazar.'
  }
];

const DEFAULT_STATE = {
  sceneOffset: 0,
  geminiApiKey: '',
  tasks: [
    { id: 1, title: 'Günlük öncelikleri ve hedefleri netleştir', done: false, bucket: 'today' },
    { id: 2, title: 'En az 30 dakika tempolu yürüyüş veya antrenman', done: false, bucket: 'today' },
    { id: 3, title: 'Yarının ilk 3 işini gece kapanışında kilitle', done: false, bucket: 'tomorrow' }
  ],
  foods: [{ id: 1, name: 'Tavuk Göğsü (150g)', kcal: 250 }],
  workouts: [{ id: 1, name: 'Tempolu Yürüyüş', minutes: 25 }],
  finances: [{ id: 1, type: 'income', amount: 1500, note: 'Başlangıç Bakiye', date: new Date().toLocaleDateString('tr-TR') }],
  vault: [
    { id: 1, text: 'Önemli kararları gece uyuyup sabah teyit ederek al.', date: new Date().toLocaleDateString('tr-TR') }
  ],
  waterGlasses: 2,
  energyDrinks: 0,
  switches: {
    morningBrief: true,
    eveningWrap: true,
    voiceReply: true
  },
  messages: [
    {
      role: 'kahya',
      text: 'Emredersiniz haşmetlim. Kâhya hazır; ister sesli ister yazılı komut verin, hepsini kaydedip raporlayayım.'
    }
  ]
};

let state = loadState();
let sceneIdx = 0;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefault();
    const parsed = JSON.parse(raw);
    return {
      ...cloneDefault(),
      ...parsed,
      switches: { ...DEFAULT_STATE.switches, ...(parsed.switches || {}) }
    };
  } catch {
    return cloneDefault();
  }
}

function cloneDefault() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function initApp() {
  const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  sceneIdx = (dayOfYear + (state.sceneOffset || 0)) % SCENES.length;
  applyScene();
  setGreeting();
  bindEvents();
  renderAll();
  registerServiceWorker();

  if (state.geminiApiKey) {
    document.getElementById('apiKeyInput').value = state.geminiApiKey;
  }
}

function bindEvents() {
  document.querySelectorAll('.nav-item[data-target]').forEach((btn) => {
    btn.addEventListener('click', () => switchScreenById(btn.dataset.target));
  });

  document.getElementById('btnCenterAdd').addEventListener('click', () => openModal('taskModal'));
  document.getElementById('btnAddTaskInline').addEventListener('click', () => openModal('taskModal'));
  document.getElementById('btnConfirmTask').addEventListener('click', addTaskItem);
  document.getElementById('btnNightWrap').addEventListener('click', openNightWrap);
  document.getElementById('btnMoveTomorrow').addEventListener('click', moveUnfinishedToTomorrow);
  document.getElementById('btnProactive').addEventListener('click', openProactiveModal);
  document.getElementById('btnOpenVault').addEventListener('click', () => openModal('vaultModal'));
  document.getElementById('btnSaveVault').addEventListener('click', saveQuickVault);
  document.getElementById('btnOpenTomorrow').addEventListener('click', () => openModal('tomorrowModal'));

  document.querySelectorAll('.chip[data-mins]').forEach((btn) => {
    btn.addEventListener('click', () => suggestNextAction(Number(btn.dataset.mins)));
  });

  document.querySelectorAll('.preset-cmd').forEach((btn) => {
    btn.addEventListener('click', () => sendPresetCommand(btn.dataset.cmd));
  });

  document.getElementById('btnStartFocus45').addEventListener('click', () => startFocusTimer(45));
  document.getElementById('btnSendChat').addEventListener('click', handleUserCommand);
  document.getElementById('chatInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleUserCommand();
  });
  document.getElementById('btnVoice').addEventListener('click', toggleVoiceInput);
  document.getElementById('docFileInput').addEventListener('change', handleFileAnalysis);

  document.getElementById('btnAddFood').addEventListener('click', addFoodLog);
  document.getElementById('btnAddWorkout').addEventListener('click', addWorkoutLog);
  document.getElementById('btnAddWater').addEventListener('click', addWaterGlass);
  document.getElementById('btnAddEnergy').addEventListener('click', addEnergyDrink);
  document.getElementById('btnAddFinance').addEventListener('click', addFinanceItem);

  document.querySelectorAll('.switch[data-key]').forEach((sw) => {
    sw.addEventListener('click', () => toggleAutoSwitch(sw));
  });

  document.getElementById('btnSaveApiKey').addEventListener('click', saveApiKey);
  document.getElementById('btnExportJson').addEventListener('click', exportBackupJson);
  document.getElementById('btnImportJsonTrigger').addEventListener('click', () => {
    document.getElementById('importJsonInput').click();
  });
  document.getElementById('importJsonInput').addEventListener('change', importBackupJson);

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });
  });

  document.getElementById('sceneCycleBtn').addEventListener('click', () => {
    const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    state.sceneOffset = (state.sceneOffset || 0) + 1;
    sceneIdx = (dayOfYear + state.sceneOffset) % SCENES.length;
    saveState();
    applyScene();
  });
}

function applyScene() {
  const sc = SCENES[sceneIdx];
  const img = document.getElementById('heroSceneImg');
  img.src = sc.fallback;
  document.getElementById('quoteText').textContent = sc.quote;

  const probe = new Image();
  probe.onload = () => {
    if (SCENES[sceneIdx] === sc) img.src = sc.primary;
  };
  probe.src = sc.primary;
}

function setGreeting() {
  const h = new Date().getHours();
  let prefix = 'İyi akşamlar';
  if (h >= 5 && h < 12) prefix = 'Günaydın';
  else if (h >= 12 && h < 18) prefix = 'Tünaydın';
  else if (h >= 22 || h < 5) prefix = 'İyi geceler';
  document.getElementById('greetingText').textContent = `${prefix} Haşmetlim 👑`;
}

function switchScreenById(screenId) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  const targetScreen = document.getElementById(screenId);
  if (targetScreen) targetScreen.classList.add('active');

  document.querySelectorAll('.nav-item[data-target]').forEach((n) => {
    n.classList.toggle('active', n.dataset.target === screenId);
  });

  const vp = document.querySelector('.viewport');
  if (vp) vp.scrollTop = 0;
}

function openModal(id) {
  if (id === 'tomorrowModal') renderTomorrowModal();
  if (id === 'vaultModal') renderVaultModal();
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

function renderAll() {
  renderTasks();
  renderHomeStats();
  renderFoodAndWorkout();
  renderFinance();
  renderVaultPreview();
  renderChat();
  renderComparison();
  syncSwitches();
}

function renderTasks() {
  const todayTasks = state.tasks.filter((t) => t.bucket === 'today');
  const doneCount = todayTasks.filter((t) => t.done).length;
  document.getElementById('taskCounterLabel').textContent = `${doneCount}/${todayTasks.length} tamamlandı`;

  const list = document.getElementById('taskList');
  if (!todayTasks.length) {
    list.innerHTML = '<div class="muted">Bugün için bekleyen görev görünmüyor haşmetlim.</div>';
    return;
  }

  list.innerHTML = todayTasks
    .map(
      (t) => `
    <div class="task-item ${t.done ? 'done' : ''}" data-task-id="${t.id}">
      <div class="check-box">${t.done ? '✓' : ''}</div>
      <span style="font-size:13px;flex:1;">${escapeHtml(t.title)}</span>
    </div>`
    )
    .join('');

  list.querySelectorAll('.task-item[data-task-id]').forEach((row) => {
    row.addEventListener('click', () => toggleTask(Number(row.dataset.taskId)));
  });
}

function toggleTask(id) {
  const item = state.tasks.find((t) => t.id === id);
  if (item) item.done = !item.done;
  saveState();
  renderTasks();
}

function addTaskItem() {
  const input = document.getElementById('newTaskInput');
  const bucket = document.getElementById('newTaskBucket').value;
  const val = input.value.trim();
  if (!val) return;
  state.tasks.unshift({ id: Date.now(), title: val, done: false, bucket });
  input.value = '';
  saveState();
  closeModal('taskModal');
  renderTasks();
}

function renderHomeStats() {
  const income = state.finances.filter((f) => f.type === 'income').reduce((a, b) => a + b.amount, 0);
  const expense = state.finances.filter((f) => f.type === 'expense').reduce((a, b) => a + b.amount, 0);
  const net = income - expense;
  document.getElementById('homeBalance').textContent = `₺${net.toLocaleString('tr-TR')}`;
  document.getElementById('homeFinSummary').textContent = `Gelir ₺${income.toLocaleString('tr-TR')} • Gider ₺${expense.toLocaleString('tr-TR')}`;

  const totalCal = state.foods.reduce((a, b) => a + b.kcal, 0);
  const totalMin = state.workouts.reduce((a, b) => a + b.minutes, 0);
  document.getElementById('homeCalorie').textContent = `${totalCal} kcal`;
  document.getElementById('homeWorkoutSummary').textContent = `${totalMin} dk antrenman`;
}

function suggestNextAction(minutes) {
  const pending = state.tasks.filter((t) => !t.done && t.bucket === 'today');
  const out = document.getElementById('nextActionOutput');
  if (minutes <= 15) {
    out.textContent = `Haşmetlim, ${minutes} dakikalık pencerede 1 bardak su içip "${pending[0]?.title || 'yarının ilk hedefini netleştirme'}" işini bitirmeniz en verimlisi.`;
  } else if (minutes <= 30) {
    out.textContent = `Haşmetlim, ${minutes} dakikada "${pending[0]?.title || 'kritik bir görevi tamamlama'}" ve kısa bir tempolu yürüyüş idealdir.`;
  } else {
    out.textContent = `Haşmetlim, ${minutes} dakikalık kesintisiz blokta Asistan sekmesinden "45 dk Odak" başlatıp en ağır işi bitirebilirsiniz.`;
  }
}

function addFoodLog() {
  const [kcalStr, name] = document.getElementById('foodSelect').value.split('|');
  state.foods.unshift({ id: Date.now(), name, kcal: Number(kcalStr) });
  saveState();
  renderAll();
}

function addWorkoutLog() {
  const name = document.getElementById('workoutName').value.trim();
  const minutes = Number(document.getElementById('workoutMin').value || 0);
  if (!name || minutes <= 0) return;
  state.workouts.unshift({ id: Date.now(), name, minutes });
  document.getElementById('workoutName').value = '';
  document.getElementById('workoutMin').value = '';
  saveState();
  renderAll();
}

function addWaterGlass() {
  state.waterGlasses = (state.waterGlasses || 0) + 1;
  saveState();
  renderFoodAndWorkout();
}

function addEnergyDrink() {
  state.energyDrinks = (state.energyDrinks || 0) + 1;
  saveState();
  renderFoodAndWorkout();
}

function renderFoodAndWorkout() {
  document.getElementById('foodLogList').innerHTML = state.foods.length
    ? state.foods.slice(0, 5).map((f) => `• ${escapeHtml(f.name)} (${f.kcal} kcal)`).join('<br>')
    : 'Henüz öğün kaydı yok haşmetlim.';

  document.getElementById('workoutLogList').innerHTML = state.workouts.length
    ? state.workouts.slice(0, 5).map((w) => `• ${escapeHtml(w.name)} (${w.minutes} dk)`).join('<br>')
    : 'Henüz antrenman kaydı yok haşmetlim.';

  document.getElementById('waterCounterText').textContent = `Su: ${state.waterGlasses || 0} bardak`;
  const ed = state.energyDrinks || 0;
  const edEl = document.getElementById('energyDrinkText');
  edEl.textContent = `Haftalık Enerji İçeceği: ${ed} / 2`;
  edEl.style.color = ed >= 2 ? '#fbbf24' : 'var(--text-main)';
}

function addFinanceItem() {
  const type = document.getElementById('finType').value;
  const amount = Number(document.getElementById('finAmount').value);
  const note = document.getElementById('finNote').value.trim() || (type === 'income' ? 'Gelir' : 'Harcama');
  if (!amount || amount <= 0) return;
  state.finances.unshift({ id: Date.now(), type, amount, note, date: new Date().toLocaleDateString('tr-TR') });
  document.getElementById('finAmount').value = '';
  document.getElementById('finNote').value = '';
  saveState();
  renderAll();
}

function renderFinance() {
  const inc = state.finances.filter((f) => f.type === 'income').reduce((a, b) => a + b.amount, 0);
  const exp = state.finances.filter((f) => f.type === 'expense').reduce((a, b) => a + b.amount, 0);
  document.getElementById('finIncomeTotal').textContent = `₺${inc.toLocaleString('tr-TR')}`;
  document.getElementById('finExpenseTotal').textContent = `₺${exp.toLocaleString('tr-TR')}`;

  document.getElementById('financeList').innerHTML = state.finances.length
    ? state.finances
        .slice(0, 6)
        .map((f) => `${f.type === 'income' ? '🟢 +' : '🔴 -'}₺${f.amount.toLocaleString('tr-TR')} — ${escapeHtml(f.note)}`)
        .join('<br>')
    : 'Henüz finans kaydı girilmedi haşmetlim.';
}

function saveQuickVault() {
  const inp = document.getElementById('quickVaultInput');
  const txt = inp.value.trim();
  if (!txt) return;
  state.vault.unshift({ id: Date.now(), text: txt, date: new Date().toLocaleDateString('tr-TR') });
  inp.value = '';
  saveState();
  renderVaultPreview();
}

function renderVaultPreview() {
  const el = document.getElementById('vaultPreview');
  el.textContent = state.vault[0] ? `Son kayıt: "${state.vault[0].text}"` : 'Kasa boş haşmetlim.';
}

function renderVaultModal() {
  document.getElementById('vaultAllList').innerHTML = state.vault
    .map((v) => `<div class="task-item"><div><div style="font-size:13px;">${escapeHtml(v.text)}</div><div class="muted">${v.date}</div></div></div>`)
    .join('');
}

function openNightWrap() {
  const pending = state.tasks.filter((t) => !t.done && t.bucket === 'today').length;
  const done = state.tasks.filter((t) => t.done && t.bucket === 'today').length;
  document.getElementById('nightSummaryText').innerHTML =
    `Haşmetlim, bugünü kapatmaya hazırız.<br>• Tamamlanan görev: <b>${done}</b><br>• Kalan/ertelenen görev: <b>${pending}</b><br>• Alınan kalori: <b>${state.foods.reduce((a, b) => a + b.kcal, 0)} kcal</b>`;
  openModal('nightWrapModal');
}

function moveUnfinishedToTomorrow() {
  state.tasks.forEach((t) => {
    if (t.bucket === 'today' && !t.done) t.bucket = 'tomorrow';
  });
  saveState();
  renderTasks();
  closeModal('nightWrapModal');
}

function renderTomorrowModal() {
  const tom = state.tasks.filter((t) => t.bucket === 'tomorrow');
  document.getElementById('tomorrowTaskList').innerHTML = tom.length
    ? tom.map((t) => `<div class="task-item"><span>• ${escapeHtml(t.title)}</span></div>`).join('')
    : '<div class="muted">Yarın için planlanmış görev yok haşmetlim.</div>';
}

function openProactiveModal() {
  const pendingCount = state.tasks.filter((t) => !t.done && t.bucket === 'today').length;
  const alerts = [];
  if (pendingCount > 0) alerts.push(`Haşmetlim, bugün tamamlanmayı bekleyen ${pendingCount} göreviniz var.`);
  if ((state.waterGlasses || 0) < 4) alerts.push(`Su tüketiminiz ${state.waterGlasses || 0} bardakta; zindelik için su eklemenizi öneririm.`);
  if ((state.energyDrinks || 0) >= 2) alerts.push(`Haftalık enerji içeceği limitinize (${state.energyDrinks}/2) ulaştınız haşmetlim.`);
  if (!alerts.length) alerts.push('Tüm göstergeler yolunda görünüyor haşmetlim, düzen bozulmadan devam ediyor.');

  document.getElementById('proactiveList').innerHTML = alerts
    .map((a) => `<div class="task-item"><span>⚡ ${escapeHtml(a)}</span></div>`)
    .join('');
  openModal('proactiveModal');
}

function renderComparison() {
  const doneToday = state.tasks.filter((t) => t.done).length;
  const expTotal = state.finances.filter((f) => f.type === 'expense').reduce((a, b) => a + b.amount, 0);
  document.getElementById('comparisonBox').innerHTML =
    `Haşmetlim, aktif dönem verileriniz:<br>` +
    `• Tamamlanan görev adedi: <b>${doneToday}</b><br>` +
    `• Kayıtlı antrenman süresi: <b>${state.workouts.reduce((a, b) => a + b.minutes, 0)} dk</b><br>` +
    `• Toplam gider çıkışı: <b>₺${expTotal.toLocaleString('tr-TR')}</b>`;
}

function toggleAutoSwitch(el) {
  el.classList.toggle('on');
  const key = el.dataset.key;
  state.switches[key] = el.classList.contains('on');
  saveState();
}

function syncSwitches() {
  document.querySelectorAll('.switch[data-key]').forEach((el) => {
    const key = el.dataset.key;
    el.classList.toggle('on', Boolean(state.switches[key]));
  });
}

function saveApiKey() {
  state.geminiApiKey = document.getElementById('apiKeyInput').value.trim();
  saveState();
  alert('Haşmetlim, API anahtarı cihaz hafızasına kaydedildi.');
}

function exportBackupJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kahya-yedek-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importBackupJson(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      state = { ...cloneDefault(), ...JSON.parse(reader.result) };
      saveState();
      renderAll();
      alert('Haşmetlim, yedek verileriniz başarıyla yüklendi.');
    } catch {
      alert('Geçersiz yedek dosyası haşmetlim.');
    }
  };
  reader.readAsText(file);
}

function handleFileAnalysis(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  document.getElementById('fileAnalysisResult').textContent =
    `Haşmetlim, "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) dosyası alındı ve analize hazırlandı.`;
}

function startFocusTimer(minutes) {
  const el = document.getElementById('focusBanner');
  let sec = minutes * 60;
  el.textContent = `Odak modu aktif: ${minutes}:00 kaldı`;
  if (window._focu
