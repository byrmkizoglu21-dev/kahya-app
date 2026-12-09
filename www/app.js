const STORAGE_KEY = 'kahya_os_state_v3';

function makeHeroSvg(title, glowColor, moonY) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 650">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#09071e"/>
        <stop offset="50%" stop-color="#221252"/>
        <stop offset="100%" stop-color="#070615"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="650" fill="url(#bgGrad)"/>
    <circle cx="930" cy="${moonY}" r="72" fill="#f8fafc" opacity="0.92"/>
    <circle cx="930" cy="${moonY}" r="118" fill="${glowColor}" opacity="0.25"/>
    <circle cx="210" cy="130" r="2.5" fill="#fff" opacity="0.75"/>
    <circle cx="440" cy="95" r="2" fill="#c4b5fd" opacity="0.8"/>
    <circle cx="670" cy="155" r="2.5" fill="#7dd3fc" opacity="0.7"/>
    <polygon points="0,510 300,250 610,470 940,210 1200,430 1200,650 0,650" fill="#130e30"/>
    <polygon points="0,575 260,385 560,550 880,340 1200,535 1200,650 0,650" fill="#080616"/>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const SCENES = [
  {
    src: makeHeroSvg('Gece Zirvesi', '#a855f7', 165),
    quote: 'Zirveye çıkan yol gece yürünür; gündüz herkes aynı manzaraya bakar.'
  },
  {
    src: makeHeroSvg('Kuzey Ufku', '#38bdf8', 190),
    quote: 'Kendi ritmini kuran, gürültünün içinde bile sarsılmaz.'
  },
  {
    src: makeHeroSvg('Sisli Doruk', '#818cf8', 150),
    quote: 'Netlik, ertelemenin en kesin ilacıdır haşmetlim.'
  },
  {
    src: makeHeroSvg('Derin Gece', '#60a5fa', 210),
    quote: 'Küçük günlük tekrarlar, büyük yıl sonu tablosunu yazar.'
  }
];

const DEFAULT_STATE = {
  sceneOffset: 0,
  weatherCity: '38.938,33.539|Şereflikoçhisar',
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

let state = cloneDefault();
let sceneIdx = 0;

function cloneDefault() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefault();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return cloneDefault();
    return {
      ...cloneDefault(),
      ...parsed,
      tasks: Array.isArray(parsed.tasks) && parsed.tasks.length ? parsed.tasks : cloneDefault().tasks,
      foods: Array.isArray(parsed.foods) ? parsed.foods : cloneDefault().foods,
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : cloneDefault().workouts,
      finances: Array.isArray(parsed.finances) && parsed.finances.length ? parsed.finances : cloneDefault().finances,
      vault: Array.isArray(parsed.vault) ? parsed.vault : cloneDefault().vault,
      switches: { ...DEFAULT_STATE.switches, ...(parsed.switches || {}) },
      messages: Array.isArray(parsed.messages) && parsed.messages.length ? parsed.messages : cloneDefault().messages
    };
  } catch {
    return cloneDefault();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function initApp() {
  state = loadState();
  const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  sceneIdx = (dayOfYear + (Number(state.sceneOffset) || 0)) % SCENES.length;

  bindEvents();
  applyScene();
  setGreeting();
  renderAll();
  fetchWeather();
  registerServiceWorker();

  const citySel = document.getElementById('weatherCitySelect');
  if (citySel && state.weatherCity) citySel.value = state.weatherCity;

  const keyInp = document.getElementById('apiKeyInput');
  if (keyInp && state.geminiApiKey) keyInp.value = state.geminiApiKey;
}

function onTap(id, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      fn(e);
    } catch {}
  });
}

