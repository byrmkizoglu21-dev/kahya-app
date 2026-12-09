const KEY = 'kahya_exact_v1';

function buildMoonPeakSvg(moonY, tintA, tintB) {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 650">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#08061c"/>
        <stop offset="52%" stop-color="${tintA}"/>
        <stop offset="100%" stop-color="#070514"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="650" fill="url(#g)"/>
    <circle cx="880" cy="${moonY}" r="78" fill="#f8fafc" opacity="0.92"/>
    <circle cx="880" cy="${moonY}" r="128" fill="${tintB}" opacity="0.28"/>
    <circle cx="190" cy="120" r="2.5" fill="#fff" opacity="0.7"/>
    <circle cx="430" cy="85" r="2" fill="#ddd6fe" opacity="0.8"/>
    <circle cx="620" cy="145" r="2.2" fill="#7dd3fc" opacity="0.75"/>
    <polygon points="0,520 290,260 610,480 930,220 1200,440 1200,650 0,650" fill="#140d33"/>
    <polygon points="0,585 240,410 550,565 870,365 1200,545 1200,650 0,650" fill="#090617"/>
    <circle cx="870" cy="365" r="5" fill="#f5d0fe" opacity="0.85"/>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}

const SCENES = [
  { img: buildMoonPeakSvg(160, '#28135e', '#a855f7'), sub: 'Bugün büyük planlarınız var haşmetlim!' },
  { img: buildMoonPeakSvg(185, '#172554', '#38bdf8'), sub: 'Zirveye çıkan yol gece yürünür haşmetlim.' },
  { img: buildMoonPeakSvg(145, '#1e1b4b', '#818cf8'), sub: 'Netlik ve düzen daima kazandırır haşmetlim.' },
  { img: buildMoonPeakSvg(205, '#2e1065', '#c084fc'), sub: 'Disiplin sessizdir; sonuçları gürültülü gelir.' }
];

const INIT = {
  offset: 0,
  city: '38.938,33.539|Şereflikoçhisar',
  tasks: [
    { id: 1, text: 'Günlük öncelikleri ve hedefleri netleştir', done: false },
    { id: 2, text: 'En az 30 dakika spor veya tempolu yürüyüş yap', done: false }
  ],
  fin: [{ id: 1, type: 'income', amt: 1500, note: 'Başlangıç Bakiye' }],
  kcal: 250,
  mins: 25,
  water: 2,
  energy: 0,
  sw: { morning: true, night: true, voice: true },
  vault: ['Önemli kararları gece uyuyup sabah netleştir.'],
  chat: [{ role: 'bot', text: 'Emredersiniz haşmetlim. Kâhya hazır; komutunuzu bekliyorum.' }]
};

let st = JSON.parse(JSON.stringify(INIT));
let idx = 0;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return JSON.parse(JSON.stringify(INIT));
    const p = JSON.parse(raw);
    return {
      ...JSON.parse(JSON.stringify(INIT)),
      ...p,
      tasks: Array.isArray(p.tasks) && p.tasks.length ? p.tasks : JSON.parse(JSON.stringify(INIT.tasks)),
      fin: Array.isArray(p.fin) && p.fin.length ? p.fin : JSON.parse(JSON.stringify(INIT.fin)),
      sw: { ...INIT.sw, ...(p.sw || {}) }
    };
  } catch {
    return JSON.parse(JSON.stringify(INIT));
  }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {}
}

function go(pageId) {
  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
  document.getElementById(pageId)?.classList.add('active');
  document.querySelectorAll('.nav-btn[data-p]').forEach((b) => {
    b.classList.toggle('active', b.dataset.p === pageId);
  });
  const body = document.querySelector('.body');
  if (body) body.scrollTop = 0;
}

function openSheet(title, html) {
  const t = document.getElementById('sheetTitle');
  const b = document.getElementById('sheetBody');
  if (t) t.textContent = title;
  if (b) b.innerHTML = html;
  document.getElementById('sheetModal')?.classList.add('open');
}

function closeSheet() {
  document.getElementById('sheetModal')?.classList.remove('open');
}

function updateClockAndGreet() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const clk = document.getElementById('heroClock');
  if (clk) clk.textContent = `${hh}:${mm}`;

  const h = now.getHours();
  let say = 'İyi akşamlar';
  if (h >= 5 && h < 12) say = 'Günaydın';
  else if (h >= 12 && h < 18) say = 'Tünaydın';
  else if (h >= 22 || h < 5) say = 'İyi geceler';
  const gr = document.getElementById('heroGreet');
  if (gr) gr.textContent = `${say} Haşmetlim 👑`;

  const dStr = document.getElementById('todayDateStr');
  const dayStr = document.getElementById('todayDayStr');
  if (dStr) dStr.textContent = now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
  if (dayStr) dayStr.textContent = now.toLocaleDateString('tr-TR', { weekday: 'long' });
}

