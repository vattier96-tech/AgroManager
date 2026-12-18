const KEY = 'agro-pomocnik-v1';
export const CROPS = {
  'Pszenica ozima':'#facc15','Pszenica jara':'#fde047','Rzepak':'#eab308','Kukurydza':'#fb923c',
  'Jęczmień':'#a3e635','Żyto':'#84cc16','Buraki cukrowe':'#f472b6','Ziemniaki':'#c08457',
  'Łąka/Trwały użytek':'#22c55e','Ugór':'#94a3b8','Inna':'#22d3ee'
};
export const LOG_TYPES = ['Siew','Nawożenie','Oprysk','Orka/Uprawa','Zbiór','Wapnowanie','Inne'];

const blank = () => ({ fields: [], logs: [], ai: { profile: '', memory: [], chat: [] } });
const norm = s => { const b = blank(); const o = { ...b, ...s }; o.ai = { ...b.ai, ...(s && s.ai) }; return o; };
let state = blank();
const listeners = [];

export const load = () => { try { state = norm(JSON.parse(localStorage.getItem(KEY))); } catch {} return state; };
export const get = () => state;
export const onChange = fn => listeners.push(fn);
export const save = () => { localStorage.setItem(KEY, JSON.stringify(state)); listeners.forEach(f => f()); };
export const uid = () => Math.random().toString(36).slice(2, 10);

export const addField = f => { const o = { id: uid(), crop: 'Inna', year: new Date().getFullYear(), notes: '', ...f }; state.fields.push(o); save(); return o; };
export const snapshot = () => JSON.stringify({ fields: state.fields, logs: state.logs });
export const restoreData = t => { const o = JSON.parse(t); state.fields = o.fields; state.logs = o.logs; save(); };
export const updateField = (id, p) => { Object.assign(state.fields.find(f => f.id === id), p); save(); };
export const removeField = id => { state.fields = state.fields.filter(f => f.id !== id); state.logs = state.logs.filter(l => l.fieldId !== id); save(); };
export const addLog = l => { state.logs.push({ id: uid(), ...l }); save(); };
export const removeLog = id => { state.logs = state.logs.filter(l => l.id !== id); save(); };
export const exportJSON = () => JSON.stringify(state, null, 2);
export const importJSON = t => { state = norm(JSON.parse(t)); save(); };
export const reset = () => { state = blank(); save(); };