function bindEvents() {
  document.querySelectorAll('.nav-item[data-target]').forEach((btn) => {
    btn.addEventListener('click', () => switchScreenById(btn.dataset.target));
  });

  onTap('cardGoFinance', () => switchScreenById('screen-finance'));
  onTap('cardGoLife', () => switchScreenById('screen-life'));
  onTap('btnCenterAdd', () => openModal('taskModal'));
  onTap('btnAddTaskInline', () => openModal('taskModal'));
  onTap('btnConfirmTask', addTaskItem);
  onTap('btnNightWrap', openNightWrap);
  onTap('btnMoveTomorrow', moveUnfinishedToTomorrow);
  onTap('btnProactive', openProactiveModal);
  onTap('btnOpenVault', () => openModal('vaultModal'));
  onTap('btnSaveVault', saveQuickVault);
  onTap('btnOpenTomorrow', () => openModal('tomorrowModal'));

  document.querySelectorAll('.chip[data-mins]').forEach((btn) => {
    btn.addEventListener('click', () => suggestNextAction(Number(btn.dataset.mins)));
  });

  document.querySelectorAll('.preset-cmd').forEach((btn) => {
    btn.addEventListener('click', () => sendPresetCommand(btn.dataset.cmd));
  });

  onTap('btnStartFocus45', () => startFocusTimer(45));
  onTap('btnSendChat', handleUserCommand);
  onTap('btnVoice', toggleVoiceInput);
  onTap('btnAddFood', addFoodLog);
  onTap('btnAddWorkout', addWorkoutLog);
  onTap('btnAddWater', addWaterGlass);
  onTap('btnAddEnergy', addEnergyDrink);
  onTap('btnAddFinance', addFinanceItem);
  onTap('btnSaveApiKey', saveApiKey);
  onTap('btnExportJson', exportBackupJson);

  onTap('btnImportJsonTrigger', () => {
    document.getElementById('importJsonInput')?.click();
  });

  onTap('btnRefreshWeather', () => {
    const sel = document.getElementById('weatherCitySelect');
    if (sel) {
      state.weatherCity = sel.value;
      saveState();
    }
    fetchWeather();
  });

  document.getElementById('weatherCitySelect')?.addEventListener('change', (e) => {
    state.weatherCity = e.target.value;
    saveState();
    fetchWeather();
  });

  document.getElementById('chatInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleUserCommand();
  });

  document.getElementById('docFileInput')?.addEventListener('change', handleFileAnalysis);
  document.getElementById('importJsonInput')?.addEventListener('change', importBackupJson);

  document.querySelectorAll('.switch[data-key]').forEach((sw) => {
    sw.addEventListener('click', () => toggleAutoSwitch(sw));
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });
  });

  onTap('sceneCycleBtn', () => {
    const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    state.sceneOffset = (Number(state.sceneOffset) || 0) + 1;
    sceneIdx = (dayOfYear + state.sceneOffset) % SCENES.length;
    saveState();
    applyScene();
  });
}

function weatherCodeText(code) {
  if (code === 0) return 'Açık';
  if ([1, 2].includes(code)) return 'Az Bulutlu';
  if (code === 3) return 'Bulutlu';
  if ([45, 48].includes(code)) return 'Sisli';
  if ([51, 53, 55, 61, 63, 80].includes(code)) return 'Yağmurlu';
  if ([71, 73, 75, 85].includes(code)) return 'Karlı';
  if ([95, 96, 99].includes(code)) return 'Fırtınalı';
  return 'Sakin';
}

async function fetchWeather() {
  const badge = document.getElementById('weatherBadge');
  if (!badge) return;
  const raw = state.weatherCity || '38.938,33.539|Şereflikoçhisar';
  const [coords, cityName] = raw.split('|');
  const [lat, lon] = (coords || '38.938,33.539').split(',');

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('network');
    const data = await res.json();
    const temp = Math.round(data?.current?.temperature_2m);
    const desc = weatherCodeText(data?.current?.weather_code);
    if (Number.isFinite(temp)) {
      badge.textContent = `${cityName} • ${temp}°C ${desc}`;
      return;
    }
  } catch {}

  const month = new Date().getMonth();
  const fallbackTemp = month >= 10 || month <= 2 ? '5°C' : month >= 5 && month <= 8 ? '27°C' : '15°C';
  badge.textContent = `${cityName} • ${fallbackTemp}`;
}

function applyScene() {
  const sc = SCENES[sceneIdx] || SCENES[0];
  const img = document.getElementById('heroSceneImg');
  const quote = document.getElementById('quoteText');
  if (img) img.src = sc.src;
  if (quote) quote.textContent = sc.quote;
}

