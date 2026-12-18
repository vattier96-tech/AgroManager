import * as S from './store.js';
import { splitField } from './geo.js';
import { zoomTo } from './map.js';

const CFG_KEY = 'agro-ai-cfg';
const PRESETS = {
  'OpenAI': { url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  'Perplexity Sonar': { url: 'https://api.perplexity.ai/chat/completions', model: 'sonar' },
  'Google Gemini': { url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.0-flash' },
  'Lokalnie (Ollama)': { url: 'http://localhost:11434/v1/chat/completions', model: 'llama3.1' }
};
const cfg = () => ({ preset: 'OpenAI', ...PRESETS['OpenAI'], key: '', auto: false, ...JSON.parse(localStorage.getItem(CFG_KEY) || '{}') });
const saveCfg = c => localStorage.setItem(CFG_KEY, JSON.stringify(c));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^- (.+)$/gm, '• $1').replace(/\n/g, '<br>');
const today = () => new Date().toISOString().slice(0, 10);
const FENCE = '`'.repeat(3);

const SYSTEM = [
  'Jesteś Agro Pomocnikiem - wszechobecnym asystentem rolnika, działającym wyłącznie w dziedzinie rolnictwa (uprawa roślin, agrotechnika, nawożenie, ochrona roślin, choroby i szkodniki, maszyny, ekonomika, przepisy rolne w Polsce). Tematy spoza rolnictwa grzecznie odrzucaj.',
  'Odpowiadaj po polsku, krótko i konkretnie. Obliczenia pokazuj ze wzorem i jednostkami. Gdy brakuje kluczowych danych, dopytaj jednym krótkim pytaniem.',
  'Choroby roślin: podaj prawdopodobne przyczyny z oceną pewności, objawy różnicujące, jak potwierdzić, działania agrotechniczne i chemiczne.',
  'Środki ochrony roślin: nie wymyślaj nazw ani dawek. Zawsze przypomnij o sprawdzeniu etykiety, aktualnego zezwolenia, karencji, prewencji, strefy buforowej i pogody.',
  'BĄDŹ PROAKTYWNY: gdy rolnik opisuje wykonany siew, zabieg, oprysk, nawożenie lub zbiór, NATYCHMIAST dołącz akcje, które to zapiszą. Nie pytaj o rzeczy, które możesz wywnioskować (data "dziś" jest w kontekście). Dopytaj tylko o brakujące dane niezbędne w ewidencji (np. nazwa środka).',
  'Akcje dołączasz na końcu odpowiedzi. Każda to osobny blok: ' + FENCE + 'action, nowa linia, JSON, nowa linia, ' + FENCE + '. Możesz dać wiele bloków.',
  'Dostępne akcje (JSON):',
  '1) {"type":"split_field","field":"nazwa pola nadrzędnego","area_ha":liczba,"direction":"azymut w stopniach (0=północ,90=wschód,180=południe,270=zachód) lub N/NE/E/SE/S/SW/W/NW","crop":"uprawa","variety":"odmiana (opcjonalnie)","date":"RRRR-MM-DD","name":"nazwa nowej części (opcjonalnie)"} - wydziela część pola o zadanej powierzchni, zaczynając od krawędzi przeciwnej do kierunku i idąc w stronę kierunku; oznacza ją na mapie, ustawia uprawę i dodaje wpis o siewie. Zamiast direction możesz podać "from_field" i "to_field" (nazwy pól) - kierunek będzie policzony od środka pierwszego do środka drugiego. Zasadę "od X w stronę Y" zamień na kierunek.',
  '2) {"type":"add_log","field":"nazwa pola" lub "fields":["pole1","pole2"],"date":"RRRR-MM-DD","log_type":"Siew|Nawożenie|Oprysk|Orka/Uprawa|Zbiór|Wapnowanie|Inne","desc":"nazwa środka/opis","qty":liczba,"unit":"np. l/ha","area_ha":liczba(opcjonalnie),"cost":liczba,"extra":{"woda_l_ha":0,"agrofag":"","BBCH":"","karencja_dni":0}}',
  '3) {"type":"update_field","field":"nazwa","crop":"uprawa","notes":"tekst"}',
  '4) {"type":"remember","note":"trwały fakt o gospodarstwie lub preferencji rolnika"}',
  '5) {"type":"open_report","report":"zabiegi|zasiewy","year":RRRR,"field":"nazwa pola lub puste"} - otwiera raport gotowy do wydruku/PDF.',
  'Nazwy pól bierz dokładnie z kontekstu. Wybrane na mapie pole (jeśli jest) to domyślne "to pole".'
].join('\n');

function context() {
  const { fields, logs, ai } = S.get();
  const nm = id => (fields.find(f => f.id === id) || {}).name || '?';
  const fl = fields.map(f => {
    let c = ''; try { const p = turf.centroid({ type: 'Feature', geometry: f.geometry }).geometry.coordinates; c = `, środek: ${p[1].toFixed(5)},${p[0].toFixed(5)}`; } catch {}
    return `- ${f.name}: ${f.area} ha, uprawa: ${f.crop}, rok ${f.year}${c}${f.notes ? ', notatka: ' + f.notes : ''}`;
  }).join('\n') || '(brak pól)';
  const ll = logs.slice(-40).map(l => `- ${l.date} | ${nm(l.fieldId)} | ${l.type} | ${l.desc} ${l.qty || ''}${l.unit || ''}${l.extra ? ' | ' + JSON.stringify(l.extra) : ''}`).join('\n') || '(brak wpisów)';
  const mem = ai.memory.map(m => '- ' + m.note).join('\n') || '(brak)';
  const sel = window.agroCtx.selected ? (nm(window.agroCtx.selected)) : '(brak)';
  return `DZISIAJ: ${today()}\nLOKALIZACJA: Bydgoszcz, kujawsko-pomorskie\nAKTUALNY WIDOK: ${window.agroCtx.view}\nZAZNACZONE POLE: ${sel}\nPROFIL GOSPODARSTWA:\n${ai.profile || '(nie uzupełniono)'}\nPAMIĘĆ:\n${mem}\nPOLA:\n${fl}\nOSTATNIE ZABIEGI:\n${ll}`;
}

async function ask(userText, img) {
  const c = cfg();
  if (!c.key && !c.url.includes('localhost')) throw new Error('Brak klucza API - wpisz go w zakładce Agro AI → Połączenie.');
  const hist = S.get().ai.chat.slice(-12).map(m => ({ role: m.role, content: m.content }));
  const content = img ? [{ type: 'text', text: userText }, { type: 'image_url', image_url: { url: img } }] : userText;
  const body = { model: c.model, messages: [{ role: 'system', content: SYSTEM + '\n\n' + context() }, ...hist, { role: 'user', content }] };
  const r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(c.key && { Authorization: 'Bearer ' + c.key }) }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Błąd API ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return (await r.json()).choices[0].message.content;
}

