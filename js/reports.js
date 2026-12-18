import * as S from './store.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderReports(el) {
  const pre = JSON.parse(sessionStorage.getItem('agro-report') || 'null');
  sessionStorage.removeItem('agro-report');
  const { fields, logs } = S.get();
  const thisYear = String(new Date().getFullYear());
  const years = [...new Set(logs.map(l => l.date.slice(0, 4)).concat(thisYear))].sort().reverse();
  const owner = localStorage.getItem('agro-owner') || 'Krystian Kasprzak';
  el.innerHTML = `<h1>Raporty i eksport</h1>
  <div class="card noprint"><div class="form">
    <select id="ry">${years.map(y => `<option>${y}</option>`).join('')}</select>
    <select id="rf"><option value="">Wszystkie pola</option>${fields.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select>
    <select id="rt"><option value="zabiegi">Ewidencja zabiegów</option><option value="zasiewy">Zestawienie pól i upraw</option></select>
    <input id="ro" value="${esc(owner)}" placeholder="Gospodarstwo / właściciel">
    <button class="primary" id="pp">🖨️ Drukuj / Zapisz jako PDF</button>
    <button id="csv">⬇ CSV (Excel)</button></div></div>
  <div class="card paper" id="paper"></div>`;
  const $ = s => el.querySelector(s);
  if (pre) { if (pre.year) $('#ry').value = String(pre.year); if (pre.report) $('#rt').value = pre.report; if (pre.field) { const f = fields.find(x => x.name.toLowerCase() === String(pre.field).toLowerCase()); if (f) $('#rf').value = f.id; } }
  let rows = [], head = [];
  const fn = id => fields.find(f => f.id === id) || {};
  const draw = () => {
    localStorage.setItem('agro-owner', $('#ro').value);
    const y = $('#ry').value, fid = $('#rf').value, t = $('#rt').value;
    let title, body = '';
    if (t === 'zabiegi') {
      title = `Ewidencja zabiegów agrotechnicznych i ochrony roślin — rok ${y}`;
      head = ['Data', 'Pole', 'Pow. zabiegu (ha)', 'Uprawa', 'Zabieg', 'Środek / opis', 'Dawka', 'Woda (l/ha)', 'Agrofag', 'BBCH', 'Karencja (dni)', 'Koszt (zł)'];
      rows = logs.filter(l => l.date.startsWith(y) && (!fid || l.fieldId === fid)).sort((a, b) => a.date.localeCompare(b.date)).map(l => {
        const f = fn(l.fieldId), x = l.extra || {};
        return [l.date, f.name || '—', l.area ?? f.area ?? '', f.crop || '', l.type, l.desc, `${l.qty || ''} ${l.unit || ''}`.trim(), x.woda_l_ha || '', x.agrofag || '', x.BBCH || '', x.karencja_dni || '', l.cost || ''];
      });
      const sum = rows.reduce((a, r) => a + (+r[11] || 0), 0);
      body = `<tfoot><tr><td colspan="11"><b>Suma kosztów</b></td><td><b>${sum.toFixed(2)}</b></td></tr></tfoot>`;
    } else {
      title = `Zestawienie pól i upraw — rok ${y}`;
      head = ['Pole', 'Powierzchnia (ha)', 'Uprawa', 'Rok', 'Notatki'];
      rows = fields.filter(f => !fid || f.id === fid).map(f => [f.name, f.area, f.crop, f.year, f.notes || '']);
      body = `<tfoot><tr><td><b>Razem</b></td><td><b>${rows.reduce((a, r) => a + (+r[1] || 0), 0).toFixed(2)}</b></td><td colspan="3"></td></tr></tfoot>`;
    }
    $('#paper').innerHTML = `<h2 style="color:inherit;font-size:20px">${esc(title)}</h2>
      <p>Gospodarstwo: <b>${esc($('#ro').value)}</b> • Wygenerowano: ${new Date().toLocaleDateString('pl-PL')}</p><br>
      <table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}">Brak danych.</td></tr>`}</tbody>${body}</table>
      <br><br><p>Podpis: ................................................</p>`;
  };
  ['#ry', '#rf', '#rt', '#ro'].forEach(s => $(s).onchange = draw);
  draw();
  $('#pp').onclick = () => window.print();
  $('#csv').onclick = () => {
    const q = c => `"${String(c ?? '').replace(/"/g, '""')}"`;
    const txt = '\ufeff' + [head, ...rows].map(r => r.map(q).join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    a.download = `raport-${$('#rt').value}-${$('#ry').value}.csv`; a.click();
  };
}
