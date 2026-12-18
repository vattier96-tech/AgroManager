import * as S from './store.js';

const CFG_KEY = 'agro-ai-cfg';
const PRESETS = {
  'OpenAI': { url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
  'Perplexity Sonar': { url: 'https://api.perplexity.ai/chat/completions', model: 'sonar' },
  'Google Gemini': { url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.0-flash' },
  'Lokalnie (Ollama)': { url: 'http://localhost:11434/v1/chat/completions', model: 'llama3.1' }
};
const cfg = () => ({ preset: 'OpenAI', ...PRESETS['OpenAI'], key: '', ...JSON.parse(localStorage.getItem(CFG_KEY) || '{}') });
const saveCfg = c => localStorage.setItem(CFG_KEY, JSON.stringify(c));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^- (.+)$/gm, '• $1').replace(/\n/g, '<br>');
const today = () => new Date().toISOString().slice(0, 10);

const SYSTEM = [
  'Jesteś Agro Pomocnikiem - doradcą rolniczym pracującym wyłącznie w dziedzinie rolnictwa (uprawa roślin, agrotechnika, nawożenie, ochrona roślin, choroby i szkodniki, maszyny, ekonomika gospodarstwa, przepisy rolne w Polsce).',
  'Odpowiadaj po polsku, konkretnie, praktycznie, na podstawie danych gospodarstwa podanych w kontekście. Tematy spoza rolnictwa grzecznie odrzucaj.',
  'Obliczenia: pokazuj wzór i kolejne kroki oraz jednostki. Gdy brakuje danych, zapytaj.',
  'Choroby roślin: podaj najbardziej prawdopodobne przyczyny (z oceną pewności), objawy różnicujące, sposób potwierdzenia, działania agrotechniczne i chemiczne.',
  'Środki ochrony roślin: nigdy nie podawaj dawek jako pewnych bez zastrzeżenia - zawsze przypomnij o sprawdzeniu etykiety i aktualnego zezwolenia (rejestr środków ochrony roślin), okresu karencji, prewencji, strefy buforowej i warunków pogodowych. Nie wymyślaj nazw ani dawek preparatów, gdy nie masz pewności.',
  'Jeśli rolnik prosi o zapis w ewidencji lub zmianę danych, dołącz na końcu odpowiedzi blok akcji do zatwierdzenia, w formacie: trzy odwrotne apostrofy, słowo action, nowa linia, JSON, trzy odwrotne apostrofy.',
  'Dozwolone akcje JSON: {"type":"add_log","field":"nazwa pola","date":"RRRR-MM-DD","log_type":"Siew|Nawożenie|Oprysk|Orka/Uprawa|Zbiór|Wapnowanie|Inne","desc":"środek/opis","qty":liczba,"unit":"np. l/ha","cost":liczba,"extra":{"woda_l_ha":0,"agrofag":"","BBCH":"","karencja_dni":0}} ; {"type":"update_field","field":"nazwa","crop":"uprawa","notes":"tekst"} ; {"type":"remember","note":"trwały fakt o gospodarstwie lub preferencji rolnika"}.',
  'Używaj akcji remember tylko dla trwałych faktów (np. typ gleby, sprzęt, preferencje). Nazwy pól bierz dokładnie z kontekstu.'
].join('\n');

function context() {
  const { fields, logs, ai } = S.get();
  const nm = id => (fields.find(f => f.id === id) || {}).name || '?';
  const fl = fields.map(f => `- ${f.name}: ${f.area} ha, uprawa: ${f.crop}, rok ${f.year}${f.notes ? ', notatka: ' + f.notes : ''}`).join('\n') || '(brak pól)';
  const ll = logs.slice(-40).map(l => `- ${l.date} | ${nm(l.fieldId)} | ${l.type} | ${l.desc} ${l.qty || ''}${l.unit || ''}${l.extra ? ' | ' + JSON.stringify(l.extra) : ''}`).join('\n') || '(brak wpisów)';
  const mem = ai.memory.map(m => '- ' + m.note).join('\n') || '(brak)';
  return `DZISIAJ: ${today()}\nLOKALIZACJA: Bydgoszcz, woj. kujawsko-pomorskie\nPROFIL GOSPODARSTWA:\n${ai.profile || '(nie uzupełniono)'}\nPAMIĘĆ O ROLNIKU:\n${mem}\nPOLA:\n${fl}\nOSTATNIE ZABIEGI:\n${ll}`;
}

async function ask(userText, img) {
  const c = cfg();
  if (!c.key && !c.url.includes('localhost')) throw new Error('Brak klucza API - uzupełnij go w panelu po prawej.');
  const hist = S.get().ai.chat.slice(-12).map(m => ({ role: m.role, content: m.content }));
  const content = img ? [{ type: 'text', text: userText }, { type: 'image_url', image_url: { url: img } }] : userText;
  const body = { model: c.model, messages: [{ role: 'system', content: SYSTEM + '\n\n' + context() }, ...hist, { role: 'user', content }] };
  const r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(c.key && { Authorization: 'Bearer ' + c.key }) }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Błąd API ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const d = await r.json();
  return d.choices[0].message.content;
}