function setGreeting() {
  const h = new Date().getHours();
  let prefix = 'İyi akşamlar';
  if (h >= 5 && h < 12) prefix = 'Günaydın';
  else if (h >= 12 && h < 18) prefix = 'Tünaydın';
  else if (h >= 22 || h < 5) prefix = 'İyi geceler';
  const el = document.getElementById('greetingText');
  if (el) el.textContent = `${prefix} Haşmetlim 👑`;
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
  document.getElementById(id)?.classList.add('open');
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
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
  const counter = document.getElementById('taskCounterLabel');
  if (counter) counter.textContent = `${doneCount}/${todayTasks.length} tamamlandı`;

  const list = document.getElementById('taskList');
  if (!list) return;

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
  const bucket = document.getElementById('newTaskBucket')?.value || 'today';
  const val = input?.value.trim();
  if (!val) return;
  state.tasks.unshift({ id: Date.now(), title: val, done: false, bucket });
  input.value = '';
  saveState();
  closeModal('taskModal');
  renderTasks();
}

function renderHomeStats() {
  const income = state.finances.filter((f) => f.type === 'income').reduce((a, b) => a + Number(b.amount || 0), 0);
  const expense = state.finances.filter((f) => f.type === 'expense').reduce((a, b) => a + Number(b.amount || 0), 0);
  const net = income - expense;

  const balEl = document.getElementById('homeBalance');
  const finSumEl = document.getElementById('homeFinSummary');
  if (balEl) balEl.textContent = `₺${net.toLocaleString('tr-TR')}`;
  if (finSumEl) finSumEl.textContent = `Gelir ₺${income.toLocaleString('tr-TR')} • Gider ₺${expense.toLocaleString('tr-TR')}`;

  const totalCal = state.foods.reduce((a, b) => a + Number(b.kcal || 0), 0);
  const totalMin = state.workouts.reduce((a, b) => a + Number(b.minutes || 0), 0);
  const calEl = document.getElementById('homeCalorie');
  const wkEl = document.getElementById('homeWorkoutSummary');
  if (calEl) calEl.textContent = `${totalCal} kcal`;
  if (wkEl) wkEl.textContent = `${totalMin} dk antrenman`;
}

function suggestNextAction(minutes) {
  const pending = state.tasks.filter((t) => !t.done && t.bucket === 'today');
  const out = document.getElementById('nextActionOutput');
  if (!out) return;
  if (minutes <= 15) {
    out.textContent = `Haşmetlim, ${minutes} dakikalık pencerede 1 bardak su içip "${pending[0]?.title || 'yarının ilk hedefini netleştirme'}" işini bitirmeniz en verimlisi.`;
  } else if (minutes <= 30) {
    out.textContent = `Haşmetlim, ${minutes} dakikada "${pending[0]?.title || 'kritik bir görevi tamamlama'}" ve kısa bir tempolu yürüyüş idealdir.`;
  } else {
    out.textContent = `Haşmetlim, ${minutes} dakikalık kesintisiz blokta Asistan sekmesinden "45 dk Odak" başlatıp en ağır işi bitirebilirsiniz.`;
  }
}

function addFoodLog() {
  const sel = document.getElementById('foodSelect');
  if (!sel) return;
  const [kcalStr, name] = sel.value.split('|');
  state.foods.unshift({ id: Date.now(), name, kcal: Number(kcalStr) || 0 });
  saveState();
  renderAll();
}

function addWorkoutLog() {
  const nameEl = document.getElementById('workoutName');
  const minEl = document.getElementById('workoutMin');
  const name = nameEl?.value.trim();
  const minutes = Number(minEl?.value || 0);
  if (!name || minutes <= 0) return;
  state.workouts.unshift({ id: Date.now(), name, minutes });
  nameEl.value = '';
  minEl.value = '';
  saveState();
  renderAll();
}

function addWaterGlass() {
  state.waterGlasses = (Number(state.waterGlasses) || 0) + 1;
  saveState();
  renderFoodAndWorkout();
}

function addEnergyDrink() {
  state.energyDrinks = (Number(state.energyDrinks) || 0) + 1;
  saveState();
  renderFoodAndWorkout();
}