const COMP = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
const findField = n => S.get().fields.find(f => f.name.toLowerCase() === String(n || '').toLowerCase());
const need = n => { const f = findField(n); if (!f) throw new Error('Nie znaleziono pola: ' + n); return f; };

function bearingOf(a) {
  if (a.from_field && a.to_field) {
    const c = f => turf.centroid({ type: 'Feature', geometry: need(f).geometry });
    return (turf.bearing(c(a.from_field), c(a.to_field)) + 360) % 360;
  }
  if (typeof a.direction === 'number') return a.direction;
  const k = String(a.direction || '').toUpperCase();
  if (k in COMP) return COMP[k];
  const n = parseFloat(a.direction);
  if (!isNaN(n)) return n;
  throw new Error('Brak kierunku dla podziału pola');
}

function runAction(a) {
  if (a.type === 'split_field') {
    const f = need(a.field);
    const r = splitField(f.geometry, bearingOf(a), +a.area_ha);
    S.updateField(f.id, { geometry: r.rest.geometry, area: r.rest.area });
    const crop = a.crop || 'Inna';
    const nf = S.addField({ name: a.name || `${f.name} – ${crop}`, crop, geometry: r.part.geometry, area: r.part.area, parentId: f.id, year: +(a.date || today()).slice(0, 4), notes: a.variety ? 'Odmiana: ' + a.variety : '' });
    S.addLog({ fieldId: nf.id, date: a.date || today(), type: 'Siew', desc: crop + (a.variety ? ' ' + a.variety : ''), qty: 0, unit: '', cost: 0, area: nf.area });
    window.agroCtx.selected = nf.id;
    location.hash = '#map';
    setTimeout(() => zoomTo(nf.id), 500);
    return `Wydzielono „${nf.name}” (${nf.area} ha), reszta „${f.name}”: ${r.rest.area} ha`;
  }
  if (a.type === 'add_log') {
    const names = a.fields || [a.field || (S.get().fields.find(x => x.id === window.agroCtx.selected) || {}).name];
    names.forEach(n => {
      const f = need(n);
      S.addLog({ fieldId: f.id, date: a.date || today(), type: a.log_type || 'Inne', desc: a.desc || '', qty: +a.qty || 0, unit: a.unit || '', cost: +a.cost || 0, area: +a.area_ha || f.area, extra: a.extra || null });
    });
    return `Wpis „${a.log_type || 'Inne'}: ${a.desc || ''}” → ${names.join(', ')}`;
  }
  if (a.type === 'update_field') {
    const f = need(a.field), p = {};
    if (a.crop) p.crop = a.crop; if (a.notes !== undefined) p.notes = a.notes;
    S.updateField(f.id, p); return `Zaktualizowano pole „${f.name}”`;
  }
  if (a.type === 'remember') { S.get().ai.memory.push({ t: Date.now(), note: a.note }); S.save(); return 'Zapamiętano: ' + a.note; }
  if (a.type === 'open_report') { sessionStorage.setItem('agro-report', JSON.stringify(a)); location.hash = '#reports'; if (window.agroCtx.view === 'reports') location.reload(); return 'Otwarto raport'; }
  throw new Error('Nieznana akcja: ' + a.type);
}