function applyHero() {
  const sc = SCENES[idx] || SCENES[0];
  const img = document.getElementById('heroImg');
  const sub = document.getElementById('heroSub');
  if (img) img.src = sc.img;
  if (sub) sub.textContent = sc.sub;
}

function wText(code) {
  if (code === 0) return 'Açık';
  if ([1, 2].includes(code)) return 'Az Bulutlu';
  if (code === 3) return 'Bulutlu';
  if ([51, 53, 61, 63, 80].includes(code)) return 'Yağmurlu';
  if ([71, 73, 75].includes(code)) return 'Karlı';
  return 'Sakin';
}

async function loadWeather() {
  const [coords, city] = (st.city || '38.938,33.539|Şereflikoçhisar').split('|');
  const [lat, lon] = (coords || '38.938,33.539').split(',');
  const wCity = document.getElementById('wCity');
  const wTemp = document.getElementById('wTemp');
  const wDesc = document.getElementById('wDesc');
  if (wCity) wCity.textContent = city;

  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`);
    const j = await r.json();
    const t = Math.round(j?.current?.temperature_2m);
    if (Number.isFinite(t)) {
      if (wTemp) wTemp.textContent = `${t}°C`;
      if (wDesc) wDesc.textContent = wText(j?.current?.weather_code);
      return;
    }
  } catch {}
  if (wTemp) wTemp.textContent = '7°C';
  if (wDesc) wDesc.textContent = 'Sakin';
}

function render() {
  const done = st.tasks.filter((t) => t.done).length;
  const cnt = document.getElementById('homeTaskCount');
  if (cnt) cnt.textContent = `${done}/${st.tasks.length} tamamlandı`;

  const tList = document.getElementById('homeTaskList');
  if (tList) {
    tList.innerHTML = st.tasks
      .map((t) => `<div class="task-row ${t.done ? 'done' : ''}" data-tid="${t.id}"><div class="chk">${t.done ? '✓' : ''}</div><div class="task-txt">${esc(t.text)}</div></div>`)
      .join('');
    tList.querySelectorAll('[data-tid]').forEach((el) => {
      el.addEventListener('click', () => {
        const item = st.tasks.find((x) => x.id === Number(el.dataset.tid));
        if (item) item.done = !item.done;
        save();
        render();
      });
    });
  }

  const inc = st.fin.filter((x) => x.type === 'income').reduce((a, b) => a + Number(b.amt || 0), 0);
  const exp = st.fin.filter((x) => x.type === 'expense').reduce((a, b) => a + Number(b.amt || 0), 0);
  const net = inc - exp;

  setText('homeNet', `₺${net.toLocaleString('tr-TR')}`);
  setText('finBigNet', `₺${net.toLocaleString('tr-TR')}`);
  setText('finInc', `₺${inc.toLocaleString('tr-TR')}`);
  setText('finExp', `₺${exp.toLocaleString('tr-TR')}`);
  setText('homeKcal', `${st.kcal} kcal`);
  setText('homeWorkSub', `${st.mins} dk antrenman`);
  setText('repSport', `${st.kcal} / ${st.mins}dk`);
  setText('repDone', String(done));
  const pct = st.tasks.length ? Math.round((done / st.tasks.length) * 100) : 0;
  setText('repScore', `%${pct}`);
  setText('waterLbl', `Su: ${st.water} bardak`);
  setText('energyInfo', `Haftalık Enerji İçeceği: ${st.energy} / 2`);

  const fList = document.getElementById('fList');
  if (fList) {
    fList.innerHTML = st.fin
      .slice(0, 5)
      .map((x) => `${x.type === 'income' ? '🟢 +' : '🔴 -'}₺${Number(x.amt).toLocaleString('tr-TR')} • ${esc(x.note)}`)
      .join('<br>');
  }

  const vList = document.getElementById('vaultList');
  if (vList) vList.innerHTML = st.vault.slice(0, 4).map((v) => `• ${esc(v)}`).join('<br>');

  const cBox = document.getElementById('chatBox');
  if (cBox) {
    cBox.innerHTML = st.chat.slice(-8).map((m) => `<div class="bubble ${m.role}">${esc(m.text)}</div>`).join('');
    cBox.scrollTop = cBox.scrollHeight;
  }

  document.querySelectorAll('.sw[data-sw]').forEach((sw) => {
    sw.classList.toggle('on', Boolean(st.sw[sw.dataset.sw]));
  });
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function esc(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function speak(txt) {
  if (!st.sw.voice || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt);
    u.lang = 'tr-TR';
    window.speechSynthesis.speak(u);
  } catch {}
}

function askKahya(promptText) {
  const t = String(promptText || '').trim();
  if (!t) return;
  st.chat.push({ role: 'me', text: t });
  let ans = `Emredersiniz haşmetlim: "${t}" komutu kaydedildi.`;

  const m = t.match(/(\d+)\s*(tl|lira)/i);
  if (m && /harca|gider|ver|öde/i.test(t)) {
    const amt = Number(m[1]);
    st.fin.unshift({ id: Date.now(), type: 'expense', amt, note: t });
    ans = `Emredersiniz haşmetlim, ₺${amt} gider olarak işlendi.`;
  } else if (/motivasyon/i.test(t)) {
    ans = 'Haşmetlim, bugünkü adımınız yarının gücünü kuruyor; odak bozulmadan devam.';
  } else if (/plan|özet/i.test(t)) {
    const rem = st.tasks.filter((x) => !x.done).length;
    ans = `Haşmetlim, bugün ${rem} bekleyen göreviniz, ${st.kcal} kcal ve ${st.mins} dk spor kaydınız bulunuyor.`;
  }

  st.chat.push({ role: 'bot', text: ans });
  save();
  render();
  speak(ans);
}

function bind() {
  document.querySelectorAll('.nav-btn[data-p]').forEach((b) => {
    b.addEventListener('click', () => go(b.dataset.p));
  });

  document.getElementById('btnStarMid')?.addEventListener('click', () => {
    openSheet(
      'Hızlı Komut — Haşmetlim',
      `<div class="in-row"><input id="mTaskInp" placeholder="Yeni görev ekle..." /><button class="btn" id="mTaskSave" type="button">Ekle</button></div>
       <div class="chips" style="margin-top:10px;">
         <button class="chip" id="mGoFin" type="button">💳 Finans</button>
         <button class="chip" id="mGoRep" type="button">📈 Günlük Rapor</button>
         <button class="chip" id="mGoSet" type="button">⚙️ Ayarlar</button>
       </div>`
    );
    document.getElementById('mTaskSave')?.addEventListener('click', () => {
      const val = document.getElementById('mTaskInp')?.value.trim();
      if (val) {
        st.tasks.unshift({ id: Date.now(), text: val, done: false });
        save();
        render();
      }
      closeSheet();
    });
    document.getElementById('mGoFin')?.addEventListener('click', () => { closeSheet(); go('page-finance'); });
    document.getElementById('mGoRep')?.addEventListener('click', () => { closeSheet(); go('page-report'); });
    document.getElementById('mGoSet')?.addEventListener('click', () => { closeSheet(); go('page-settings'); });
  });

  document.getElementById('btnAddTaskHome')?.addEventListener('click', () => {
    openSheet(
      'Yeni Görev — Haşmetlim',
      `<div class="in-row"><input id="qTaskInp" placeholder="Görev yazın haşmetlim..." /><button class="btn" id="qTaskBtn" type="button">Kaydet</button></div>`
    );
    document.getElementById('qTaskBtn')?.addEventListener('click', () => {
      const v = document.getElementById('qTaskInp')?.value.trim();
      if (v) { st.tasks.unshift({ id: Date.now(), text: v, done: false }); save(); render(); }
      closeSheet();
    });
  });

  document.getElementById('btnScene')?.addEventListener('click', () => {
    const doy = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    st.offset = (Number(st.offset) || 0) + 1;
    idx = (doy + st.offset) % SCENES.length;
    save();
    applyHero();
  });

  document.getElementById('btnNextTip')?.addEventListener('click', () => {
    const rem = st.tasks.find((x) => !x.done);
    setText('homeTipText', rem ? `Öncelik: "${rem.text}" işini tamamlayın haşmetlim.` : 'Bugünkü tüm görevler tamam haşmetlim!');
  });

  document.getElementById('goFinanceCard')?.addEventListener('click', () => go('page-finance'));
  document.getElementById('goLifeCard')?.addEventListener('click', () => go('page-report'));
  document.getElementById('goSettingsCity')?.addEventListener('click', () => go('page-settings'));
  document.getElementById('goReportDate')?.addEventListener('click', () => go('page-report'));

  document.querySelectorAll('.cmd-row[data-ask]').forEach((el) => {
    el.addEventListener('click', () => askKahya(el.dataset.ask));
  });

  document.getElementById('openChatModalBtn')?.addEventListener('click', () => go('page-assistant'));
  document.getElementById('btnSend')?.addEventListener('click', () => {
    const inp = document.getElementById('chatInp');
    if (inp?.value.trim()) { askKahya(inp.value); inp.value = ''; }
  });
  document.getElementById('chatInp')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.value.trim()) { askKahya(e.target.value); e.target.value = ''; }
  });

  document.getElementById('btnSpeakLast')?.addEventListener('click', () => {
    const last = [...st.chat].reverse().find((m) => m.role === 'bot');
    if (last) speak(last.text);
  });

  document.getElementById('btnFocusQuick')?.addEventListener('click', () => {
    st.mins = (Number(st.mins) || 0) + 45;
    save();
    render();
    speak('45 dakikalık odak süresi spora eklendi haşmetlim.');
  });

  document.getElementById('btnMic')?.addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { askKahya('Sesli komut başlatıldı haşmetlim'); return; }
    const orb = document.getElementById('orbEl');
    const r = new SR();
    r.lang = 'tr-TR';
    orb?.classList.add('on-mic');
    r.onresult = (ev) => askKahya(ev.results[0][0].transcript);
    r.onend = () => orb?.classList.remove('on-mic');
    r.onerror = () => orb?.classList.remove('on-mic');
    r.start();
  });

  document.getElementById('btnFAdd')?.addEventListener('click', () => {
    const type = document.getElementById('fType')?.value || 'expense';
    const amtEl = document.getElementById('fAmt');
    const noteEl = document.getElementById('fNote');
    const amt = Number(amtEl?.value || 0);
    if (!amt) return;
    st.fin.unshift({ id: Date.now(), type, amt, note: noteEl?.value.trim() || (type === 'income' ? 'Gelir' : 'Gider') });
    amtEl.value = '';
    noteEl.value = '';
    save();
    render();
  });

  document.getElementById('btnFoodAdd')?.addEventListener('click', () => {
    const [k] = (document.getElementById('foodPick')?.value || '200|Öğün').split('|');
    st.kcal = (Number(st.kcal) || 0) + (Number(k) || 0);
    save();
    render();
  });

  document.getElementById('btnWkAdd')?.addEventListener('click', () => {
    const mEl = document.getElementById('wkMin');
    const nEl = document.getElementById('wkName');
    const m = Number(mEl?.value || 0);
    if (!m) return;
    st.mins = (Number(st.mins) || 0) + m;
    if (nEl?.value.trim()) st.tasks.unshift({ id: Date.now(), text: `Spor: ${nEl.value.trim()} (${m} dk)`, done: true });
    nEl.value = '';
    mEl.value = '';
    save();
    render();
  });

  document.getElementById('btnWater')?.addEventListener('click', () => { st.water++; save(); render(); });
  document.getElementById('btnEnergy')?.addEventListener('click', () => { st.energy++; save(); render(); });

  document.getElementById('btnCitySave')?.addEventListener('click', () => {
    const v = document.getElementById('cityPick')?.value;
    if (v) { st.city = v; save(); loadWeather(); }
  });

  document.querySelectorAll('.sw[data-sw]').forEach((sw) => {
    sw.addEventListener('click', () => {
      const k = sw.dataset.sw;
      st.sw[k] = !st.sw[k];
      save();
      render();
    });
  });

  document.getElementById('btnVaultAdd')?.addEventListener('click', () => {
    const inp = document.getElementById('vaultInp');
    if (inp?.value.trim()) { st.vault.unshift(inp.value.trim()); inp.value = ''; save(); render(); }
  });

  document.getElementById('btnExpJson')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(st, null, 2)], { type: 'application/json' });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = 'kahya-yedek.json';
    a.click();
    URL.revokeObjectURL(u);
  });

  document.getElementById('btnImpJson')?.addEventListener('click', () => document.getElementById('impFile')?.click());
  document.getElementById('impFile')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try { st = { ...load(), ...JSON.parse(rd.result) }; save(); render(); } catch {}
    };
    rd.readAsText(f);
  });

  document.getElementById('btnMoon')?.addEventListener('click', () => {
    const rem = st.tasks.filter((x) => !x.done).length;
    openSheet('🌙 Gece Kapanışı — Haşmetlim', `<div class="mut" style="color:#eee;line-height:1.5;">Kalan görev: <b>${rem}</b> • Kalori: <b>${st.kcal} kcal</b> • Spor: <b>${st.mins} dk</b></div>`);
  });

  document.getElementById('btnBell')?.addEventListener('click', () => {
    const rem = st.tasks.filter((x) => !x.done).length;
    openSheet('🔔 Proaktif Kâhya Uyarıları', `<div class="mut" style="color:#eee;line-height:1.5;">Haşmetlim, ${rem} bekleyen göreviniz ve ${st.water} bardak su kaydınız görünüyor.</div>`);
  });

  document.getElementById('btnCloseSheet')?.addEventListener('click', closeSheet);
  document.getElementById('sheetModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'sheetModal') closeSheet();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  st = load();
  const doy = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  idx = (doy + (Number(st.offset) || 0)) % SCENES.length;
  const cp = document.getElementById('cityPick');
  if (cp && st.city) cp.value = st.city;
  bind();
  updateClockAndGreet();
  applyHero();
  render();
  loadWeather();
  setInterval(updateClockAndGreet, 30000);
});
      
