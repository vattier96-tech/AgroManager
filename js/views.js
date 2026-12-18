import * as S from './store.js';
import { initMap } from './map.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cropOpts = sel => Object.keys(S.CROPS).map(c => `<option ${c === sel ? 'selected' : ''}>${c}</option>`).join('');
const fieldOpts = () => S.get().fields.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('');

export const views = {
  dashboard(el) {
    const { fields, logs } = S.get();
    const total = fields.reduce((a, f) => a + f.area, 0);
    const byCrop = {};
    fields.forEach(f => byCrop[f.crop] = (byCrop[f.crop] || 0) + f.area);
    el.innerHTML = `<h1>Pulpit</h1>
    <div class="grid">
      <div class="card kpi"><div class="v">${fields.length}</div><div class="l">Pola</div></div>
      <div class="card kpi"><div class="v">${total.toFixed(1)} ha</div><div class="l">Łączna powierzchnia</div></div>
      <div class="card kpi"><div class="v">${logs.length}</div><div class="l">Wpisy w ewidencji</div></div>
      <div class="card kpi"><div class="v">${Object.keys(byCrop).length}</div><div class="l">Rodzaje upraw</div></div>
    </div>
    <div class="card"><h2>Struktura zasiewów</h2>
    ${Object.entries(byCrop).map(([c, a]) => `<div>${esc(c)} — ${a.toFixed(2)} ha</div>
      <div class="bar"><i style="width:${a / total * 100}%"></i></div>`).join('') || '<p>Brak pól — narysuj pierwsze na mapie.</p>'}
    </div>
    <div class="card" style="margin-top:16px"><h2>Ostatnie zabiegi</h2>${logTable(logs.slice(-5).reverse(), false)}</div>`;
  },

  map(el) {
    el.innerHTML = `<h1>Mapa pól</h1><div class="mapwrap"><div id="map"></div>
      <div class="card" id="panel"><h2>Wybierz pole na mapie</h2><p style="color:var(--mut)">
      Użyj narzędzi rysowania (wielokąt/prostokąt) po lewej stronie mapy, aby dodać pole.</p></div></div>`;
    const panel = el.querySelector('#panel');
    const show = id => {
      const f = S.get().fields.find(x => x.id === id); if (!f) return;
      panel.innerHTML = `<h2>${esc(f.name)}</h2><p><span class="tag">${f.area} ha</span></p><br>
      <div class="form" style="grid-template-columns:1fr">
        <input id="n" value="${esc(f.name)}">
        <select id="c">${cropOpts(f.crop)}</select>
        <input id="y" type="number" value="${f.year}">
        <textarea id="no" placeholder="Notatki">${esc(f.notes)}</textarea>
        <button class="primary" id="sv">Zapisz</button>
        <button id="dl">Usuń pole</button></div>`;
      panel.querySelector('#sv').onclick = () => S.updateField(id, {
        name: panel.querySelector('#n').value, crop: panel.querySelector('#c').value,
        year: +panel.querySelector('#y').value, notes: panel.querySelector('#no').value });
      panel.querySelector('#dl').onclick = () => { if (confirm('Usunąć pole i jego wpisy?')) { S.removeField(id); panel.innerHTML = ''; } };
    };
    initMap(el.querySelector('#map'), show);
  },

  fields(el) {
    const { fields } = S.get();
    el.innerHTML = `<h1>Pola i uprawy</h1><div class="card"><table>
    <tr><th>Pole</th><th>ha</th><th>Uprawa</th><th>Rok</th></tr>
    ${fields.map(f => `<tr><td>${esc(f.name)}</td><td>${f.area}</td><td><span class="tag">${esc(f.crop)}</span></td>
    <td>${f.year}</td></tr>`).join('') || '<tr><td colspan="4">Brak pól.</td></tr>'}
    </table></div>`;
  },

  logs(el) {
    el.innerHTML = `<h1>Ewidencja zabiegów</h1>
    <div class="card"><form class="form" id="f">
      <select name="fieldId" required>${fieldOpts()}</select>
      <input type="date" name="date" required value="${new Date().toISOString().slice(0, 10)}">
      <select name="type">${S.LOG_TYPES.map(t => `<option>${t}</option>`).join('')}</select>
      <input name="desc" placeholder="Środek / opis" required>
      <input name="qty" type="number" step="any" placeholder="Dawka / ilość">
      <input name="unit" placeholder="Jednostka (l/ha, kg/ha)">
      <input name="cost" type="number" step="any" placeholder="Koszt (zł)">
      <button class="primary">Dodaj wpis</button></form></div><br>
    <div class="card"><select id="flt"><option value="">Wszystkie pola</option>${fieldOpts()}</select><br><br>
    <div id="tbl"></div></div>`;
    const tbl = el.querySelector('#tbl'), flt = el.querySelector('#flt');
    const render = () => {
      const l = S.get().logs.filter(x => !flt.value || x.fieldId === flt.value).sort((a, b) => b.date.localeCompare(a.date));
      tbl.innerHTML = logTable(l, true);
      tbl.querySelectorAll('[data-del]').forEach(b => b.onclick = () => S.removeLog(b.dataset.del));
    };
    flt.onchange = render; render();
    el.querySelector('#f').onsubmit = e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      S.addLog({ ...d, qty: +d.qty || 0, cost: +d.cost || 0 });
    };
  },

  settings(el) {
    el.innerHTML = `<h1>Ustawienia i kopia danych</h1><div class="card" style="display:flex;gap:10px;flex-wrap:wrap">
    <button class="primary" id="ex">⬇ Eksport JSON</button>
    <input type="file" id="im" accept=".json">
    <button id="rs">Wyczyść wszystko</button></div>
    <p style="color:var(--mut);margin-top:14px">Dane są w przeglądarce. Rób regularnie kopię — wyczyszczenie danych przeglądarki je usunie.</p>`;
    el.querySelector('#ex').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([S.exportJSON()], { type: 'application/json' }));
      a.download = `agro-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    };
    el.querySelector('#im').onchange = async e => S.importJSON(await e.target.files[0].text());
    el.querySelector('#rs').onclick = () => confirm('Na pewno?') && S.reset();
  }
};

function logTable(logs, del) {
  const fn = id => esc((S.get().fields.find(f => f.id === id) || {}).name || '—');
  if (!logs.length) return '<p style="color:var(--mut)">Brak wpisów.</p>';
  return `<table><tr><th>Data</th><th>Pole</th><th>Zabieg</th><th>Opis</th><th>Dawka</th><th>Koszt</th>${del ? '<th></th>' : ''}</tr>
  ${logs.map(l => `<tr><td>${l.date}</td><td>${fn(l.fieldId)}</td><td><span class="tag">${esc(l.type)}</span></td>
  <td>${esc(l.desc)}</td><td>${l.qty || ''} ${esc(l.unit || '')}</td><td>${l.cost ? l.cost + ' zł' : ''}</td>
  ${del ? `<td><button data-del="${l.id}">✕</button></td>` : ''}</tr>`).join('')}</table>`;
}