function renderFoodAndWorkout() {
  const fEl = document.getElementById('foodLogList');
  const wEl = document.getElementById('workoutLogList');
  if (fEl) {
    fEl.innerHTML = state.foods.length
      ? state.foods.slice(0, 5).map((f) => `• ${escapeHtml(f.name)} (${f.kcal} kcal)`).join('<br>')
      : 'Henüz öğün kaydı yok haşmetlim.';
  }
  if (wEl) {
    wEl.innerHTML = state.workouts.length
      ? state.workouts.slice(0, 5).map((w) => `• ${escapeHtml(w.name)} (${w.minutes} dk)`).join('<br>')
      : 'Henüz antrenman kaydı yok haşmetlim.';
  }

  const waterEl = document.getElementById('waterCounterText');
  if (waterEl) waterEl.textContent = `Su: ${state.waterGlasses || 0} bardak`;

  const ed = Number(state.energyDrinks) || 0;
  const edEl = document.getElementById('energyDrinkText');
  if (edEl) {
    edEl.textContent = `Haftalık Enerji İçeceği: ${ed} / 2`;
    edEl.style.color = ed >= 2 ? '#fbbf24' : 'var(--text-main)';
  }
}

function addFinanceItem() {
  const type = document.getElementById('finType')?.value || 'expense';
  const amtEl = document.getElementById('finAmount');
  const noteEl = document.getElementById('finNote');
  const amount = Number(amtEl?.value || 0);
  const note = noteEl?.value.trim() || (type === 'income' ? 'Gelir' : 'Harcama');
  if (!amount || amount <= 0) return;
  state.finances.unshift({ id: Date.now(), type, amount, note, date: new Date().toLocaleDateString('tr-TR') });
  amtEl.value = '';
  noteEl.value = '';
  saveState();
  renderAll();
}

function renderFinance() {
  const inc = state.finances.filter((f) => f.type === 'income').reduce((a, b) => a + Number(b.amount || 0), 0);
  const exp = state.finances.filter((f) => f.type === 'expense').reduce((a, b) => a + Number(b.amount || 0), 0);
  const incEl = document.getElementById('finIncomeTotal');
  const expEl = document.getElementById('finExpenseTotal');
  const listEl = document.getElementById('financeList');
  if (incEl) incEl.textContent = `₺${inc.toLocaleString('tr-TR')}`;
  if (expEl) expEl.textContent = `₺${exp.toLocaleString('tr-TR')}`;
  if (listEl) {
    listEl.innerHTML = state.finances.length
      ? state.finances
          .slice(0, 6)
          .map((f) => `${f.type === 'income' ? '🟢 +' : '🔴 -'}₺${Number(f.amount).toLocaleString('tr-TR')} — ${escapeHtml(f.note)}`)
          .join('<br>')
      : 'Henüz finans kaydı girilmedi haşmetlim.';
  }
}

function saveQuickVault() {
  const inp = document.getElementById('quickVaultInput');
  const txt = inp?.value.trim();
  if (!txt) return;
  state.vault.unshift({ id: Date.now(), text: txt, date: new Date().toLocaleDateString('tr-TR') });
  inp.value = '';
  saveState();
  renderVaultPreview();
}

function renderVaultPreview() {
  const el = document.getElementById('vaultPreview');
  if (el) el.textContent = state.vault[0] ? `Son kayıt: "${state.vault[0].text}"` : 'Kasa boş haşmetlim.';
}

function renderVaultModal() {
  const el = document.getElementById('vaultAllList');
  if (!el) return;
  el.innerHTML = state.vault
    .map((v) => `<div class="task-item"><div><div style="font-size:13px;">${escapeHtml(v.text)}</div><div class="muted">${v.date}</div></div></div>`)
    .join('');
}

function openNightWrap() {
  const pending = state.tasks.filter((t) => !t.done && t.bucket === 'today').length;
  const done = state.tasks.filter((t) => t.done && t.bucket === 'today').length;
  const sumEl = document.getElementById('nightSummaryText');
  if (sumEl) {
    sumEl.innerHTML =
      `Haşmetlim, bugünü kapatmaya hazırız.<br>• Tamamlanan görev: <b>${done}</b><br>• Kalan/ertelenen görev: <b>${pending}</b><br>• Alınan kalori: <b>${state.foods.reduce((a, b) => a + Number(b.kcal || 0), 0)} kcal</b>`;
  }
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
  const el = document.getElementById('tomorrowTaskList');
  if (!el) return;
  el.innerHTML = tom.length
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

  const el = document.getElementById('proactiveList');
  if (el) {
 