function runAction(a) {
  const { fields } = S.get();
  const find = n => fields.find(f => f.name.toLowerCase() === String(n || '').toLowerCase());
  if (a.type === 'add_log') {
    const f = find(a.field); if (!f) throw new Error('Nie znaleziono pola: ' + a.field);
    S.addLog({ fieldId: f.id, date: a.date || today(), type: a.log_type || 'Inne', desc: a.desc || '', qty: +a.qty || 0, unit: a.unit || '', cost: +a.cost || 0, extra: a.extra || null });
  } else if (a.type === 'update_field') {
    const f = find(a.field); if (!f) throw new Error('Nie znaleziono pola: ' + a.field);
    const p = {}; if (a.crop) p.crop = a.crop; if (a.notes !== undefined) p.notes = a.notes;
    S.updateField(f.id, p);
  } else if (a.type === 'remember') {
    S.get().ai.memory.push({ t: Date.now(), note: a.note }); S.save();
  } else throw new Error('Nieznana akcja');
}

function resize(file) {
  return new Promise(res => {
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => {
      const k = Math.min(1, 1024 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = im.width * k; cv.height = im.height * k;
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      res(cv.toDataURL('image/jpeg', .8));
    };
    im.src = u;
  });
}

export function renderAI(el) {
  const c = cfg(); let img = null;
  el.innerHTML = `<h1>🤖 Agro AI</h1><div class="aiwrap">
  <div class="card chat">
    <div class="chips" id="chips">
      <button>Co może być przyczyną plam na liściach?</button>
      <button>Policz mi dawkę oprysku na zbiornik</button>
      <button>Podsumuj zabiegi z ostatnich 30 dni</button>
      <button>Zaplanuj nawożenie azotem na wiosnę</button>
    </div>
    <div class="msgs" id="msgs"></div>
    <div class="composer">
      <label style="cursor:pointer;align-self:center" title="Dodaj zdjęcie rośliny">📷<input type="file" id="img" accept="image/*" hidden></label>
      <textarea id="inp" placeholder="Zapytaj o uprawę, chorobę, obliczenia lub zleć zapis zabiegu..."></textarea>
      <button class="primary" id="go">Wyślij</button>
    </div>
  </div>
  <div class="side">
    <div class="card"><h2>🧠 Profil gospodarstwa</h2>
      <textarea id="prof" placeholder="Np. 85 ha, gleby kl. IIIb-IVa, płodozmian rzepak-pszenica-pszenica-jęczmień, opryskiwacz 1000 l / 18 m, uprawa uproszczona...">${esc(S.get().ai.profile)}</textarea></div>
    <div class="card"><h2>📌 Czego AI się nauczyło</h2><div id="mem"></div>
      <div style="display:flex;gap:6px;margin-top:8px"><input id="nm" placeholder="Dodaj fakt ręcznie"><button id="am">+</button></div></div>
    <div class="card"><h2>🧮 Kalkulatory</h2>
      <details open><summary>Oprysk</summary>
        <input data-k="a" type="number" placeholder="Powierzchnia (ha)"><input data-k="a" type="number" placeholder="Woda (l/ha)">
        <input data-k="a" type="number" placeholder="Dawka środka (l lub kg/ha)"><input data-k="a" type="number" placeholder="Zbiornik opryskiwacza (l)"><div class="res" id="ra"></div></details>
      <details><summary>Norma wysiewu</summary>
        <input data-k="b" type="number" placeholder="Obsada (szt./m²)"><input data-k="b" type="number" placeholder="MTZ (g)"><input data-k="b" type="number" placeholder="Zdolność kiełkowania (%)"><div class="res" id="rb"></div></details>
      <details><summary>Nawóz azotowy</summary>
        <input data-k="c" type="number" placeholder="Potrzebne N (kg N/ha)"><input data-k="c" type="number" placeholder="Zawartość N w nawozie (%)"><input data-k="c" type="number" placeholder="Powierzchnia (ha)"><div class="res" id="rc"></div></details>
    </div>
    <div class="card"><h2>⚙️ Połączenie z modelem</h2>
      <select id="pr">${Object.keys(PRESETS).map(p => `<option ${p === c.preset ? 'selected' : ''}>${p}</option>`).join('')}</select>
      <input id="url" value="${esc(c.url)}"><input id="mod" value="${esc(c.model)}">
      <input id="key" type="password" placeholder="Klucz API" value="${esc(c.key)}">
      <button class="primary" id="sc">Zapisz</button>
      <p style="color:var(--mut);font-size:12px;margin-top:8px">Klucz zostaje tylko w tej przeglądarce (nie trafia do eksportu ani do repozytorium).</p></div>
  </div></div>`;

  const $ = s => el.querySelector(s), msgs = $('#msgs');
  const bubble = (role, text) => { const d = document.createElement('div'); d.className = 'm ' + role; d.innerHTML = md(text); msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d; };
  const strip = t => t.replace(/```action[\s\S]*?```/g, '').trim();
  S.get().ai.chat.forEach(m => bubble(m.role, strip(m.content)));

  const drawMem = () => {
    $('#mem').innerHTML = S.get().ai.memory.map((m, i) => `<div class="mem"><span>${esc(m.note)}</span><a href="#ai" data-i="${i}" style="color:var(--mut)">✕</a></div>`).join('') || '<span style="color:var(--mut);font-size:13px">Jeszcze nic.</span>';
    $('#mem').querySelectorAll('[data-i]').forEach(a => a.onclick = e => { e.preventDefault(); S.get().ai.memory.splice(+a.dataset.i, 1); S.save(); drawMem(); });
  };
  drawMem();
  $('#am').onclick = () => { const v = $('#nm').value.trim(); if (v) { S.get().ai.memory.push({ t: Date.now(), note: v }); S.save(); $('#nm').value = ''; drawMem(); } };
  $('#prof').onchange = e => { S.get().ai.profile = e.target.value; S.save(); };

  $('#pr').onchange = e => { const p = PRESETS[e.target.value]; $('#url').value = p.url; $('#mod').value = p.model; };
  $('#sc').onclick = () => { saveCfg({ preset: $('#pr').value, url: $('#url').value.trim(), model: $('#mod').value.trim(), key: $('#key').value.trim() }); alert('Zapisano'); };
  $('#img').onchange = async e => { if (e.target.files[0]) { img = await resize(e.target.files[0]); $('#inp').placeholder = '📷 Zdjęcie dodane - opisz problem i wyślij.'; } };
  $('#chips').querySelectorAll('button').forEach(b => b.onclick = () => { $('#inp').value = b.textContent; $('#inp').focus(); });

  const send = async () => {
    const text = $('#inp').value.trim(); if (!text) return;
    $('#inp').value = ''; bubble('user', (img ? '📷 ' : '') + text);
    const wait = bubble('assistant', '⏳ Myślę...');
    try {
      const reply = await ask(text, img); img = null; $('#inp').placeholder = 'Zapytaj...';
      const ch = S.get().ai.chat; ch.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
      S.get().ai.chat = ch.slice(-40); S.save();
      wait.innerHTML = md(strip(reply));
      [...reply.matchAll(/```action\s*([\s\S]*?)```/g)].forEach(m => {
        let a; try { a = JSON.parse(m[1]); } catch { return; }
        const box = document.createElement('div'); box.className = 'act';
        box.innerHTML = `<b>Proponowana akcja:</b> ${esc(a.type)}<br><small>${esc(JSON.stringify(a))}</small><br><button class="primary">Zatwierdź</button> <button>Odrzuć</button>`;
        const [ok, no] = box.querySelectorAll('button');
        ok.onclick = () => { try { runAction(a); box.innerHTML = '✅ Wykonano'; if (a.type === 'remember') drawMem(); } catch (e) { box.innerHTML = '⚠️ ' + esc(e.message); } };
        no.onclick = () => box.remove();
        wait.appendChild(box);
      });
    } catch (e) { wait.innerHTML = '⚠️ ' + esc(e.message); }
    msgs.scrollTop = msgs.scrollHeight;
  };
  $('#go').onclick = send;
  $('#inp').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };

  const calc = (k, out, fn) => {
    const ins = [...el.querySelectorAll(`[data-k="${k}"]`)];
    ins.forEach(i => i.oninput = () => { const v = ins.map(x => parseFloat(x.value)); $(out).innerHTML = v.some(isNaN) ? '' : fn(...v); });
  };
  const f1 = n => n.toFixed(1);
  calc('a', '#ra', (ha, w, d, t) => `Woda razem: ${f1(ha * w)} l<br>Środek razem: ${f1(ha * d)}<br>Jeden zbiornik pokrywa ${f1(t / w)} ha i zużywa ${(d * t / w).toFixed(2)} środka<br>Liczba zbiorników: ${(ha * w / t).toFixed(2)}`);
  calc('b', '#rb', (o, mtz, g) => `Norma wysiewu: ${f1(o * mtz / 100 / (g / 100))} kg/ha`);
  calc('c', '#rc', (n, p, ha) => `Dawka nawozu: ${f1(n / (p / 100))} kg/ha<br>Razem: ${f1(n / (p / 100) * ha / 1000 * 1000)} kg (${(n / (p / 100) * ha / 1000).toFixed(2)} t)`);
}