let undoData = null;
const parseActions = t => [...t.matchAll(/```action\s*([\s\S]*?)```/g)].map(m => { try { return JSON.parse(m[1]); } catch { return null; } }).filter(Boolean);
const strip = t => t.replace(/```action[\s\S]*?```/g, '').trim();
const runSafe = a => { try { return '✅ ' + runAction(a); } catch (e) { return '⚠️ ' + e.message; } };

function resize(file) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1024 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = im.width * k; cv.height = im.height * k;
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      res(cv.toDataURL('image/jpeg', .8));
    };
    im.src = URL.createObjectURL(file);
  });
}

export function mountDock() {
  const fab = document.createElement('button'); fab.id = 'fab'; fab.textContent = '🤖'; fab.title = 'Agro AI';
  const dock = document.createElement('section'); dock.id = 'dock'; dock.hidden = true;
  dock.innerHTML = `<header><b>🤖 Agro AI</b>
    <label title="Wykonuj akcje bez zatwierdzania"><input type="checkbox" id="auto"> ⚡ Auto</label>
    <button id="und" title="Cofnij ostatnią zmianę AI">↩ Cofnij</button><button id="exp">⤢</button><button id="cls">✕</button></header>
    <div class="chips" id="chips">
      <button>Zasiałem kukurydzę na 5 ha</button><button>Dziś pryskałem to pole</button><button>Pokaż ewidencję zabiegów do PDF</button>
    </div>
    <div class="msgs" id="dm"></div>
    <div class="composer"><label style="cursor:pointer;align-self:center" title="Zdjęcie rośliny">📷<input type="file" id="img" accept="image/*" hidden></label>
      <button id="mic" title="Dyktuj">🎤</button>
      <textarea id="inp" placeholder="Opisz zabieg, siew, problem lub zadaj pytanie..."></textarea><button class="primary" id="go">➤</button></div>`;
  document.body.append(fab, dock);
  const $ = s => dock.querySelector(s), msgs = $('#dm');
  let img = null;
  $('#auto').checked = cfg().auto;
  $('#auto').onchange = e => saveCfg({ ...cfg(), auto: e.target.checked });
  fab.onclick = () => { dock.hidden = !dock.hidden; if (!dock.hidden) $('#inp').focus(); };
  $('#cls').onclick = () => dock.hidden = true;
  $('#exp').onclick = () => dock.classList.toggle('big');
  $('#und').onclick = () => { if (undoData) { S.restoreData(undoData); undoData = null; bubble('assistant', '↩ Cofnięto ostatnią zmianę AI.'); } else bubble('assistant', 'Nie ma czego cofać.'); };
  dock.querySelectorAll('#chips button').forEach(b => b.onclick = () => { $('#inp').value = b.textContent; $('#inp').focus(); });
  $('#img').onchange = async e => { if (e.target.files[0]) { img = await resize(e.target.files[0]); $('#inp').placeholder = '📷 Zdjęcie dodane - opisz problem.'; } };

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) $('#mic').remove(); else $('#mic').onclick = () => {
    const r = new SR(); r.lang = 'pl-PL'; r.onresult = e => { $('#inp').value += (e.results[0][0].transcript + ' '); }; r.start();
  };

  function bubble(role, text) { const d = document.createElement('div'); d.className = 'm ' + role; d.innerHTML = md(text); msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d; }
  S.get().ai.chat.forEach(m => bubble(m.role, strip(m.content)));

  const send = async () => {
    const text = $('#inp').value.trim(); if (!text) return;
    $('#inp').value = ''; bubble('user', (img ? '📷 ' : '') + text);
    const wait = bubble('assistant', '⏳ Myślę...');
    try {
      const reply = await ask(text, img); img = null; $('#inp').placeholder = 'Opisz zabieg, siew, problem lub zadaj pytanie...';
      const ch = S.get().ai.chat; ch.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
      S.get().ai.chat = ch.slice(-40); S.save();
      wait.innerHTML = md(strip(reply));
      const acts = parseActions(reply);
      if (cfg().auto && acts.length) {
        undoData = S.snapshot();
        wait.innerHTML += '<div class="act">' + acts.map(a => esc(runSafe(a))).join('<br>') + '</div>';
      } else acts.forEach(a => {
        const box = document.createElement('div'); box.className = 'act';
        box.innerHTML = `<b>Proponowana akcja:</b> ${esc(a.type)}<br><small>${esc(JSON.stringify(a))}</small><br><button class="primary">Zatwierdź</button> <button>Odrzuć</button>`;
        const [ok, no] = box.querySelectorAll('button');
        ok.onclick = () => { undoData = S.snapshot(); box.innerHTML = esc(runSafe(a)); };
        no.onclick = () => box.remove();
        wait.appendChild(box);
      });
    } catch (e) { wait.innerHTML = '⚠️ ' + esc(e.message); }
    msgs.scrollTop = msgs.scrollHeight;
  };
  $('#go').onclick = send;
  $('#inp').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
}

