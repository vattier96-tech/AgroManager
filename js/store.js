const KEY = 'agro-pomocnik-v1';
export const CROPS = {
  'Pszenica ozima':'#facc15','Pszenica jara':'#fde047','Rzepak':'#eab308','Kukurydza':'#fb923c',
  'Jęczmień':'#a3e635','Żyto':'#84cc16','Buraki cukrowe':'#f472b6','Ziemniaki':'#c08457',
  'Łąka/Trwały użytek':'#22c55e','Ugór':'#94a3b8','Inna':'#22d3ee'
};
export const LOG_TYPES = ['Siew','Nawożenie','Oprysk','Orka/Uprawa','Zbiór','Wapnowanie','Inne'];

let state = { fields: [], logs: [] };
const listeners = [];

export const load = () => { try { state = JSON.parse(localStorage.getItem(KEY)) || state; } catch {} return state; };
export const get = () => state;
export const onChange = fn => listeners.push(fn);
export const save = () => { localStorage.setItem(KEY, JSON.stringify(state)); listeners.forEach(f => f()); };
export const uid = () => Math.random().toString(36).slice(2, 10);

export const addField = f => { state.fields.push({ id: uid(), crop: 'Inna', year: new Date().getFullYear(), notes: '', ...f }); save(); };
export const updateField = (id, p) => { Object.assign(state.fields.find(f => f.id === id), p); save(); };
export const removeField = id => { state.fields = state.fields.filter(f => f.id !== id); state.logs = state.logs.filter(l => l.fieldId !== id); save(); };
export const addLog = l => { state.logs.push({ id: uid(), ...l }); save(); };
export const removeLog = id => { state.logs = state.logs.filter(l => l.id !== id); save(); };
export const exportJSON = () => JSON.stringify(state, null, 2);
export const importJSON = t => { state = JSON.parse(t); save(); };
export const reset = () => { state = { fields: [], logs: [] }; save(); };
