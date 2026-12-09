const STORAGE_KEY = 'kahya_os_state_v1';

const SCENES = [
  {
    url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1400&q=80',
    quote: 'Zirveye çıkan yol gece yürünür; gündüz herkes aynı manzaraya bakar.'
  },
  {
    url: 'https://images.unsplash.com/photo-1475924156734-496f6cac6ec1?auto=format&fit=crop&w=1400&q=80',
    quote: 'Kendi ritmini kuran, gürültünün içinde bile sarsılmaz.'
  },
  {
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1400&q=80',
    quote: 'Küçük günlük tekrarlar, büyük yıl sonu tablosunu yazar.'
  },
  {
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=80',
    quote: 'Netlik, ertelemenin en kesin ilacıdır haşmetlim.'
  }
];

const DEFAULT_STATE = {
  sceneOffset: 0,
  geminiApiKey: '',
  tasks: [
    { id: 1, title: 'Günlük hedefleri ve öncelikleri netleştir', done: false, bucket: 'today' },
    { id: 2, title: 'En az 30 dakika tempolu yürüyüş veya antrenman', done: false, bucket: 'today' },
    { id: 3, title: 'Yarının ilk 3 işini gece kapanışında kilitle', done: false, bucket: 'tomorrow' }
  ],
  foods: [],
  workouts: [],
  finances: [],
  vault: [
    { id: 1, text: 'Önemli kararları aceleyle değil, gece uyuyup sabah teyit ederek al.', date: new Date().toLocaleDateString('tr-TR') }
  ],
  waterGlasses: 0,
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
    return raw ? { ...DEFAULT_STATE, ...JSON.parse(raw) } : structuredClone(DEFAULT_STATE);
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function initApp() {
  const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  sceneIdx = (dayOfYear + (state.sceneOffset || 0)) % SCENES.length;
  applyScene();
  setGreeting();
  renderAll();
  registerServiceWorker();

  document.getElementById('sceneCycleBtn').addEventListener('click', () => {
    state.sceneOffset = (state.sceneOffset || 0) + 1;
    sceneIdx = (dayOfYear + state.sceneOffset) % SCENES.length;
    saveState();
    applyScene();
  });

  document.getElementById('btnNightWrap').addEventListener('click', openNightWrap);
  document.getElementById('btnProactive').addEventListener('click', openProactiveModal);
  if (state.geminiApiKey) {
    document.getElementById('apiKeyInput').value = state.geminiApiKey;
  }
}

function applyScene() {
  const sc = SCENES[sceneIdx];
  document.getElementById('heroSceneImg').src = sc.url;
  document.getElementById('quoteText').textContent = sc.quote;
}

function setGreeting() {
  const h = new Date().getHours();
  let prefix = 'İyi akşamlar';
  if (h >= 5 && h < 12) prefix = 'Günaydın';
  else if (h >= 12 && h < 18) prefix = 'Tünaydın';
  else if (h >= 22 || h < 5) prefix = 'İyi geceler';
  document.getElementById('greetingText').textContent = `${prefix} Haşmetlim 👑`;
}

function switchTab(screenId, btnEl) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
}

function openModal(id) {
  if (id === 'tomorrowModal') renderTomorrowModal();
  if (id === 'vaultModal') renderVaultModal();
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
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
  list.innerHTML = todayTasks.length
    ? todayTasks
        .map(
          (t) => `
      <div class="task-item ${t.done ? 'done' : ''}" onclick="toggleTask(${t.id})">
        <div class="check-box">${t.done ? '✓' : ''}</div>
        <span style="font-size:13px;flex:1;">${escapeHtml(t.title)}</span>
      </div>`
        )
        .join('')
    : '<div class="muted">Bugün için bekleyen görev görünmüyor haşmetlim.</div>';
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
    out.textContent = `Haşmetlim, ${minutes} dakikalık kesintisiz blokta "45 dk Odak" modunu açıp en ağır görevi aradan çıkarmayı öneririm.`;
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
  document.querySelectorAll('.switch').forEach((el) => {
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
      state = { ...DEFAULT_STATE, ...JSON.parse(reader.result) };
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
  if (window._focusInterval) clearInterval(window._focusInterval);
  window._focusInterval = setInterval(() => {
    sec--;
    if (sec <= 0) {
      clearInterval(window._focusInterval);
      state.workouts.unshift({ id: Date.now(), name: `${minutes} dk Odak Seansı`, minutes });
      saveState();
      renderHomeStats();
      el.textContent = 'Odak seansı tamamlandı ve rapora eklendi haşmetlim!';
      speakText('Odak seansı tamamlandı haşmetlim.');
      return;
    }
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    el.textContent = `Odak modu aktif: ${m}:${s} kaldı`;
  }, 1000);
}

function sendPresetCommand(text) {
  document.getElementById('chatInput').value = text;
  handleUserCommand();
}

async function handleUserCommand() {
  const inp = document.getElementById('chatInput');
  const text = inp.value.trim();
  if (!text) return;
  inp.value = '';

  state.messages.push({ role: 'user', text });
  let reply = '';

  // Hızlı yerel yakalayıcılar
  const tlMatch = text.match(/(\d+)\s*(tl|lira)/i);
  if (tlMatch && /harca|ver|gider|yakıt|market/i.test(text)) {
    const amt = Number(tlMatch[1]);
    state.finances.unshift({ id: Date.now(), type: 'expense', amount: amt, note: text, date: new Date().toLocaleDateString('tr-TR') });
    reply = `Emredersiniz haşmetlim, ₺${amt} gider olarak kaydedildi.`;
  } else if (state.geminiApiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(state.geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: 'Sen Kâhya adlı sadık, net ve saygılı kişisel yapay zekâ asistanısın. Kullanıcıya her zaman "Haşmetlim" diye hitap et.' }]
            },
            contents: [{ role: 'user', parts: [{ text }] }]
          })
        }
      );
      const data = await res.json();
      reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Emredersiniz haşmetlim, isteğinizi not aldım.';
    } catch {
      reply = 'Bağlantı sağlanamadı haşmetlim, yerel kaydınız güvende.';
    }
  } else {
    reply = `Emredersiniz haşmetlim: "${text}" notunu aldım. Canlı Gemini yanıtları için Rapor/Ayar sekmesinden API anahtarınızı ekleyebilirsiniz.`;
  }

  state.messages.push({ role: 'kahya', text: reply });
  saveState();
  renderAll();
  speakText(reply);
}

function renderChat() {
  const log = document.getElementById('chatLog');
  log.innerHTML = state.messages
    .slice(-12)
    .map((m) => `<div class="msg ${m.role}">${escapeHtml(m.text)}</div>`)
    .join('');
  log.scrollTop = log.scrollHeight;
}

function speakText(text) {
  if (!state.switches?.voiceReply || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'tr-TR';
  window.speechSynthesis.speak(utt);
}

function toggleVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    alert('Bu cihazda tarayıcı ses tanıma desteklenmiyor haşmetlim.');
    return;
  }
  const orb = document.getElementById('aiOrb');
  const rec = new SR();
  rec.lang = 'tr-TR';
  orb.classList.add('listening');
  rec.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    document.getElementById('chatInput').value = transcript;
    handleUserCommand();
  };
  rec.onend = () => orb.classList.remove('listening');
  rec.onerror = () => orb.classList.remove('listening');
  rec.start();
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

document.addEventListener('DOMContentLoaded', initApp);
      