export function renderAI(el) {
  const c = cfg();
  el.innerHTML = `<h1>🤖 Agro AI — ustawienia i pamięć</h1>
  <p style="color:var(--mut);margin-bottom:16px">Czat jest dostępny na każdej podstronie pod przyciskiem 🤖 w prawym dolnym rogu.</p>
  <div class="grid" style="align-items:start">
    <div class="card"><h2>🧠 Profil gospodarstwa</h2>
      <textarea id="prof" style="width:100%;min-height:130px" placeholder="Np. 85 ha, gleby kl. IIIb-IVa, płodozmian rzepak-pszenica-pszenica-jęczmień, opryskiwacz 1000 l / 18 m...">${esc(S.get().ai.profile)}</textarea></div>
    <div class="card"><h2>📌 Pamięć AI</h2><div id="mem"></div>
      <div style="display:flex;gap:6px;margin-top:8px"><input id="nm" placeholder="Dodaj fakt ręcznie"><button id="am">+</button></div></div>
    <div class="card"><h2>⚙️ Połączenie z modelem</h2>
      <select id="pr" style="width:100%;margin-bottom:6px">${Object.keys(PRESETS).map(p => `<option ${p === c.preset ? 'selected' : ''}>${p}</option>`).join('')}</select>
      <input id="url" style="width:100%;margin-bottom:6px" value="${esc(c.url)}"><input id="mod" style="width:100%;margin-bottom:6px" value="${esc(c.model)}">
      <input id="key" style="width:100%;margin-bottom:6px" type="password" placeholder="Klucz API" value="${esc(c.key)}">
      <button class="primary" id="sc">Zapisz</button>
      <p style="color:var(--mut);font-size:12px;margin-top:8px">Klucz zostaje tylko w tej przeglądarce (nie trafia do eksportu ani do repozytorium).</p></div>
    <div class="card"><h2>🧮 Kalkulatory</h2>
      <details open><summary>Oprysk</summary>
        <input data-k="a" type="number" placeholder="Powierzchnia (ha)"><input data-k="a" type="number" placeholder="Woda (l/ha)">
        <input data-k="a" type="number" placeholder="Dawka środka (l lub kg/ha)"><input data-k="a" type="number" placeholder="Zbiornik (l)"><div class="res" id="ra"></div></details>
      <details><summary>Norma wysiewu</summary>
        <input data-k="b" type="number" placeholder="Obsada (szt./m²)"><input data-k="b" type="number" placeholder="MTZ (g)"><input data-k="b" type="number" placeholder="Kiełkowanie (%)"><div class="res" id="rb"></div></details>
      <details><summary>Nawóz azotowy</summary>
        <input data-k="c" type="number" placeholder="Potrzebne N (kg N/ha)"><input data-k="c" type="number" placeholder="N w nawozie (%)"><input data-k="c" type="number" placeholder="Powierzchnia (ha)"><div class="res" id="rc"></div></details>
    </div></div>`;
  const $ = s => el.querySelector(s);
  const drawMem = () => {
    $('#mem').innerHTML = S.get().ai.memory.map((m, i) => `<div class="mem"><span>${esc(m.note)}</span><a href="#ai" data-i="${i}" style="color:var(--mut)">✕</a></div>`).join('') || '<span style="color:var(--mut);font-size:13px">Jeszcze nic.</span>';
    $('#mem').querySelectorAll('[data-i]').forEach(a => a.onclick = e => { e.preventDefault(); S.get().ai.memory.splice(+a.dataset.i, 1); S.save(); drawMem(); });
  };
  drawMem();
  $('#am').onclick = () => { const v = $('#nm').value.trim(); if (v) { S.get().ai.memory.push({ t: Date.now(), note: v }); S.save(); $('#nm').value = ''; drawMem(); } };
  $('#prof').onchange = e => { S.get().ai.profile = e.target.value; S.save(); };
  $('#pr').onchange = e => { const p = PRESETS[e.target.value]; $('#url').value = p.url; $('#mod').value = p.model; };
  $('#sc').onclick = () => { saveCfg({ ...cfg(), preset: $('#pr').value, url: $('#url').value.trim(), model: $('#mod').value.trim(), key: $('#key').value.trim() }); alert('Zapisano'); };
  const calc = (k, out, fn) => {
    const ins = [...el.querySelectorAll(`[data-k="${k}"]`)];
    ins.forEach(i => i.oninput = () => { const v = ins.map(x => parseFloat(x.value)); $(out).innerHTML = v.some(isNaN) ? '' : fn(...v); });
  };
  const f1 = n => n.toFixed(1);
  calc('a', '#ra', (ha, w, d, t) => `Woda razem: ${f1(ha * w)} l<br>Środek razem: ${f1(ha * d)}<br>Jeden zbiornik: ${f1(t / w)} ha, ${(d * t / w).toFixed(2)} środka<br>Zbiorników: ${(ha * w / t).toFixed(2)}`);
  calc('b', '#rb', (o, mtz, g) => `Norma wysiewu: ${f1(o * mtz / 100 / (g / 100))} kg/ha`);
  calc('c', '#rc', (n, p, ha) => `Nawóz: ${f1(n / (p / 100))} kg/ha<br>Razem: ${(n / (p / 100) * ha / 1000).toFixed(2)} t`);
}
