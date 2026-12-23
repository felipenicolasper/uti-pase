'use strict';
window.UTI_START = () => {
if (window.__utiStarted) return; window.__utiStarted = true;
/* ============ utilidades ============ */
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
const p2 = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const nowLocal = () => { const d = new Date(); return `${today()}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const dParse = s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return y ? new Date(y, m - 1, d) : null; };
const dayNum = s => { const d = dParse(s); return d ? Math.round((dParse(today()) - d) / 864e5) + 1 : null; };
const dayN = s => { const n = dayNum(s); return n == null ? '—' : 'día ' + n; };
const fmt = (n, dec = 1) => n == null ? '—' : String(Math.round(n * 10 ** dec) / 10 ** dec).replace('.', ',');
const hm = s => s ? String(s).slice(11, 16) : '';
const dm = s => s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '';
const dfull = s => s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) + '/' + String(s).slice(0, 4) : '';
const getPath = (o, path) => path.split('.').reduce((a, k) => a == null ? a : a[k], o);
const setPath = (o, path, v) => { const ks = path.split('.'), last = ks.pop(); let a = o; for (const k of ks) { if (a[k] == null || typeof a[k] !== 'object') a[k] = {}; a = a[k]; } a[last] = v; };
const sgn = n => n == null ? '—' : (n > 0 ? '+' : '') + fmt(n, 0);
let toastT;
function toast(m) { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3500); }

/* ============ datos ============ */
const K = 'uti-pase-v1';
let DB = { pts: [], cfg: { clientId: '' }, sync: {} };
const SHARED = window.UTI_STORE.mode() === 'shared';
try { const s = JSON.parse(window.UTI_STORE.load()); if (s && Array.isArray(s.pts)) DB = Object.assign(DB, s); } catch (e) {}
DB.cfg = DB.cfg || {}; DB.sync = DB.sync || {};
if (DB.cfg.nrm?.pl?.social != null && DB.cfg.nrm.pl.social_p == null) DB.cfg.nrm.pl.social_p = DB.cfg.nrm.pl.social;
if (DB.cfg.serv == null) DB.cfg.serv = 'SERVICIO MEDICINA HFBC';
const persist = () => window.UTI_STORE.save(JSON.stringify(DB));
const live = () => DB.pts.filter(p => !p.deleted);
const newPt = () => ({ id: uid(), cama: '', ini: '', edad: '', sexo: '', peso: '', talla: '', ingreso: today(), dx: '', alergias: '', tto: '', nota: '',
  grav: '', cont: '', prop: '', ingSua: '', ingSala: '', motivo: '', anam: '', labsIng: '', sint: '',
  ant: { med: '', farm: '', qx: '', hosp: '', hab: '', inm: '', func: '', soc: '' },
  ev: { fecha: '', h24: '', ef: {}, pl: {}, tvp: '', ue: '', social: '', ck: {} }, xshow: [], med: [],
  sed: { rass: '', cam: '', gcs: '', sedo: '' }, vm: { soporte: '', modo: '', fio2: '', peep: '', vt: '', pao2: '' },
  sv: [], dva: [], inv: [], atb: [], cult: [], bh: [], labs: [], ic: [], pend: [], alta: [], upd: Date.now() });
function norm(p) { if (p.deleted) return p; const b = newPt(); for (const k in b) if (p[k] == null) p[k] = b[k]; p.sed = Object.assign(b.sed, p.sed); p.vm = Object.assign(b.vm, p.vm); p.ant = Object.assign(b.ant, p.ant); p.ev = Object.assign(b.ev, p.ev); p.ev.ef = Object.assign({}, p.ev.ef); p.ev.pl = Object.assign({}, p.ev.pl); p.ev.ck = Object.assign({}, p.ev.ck); if (p.nota && !p.cont) { p.cont = p.nota; p.nota = ''; }
  const t2 = x => String(x ?? '').trim();
  if (t2(p.ev.social) && !p.ev.pl.social_p) { p.ev.pl.social_p = p.ev.social; p.ev.social = ''; }
  if (!Array.isArray(p.ev.probs)) p.ev.probs = ['neuro', 'hemo', 'resp', 'inf', 'nefro', 'dig', 'meta', 'hema', 'social'].filter(k => t2(p.ev.pl[k + '_p']) || t2(p.ev.pl[k + '_plan']) || (k === 'hema' && (t2(p.ev.tvp) || t2(p.ev.ue))));
  return p; }
DB.pts.forEach(norm);
const SORT = { sv: r => r.t, labs: r => (r.fecha || '') + 'T' + (r.hora || ''), bh: r => r.fecha };
function touch(p) {
  for (const k in SORT) { const f = SORT[k]; p[k].sort((a, b) => String(f(b) || '').localeCompare(String(f(a) || ''))); }
  if (p.demo) delete p.demo;
  p.upd = Date.now(); DB.sync.dirty = true; persist(); scheduleSync(); setStatus();
}
const byCama = (a, b) => String(a.cama).localeCompare(String(b.cama), 'es', { numeric: true });

function demoPt() {
  const hAgo = h => { const x = new Date(Date.now() - h * 36e5); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}T${p2(x.getHours())}:00`; };
  const p = newPt(), d = n => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`; };
  Object.assign(p, { demo: true, cama: '3', ini: 'R.M.', edad: '67', sexo: 'M', peso: '78', talla: '172', ingreso: d(3), dx: 'Shock séptico de foco pulmonar\nNAC grave\nDM2', alergias: 'No conocidas',
    tto: 'Meropenem 1 g c/8 h EV\nVancomicina según niveles\nHeparina profiláctica\nInsulina en infusión según protocolo', nota: '', grav: 'inestable', cont: 'Si PAM <65: subir NA hasta 0,3 µg/kg/min y avisar a residente.\nSi desatura <90%: aspirar, revisar TOT y ajustar FiO2.' });
  p.sed = { rass: '-2', cam: 'Negativo', gcs: '10', sedo: 'Fentanilo 50 µg/h, propofol 10 mL/h' };
  p.vm = { soporte: 'VMI', modo: 'VC', fio2: '40', peep: '8', vt: '420', pao2: '84' };
  p.sv = [{ t: hAgo(1), pas: '98', pad: '54', fc: '104', fr: '18', temp: '37.9', sat: '94', hgt: '168' }, { t: hAgo(5), pas: '92', pad: '50', fc: '112', fr: '18', temp: '38.3', sat: '93', hgt: '190' }, { t: hAgo(11), pas: '88', pad: '48', fc: '118', fr: '20', temp: '38.6', sat: '92', hgt: '205' }];
  p.dva = [{ droga: 'Noradrenalina', mg: '16', ml: '250', vel: '9' }];
  p.inv = [{ tipo: 'CVC', sitio: 'Yugular D', fecha: d(3) }, { tipo: 'Línea arterial', sitio: 'Radial I', fecha: d(3) }, { tipo: 'TOT', sitio: '', fecha: d(3) }, { tipo: 'Sonda Foley', sitio: '', fecha: d(3) }];
  p.atb = [{ nombre: 'Meropenem', dosis: '1 g c/8 h', via: 'EV', inicio: d(3), ajr: 'Sí', vfg: '52' }, { nombre: 'Vancomicina', dosis: 'según niveles', via: 'EV', inicio: d(3), ajr: 'No', vfg: '' }];
  p.med = [{ nombre: 'Heparina no fraccionada', dosis: '5000 UI', frec: 'c/12 h', via: 'SC', inicio: d(3), susp: '' }, { nombre: 'Insulina cristalina', dosis: 'según HGT', frec: 'esquema', via: 'SC', inicio: d(3), susp: '' }, { nombre: 'Metoprolol', dosis: '25 mg', frec: 'c/12 h', via: 'SNG', inicio: d(3), susp: d(1) }];
  p.cult = [{ tipo: 'Hemocultivo', fecha: d(3), res: 'S. pneumoniae sensible' }, { tipo: 'Cultivo aspirado traqueal', fecha: d(3), res: '' }];
  p.bh = [{ fecha: d(1), h: '24', ing: '3200', egr: '2100', diu: '1400' }, { fecha: d(2), h: '24', ing: '4100', egr: '1600', diu: '900' }];
  p.labs = [{ fecha: d(0), hb: '9.4', gb: '15.2', plq: '96', crea: '1.6', bun: '38', na: '139', k: '3.4', pcr: '180', pct: '6.1', lact: '2.4', bili: '1.4', ph: '7.33', pco2: '41', pao2: '84', hco3: '21' }, { fecha: d(1), hb: '10.1', gb: '19.8', plq: '128', crea: '2.1', bun: '42', na: '137', k: '3.9', pcr: '260', pct: '9.8', lact: '3.8', bili: '1.1', ph: '7.28', pco2: '43', pao2: '70', hco3: '19' }];
  p.ic = [{ esp: 'Infectología', fecha: d(2), estado: 'Respondida', nota: 'Desescalar según antibiograma' }];
  p.pend = [{ txt: 'Niveles de vancomicina', done: false }, { txt: 'Rx tórax control', done: false }, { txt: 'Resultado cultivo de aspirado traqueal', done: false }];
  p.alta = [{ txt: 'Suspender drogas vasoactivas ≥24 h', done: false }, { txt: 'Extubación exitosa', done: false }];
  Object.assign(p, { prop: 'UPC', ingSua: d(4), motivo: 'Disnea y fiebre de 3 días.', sint: 'Paciente de 67 años, cursando shock séptico de foco pulmonar, día 4 UTI, en descenso de DVA.' });
  p.ant = { med: 'DM2, HTA', farm: 'Metformina 850 mg c/12 h, losartán 50 mg/día', qx: 'Colecistectomía', hosp: '', hab: 'TBQ suspendido', inm: '', func: 'Autovalente', soc: 'Vive con esposa' };
  p.ev = { fecha: today(), h24: 'Noche sin incidentes. Afebril desde las 04:00. Disminución progresiva de noradrenalina.', ef: { pulm: 'MP (+) disminuido en base derecha, crépitos bibasales.', abd: 'RHA (+), blando, depresible, indoloro.' },
    pl: { hemo_p: 'Shock séptico en resolución, PAM >65 con NA en descenso. Lactato en descenso.', hemo_plan: 'Destete de NA según PAM.', resp_p: 'En VMI, PaFi 210.', resp_plan: 'Evaluar PVE mañana.', inf_p: 'NAC grave por S. pneumoniae, día 4 de meropenem.', inf_plan: 'Desescalar según antibiograma.' }, tvp: 'Heparina 5000 UI c/12 h SC', ue: 'Omeprazol 40 mg/día EV', social: 'Familia informada.' };
  return p;
}
if (SHARED) DB.seeded = true;
if (!DB.pts.length && !DB.sync.last && !DB.seeded) { DB.pts.push(norm(demoPt())); DB.seeded = true; persist(); }

/* ============ cálculos clínicos ============ */
const lastSV = p => p.sv[0] || null;
const pamOf = r => { const s = num(r?.pas), d = num(r?.pad); return s != null && d != null ? Math.round((s + 2 * d) / 3) : null; };
const lastLab = (p, k) => { for (const r of p.labs) { const v = num(r[k]); if (v != null) return { v, f: r.fecha, h: r.hora || '' }; } return null; };
const conc = r => { const mg = num(r.mg), ml = num(r.ml); return mg != null && ml ? mg * 1000 / ml : null; };
function dvaDose(r, p) {
  const c = conc(r), v = num(r.vel), w = num(p.peso); if (c == null || v == null) return null;
  if (r.droga === 'Vasopresina') return { v: c / 1000 * v / 60, u: 'U/min' };
  if (w) return { v: c * v / (w * 60), u: 'µg/kg/min' };
  return { v: c * v / 60, u: 'µg/min' };
}
const dvaTxt = (r, p) => { const d = dvaDose(r, p); return d ? fmt(d.v, d.u === 'U/min' ? 3 : 2) + ' ' + d.u : '—'; };
const fio = v => { const f = num(v); return f == null ? null : f <= 1 ? f : f / 100; };
const pafi = p => { const o = num(p.vm.pao2), f = fio(p.vm.fio2); return o != null && f ? Math.round(o / f) : null; };
const pbw = p => { const t = num(p.talla); if (!t || !p.sexo) return null; return (p.sexo === 'F' ? 45.5 : 50) + 0.91 * (t - 152.4); };
const balOf = r => { const i = num(r.ing), e = num(r.egr); return i != null && e != null ? i - e : null; };
const diuKg = (r, p) => { const d = num(r.diu), w = num(p.peso), h = num(r.h); return d != null && w && h ? d / w / h : null; };
const acum = (p, i) => { let s = 0, any = false; for (let j = i; j < p.bh.length; j++) { const b = balOf(p.bh[j]); if (b != null) { s += b; any = true; } } return any ? s : null; };
const alergNone = t => /^(no|sin|nega|ninguna|nkda|ndc)/i.test(tv(t));
const alergOn = p => tv(p.alergias) && !alergNone(p.alergias);
const dvaOn = p => p.dva.some(r => num(r.vel) > 0);
const SUP = ['CNAF', 'VMNI', 'VMI'];

function alertsInfo(p) {
  const a = [], s = lastSV(p), add = (txt, det, tab) => a.push({ txt, det, tab });
  if (s) {
    const x = k => num(s[k]), m = pamOf(s), w = `Control del ${dm(s.t)} a las ${hm(s.t)}.`;
    if (m != null && m < 65) add('PAM ' + m, `PAM ${m} mmHg (PA ${s.pas}/${s.pad}). Meta ≥65. ${w}`, 'sv');
    const fc = x('fc'); if (fc != null && (fc > 120 || fc < 50)) add('FC ' + fc, `FC ${fc} lpm (rango de alerta: <50 o >120). ${w}`, 'sv');
    const fr = x('fr'); if (fr != null && (fr > 25 || fr < 10)) add('FR ' + fr, `FR ${fr} rpm (rango de alerta: <10 o >25). ${w}`, 'sv');
    const sat = x('sat'); if (sat != null && sat < 92) add('Sat ' + sat + '%', `Saturación ${sat}%${s.o2 ? ' con ' + s.o2 : ''} (alerta bajo 92%). ${w}`, 'sv');
    const t = x('temp'); if (t != null && t >= 38) add('Fiebre ' + fmt(t), `Temperatura ${fmt(t)} °C (fiebre ≥38). ${w}`, 'sv'); if (t != null && t < 36) add('Hipotermia', `Temperatura ${fmt(t)} °C (hipotermia <36). ${w}`, 'sv');
    const g = x('hgt'); if (g != null && (g < 70 || g > 180)) add('HGT ' + g, `HGT ${g} mg/dL (meta en paciente crítico 140–180; alerta <70 o >180). ${w}`, 'sv');
  }
  const lw = l => `Examen del ${dm(l.f)}${l.h ? ' a las ' + l.h : ''}.`;
  const l = lastLab(p, 'lact'); if (l && l.v > 2) add('Lactato ' + fmt(l.v), `Lactato ${fmt(l.v)} mmol/L (normal ≤2). ${lw(l)}`, 'lab');
  const k = lastLab(p, 'k'); if (k && (k.v < 3.5 || k.v > 5.5)) add('K ' + fmt(k.v), `Potasio ${fmt(k.v)} mEq/L (alerta <3,5 o >5,5). ${lw(k)}`, 'lab');
  const na = lastLab(p, 'na'); if (na && (na.v < 130 || na.v > 150)) add('Na ' + na.v, `Sodio ${na.v} mEq/L (alerta <130 o >150). ${lw(na)}`, 'lab');
  xLabs().forEach(x => { const v = lastLab(p, x.k); if (v && x.bad && x.bad(v.v)) add(`${x.l} ${fmt(v.v, 2)}`, `${x.l} ${fmt(v.v, 2)}${x.u ? ' ' + x.u : ''} (rango ${x.lo || '…'}–${x.hi || '…'}). ${lw(v)}`, 'lab'); });
  if (p.sed.cam === 'Positivo') add('Delirium', 'CAM-ICU positivo registrado en Hemodinamia y VM.', 'hemo');
  const b = p.bh[0]; if (b) { const d = diuKg(b, p); if (d != null && d < 0.5) add('Oliguria', `Diuresis ${fmt(d, 2)} mL/kg/h en el balance del ${dm(b.fecha)} (oliguria <0,5).`, 'bh'); }
  return a;
}
const alerts = p => alertsInfo(p).map(x => x.txt);

function sofa(p) {
  const parts = [], add = (n, s, t) => parts.push({ n, s, t });
  const pf = pafi(p), sup = SUP.includes(p.vm.soporte);
  add('Respiratorio', pf == null ? null : pf >= 400 ? 0 : pf >= 300 ? 1 : pf >= 200 ? 2 : !sup ? 2 : pf >= 100 ? 3 : 4, pf == null ? 'falta PaO₂ o FiO₂' : 'PaFi ' + pf + (sup ? ' con soporte' : ''));
  const pl = lastLab(p, 'plq'); add('Coagulación', pl == null ? null : pl.v >= 150 ? 0 : pl.v >= 100 ? 1 : pl.v >= 50 ? 2 : pl.v >= 20 ? 3 : 4, pl ? 'Plaq ' + fmt(pl.v, 0) + '×10³' : 'faltan plaquetas');
  const bi = lastLab(p, 'bili'); add('Hígado', bi == null ? null : bi.v < 1.2 ? 0 : bi.v < 2 ? 1 : bi.v < 6 ? 2 : bi.v < 12 ? 3 : 4, bi ? 'BT ' + fmt(bi.v) : 'falta bilirrubina');
  let ne = 0, dop = 0, dob = 0;
  for (const r of p.dva) { const d = dvaDose(r, p); if (!d || d.u !== 'µg/kg/min' || !(d.v > 0)) continue;
    if (r.droga === 'Noradrenalina' || r.droga === 'Adrenalina') ne = Math.max(ne, d.v); else if (r.droga === 'Dopamina') dop = Math.max(dop, d.v); else if (r.droga === 'Dobutamina') dob = Math.max(dob, d.v); }
  const m = pamOf(lastSV(p)); let cv = null;
  if (ne > 0.1 || dop > 15) cv = 4; else if (ne > 0 || dop > 5) cv = 3; else if (dop > 0 || dob > 0) cv = 2; else if (m != null) cv = m < 70 ? 1 : 0;
  add('Cardiovascular', cv, ne ? 'NA/Adr ' + fmt(ne, 2) + ' µg/kg/min' : dop ? 'Dopamina ' + fmt(dop) : dob ? 'Dobutamina' : m != null ? 'PAM ' + m : 'falta PAM');
  const g = num(p.sed.gcs); add('SNC', g == null ? null : g >= 15 ? 0 : g >= 13 ? 1 : g >= 10 ? 2 : g >= 6 ? 3 : 4, g == null ? 'falta GCS' : 'GCS ' + g + (num(p.sed.rass) < 0 ? ' (sedado)' : ''));
  const cr = lastLab(p, 'crea'), b = p.bh[0], diu = b && num(b.h) === 24 ? num(b.diu) : null; let rs = null;
  if (cr) rs = cr.v < 1.2 ? 0 : cr.v < 2 ? 1 : cr.v < 3.5 ? 2 : cr.v < 5 ? 3 : 4;
  if (diu != null) rs = Math.max(rs ?? 0, diu < 200 ? 4 : diu < 500 ? 3 : 0);
  add('Renal', rs, [cr ? 'Crea ' + fmt(cr.v) : '', diu != null ? 'Diuresis ' + diu + ' mL/24 h' : ''].filter(Boolean).join(' · ') || 'falta creatinina');
  const have = parts.filter(x => x.s != null);
  return { parts, total: have.reduce((n, x) => n + x.s, 0), n: have.length };
}

/* ============ definiciones de tablas ============ */
const DRUGS = ['Noradrenalina', 'Adrenalina', 'Vasopresina', 'Dopamina', 'Dobutamina', 'Milrinona', 'Otra'];
const LABS = [
  { k: 'hb', l: 'Hb', bad: v => v < 10 }, { k: 'gb', l: 'GB', bad: v => v < 4 || v > 12 }, { k: 'plq', l: 'Plaq ×10³', bad: v => v < 150 },
  { k: 'crea', l: 'Crea', bad: v => v > 1.2 }, { k: 'bun', l: 'BUN', bad: v => v > 20 }, { k: 'na', l: 'Na', bad: v => v < 135 || v > 145 }, { k: 'k', l: 'K', bad: v => v < 3.5 || v > 5 }, { k: 'cl', l: 'Cl', bad: v => v < 98 || v > 107 },
  { k: 'pcr', l: 'PCR' }, { k: 'pct', l: 'PCT', bad: v => v > 0.5 }, { k: 'lact', l: 'Lactato', bad: v => v > 2 }, { k: 'bili', l: 'BT', bad: v => v > 1.2 },
  { k: 'ph', l: 'pH', bad: v => v < 7.35 || v > 7.45 }, { k: 'pco2', l: 'PaCO₂', bad: v => v < 35 || v > 45 }, { k: 'pao2', l: 'PaO₂', bad: v => v < 80 }, { k: 'hco3', l: 'HCO₃', bad: v => v < 22 || v > 26 }, { k: 'inr', l: 'INR', bad: v => v > 1.5 }];
const xLabs = () => (DB.cfg.xlabs || []).map(x => ({ k: x.k, l: x.l, u: x.u || '', lo: x.lo, hi: x.hi, custom: 1,
  bad: (num(x.lo) != null || num(x.hi) != null) ? v => (num(x.lo) != null && v < num(x.lo)) || (num(x.hi) != null && v > num(x.hi)) : null }));
const allLabs = () => LABS.concat(xLabs());
const xVisible = p => xLabs().filter(x => (p.xshow || []).includes(x.k) || DB.pts.some(q => !q.deleted && (q.labs || []).some(r => num(r[x.k]) != null)));
const VIAS = ['EV', 'VO', 'SC', 'SNG', 'IM', 'Inhalatoria', 'Transdérmica', 'Otra'];
const medsOn = p => (p.med || []).filter(r => !r.susp);
const medTxt = r => [tv(r.nombre) || '?', tv(r.dosis), tv(r.frec), r.via].filter(Boolean).join(' ') + ` (día ${dayNum(r.inicio) ?? '?'})`;
const atbTxt = r => [tv(r.nombre) || '?', tv(r.dosis), r.via].filter(Boolean).join(' ') + ` (día ${dayNum(r.inicio) ?? '?'}${r.ajr === 'Sí' ? `, ajustado a VFG ${tv(r.vfg) || '?'} mL/min` : ''})`;
function cockcroft(p) { const e = num(p.edad), w = num(p.peso), c = lastLab(p, 'crea'); if (e == null || !w || !c || !p.sexo) return null; return { v: Math.round((140 - e) * w / (72 * c.v) * (p.sexo === 'F' ? 0.85 : 1)), c }; }
const LIST = {
  sv: { add: () => ({ t: nowLocal() }), cols: [{ k: 't', l: 'Fecha y hora', type: 'datetime-local' }, { k: 'pas', l: 'PAS', n: 1, bad: v => v < 90 || v > 180 }, { k: 'pad', l: 'PAD', n: 1 },
    { l: 'PAM', calc: r => pamOf(r) ?? '—', cls: r => { const m = pamOf(r); return m != null && m < 65 ? 'r' : ''; } },
    { k: 'fc', l: 'FC', n: 1, bad: v => v < 50 || v > 120 }, { k: 'fr', l: 'FR', n: 1, bad: v => v < 10 || v > 25 }, { k: 'temp', l: 'T°', n: 1, bad: v => v < 36 || v >= 38 },
    { k: 'sat', l: 'Sat %', n: 1, bad: v => v < 92 }, { k: 'o2', l: 'O2' }, { k: 'hgt', l: 'HGT', n: 1, bad: v => v < 70 || v > 180 }] },
  dva: { add: () => ({ droga: 'Noradrenalina', mg: '4', ml: '250', vel: '' }), cols: [{ k: 'droga', l: 'Droga', type: 'select', opts: DRUGS }, { k: 'mg', l: 'mg (U)', n: 1 }, { k: 'ml', l: 'en mL', n: 1 }, { k: 'vel', l: 'mL/h', n: 1 }, { l: 'Dosis', calc: (r, p) => dvaTxt(r, p) }] },
  inv: { add: () => ({ tipo: 'CVC', sitio: '', fecha: today() }), cols: [{ k: 'tipo', l: 'Dispositivo', type: 'select', opts: ['CVC', 'Línea arterial', 'Catéter HD', 'PICC', 'Vía venosa periférica', 'Sonda Foley', 'SNG / SNY', 'TOT', 'TQT', 'Drenaje', 'Otro'] }, { k: 'sitio', l: 'Sitio / detalle' }, { k: 'fecha', l: 'Instalado', type: 'date' }, { l: 'Día', calc: r => dayN(r.fecha) }] },
  atb: { add: () => ({ nombre: '', dosis: '', via: 'EV', inicio: today(), ajr: '', vfg: '' }), cols: [{ k: 'nombre', l: 'Antibiótico' }, { k: 'dosis', l: 'Dosis' }, { k: 'via', l: 'Vía', type: 'select', opts: VIAS }, { k: 'inicio', l: 'Inicio', type: 'date' }, { l: 'Día', calc: r => dayN(r.inicio) }, { k: 'ajr', l: 'Ajuste renal', type: 'select', opts: ['', 'No', 'Sí'] }, { k: 'vfg', l: 'VFG (mL/min)', n: 1 }] },
  med: { add: () => ({ nombre: '', dosis: '', frec: '', via: 'EV', inicio: today(), susp: '' }), cols: [{ k: 'nombre', l: 'Medicamento' }, { k: 'dosis', l: 'Dosis' }, { k: 'frec', l: 'Frecuencia' }, { k: 'via', l: 'Vía', type: 'select', opts: VIAS }, { k: 'inicio', l: 'Inicio', type: 'date' }, { l: 'Día', calc: r => dayN(r.inicio) }] },
  cult: { add: () => ({ tipo: 'Hemocultivo', fecha: today(), res: '' }), cols: [{ k: 'tipo', l: 'Muestra', type: 'select', opts: ['Hemocultivo', 'Urocultivo', 'Cultivo aspirado traqueal', 'LBA', 'Punta de catéter', 'Cultivo de herida', 'Líquido pleural', 'LCR', 'Otro'] }, { k: 'fecha', l: 'Tomado', type: 'date' }, { k: 'res', l: 'Resultado (vacío = pendiente)' }, { k: 'cond', l: 'Conducta' }] },
  bh: { add: () => ({ fecha: today(), h: '24', ing: '', egr: '', diu: '' }), cols: [{ k: 'fecha', l: 'Fecha', type: 'date' }, { k: 'h', l: 'Horas', n: 1 }, { k: 'ing', l: 'Ingresos mL', n: 1 }, { k: 'egr', l: 'Egresos totales mL', n: 1 }, { k: 'diu', l: 'Diuresis mL', n: 1 },
    { l: 'Balance', calc: r => sgn(balOf(r)) }, { l: 'mL/kg/h', calc: (r, p) => fmt(diuKg(r, p), 2), cls: (r, p) => { const d = diuKg(r, p); return d != null && d < 0.5 ? 'r' : ''; } }, { l: 'Acumulado', calc: (r, p, i) => sgn(acum(p, i)) }] },
  labs: { add: () => ({ fecha: today(), hora: nowLocal().slice(11, 16) }), cols: p => [{ k: 'fecha', l: 'Fecha', type: 'date' }, { k: 'hora', l: 'Hora', type: 'time' }, ...LABS.map(x => ({ k: x.k, l: x.l, n: 1, bad: x.bad, trend: 1 })), ...xVisible(p).map(x => ({ k: x.k, l: x.l + (x.u ? ` (${x.u})` : ''), n: 1, bad: x.bad, trend: 1 }))] },
  ic: { add: () => ({ esp: '', fecha: today(), estado: 'Solicitada', nota: '' }), cols: [{ k: 'esp', l: 'Especialidad' }, { k: 'fecha', l: 'Solicitada', type: 'date' }, { k: 'estado', l: 'Estado', type: 'select', opts: ['Solicitada', 'Evaluado', 'Respondida'] }, { k: 'nota', l: 'Indicaciones' }] }
};
const RASS = [[4, 'Combativo', 'Violento, peligro inmediato para el personal'], [3, 'Muy agitado', 'Se retira tubos o catéteres; agresivo'], [2, 'Agitado', 'Movimientos frecuentes sin propósito; lucha con el ventilador'], [1, 'Inquieto', 'Ansioso, movimientos no agresivos'], [0, 'Alerta y tranquilo', ''], [-1, 'Somnoliento', 'Despierta a la voz y mantiene contacto visual >10 s'], [-2, 'Sedación leve', 'Despierta a la voz, contacto visual <10 s'], [-3, 'Sedación moderada', 'Se mueve o abre los ojos a la voz, sin contacto visual'], [-4, 'Sedación profunda', 'Sin respuesta a la voz; se mueve al estímulo físico'], [-5, 'No despertable', 'Sin respuesta a la voz ni al estímulo físico']];
const ALTA_SUG = ['Sin drogas vasoactivas ≥24 h', 'Respiración espontánea estable / extubado', 'Retiro de invasivos innecesarios', 'Tolera alimentación oral o enteral', 'Sin arritmias ni sangrado activo', 'Cama en sala o intermedio disponible', 'Epicrisis e indicaciones de traslado'];

/* ============ checklist FAST HUGS BID ============ */
const CK = [['ali', 'Alimentación', 'Vía y tolerancia'], ['anal', 'Analgesia', 'Dolor controlado'], ['sed', 'Sedación', 'RASS en meta, interrupción diaria'], ['tvp', 'Profilaxis TVP', 'Indicada o contraindicada'], ['ue', 'Úlcera por estrés', 'Indicada si corresponde'],
  ['cab', 'Cabecera 30°', 'Si está en VMI'], ['glic', 'Glicemia', 'En rango 140–180'], ['dep', 'Deposiciones', 'Tránsito intestinal'], ['disp', 'Dispositivos', '¿Siguen siendo necesarios?'], ['atb', 'Antibióticos', '¿Desescalar o suspender?'],
  ['img', 'Imágenes', 'Solicitadas o revisadas'], ['labt', 'Laboratorio', 'Tomado o solicitado'], ['ic', 'Interconsultas', '¿Necesita alguna?'], ['ind', 'Indicaciones', 'Hechas y actualizadas']];
const ckToday = p => p.ev.fecha === today() ? p.ev.ck || {} : {};
const ckVal = (p, k) => ckToday(p)[k] || (k === 'cab' && p.vm.soporte !== 'VMI' ? 'na' : '');
function ckHint(p, k) {
  if (k === 'sed') return p.sed.rass !== '' ? { t: `RASS registrado: ${p.sed.rass}${p.sed.sedo ? ' · ' + p.sed.sedo : ''}` } : null;
  if (k === 'tvp') return { t: tv(p.ev.tvp) ? 'En el plan: ' + tv(p.ev.tvp) : 'No registrada (agrega el problema Hematológico en Planes)' };
  if (k === 'ue') return { t: tv(p.ev.ue) ? 'En el plan: ' + tv(p.ev.ue) : 'No registrada (agrega el problema Hematológico en Planes)' };
  if (k === 'cab') return p.vm.soporte !== 'VMI' ? { t: 'No está en VMI: no aplica' } : null;
  if (k === 'glic') { for (const r of p.sv) { const g = num(r.hgt); if (g != null) return g > 180 || g < 70 ? { w: 1, t: `Último HGT ${g} (${dm(r.t)} ${hm(r.t)})` } : { t: `Último HGT ${g}` }; } return null; }
  if (k === 'disp') { const w = p.inv.filter(r => { const d = dayNum(r.fecha); return d != null && ((['CVC', 'Línea arterial', 'Catéter HD', 'PICC'].includes(r.tipo) && d >= 7) || (r.tipo === 'Sonda Foley' && d >= 5)); }).map(r => `${r.tipo} día ${dayNum(r.fecha)}`); return w.length ? { w: 1, t: w.join(' · ') } : null; }
  if (k === 'atb') { const w = p.atb.filter(r => (dayNum(r.inicio) || 0) >= 7).map(r => `${tv(r.nombre) || 'ATB'} día ${dayNum(r.inicio)}`).concat(p.cult.filter(r => tv(r.res) && r.resAt && dayNum(r.resAt) <= 2).map(r => `${r.tipo}: resultado nuevo`)); return w.length ? { w: 1, t: w.join(' · ') } : null; }
  if (k === 'labt') { const l = p.labs[0]; return l ? (l.fecha === today() ? { t: 'Hay laboratorio de hoy' } : { t: `Último laboratorio: ${dm(l.fecha)}` }) : { t: 'Sin laboratorios registrados' }; }
  if (k === 'ic') { const n = p.ic.filter(x => x.estado !== 'Respondida').length; return n ? { t: `${n} interconsulta(s) sin respuesta` } : null; }
  return null;
}
const ckDone = p => CK.filter(([k]) => ['ok', 'na'].includes(ckVal(p, k))).length;
const ckNo = p => CK.filter(([k]) => ckVal(p, k) === 'no').map(([, l]) => l);

/* ============ evolución ============ */
const ANT = [['med', 'Médicos'], ['farm', 'Fármacos'], ['qx', 'Quirúrgicos'], ['hosp', 'Hospitalizaciones'], ['alergias', 'Alergias'], ['hab', 'Hábitos'], ['inm', 'Inmunizaciones'], ['func', 'Funcional'], ['soc', 'Social']];
const EF = [['gen', 'General'], ['piel', 'Piel y mucosas'], ['cyc', 'Cabeza y cuello'], ['tor', 'Tórax'], ['pulm', 'Pulmonar'], ['card', 'Cardíaco'], ['abd', 'Abdomen'], ['gu', 'Genitourinario'], ['ext', 'Extremidades'], ['neuro', 'Neurológico']];
const PL = [['neuro', 'Neurológico/sedoanalgesia'], ['hemo', 'Hemodinamia/CV'], ['resp', 'Respiratorio'], ['inf', 'Infeccioso'], ['nefro', 'Nefrológico'], ['dig', 'Digestivo/nutrición'], ['meta', 'Metabólico'], ['hema', 'Hematológico/profilaxis']];
const LABG = [['Hemograma', ['hb', 'gb', 'plq']], ['Inflamatorios', ['pcr', 'pct']], ['ELP y función renal', ['na', 'k', 'cl', 'crea', 'bun']], ['Gases', ['ph', 'pco2', 'pao2', 'hco3', 'lact']], ['Coagulación', ['inr']], ['Hepático', ['bili']]];
const NORM_DEF = {
  ef: {
    gen: 'Paciente vigil, orientado/a en TEP. Atención conservada, colabora con el examen, asintomático/a, afebril, buena mecánica respiratoria, sin requerimientos de O2.',
    piel: 'Hidratadas, perfusión conservada (llene capilar <2 segundos).',
    cyc: 'Facie no característica. Escleras limpias, conjuntivas rosadas. Mucosa oral sin lesiones. Yugulares no ingurgitadas, no palpo adenopatías.',
    tor: 'Simétrico, expansibilidad conservada.',
    pulm: 'MP (+) simétrico, sin ruidos agregados.',
    card: 'Ritmo regular en 2 tiempos, no ausculto soplos.',
    abd: 'Sin lesiones visibles. RHA (+), blando, depresible e indoloro. Murphy (-), Blumberg (-). No palpo visceromegalias.',
    gu: 'No evaluado formalmente.',
    ext: 'Superiores bien perfundidas, VVP sana. Inferiores edema (-), pulsos (+/+), sin dolor a la palpación superficial ni profunda.',
    neuro: 'Vigil, orientado/a en TEP, lenguaje fluido y coherente, nomina, repite, sigue órdenes. RFM consensuado y directo (+). Pares craneales indemnes. Sin dismetrías ni disdiadococinesia. Sensibilidad superficial y profunda conservada. M5 en todas las extremidades. Reflejos presentes. RCP indiferente/flexor. Marcha no evaluada.'
  },
  pl: {
    neuro_p: 'Vigil, orientado/a, sin déficit neurológico focal. Sin sedación, dolor controlado, sin delirium (CAM-ICU negativo).',
    neuro_plan: 'Analgesia SOS. Prevención de delirium: reorientación, ciclo sueño-vigilia, movilización precoz.',
    hemo_p: 'HD estable, bien perfundido/a, sin requerimiento de DVA. Serie roja conservada, sin criterios de transfusión.',
    hemo_plan: 'Monitorización hemodinámica.',
    resp_p: 'Buena mecánica ventilatoria, sin apremio respiratorio. Normosaturando ambiental.',
    resp_plan: 'O2 SOS para mantener SAT >93%.',
    inf_p: 'Afebril, PII bajos, sin evidencia de foco infeccioso activo, sin indicación de antibioterapia.',
    inf_plan: 'Si fiebre, pancultivar.',
    nefro_p: 'Función renal conservada, ELP en rango, diuresis espontánea.',
    nefro_plan: 'Mantener euvolemia, evitar nefrotóxicos.',
    dig_p: 'Abdomen blando e indoloro, tránsito intestinal conservado. Tolerando régimen ___.',
    dig_plan: 'Avanzar régimen según tolerancia.',
    meta_p: 'Buen control metabólico, glicemias en rango.',
    meta_plan: 'Control con HGT cada 12 h.',
    hema_p: 'Sin sangrado activo, plaquetas en rango, sin coagulopatía.',
    hema_plan: 'Mantener profilaxis de TVP y de úlcera por estrés.',
    social_p: 'Pendiente entrega de información a familiares.',
    social_plan: ''
  },
  alt: {
    neuro_p: 'GCS {GCS}, RASS {RASS}, CAM-ICU {CAM}. Sedoanalgesia: {SEDO}. ___',
    hemo_p: 'Shock ___ en tratamiento con {DVA}. PAM {PAM}, FC {FC}. Lactato {LACT}. Balance acumulado {BAL}.',
    resp_p: 'En {SOP}, FiO2 {FIO2}, PEEP {PEEP}. PaFi {PAFI}, Sat {SAT}, PaCO2 {PCO2}. ___',
    inf_p: 'T° máx 24 h {TMAX}. GB {GB}, PCR {PCR}, PCT {PCT}. ATB: {ATB}. Cultivos: {CULT}. ___',
    nefro_p: 'Creatinina {CREA}, BUN {BUN}. Diuresis {DIU}. K {K}, Na {NA}. ___',
    dig_p: 'Régimen ___. Deposiciones ___. BT {BT}. ___',
    meta_p: 'HGT {HGT}. Na {NA}, K {K}. ___',
    hema_p: 'Hb {HB}, plaquetas {PLQ}, INR {INR}. ___',
    social_p: 'Familia ___. ___'
  }
};
const TOKENS = ['GCS', 'RASS', 'CAM', 'SEDO', 'DVA', 'PAM', 'FC', 'LACT', 'BAL', 'SOP', 'FIO2', 'PEEP', 'PAFI', 'SAT', 'PCO2', 'TMAX', 'GB', 'PCR', 'PCT', 'ATB', 'CULT', 'CREA', 'BUN', 'DIU', 'K', 'NA', 'HGT', 'HB', 'PLQ', 'INR', 'BT'];
function tokVals(p) {
  const s = lastSV(p), d = x => x == null || x === '' ? '—' : dec(x);
  const lt = k => { const v = p.labs.map(r => r[k]).filter(y => num(y) != null); return v.length ? dec(v[0]) + (v[1] != null ? ' (← ' + dec(v[1]) + ')' : '') : '—'; };
  const dv = p.dva.filter(r => num(r.vel) > 0), b = p.bh[0], dk = b ? diuKg(b, p) : null;
  const t24 = p.sv.filter(r => r.t && Date.now() - new Date(r.t) < 864e5).map(r => num(r.temp)).filter(x => x != null);
  return { GCS: d(p.sed.gcs), RASS: d(p.sed.rass), CAM: p.sed.cam ? p.sed.cam.toLowerCase() : '—', SEDO: tv(p.sed.sedo) || 'sin sedoanalgesia registrada',
    DVA: dv.length ? dv.map(r => `${r.droga.toLowerCase()} ${dvaTxt(r, p)}`).join(' + ') : 'sin DVA', PAM: s ? (pamOf(s) ?? '—') : '—', FC: s ? d(s.fc) : '—', LACT: lt('lact'), BAL: acum(p, 0) != null ? sgn(acum(p, 0)) + ' mL' : '—',
    SOP: tv(p.vm.soporte) || '—', FIO2: p.vm.fio2 ? p.vm.fio2 + '%' : '—', PEEP: d(p.vm.peep), PAFI: pafi(p) ?? '—', SAT: s && s.sat ? s.sat + '%' : '—', PCO2: lt('pco2'),
    TMAX: t24.length ? dec(Math.max(...t24)) : '—', GB: lt('gb'), PCR: lt('pcr'), PCT: lt('pct'),
    ATB: p.atb.length ? p.atb.map(r => `${tv(r.nombre) || '?'} día ${dayNum(r.inicio) ?? '?'}`).join(', ') : 'sin ATB', CULT: p.cult.length ? p.cult.map(r => `${r.tipo} ${tv(r.res) || 'pendiente'}`).join('; ') : 'sin cultivos',
    CREA: lt('crea'), BUN: lt('bun'), DIU: b && b.diu ? `${b.diu} mL${dk != null ? ` (${fmt(dk, 2)} mL/kg/h)` : ''}` : '—', K: lt('k'), NA: lt('na'), HGT: s && s.hgt ? s.hgt : '—', HB: lt('hb'), PLQ: lt('plq'), INR: lt('inr'), BT: lt('bili') };
}
const fillTok = (t, p) => { const v = tokVals(p); return t.replace(/\{([A-Z0-9]+)\}/g, (m, k) => v[k] != null ? String(v[k]) : m); };
const normRaw = (g, k) => { const o = DB.cfg.nrm?.[g]?.[k]; return o != null ? o : (NORM_DEF[g]?.[k] ?? ''); };
const sexed = (t, p) => p.sexo === 'F' || p.sexo === 'M' ? t.replace(/([a-záéíóúñ]+)(o)\/(a)\b/gi, (m, r, o, a) => r + (p.sexo === 'M' ? o : a)) : t;
const normalTxt = (k, p) => sexed(normRaw('ef', k), p);
const normalPl = (k, p) => sexed(normRaw('pl', k), p);
const altPl = (k, p) => sexed(fillTok(normRaw('alt', k), p), p);
const cprobs = () => DB.cfg.nrm?.cprobs || [];
const PT = PL.concat([['social', 'Social']]);
const probLabel = k => (PT.find(x => x[0] === k) || cprobs().find(x => x.k === k) && [k, cprobs().find(x => x.k === k).l] || [k, 'Problema'])[1];
const tv = s => String(s ?? '').trim();
const dec = s => tv(s).replace('.', ',');
function evoWarn(p) {
  const w = [], t = today();
  if (p.ev.fecha && p.ev.fecha !== t) w.push(`La evolución de 24 h y el examen físico son del ${dm(p.ev.fecha)}. Si ya examinaste hoy, toca "Nuevo día" y actualízalos.`);
  const s = lastSV(p); if (!s) w.push('No hay signos vitales registrados.'); else { const h = (Date.now() - new Date(s.t)) / 36e5; if (h > 12) w.push(`Últimos signos vitales: ${dm(s.t)} ${hm(s.t)} (hace ${Math.round(h)} h).`); }
  const l = p.labs[0]; if (l && l.fecha !== t) w.push(`Último laboratorio: ${dm(l.fecha)}.`);
  return w;
}
function evolucion(p) {
  const L = [], sec = (t, body) => { if (body == null) return; L.push('', t); [].concat(body).forEach(x => L.push(x)); };
  const lines = s => tv(s).split('\n').map(x => x.trim()).filter(Boolean);
  L.push('EVOLUCIÓN UTI MQ', 'CAMA ' + (p.cama || '?'), dfull(today()), `DÍA HOSP.: ${dayNum(p.ingSua || p.ingreso) ?? '—'} | DÍA UTI: ${dayNum(p.ingreso) ?? '—'}`, '');
  L.push('PROPORCIONALIDAD TERAPÉUTICA: ' + (tv(p.prop) || '—'));
  if (tv(p.sint)) L.push('SÍNTESIS: ' + tv(p.sint));
  sec('ANTECEDENTES:', [...ANT.map(([k, l]) => l.toUpperCase() + ': ' + (tv(k === 'alergias' ? p.alergias : p.ant[k]) || '—')), 'PESO: ' + (p.peso ? dec(p.peso) + ' kg' : '—'),
    `INGRESO A SUA: ${dfull(p.ingSua) || '—'} | INGRESO A UCI/UTI: ${dfull(p.ingreso) || '—'} | INGRESO A SALA: ${dfull(p.ingSala) || '—'}`]);
  if (tv(p.motivo)) sec('MOTIVO DE CONSULTA:', lines(p.motivo));
  if (tv(p.anam)) sec('ANAMNESIS DE INGRESO:', lines(p.anam));
  if (tv(p.labsIng)) sec('LABORATORIOS DE INGRESO:', lines(p.labsIng));
  sec('DIAGNÓSTICOS:', lines(p.dx).map((x, i) => `${i + 1}. ${x}`).concat(lines(p.dx).length ? [] : ['—']));
  sec('EVOLUCIÓN ÚLTIMAS 24 H:', lines(p.ev.h24).length ? lines(p.ev.h24) : ['—']);
  const T = [];
  T.push('ATB: ' + (p.atb.map(atbTxt).join('; ') || 'Sin antibióticos'));
  const mA = medsOn(p); if (mA.length) T.push('MEDICAMENTOS: ' + mA.map(medTxt).join('; '));
  const dv = p.dva.filter(r => num(r.vel) > 0); T.push('DVA: ' + (dv.map(r => `${r.droga} ${dvaTxt(r, p)} (${dec(r.vel)} mL/h)`).join('; ') || 'Sin DVA'));
  if (p.vm.soporte) T.push('SOPORTE VENTILATORIO: ' + [p.vm.soporte, p.vm.modo, p.vm.fio2 && 'FiO2 ' + p.vm.fio2 + '%', p.vm.peep && 'PEEP ' + p.vm.peep, p.vm.vt && 'Vt ' + p.vm.vt + ' mL', pafi(p) != null && 'PaFi ' + pafi(p)].filter(Boolean).join(', '));
  const se = [p.sed.sedo, p.sed.rass !== '' && 'RASS ' + p.sed.rass, p.sed.cam && 'CAM-ICU ' + p.sed.cam.toLowerCase(), p.sed.gcs && 'GCS ' + p.sed.gcs].filter(Boolean); T.push('SEDOANALGESIA: ' + (se.join(', ') || '—'));
  T.push('OTROS: ' + (lines(p.tto).join('; ') || '—'));
  sec('TRATAMIENTO ACTUAL:', T);
  const E = [], s = lastSV(p);
  if (s) { const ox = p.vm.soporte && p.vm.soporte !== 'Aire ambiental' ? ` (${p.vm.soporte}${p.vm.fio2 ? ' FiO2 ' + p.vm.fio2 + '%' : ''})` : '';
    E.push(`Signos vitales (${dm(s.t)} ${hm(s.t)}): ` + [s.pas && `PA ${s.pas}/${s.pad || '?'} (PAM ${pamOf(s) ?? '?'})`, s.fc && 'FC ' + s.fc, s.fr && 'FR ' + s.fr, s.sat && 'SAT. O2 ' + s.sat + '%' + (s.o2 ? ` (${s.o2})` : ox), s.temp && 'T° ' + dec(s.temp), s.hgt && 'HGT ' + s.hgt].filter(Boolean).join('   ')); }
  else E.push('Signos vitales: —');
  const b = p.bh[0]; if (b) { const d = diuKg(b, p); E.push(`Balance ${dm(b.fecha)}: ${sgn(balOf(b))} mL (acumulado ${sgn(acum(p, 0))})${b.diu ? ` | Diuresis: ${b.diu} mL${d != null ? ` (${fmt(d, 2)} mL/kg/h)` : ''}` : ''}`); }
  EF.forEach(([k, l]) => { const t = tv(p.ev.ef[k]); if (t) E.push(`${l}: ${t}`); });
  sec('EXAMEN FÍSICO:', E);
  sec('DISPOSITIVOS INVASIVOS:', p.inv.length ? p.inv.map(r => `${r.tipo}${r.sitio ? ' ' + tv(r.sitio) : ''} (inst. ${dm(r.fecha) || '?'}, ${dayN(r.fecha)})`) : ['Sin dispositivos invasivos']);
  const l0 = p.labs[0];
  if (l0) {
    const prev = k => { for (let j = 1; j < p.labs.length; j++) if (num(p.labs[j][k]) != null) return p.labs[j][k]; return null; };
    const lab = k => { const x = allLabs().find(y => y.k === k), pv = prev(k); return `${x.l.replace(' ×10³', '')} ${dec(l0[k])}${x.u ? ' ' + x.u : ''}${pv != null ? ' ← ' + dec(pv) : ''}`; };
    sec(`LABORATORIO ${dm(l0.fecha)}${l0.hora ? ' ' + l0.hora : ''} (ACTUAL ← PREVIO):`, LABG.concat([['Otros', xLabs().map(x => x.k)]]).map(([g, ks]) => { const h = ks.filter(k => num(l0[k]) != null); return h.length ? `${g}: ${h.map(lab).join('   ')}` : null; }).filter(Boolean));
  }
  if (p.cult.length) sec('CULTIVOS:', p.cult.map(r => `${r.tipo} (${dm(r.fecha)}): ${tv(r.res) || 'pendiente'}${tv(r.cond) ? '. Conducta: ' + tv(r.cond) : ''}`));
  const P = [];
  (p.ev.probs || []).forEach(k => { const l = probLabel(k);
    const pr = tv(p.ev.pl[k + '_p']), pn = tv(p.ev.pl[k + '_plan']);
    const pro = k === 'hema' && (tv(p.ev.tvp) || tv(p.ev.ue)) ? [pr, `TVP: ${tv(p.ev.tvp) || '—'} | Úlcera por estrés: ${tv(p.ev.ue) || '—'}`].filter(Boolean).join('. ') : pr;
    if (!pro && !pn) return;
    P.push(`${l.toUpperCase()}: ${pro || '—'}`); if (pn) P.push('PLAN: ' + pn);
  });
  if (P.length) sec('PLANES Y PROBLEMAS:', P);
  const pe = p.pend.filter(x => !x.done).map(x => '☐ ' + x.txt).concat(p.ic.filter(x => x.estado !== 'Respondida').map(x => `☐ IC ${x.esp || '?'} (${x.estado.toLowerCase()})`));
  if (pe.length) sec('PENDIENTES:', pe);
  L.push('', 'DR.' + (tv(DB.cfg.int) ? ' ' + tv(DB.cfg.int) : ''));
  if (tv(DB.cfg.serv)) L.push(tv(DB.cfg.serv));
  return L.join('\n');
}
function openEvo(p) {
  const w = evoWarn(p);
  openDlg(head('Evolución cama ' + esc(p.cama || '?')) + (w.length ? `<div class="warn">${w.map(esc).join('<br>')}</div>` : '') +
    `<p class="muted">Revisa el texto. Puedes corregirlo aquí antes de copiar, pero los cambios hechos aquí no se guardan en la app.</p><textarea class="out-t" id="evT" aria-label="Texto de la evolución"></textarea><div class="row" style="justify-content:flex-end"><button class="p" id="evC">Copiar evolución</button></div>`);
  $('evT').value = evolucion(p); $('evC').addEventListener('click', () => copyText($('evT').value));
}

/* ============ render ============ */
let cur = null, tab = 'res', view = 'list';
function renderList() {
  const q = ($('q').value || '').toLowerCase();
  const ps = live().sort(byCama).filter(p => !q || [p.cama, p.ini, p.dx].join(' ').toLowerCase().includes(q));
  $('list').innerHTML = ps.map(p => {
    const a = alerts(p), pend = p.pend.filter(x => !x.done).length;
    const cd = ckDone(p);
    return `<button class="pt${p.id === cur ? ' on' : ''}${a.length ? ' al' : ''}" data-pt="${esc(p.id)}"><span class="ph"><b>Cama ${esc(p.cama || '?')}</b><span>${esc([p.ini, p.edad && p.edad + ' a', p.ingreso && dayN(p.ingreso)].filter(Boolean).join(' · '))}</span></span>
    <span class="pdx">${esc((p.dx || 'Sin diagnóstico').split('\n')[0])}</span>
    <span class="tags">${alergOn(p) ? `<i role="button" tabindex="0" data-tag="alg" data-tp="${esc(p.id)}" class="r">⚠ Alergia</i>` : ''}${p.demo ? `<i role="button" tabindex="0" data-tag="demo" data-tp="${esc(p.id)}">Ejemplo</i>` : ''}${p.grav ? `<i role="button" tabindex="0" data-tag="grav" data-tp="${esc(p.id)}" class="${p.grav === 'inestable' ? 'r' : p.grav === 'vigilar' ? 'w' : ''}">${GRAV[p.grav]}</i>` : ''}${a.length ? `<i role="button" tabindex="0" data-tag="al" data-tp="${esc(p.id)}" class="r">${a.length} alerta${a.length > 1 ? 's' : ''}</i>` : ''}${dvaOn(p) ? `<i role="button" tabindex="0" data-tag="dva" data-tp="${esc(p.id)}">DVA</i>` : ''}${SUP.includes(p.vm.soporte) ? `<i role="button" tabindex="0" data-tag="vm" data-tp="${esc(p.id)}">${esc(p.vm.soporte)}</i>` : ''}${pend ? `<i role="button" tabindex="0" data-tag="pend" data-tp="${esc(p.id)}" class="w">${pend} pend.</i>` : ''}${cd < CK.length ? `<i role="button" tabindex="0" data-tag="ck" data-tp="${esc(p.id)}" class="w">Checklist ${cd}/${CK.length}</i>` : ''}</span></button>`;
  }).join('') || `<p class="muted">${q ? 'Sin resultados.' : 'Sin pacientes. Toca + Paciente.'}</p>`;
  $('nPt').textContent = live().length + (live().length === 1 ? ' paciente' : ' pacientes');
}
const TABS = [['res', 'Resumen'], ['evo', 'Evolución'], ['sv', 'SV'], ['hemo', 'Hemo/VM'], ['bh', 'Balance'], ['lab', 'Labs'], ['inv', 'Fármacos'], ['pend', 'Pend.']];
const curPt = () => live().find(x => x.id === cur);
function renderDetail() {
  const p = curPt(), el = $('detail');
  document.body.classList.toggle('show-detail', !!p && view === 'detail');
  if (!p) { el.innerHTML = '<div class="empty"><h2>Selecciona un paciente</h2><p>o agrega uno con <b>+ Paciente</b>.</p></div>'; return; }
  const a = alerts(p);
  el.innerHTML = `<div class="dh"><button class="back" data-act="back">‹ Pacientes</button>
  <h2>Cama ${esc(p.cama || '?')} <small>${esc(p.ini)}${p.edad ? ' · ' + esc(p.edad) + ' años' : ''}${p.peso ? ' · ' + esc(p.peso) + ' kg' : ''}${p.ingreso ? ' · UTI ' + dayN(p.ingreso) : ''}</small></h2>
  ${p.demo ? '<p class="warn">Paciente de ejemplo para que veas cómo funciona. Elimínalo desde Resumen cuando quieras.</p>' : ''}
  ${alergOn(p) || a.length ? `<div class="badges">${alergOn(p) ? `<span class="bd alg">⚠ Alergia: ${esc(p.alergias)}</span>` : ''}${a.map((x, i) => `<button class="bd" data-alrt="${i}">${esc(x)}</button>`).join('')}</div>` : ''}${!tv(p.alergias) ? '<p class="muted" style="margin:0">Alergias: sin registrar (Resumen)</p>' : ''}</div>
  <nav class="tabs scroll">${TABS.map(([k, l]) => `<button data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</nav>
  <div>${T[tab](p)}</div>`;
}
function renderAll() { renderList(); renderDetail(); }

const fin = (p, k, l, o = {}) => `<label class="${o.cls || ''}">${l}<input data-f="${k}" value="${esc(p[k])}"${o.type ? ` type="${o.type}"` : ''}${o.n ? ' inputmode="decimal"' : ''} placeholder="${esc(o.ph || '')}"></label>`;
const fta = (p, k, l, o = {}) => `<label class="full">${l}<textarea data-f="${k}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}">${esc(p[k])}</textarea></label>`;
const fsel = (val, attr, l, opts) => `<label>${l}<select ${attr}>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(val ?? '') ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
const ftp = (p, path, l, o = {}) => `<label class="full">${l}<textarea data-path="${path}" rows="${o.rows || 2}" placeholder="${esc(o.ph || '')}">${esc(getPath(p, path) ?? '')}</textarea></label>`;
const ftpIn = (p, path, l) => `<label>${l}<input data-path="${path}" value="${esc(getPath(p, path) ?? '')}"></label>`;
const oin = (p, o, k, l, x = {}) => `<label>${l}<input data-o="${o}" data-k="${k}" value="${esc(p[o][k])}"${x.n ? ' inputmode="decimal"' : ''} placeholder="${esc(x.ph || '')}"></label>`;

function labTable(p) {
  const rows = p.labs; if (!rows.length) return '<p class="muted">Sin registros. Usa Ingreso rápido o "+ Exámenes".</p>';
  const ex = LABS.concat(xVisible(p).map(x => ({ ...x, l: x.l + (x.u ? ` (${x.u})` : '') })));
  return `<div class="scroll"><table class="et lt"><thead><tr><th class="stk">Examen</th>${rows.map((r, i) => `<th><div class="lh"><input data-l="labs" data-i="${i}" data-k="fecha" type="date" class="t-date" value="${esc(r.fecha)}"><span class="lh2"><input data-l="labs" data-i="${i}" data-k="hora" type="time" class="t-time" value="${esc(r.hora || '')}"><button class="x" data-del="labs" data-i="${i}" aria-label="Eliminar examen">✕</button></span></div></th>`).join('')}</tr></thead>
  <tbody>${ex.map(x => `<tr><th class="stk">${esc(x.l)}</th>${rows.map((r, i) => `<td>${cell(p, 'labs', { k: x.k, n: 1, bad: x.bad, trend: 1 }, r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function table(p, key) {
  const C = LIST[key], rows = p[key], cols = typeof C.cols === 'function' ? C.cols(p) : C.cols;
  if (!rows.length) return '<p class="muted">Sin registros.</p>';
  return `<div class="scroll"><table class="et"><thead><tr><th></th>${cols.map(c => `<th>${c.l}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) =>
    `<tr><td><button class="x" data-del="${key}" data-i="${i}" aria-label="Eliminar fila">✕</button></td>${cols.map(c => `<td>${cell(p, key, c, r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function cell(p, key, c, r, i) {
  if (c.calc) return `<span class="calc ${c.cls ? c.cls(r, p, i) : ''}">${esc(c.calc(r, p, i))}</span>`;
  const a = `data-l="${key}" data-i="${i}" data-k="${c.k}"`;
  if (c.type === 'select') return `<select ${a}>${c.opts.map(o => `<option${o === r[c.k] ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const v = num(r[c.k]), bad = c.bad && v != null && c.bad(v);
  let tr = '';
  if (c.trend && v != null) for (let j = i + 1; j < p[key].length; j++) { const pv = num(p[key][j][c.k]); if (pv != null) { tr = `<span class="tr">${v > pv ? '↑' : v < pv ? '↓' : '='}</span>`; break; } }
  return `<input ${a} class="${c.n ? 'n' : ''}${c.type ? ' t-' + c.type : ''}${bad ? ' bad' : ''}" value="${esc(r[c.k])}"${c.type ? ` type="${c.type}"` : ''}${c.n ? ' inputmode="decimal"' : ''}>${tr}`;
}
const check = (p, key, title, ph, extra = '') => `<section class="card"><div class="sh"><h3>${title}</h3>${extra}</div>${p[key].length ? '' : '<p class="muted">Nada por ahora.</p>'}<ul class="chk">${p[key].map((x, i) =>
  `<li><input type="checkbox" data-chk="${key}" data-i="${i}"${x.done ? ' checked' : ''} aria-label="Hecho"><input class="${x.done ? 'done' : ''}" data-l="${key}" data-i="${i}" data-k="txt" value="${esc(x.txt)}"><button class="x" data-del="${key}" data-i="${i}" aria-label="Eliminar">✕</button></li>`).join('')}</ul>
  <form class="addc" data-addc="${key}"><input placeholder="${esc(ph)}" aria-label="${esc(ph)}"><button class="p">Agregar</button></form></section>`;

function spark(p) {
  const rows = p.sv.slice(0, 12).reverse();
  const S = [['PAM', r => pamOf(r), 65, null], ['FC', r => num(r.fc), 50, 120], ['Sat', r => num(r.sat), 92, null]];
  return `<div class="spark">${S.map(([l, f, lo, hi]) => {
    const v = rows.map(f).filter(x => x != null); if (!v.length) return `<div><small>${l}</small><b>—</b></div>`;
    const mn = Math.min(...v, lo ?? Infinity) - 2, mx = Math.max(...v, hi ?? -Infinity) + 2, n = v.length;
    const pts = v.map((y, i) => `${n === 1 ? 50 : i * 100 / (n - 1)},${(36 - (y - mn) / (mx - mn) * 32 - 2).toFixed(1)}`).join(' ');
    const last = v[v.length - 1], bad = (lo != null && last < lo) || (hi != null && last > hi);
    const ly = y => (36 - (y - mn) / (mx - mn) * 32 - 2).toFixed(1);
    return `<div><small>${l}</small><b class="${bad ? 'r' : ''}" style="${bad ? 'color:var(--red)' : ''}">${last}</b><svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">${lo != null ? `<line x1="0" x2="100" y1="${ly(lo)}" y2="${ly(lo)}" stroke="var(--red)" stroke-dasharray="2 2" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".6"/>` : ''}<polyline points="${pts}" fill="none" stroke="var(--pri)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></div>`;
  }).join('')}</div>`;
}

const T = {
  evo: p => {
    const w = p.ev.fecha && p.ev.fecha !== today(), fo = k => (DB.cfg.fold || {})[k] === false ? '' : ' open';
    const probs = p.ev.probs || [];
    return `<details class="card fold" data-fold="ck"${fo('ck')}><summary><h3>Checklist diario <small>FAST HUGS BID y pendientes · ${ckDone(p)}/${CK.length}${w ? ' · toca "Nuevo día" para el de hoy' : ''}</small></h3></summary><div class="ckl">${CK.map(([k, l, sub]) => { const v = ckVal(p, k), h = ckHint(p, k);
      return `<div class="ckr"><div><b>${l}</b><span>${sub}</span>${h ? `<em class="${h.w ? 'w' : ''}">${h.w ? '⚠ ' : ''}${esc(h.t)}</em>` : ''}</div><div class="ckb">${[['ok', '✓'], ['no', '✗'], ['na', 'N/A']].map(([x, t]) => `<button type="button" data-ck="${k}" data-v="${x}" class="${x}" aria-pressed="${v === x}"${w ? ' disabled' : ''}>${t}</button>`).join('')}</div></div>`; }).join('')}</div>
    <p class="muted">Los avisos ⚠ son recordatorios para que lo pienses, no reglas clínicas.</p></details>
    <details class="card fold" data-fold="ev"${fo('ev')}><summary><h3>Evolución del día <small>${p.ev.fecha ? 'del ' + dm(p.ev.fecha) : ''}</small></h3></summary>
    <div class="row" style="margin:0 0 10px"><button data-act="newday">Nuevo día</button><button class="p" data-act="evo">Generar evolución</button></div>
    ${w ? `<p class="warn">La evolución de 24 h, el examen físico y el checklist son del ${dm(p.ev.fecha)}. Si ya examinaste hoy, toca <b>Nuevo día</b>: borra esos campos y mantiene los planes.</p>` : ''}
    <div class="f">${fta(p, 'sint', 'Síntesis (una línea)', { rows: 2, ph: 'Paciente de __ años, cursando ___, día __ UTI…' })}${ftp(p, 'ev.h24', 'Evolución últimas 24 h', { rows: 3, ph: 'Subjetivo, eventos de la noche…' })}</div>
    <p class="muted">Signos vitales, balance, fármacos, dispositivos, laboratorio, cultivos y pendientes se toman solos de las otras pestañas.</p></details>
    <details class="card fold" data-fold="ef"${fo('ef')}><summary><h3>Examen físico <small>parte en blanco; "Normal" pega el texto estándar</small></h3></summary><div class="f">${EF.map(([k, l]) => `<label class="full"><span class="sysh">${l}<button type="button" class="mini" data-norm="${k}">Normal</button></span><textarea data-path="ev.ef.${k}" rows="2">${esc(p.ev.ef[k] ?? '')}</textarea></label>`).join('')}</div></details>
    <details class="card fold" data-fold="pl"${fo('pl')}><summary><h3>Planes y problemas <small>${probs.length} problema${probs.length === 1 ? '' : 's'}</small></h3></summary>
    ${probs.length ? '' : '<p class="muted">Sin problemas todavía. Agrega solo los que tiene este paciente.</p>'}
    <div class="f">${probs.map(k => `<div class="full sysb"><span class="sysh"><b>${esc(probLabel(k))}</b><span class="row" style="margin:0"><button type="button" class="mini" data-pb="${k}" data-mode="n">Normal</button><button type="button" class="mini" data-pb="${k}" data-mode="a">Alterado</button><button type="button" class="x" data-rmprob="${k}" aria-label="Quitar problema">✕</button></span></span>${k === 'hema' ? `<div class="f" style="margin:6px 0">${ftpIn(p, 'ev.tvp', 'Profilaxis TVP')}${ftpIn(p, 'ev.ue', 'Profilaxis úlcera por estrés')}</div>` : ''}${ftp(p, `ev.pl.${k}_p`, 'Evaluación', { rows: 2 })}${ftp(p, `ev.pl.${k}_plan`, 'Plan', { rows: 2 })}</div>`).join('')}</div>
    <div class="row"><button class="p" data-act="addprob">+ Agregar problema</button></div>
    <p class="muted">"Alterado" pega una plantilla con los datos del paciente y espacios ___ para completar. Los textos se editan en Ajustes → Textos normales.</p></details>
    <div class="row"><button class="p" data-act="evo">Generar evolución</button><button data-act="case">Consultar caso con Claude</button></div>`;
  },
  res: p => {
    const s = sofa(p);
    return `<section class="card"><h3>Datos del paciente</h3><div class="f">${fin(p, 'cama', 'Cama')}${fin(p, 'ini', 'Iniciales')}${fin(p, 'edad', 'Edad (años)', { n: 1 })}${fsel(p.sexo, 'data-f="sexo"', 'Sexo', [['', ''], ['M', 'Masculino'], ['F', 'Femenino']])}${fin(p, 'peso', 'Peso (kg)', { n: 1 })}${fin(p, 'talla', 'Talla (cm)', { n: 1 })}${fin(p, 'ingreso', 'Ingreso a UTI', { type: 'date' })}<label>Alergias<input data-f="alergias" value="${esc(p.alergias)}" placeholder="Sin registrar"><button type="button" class="mini" data-act="noalerg" style="margin-top:4px">Sin alergias conocidas</button></label>
    ${fta(p, 'dx', 'Diagnósticos', { ph: 'Uno por línea' })}<div class="full rx"><small>Fármacos activos <span class="muted">(se actualizan solos desde la pestaña Fármacos)</span></small>${p.atb.length || medsOn(p).length ? `<ul>${p.atb.map(r => `<li>${esc(atbTxt(r))}</li>`).join('')}${medsOn(p).map(r => `<li>${esc(medTxt(r))}</li>`).join('')}</ul>` : '<p class="muted">Ninguno registrado.</p>'}</div>${fta(p, 'tto', 'Tratamiento (resumen libre)', { rows: 4 })}</div></section>
    <section class="card"><h3>Para la entrega de turno</h3><div class="f">${fsel(p.grav, 'data-f="grav"', 'Gravedad', [['', 'Sin clasificar'], ['inestable', '🔴 Inestable'], ['vigilar', '🟡 Vigilar'], ['estable', '🟢 Estable']])}<div class="out"><small>Sugerida por reglas</small><b style="font-size:18px">${GRAV[sugGrav(p).g]}</b><span>${esc(sugGrav(p).why)}</span></div>
    ${fta(p, 'cont', 'Si pasa → hacer (contingencias para el turno)', { rows: 3, ph: 'Si PAM <65: subir NA y avisar…' })}</div><p class="muted">La gravedad la decides tú. La sugerencia solo aplica reglas fijas (DVA, PAM, soporte ventilatorio y alertas) y no reemplaza tu evaluación.</p></section>
    <section class="card"><h3>Ficha de ingreso <small>se llena una vez y se repite en cada evolución</small></h3><div class="f">${fin(p, 'prop', 'Proporcionalidad terapéutica', { ph: 'UPC' })}${fin(p, 'ingSua', 'Ingreso a SUA', { type: 'date' })}${fin(p, 'ingSala', 'Ingreso a sala', { type: 'date' })}
    ${ANT.filter(([k]) => k !== 'alergias').map(([k, l]) => ftp(p, 'ant.' + k, l, { rows: 2 })).join('')}${fta(p, 'motivo', 'Motivo de consulta', { rows: 2 })}${fta(p, 'anam', 'Anamnesis de ingreso', { rows: 4 })}${fta(p, 'labsIng', 'Laboratorios de ingreso', { rows: 3 })}</div></section>
    <section class="card"><h3>SOFA <span class="big">${s.total}</span><small>${s.n} de 6 componentes con datos</small></h3><div class="sofa">${s.parts.map(x => `<div class="${x.s >= 3 ? 'bad' : ''}"><small>${x.n}</small><b>${x.s ?? '—'}</b><span>${esc(x.t)}</span></div>`).join('')}</div>
    <p class="muted">Se calcula con el último dato de cada pestaña (SOFA clásico, Vincent 1996). Si faltan componentes, el total subestima la disfunción.</p></section>
    <div class="row"><button class="danger" data-act="delpt">Eliminar paciente (alta o traslado)</button></div>`;
  },
  sv: p => qiCard('sv') + `<section class="card"><div class="sh"><h3>Controles</h3><button class="p" data-add="sv">+ Control</button></div>${spark(p)}${table(p, 'sv')}
    <p class="muted">En rojo: PAS &lt;90 o &gt;180, PAM &lt;65, FC &lt;50 o &gt;120, FR &lt;10 o &gt;25, T° &lt;36 o ≥38, Sat &lt;92%, HGT &lt;70 o &gt;180 (meta 140–180 en paciente crítico).</p></section>`,
  hemo: p => {
    const pf = pafi(p), w = pbw(p), vt = num(p.vm.vt);
    return `<section class="card"><div class="sh"><h3>Drogas vasoactivas</h3><button class="p" data-add="dva">+ Droga</button></div>${p.peso ? '' : '<p class="warn">Ingresa el peso en Resumen para calcular µg/kg/min.</p>'}${table(p, 'dva')}
    <p class="muted">Dilución = mg de droga en mL de solución (ej: 4 mg en 250 mL). Para vasopresina anota unidades en la columna mg.</p></section>
    <section class="card"><h3>Soporte ventilatorio</h3><div class="f">${fsel(p.vm.soporte, 'data-o="vm" data-k="soporte"', 'Soporte', ['', 'Aire ambiental', 'Naricera', 'Mascarilla', 'CNAF', 'VMNI', 'VMI'])}${oin(p, 'vm', 'modo', 'Modo', { ph: 'VC, PC, PSV…' })}${oin(p, 'vm', 'fio2', 'FiO₂ (%)', { n: 1 })}${oin(p, 'vm', 'peep', 'PEEP', { n: 1 })}${oin(p, 'vm', 'vt', 'Vt (mL)', { n: 1 })}${oin(p, 'vm', 'pao2', 'PaO₂ (mmHg)', { n: 1 })}
    <div class="out"><small>PaFi</small><b class="${pf != null && pf < 300 ? 'r' : ''}">${pf ?? '—'}</b><span>${pf == null ? '' : pf < 100 ? 'grave (<100)' : pf < 200 ? 'moderado (100–200)' : pf < 300 ? 'leve (200–300)' : 'normal o casi'}</span></div>
    <div class="out"><small>Vt / peso ideal</small><b class="${w && vt && vt / w > 8 ? 'r' : ''}">${w && vt ? fmt(vt / w) + ' mL/kg' : '—'}</b><span>${w ? 'PI ' + fmt(w) + ' kg (meta 6–8)' : 'requiere talla y sexo'}</span></div></div></section>
    <section class="card"><h3>Sedación y neurológico</h3><div class="f">${fsel(p.sed.rass, 'data-o="sed" data-k="rass"', 'RASS', [['', ''], ...RASS.map(([v, t]) => [v, (v > 0 ? '+' : '') + v + ' ' + t])])}${fsel(p.sed.cam, 'data-o="sed" data-k="cam"', 'CAM-ICU', ['', 'Negativo', 'Positivo', 'No evaluable (RASS −4/−5)'])}${oin(p, 'sed', 'gcs', 'GCS', { n: 1 })}<label class="full">Sedoanalgesia<input data-o="sed" data-k="sedo" value="${esc(p.sed.sedo)}" placeholder="Fentanilo 50 µg/h, propofol…"></label></div></section>`;
  },
  bh: p => {
    const b = p.bh[0];
    return `<section class="card"><div class="sh"><h3>Balance hídrico</h3><button class="p" data-add="bh">+ Registro</button></div>
    ${b ? `<div class="f" style="margin-bottom:12px"><div class="out"><small>Último balance</small><b>${sgn(balOf(b))} mL</b><span>${dm(b.fecha)}</span></div><div class="out"><small>Acumulado</small><b>${sgn(acum(p, 0))} mL</b><span>${p.bh.length} registro(s)</span></div><div class="out"><small>Diuresis</small><b class="${diuKg(b, p) != null && diuKg(b, p) < 0.5 ? 'r' : ''}">${fmt(diuKg(b, p), 2)}</b><span>mL/kg/h ${p.peso ? '' : '(falta peso)'}</span></div></div>` : ''}
    ${table(p, 'bh')}<p class="muted">Egresos totales incluyen diuresis, drenajes, deposiciones y pérdidas insensibles si las estimas. Oliguria: &lt;0,5 mL/kg/h.</p></section>`;
  },
  lab: p => qiCard('lab') + `<section class="card"><div class="sh"><h3>Laboratorio</h3><div class="row" style="margin:0"><button data-act="newlab">+ Nuevo examen</button><button class="p" data-add="labs">+ Exámenes</button></div></div>${labTable(p)}
    <p class="muted">Lo más reciente queda a la izquierda. ↑ ↓ comparan con el examen anterior. Unidades: Crea, BUN y BT en mg/dL; lactato en mmol/L; plaquetas ×10³/µL. Los rangos en rojo son orientativos.</p></section>`,
  inv: p => { const cg = cockcroft(p), act = (p.med || []).map((r, i) => [r, i]).filter(([r]) => !r.susp), sus = (p.med || []).map((r, i) => [r, i]).filter(([r]) => r.susp);
    return `<section class="card"><div class="sh"><h3>Antibióticos</h3><button class="p" data-add="atb">+ Antibiótico</button></div>${table(p, 'atb')}
    <p class="muted">${cg ? `VFG estimada (Cockcroft-Gault): <b>${cg.v} mL/min</b>, con creatinina ${dec(cg.c.v)} del ${dm(cg.c.f)}, peso real ${dec(p.peso)} kg. En obesidad considera el peso ajustado; con creatinina inestable la estimación es poco confiable.` : 'Para estimar la VFG se necesitan edad, sexo y peso (Resumen) y una creatinina (Labs).'}</p></section>
    <section class="card"><div class="sh"><h3>Medicamentos</h3><button class="p" data-add="med">+ Medicamento</button></div>
    ${act.length ? `<div class="scroll"><table class="et"><thead><tr><th></th>${LIST.med.cols.map(c => `<th>${c.l}</th>`).join('')}</tr></thead><tbody>${act.map(([r, i]) => `<tr><td><span class="lh2"><button class="x" data-del="med" data-i="${i}" aria-label="Eliminar (error de digitación)">✕</button><button class="mini" data-msusp="${i}">Suspender</button></span></td>${LIST.med.cols.map(c => `<td>${cell(p, 'med', c, r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="muted">Sin medicamentos activos.</p>'}
    ${sus.length ? `<details class="susp"><summary>Suspendidos (${sus.length})</summary><ul class="chk">${sus.map(([r, i]) => `<li><span style="flex:1">${esc([r.nombre, r.dosis, r.frec, r.via].filter(Boolean).join(' '))} · del ${dm(r.inicio)} al ${dm(r.susp)}</span><button class="mini" data-mre="${i}">Reactivar</button><button class="x" data-del="med" data-i="${i}" aria-label="Eliminar">✕</button></li>`).join('')}</ul></details>` : ''}
    <p class="muted">"Suspender" lo guarda con la fecha. La ✕ es solo para errores de digitación.</p></section>
    <section class="card"><div class="sh"><h3>Cultivos</h3><button class="p" data-add="cult">+ Cultivo</button></div>${table(p, 'cult')}</section>
    <section class="card"><div class="sh"><h3>Invasivos</h3><button class="p" data-add="inv">+ Dispositivo</button></div>${table(p, 'inv')}</section>`; },
  pend: p => check(p, 'pend', 'Pendientes', 'Ej: TAC de tórax, niveles de vancomicina') +
    `<section class="card"><div class="sh"><h3>Interconsultas</h3><button class="p" data-add="ic">+ Interconsulta</button></div>${table(p, 'ic')}</section>` +
    check(p, 'alta', 'Pendiente para el alta de UTI', 'Ej: retiro de CVC', '<button data-act="sug">Lista sugerida</button>')
};

/* ============ eventos ============ */
$('list').addEventListener('click', e => { const tg = e.target.closest('[data-tag]'); if (tg) { const p = live().find(x => x.id === tg.dataset.tp); if (p) openTag(p, tg.dataset.tag); return; } const b = e.target.closest('[data-pt]'); if (!b) return; cur = b.dataset.pt; view = 'detail'; renderAll(); window.scrollTo(0, 0); });
$('q').addEventListener('input', renderList);
$('addPt').addEventListener('click', () => { const p = newPt(); DB.pts.push(p); cur = p.id; tab = 'res'; view = 'detail'; touch(p); renderAll(); setTimeout(() => document.querySelector('[data-f="cama"]')?.focus(), 50); });
const D = $('detail');
D.addEventListener('change', e => {
  const t = e.target, p = curPt(); if (!p) return; const d = t.dataset;
  if (d.path) { setPath(p, d.path, t.value.trim()); if (d.path.startsWith('ev.') && !p.ev.fecha) p.ev.fecha = today(); touch(p); renderList(); return; }
  if (d.f) p[d.f] = t.value.trim();
  else if (d.o) p[d.o][d.k] = t.value.trim();
  else if (d.l) { const r = p[d.l][+d.i]; if (r) { r[d.k] = t.value.trim(); if (d.l === 'cult' && d.k === 'res') r.resAt = r.res ? today() : ''; } }
  else if (d.chk) { const r = p[d.chk][+d.i]; if (r) r.done = t.checked; }
  else return;
  touch(p); renderAll();
});
D.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const p = curPt(); if (!p) return; const d = b.dataset;
  if (d.tab) { tab = d.tab; renderDetail(); return; }
  if (d.add) { const r = LIST[d.add].add(); p[d.add].unshift(r); touch(p); renderAll(); return; }
  if (d.del) { e.preventDefault(); const k = d.del, i = +d.i, go = () => { p[k].splice(i, 1); touch(p); renderAll(); };
    if (k === 'labs') { const r = p.labs[i]; confirmDlg('¿Eliminar este examen?', `Se borra la fila del ${dm(r?.fecha) || '?'}${r?.hora ? ' ' + r.hora : ''} con todos sus valores.`, go); } else go(); return; }
  if (d.act === 'back') { view = 'list'; renderAll(); return; }
  if (d.alrt != null) { const x = alertsInfo(p)[+d.alrt]; if (x) openDlg(head(x.txt) + `<p>${esc(x.det)}</p><div class="row" style="justify-content:flex-end"><button data-close>Cerrar</button><button class="p" id="goB">Ir a ${esc(TABS.find(t => t[0] === x.tab)[1])}</button></div>`), $('goB').onclick = () => { closeDlg(); tab = x.tab; renderDetail(); }; return; }
  if (d.ck) { p.ev.ck = p.ev.ck || {}; if (!p.ev.fecha) p.ev.fecha = today(); p.ev.ck[d.ck] = ckVal(p, d.ck) === d.v ? (d.ck === 'cab' && d.v === 'na' ? 'na' : '') : d.v; touch(p); renderAll(); return; }
  if (d.act === 'qi') { openQuick(p, d.kind, D.querySelector(`#qi_${d.kind}`)?.value || ''); return; }
  if (d.act === 'newlab') { openNewLab(p); return; }
  if (d.act === 'evo') { openEvo(p); return; }
  if (d.act === 'case') { openCase(p); return; }
  if (d.norm) { const ta = D.querySelector(`[data-path="ev.ef.${d.norm}"]`), put = () => { setPath(p, 'ev.ef.' + d.norm, normalTxt(d.norm, p)); if (!p.ev.fecha) p.ev.fecha = today(); touch(p); renderDetail(); };
    if (tv(ta?.value || p.ev.ef[d.norm])) confirmDlg('¿Reemplazar el texto?', 'Este sistema ya tiene texto escrito. Se reemplazará por el texto normal estándar.', put, 'Reemplazar', false); else put(); return; }
  if (d.pb) { const k = d.pb, alt = d.mode === 'a', paths = [[`ev.pl.${k}_p`, k + '_p'], [`ev.pl.${k}_plan`, k + '_plan']];
    const put = () => { paths.forEach(([path, nk]) => { const t = alt ? altPl(nk, p) : normalPl(nk, p); if (t || !alt) setPath(p, path, t); }); if (!p.ev.fecha) p.ev.fecha = today(); touch(p); renderDetail(); };
    const has = paths.some(([path]) => tv(D.querySelector(`[data-path="${path}"]`)?.value || getPath(p, path)));
    if (has) confirmDlg('¿Reemplazar el texto?', `Este problema ya tiene evaluación o plan escritos. Se reemplazarán por tu texto ${alt ? 'de plantilla "Alterado"' : 'normal'}.`, put, 'Reemplazar', false); else put(); return; }
  if (d.rmprob) { const k = d.rmprob, go = () => { p.ev.probs = (p.ev.probs || []).filter(x => x !== k); delete p.ev.pl[k + '_p']; delete p.ev.pl[k + '_plan']; touch(p); renderDetail(); };
    if (tv(p.ev.pl[k + '_p']) || tv(p.ev.pl[k + '_plan'])) confirmDlg(`¿Quitar "${probLabel(k)}"?`, 'Se borra lo escrito en este problema.', go, 'Quitar'); else go(); return; }
  if (d.act === 'addprob') { openAddProb(p); return; }
  if (d.act === 'noalerg') { p.alergias = 'No conocidas'; touch(p); renderAll(); return; }
  if (d.msusp != null) { const r = p.med[+d.msusp]; if (r) { r.susp = today(); touch(p); renderAll(); toast('Medicamento suspendido'); } return; }
  if (d.mre != null) { const r = p.med[+d.mre]; if (r) { r.susp = ''; touch(p); renderAll(); } return; }
  if (d.act === 'newday') { confirmDlg('¿Empezar la evolución de hoy?', 'Se borran la evolución de 24 h, el examen físico y el checklist. Se mantienen la síntesis, los planes y todo lo demás.', () => { p.ev.h24 = ''; p.ev.ef = {}; p.ev.ck = {}; p.ev.fecha = today(); touch(p); renderAll(); }, 'Empezar día', false); return; }
  if (d.act === 'sug') { const have = new Set(p.alta.map(x => x.txt)); ALTA_SUG.forEach(t => have.has(t) || p.alta.push({ txt: t, done: false })); touch(p); renderAll(); return; }
  if (d.act === 'delpt') confirmDlg(`¿Eliminar la cama ${p.cama || '?'}?`, 'Se borrarán todos sus datos en este dispositivo y en Drive. No se puede deshacer.', () => {
    const i = DB.pts.indexOf(p); DB.pts[i] = { id: p.id, deleted: true, upd: Date.now() }; DB.sync.dirty = true; cur = null; view = 'list'; persist(); scheduleSync(); setStatus(); renderAll(); });
});
D.addEventListener('toggle', e => { const t = e.target; if (!t.dataset || !t.dataset.fold) return; DB.cfg.fold = DB.cfg.fold || {}; DB.cfg.fold[t.dataset.fold] = t.open; persist(); }, true);
D.addEventListener('submit', e => { e.preventDefault(); const f = e.target, k = f.dataset.addc, p = curPt(); if (!k || !p) return; const v = f.querySelector('input').value.trim(); if (!v) return; p[k].push({ txt: v, done: false }); touch(p); renderAll(); document.querySelector(`[data-addc="${k}"] input`)?.focus(); });

/* ============ ingreso rápido ============ */
const qiCard = kind => `<section class="card"><h3>Ingreso rápido <small>dicta con el 🎤 del teclado, escribe o pega</small></h3>
  <textarea id="qi_${kind}" rows="2" placeholder="${kind === 'sv' ? 'Ej: PA 110/70, FC 92, FR 18, sat 94 con 2 litros, T 37,8, HGT 145, controles de las 8' : 'Ej: potasio 3,4, sodio 138, creatinina 1,2, PCR 85, plaquetas 180 mil, gases de las 6'}" autocapitalize="off" spellcheck="false"></textarea>
  <div class="row"><button class="p" data-act="qi" data-kind="${kind}">Revisar</button></div></section>`;
const deacc = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const SVQ = [['pas', 'PAS', 40, 300], ['pad', 'PAD', 20, 200], ['fc', 'FC', 20, 250], ['fr', 'FR', 4, 70], ['sat', 'Sat %', 40, 100], ['o2', 'O2'], ['temp', 'T°', 30, 43], ['hgt', 'HGT', 10, 1000]];
const LABQ = { hb: [['hemoglobina', 'hgb', 'hb'], 2, 25], gb: [['globulos blancos', 'leucocitos', 'leucos', 'blancos', 'wbc', 'gb'], 0, 300, 1], plq: [['plaquetas', 'plaq', 'plq'], 1, 2000, 1], crea: [['creatinina', 'crea'], 0.1, 25], bun: [['nitrogeno ureico', 'bun'], 1, 300],
  na: [['sodio', 'na'], 100, 190], k: [['potasio', 'k'], 1, 10], cl: [['cloro', 'cl'], 60, 150], pcr: [['proteina c reactiva', 'pcr'], 0, 700], pct: [['procalcitonina', 'pct'], 0, 500], lact: [['acido lactico', 'lactato'], 0, 30],
  bili: [['bilirrubina total', 'bilirrubina', 'bt'], 0, 50], ph: [['ph'], 6.5, 8], pco2: [['paco2', 'pco2', 'pco 2'], 5, 200], pao2: [['pao2', 'po2', 'pao 2'], 20, 700], hco3: [['bicarbonato', 'hco3'], 2, 60], inr: [['inr'], 0.5, 15] };
function qiNorm(t) { return ' ' + deacc(t).replace(/(\d)\s*(?:coma|punto)\s*(\d)/g, '$1,$2').replace(/[\n\t;]/g, ' ').replace(/\s+/g, ' ') + ' '; }
function qiTime(t) {
  const m = t.match(/(?:de las|a las|controles? de las|gases de las|examenes de las|hora)\s*(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?/); if (!m) return null;
  const h = +m[1], mi = +(m[2] || 0); if (h > 23 || mi > 59) return null;
  const d = new Date(); d.setHours(h, mi, 0, 0); if (d - new Date() > 10 * 60000) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(h)}:${p2(mi)}`;
}
const NUM = '(-?\\d+(?:[.,]\\d+)?)';
function qiParse(kind, raw) {
  let t = qiNorm(raw); const out = [], used = [];
  const take = (re, fn) => { t = t.replace(re, (...m) => { const r = fn(m); if (r !== false) { used.push(m[0]); return ' '; } return m[0]; }); };
  const when = qiTime(t); if (when) take(/(?:de las|a las|controles? de las|gases de las|examenes de las|hora)\s*\d{1,2}(?:\s*[:.h]\s*\d{2})?/, () => true);
  if (kind === 'sv') {
    const val = {};
    take(new RegExp(`(?:^|[^a-z])(?:pa|presion(?: arterial)?)\\s*(?:de\\s*)?(\\d{2,3})\\s*(?:/|sobre|con)\\s*(\\d{2,3})`), m => { val.pas = m[1]; val.pad = m[2]; });
    take(new RegExp(`(?:^|[^a-z])(?:fr|frecuencia respiratoria|respiratoria)\\s*(?:de\\s*)?(\\d{1,2})`), m => { val.fr = m[1]; });
    take(new RegExp(`(?:^|[^a-z])(?:fc|frecuencia cardiaca|frecuencia|pulso)\\s*(?:de\\s*)?(\\d{2,3})`), m => { val.fc = m[1]; });
    take(new RegExp(`(?:^|[^a-z])(?:sat(?:uracion|urando)?|spo2|so2)\\s*(?:de\\s*)?(\\d{2,3})\\s*%?(?:\\s*(?:con|a)\\s*(\\d+(?:[.,]\\d+)?)\\s*(?:l\\b|lt|lts|litros?|lpm)|\\s*(?:con\\s*)?(?:fio2\\s*(?:de\\s*)?(\\d{2,3})\\s*%?)|\\s*(ambiental|aa\\b|aire ambiente))?`), m => { val.sat = m[1]; val.o2 = m[2] ? m[2].replace('.', ',') + ' L' : m[3] ? 'FiO2 ' + m[3] + '%' : m[4] ? 'ambiental' : ''; });
    take(new RegExp(`(?:^|[^a-z])(?:temperatura|temp|t)\\s*°?\\s*(?:de\\s*)?(\\d{2}(?:[.,]\\d)?)`), m => { val.temp = m[1].replace('.', ','); });
    take(new RegExp(`(?:^|[^a-z])(?:hgt|hemoglucotest|glicemia capilar|glicemia|glucosa)\\s*(?:de\\s*)?(\\d{2,3})`), m => { val.hgt = m[1]; });
    SVQ.forEach(([k, l, lo, hi]) => { if (val[k] != null && val[k] !== '') out.push({ k, l, v: String(val[k]), lo, hi }); });
  } else {
    const defs = Object.entries(LABQ).map(([k, [al, lo, hi, thou]]) => ({ k, al, lo, hi, thou, l: LABS.find(x => x.k === k).l }))
      .concat(xLabs().map(x => ({ k: x.k, al: [deacc(x.l)], l: x.l + (x.u ? ` (${x.u})` : '') })));
    const alias = defs.flatMap(d => d.al.map(a => [a, d])).sort((a, b) => b[0].length - a[0].length);
    const seen = new Set();
    alias.forEach(([a, d]) => take(new RegExp(`(^|[^a-z0-9])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*')}\\s*(?:de|:|=|es|en)?\\s*${NUM}(\\s*mil\\b)?`), m => {
      if (seen.has(d.k)) return false;
      let v = num(m[2]); if (v == null) return false;
      if (m[3]) v = v * 1000; if (d.thou && v >= 1000) v = v / 1000;
      seen.add(d.k); out.push({ k: d.k, l: d.l, v: String(Math.round(v * 1000) / 1000).replace('.', ','), lo: d.lo, hi: d.hi });
    }));
  }
  const rest = t.replace(/\s+/g, ' ').trim();
  return { out, when, rest: /\d/.test(rest) ? rest : '' };
}
function openQuick(p, kind, raw) {
  if (!tv(raw)) { toast('Primero dicta, escribe o pega los valores'); return; }
  const r = qiParse(kind, raw);
  const draw = () => {
    const bad = x => { if (x.lo == null) return false; const v = num(x.v); return v == null || v < x.lo || v > x.hi; };
    const lim = kind === 'sv' ? x => LIST.sv.cols.find(c => c.k === x.k)?.bad : x => allLabs().find(c => c.k === x.k)?.bad;
    const anyBad = r.out.some(bad);
    openDlg(head(kind === 'sv' ? 'Revisar signos vitales' : 'Revisar laboratorio') + (r.out.length ? `<p class="muted">Esto entendí. Corrige lo que esté mal; nada se guarda hasta que toques Guardar.</p>
      <div class="f" style="margin-bottom:10px">${kind === 'sv' ? `<label>Fecha y hora<input type="datetime-local" id="qWhen" value="${r.when || nowLocal()}"></label>` : `<label>Fecha<input type="date" id="qD" value="${(r.when || nowLocal()).slice(0, 10)}"></label><label>Hora<input type="time" id="qH" value="${(r.when || nowLocal()).slice(11, 16)}"></label>`}</div>
      <table class="et qtab"><tbody>${r.out.map((x, i) => { const b = bad(x), lb = lim(x), v = num(x.v), oor = !b && lb && v != null && lb(v);
        return `<tr><td><b>${esc(x.l)}</b></td><td><input data-qi="${i}" class="${x.k === 'o2' ? '' : 'n'}${b ? ' bad' : ''}" value="${esc(x.v)}"${x.k === 'o2' ? '' : ' inputmode="decimal"'}></td><td class="qst">${b ? '<span class="qb">⚠ valor imposible</span>' : oor ? '<span class="qw">fuera de rango</span>' : '✓'}</td><td><button class="x" data-qx="${i}" aria-label="Quitar">✕</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="warn">No reconocí ningún valor. Revisa que cada valor vaya después de su nombre (por ejemplo "potasio 3,4").</p>') +
      (r.rest ? `<p class="muted">Sin reconocer: <i>${esc(r.rest)}</i></p>` : '') +
      `<div class="row" style="justify-content:space-between"><button id="qAgain">Dictar otra vez</button><span class="row" style="margin:0"><button data-close>Cancelar</button><button class="p" id="qSave"${!r.out.length || anyBad ? ' disabled' : ''}>Guardar</button></span></div>`);
    dlg.onchange = e => { const i = e.target.dataset.qi; if (i == null) return; r.out[+i].v = e.target.value.trim(); draw(); };
    dlg.querySelectorAll('[data-qx]').forEach(b => b.onclick = () => { r.out.splice(+b.dataset.qx, 1); draw(); });
    $('qAgain').onclick = () => { closeDlg(); const ta = $('qi_' + kind); if (ta) { ta.value = ''; ta.focus(); } };
    $('qSave').onclick = () => {
      const keep = r.out.filter(x => tv(x.v));
      if (kind === 'sv') { const row = { t: $('qWhen').value || nowLocal() }; keep.forEach(x => row[x.k] = x.v); p.sv.unshift(row); }
      else { const fecha = $('qD').value || today(), hora = $('qH').value || ''; let row = p.labs.find(x => x.fecha === fecha && (x.hora || '') === hora);
        if (!row) { row = { fecha, hora }; p.labs.unshift(row); } keep.forEach(x => row[x.k] = x.v); }
      touch(p); closeDlg(); renderAll(); toast('Guardado'); };
  };
  draw();
}

/* ============ nuevo examen ============ */
function openNewLab(p) {
  const xs = DB.cfg.xlabs || [];
  openDlg(head('Nuevo examen') + `<p class="muted">Queda disponible para todos tus pacientes y se sincroniza con Drive. Su columna aparece cuando algún paciente tiene un valor.</p>
  <div class="f"><label>Nombre<input id="nlN" placeholder="Ej: Calcio"></label><label>Unidad<input id="nlU" placeholder="Ej: mg/dL"></label><label>Rango normal desde<input id="nlLo" inputmode="decimal" placeholder="Opcional"></label><label>hasta<input id="nlHi" inputmode="decimal" placeholder="Opcional"></label></div>
  <div class="row" style="justify-content:flex-end"><button class="p" id="nlS">Agregar examen</button></div>
  ${xs.length ? `<section class="card" style="margin-top:14px"><h3>Tus exámenes agregados</h3><ul class="chk">${xs.map((x, i) => `<li><span style="flex:1">${esc(x.l)}${x.u ? ' (' + esc(x.u) + ')' : ''}${x.lo || x.hi ? ` · rango ${esc(x.lo || '…')}–${esc(x.hi || '…')}` : ''}</span><button class="x" data-nlx="${i}" aria-label="Eliminar examen">✕</button></li>`).join('')}</ul></section>` : ''}`);
  const save = () => { DB.cfg.xlabsUpd = Date.now(); DB.sync.dirty = true; persist(); scheduleSync(); setStatus(); };
  $('nlS').onclick = () => {
    const l = $('nlN').value.trim(); if (!l) { toast('Escribe el nombre del examen'); return; }
    if (allLabs().some(x => deacc(x.l.replace(' ×10³', '')) === deacc(l)) || Object.values(LABQ).some(q => q[0].includes(deacc(l)))) { toast('Ese examen ya existe'); return; }
    const x = { k: 'x' + uid(), l, u: $('nlU').value.trim(), lo: $('nlLo').value.trim().replace(',', '.'), hi: $('nlHi').value.trim().replace(',', '.') };
    DB.cfg.xlabs = [...xs, x]; p.xshow = [...(p.xshow || []), x.k]; save(); touch(p); closeDlg(); renderAll(); toast(`${l} agregado`);
  };
  dlg.querySelectorAll('[data-nlx]').forEach(b => b.onclick = () => { const x = xs[+b.dataset.nlx];
    confirmDlg(`¿Eliminar "${x.l}"?`, 'Deja de aparecer como columna y en las evoluciones. Los valores ya anotados no se borran: si lo vuelves a crear con otro nombre, no se recuperan.', () => { DB.cfg.xlabs = xs.filter(y => y !== x); save(); renderAll(); toast('Examen eliminado'); }); });
}

/* ============ agregar problema ============ */
function openAddProb(p) {
  const have = new Set(p.ev.probs || []), opts = PT.concat(cprobs().map(x => [x.k, x.l])).filter(([k]) => !have.has(k));
  openDlg(head('Agregar problema') + `${opts.length ? `<div class="pgrid">${opts.map(([k, l]) => `<button data-ap="${k}">${esc(l)}</button>`).join('')}</div>` : '<p class="muted">Ya agregaste todos los problemas disponibles.</p>'}
  <section class="card" style="margin-top:14px"><h3>Problema con nombre propio</h3><div class="addc"><input id="apN" placeholder="Ej: Oncológico, Pie diabético"><button class="p" id="apC">Crear y agregar</button></div>
  <p class="muted">Queda disponible para todos tus pacientes. Sus textos Normal y Alterado los escribes en Ajustes → Textos normales.</p></section>`);
  const add = k => { p.ev.probs = [...(p.ev.probs || []), k]; touch(p); closeDlg(); renderDetail(); };
  dlg.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => add(b.dataset.ap));
  $('apC').onclick = () => { const l = $('apN').value.trim(); if (!l) { toast('Escribe el nombre del problema'); return; }
    const ex = PT.concat(cprobs().map(x => [x.k, x.l])).find(([, n]) => deacc(n) === deacc(l)); if (ex) { if (!have.has(ex[0])) add(ex[0]); else toast('Ese problema ya está agregado'); return; }
    const k = 'c' + uid().replace(/[^a-z0-9]/gi, '').slice(0, 10); DB.cfg.nrm = DB.cfg.nrm || {}; DB.cfg.nrm.cprobs = [...cprobs(), { k, l }]; DB.cfg.nrmUpd = Date.now(); DB.sync.dirty = true; persist(); scheduleSync(); add(k); };
}

/* ============ etiquetas de la lista ============ */
function openTag(p, tag) {
  const go = (t, label) => `<button class="p" id="tgGo" data-go="${t}">${label}</button>`;
  let body = '', btn = '';
  if (tag === 'alg') { body = `<p><b>Alergias:</b> ${esc(p.alergias)}</p>`; btn = go('res', 'Ir a Resumen'); }
  if (tag === 'demo') { body = '<p>Paciente de demostración para que veas cómo funciona la app. No se sube a Drive.</p>'; btn = '<button class="danger" id="tgDel">Eliminar paciente de ejemplo</button>'; }
  if (tag === 'grav') { const g = sugGrav(p); body = `<p>Tu clasificación: <b>${GRAV[p.grav || '']}</b>.</p><p>Las reglas sugieren: <b>${GRAV[g.g]}</b> (${esc(g.why)}).</p><p class="muted">La gravedad la decides tú; las reglas solo miran DVA, PAM, soporte ventilatorio y alertas.</p>`; btn = go('res', 'Ir a Resumen'); }
  if (tag === 'al') { body = `<ul class="tgl">${alertsInfo(p).map(x => `<li><b>${esc(x.txt)}</b><span>${esc(x.det)}</span></li>`).join('')}</ul>`; btn = go(alertsInfo(p)[0]?.tab || 'sv', 'Ir a ' + TABS.find(t => t[0] === (alertsInfo(p)[0]?.tab || 'sv'))[1]); }
  if (tag === 'dva') { body = `<ul class="tgl">${p.dva.filter(r => num(r.vel) > 0).map(r => `<li><b>${esc(r.droga)}</b><span>${esc(dvaTxt(r, p))} · ${esc(dec(r.vel))} mL/h · dilución ${esc(r.mg)} en ${esc(r.ml)} mL</span></li>`).join('')}</ul>`; btn = go('hemo', 'Ir a Hemodinamia'); }
  if (tag === 'vm') { const pf = pafi(p); body = `<p><b>${esc(p.vm.soporte)}</b> ${esc([p.vm.modo, p.vm.fio2 && 'FiO2 ' + p.vm.fio2 + '%', p.vm.peep && 'PEEP ' + p.vm.peep, p.vm.vt && 'Vt ' + p.vm.vt + ' mL', pf != null && 'PaFi ' + pf].filter(Boolean).join(' · '))}</p>`; btn = go('hemo', 'Ir a Hemodinamia'); }
  if (tag === 'pend') { body = `<p class="muted">Márcalos como hechos aquí mismo.</p><ul class="chk">${p.pend.map((x, i) => `<li><input type="checkbox" data-pchk="${i}"${x.done ? ' checked' : ''} aria-label="Hecho"><span class="${x.done ? 'done' : ''}" style="flex:1">${esc(x.txt)}</span></li>`).join('')}</ul>`; btn = go('pend', 'Ir a Pendientes'); }
  if (tag === 'ck') { const miss = CK.filter(([k]) => !['ok', 'na'].includes(ckVal(p, k))); body = `<p>${ckDone(p)} de ${CK.length} revisados hoy.${p.ev.fecha !== today() ? ' El checklist de hoy aún no empieza (toca "Nuevo día" en Evolución).' : ''}</p><ul class="tgl">${miss.map(([k, l]) => { const h = ckHint(p, k); return `<li><b>${ckVal(p, k) === 'no' ? '✗ ' : ''}${l}</b>${h ? `<span>${h.w ? '⚠ ' : ''}${esc(h.t)}</span>` : ''}</li>`; }).join('')}</ul>`; btn = go('evo', 'Ir a Evolución'); }
  openDlg(head(`Cama ${esc(p.cama || '?')}`) + body + `<div class="row" style="justify-content:flex-end"><button data-close>Cerrar</button>${btn}</div>`);
  $('tgGo') && ($('tgGo').onclick = () => { const g = $('tgGo').dataset.go; closeDlg(); cur = p.id; tab = g; view = 'detail'; renderAll(); window.scrollTo(0, 0); });
  $('tgDel') && ($('tgDel').onclick = () => { const i = DB.pts.indexOf(p); DB.pts.splice(i, 1); if (cur === p.id) cur = null; persist(); closeDlg(); renderAll(); });
  dlg.onchange = e => { const i = e.target.dataset.pchk; if (i == null) return; p.pend[+i].done = e.target.checked; touch(p); renderAll(); openTag(p, 'pend'); };
}

/* ============ diálogos ============ */
const ov = $('ov'), dlg = $('dlg');
function openDlg(html) { dlg.innerHTML = html; ov.hidden = false; }
function closeDlg() { ov.hidden = true; dlg.innerHTML = ''; }
ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) closeDlg(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.hidden) closeDlg(); });
const head = t => `<h2>${t}<button data-close aria-label="Cerrar">Cerrar</button></h2>`;
function confirmDlg(t, msg, ok, label = 'Eliminar', danger = true) {
  openDlg(`<h2>${esc(t)}</h2><p>${esc(msg)}</p><div class="row" style="justify-content:flex-end"><button data-close>Cancelar</button><button class="p" id="okB"${danger ? ' style="background:var(--red);border-color:var(--red)"' : ''}>${esc(label)}</button></div>`);
  $('okB').addEventListener('click', () => { closeDlg(); ok(); });
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch (e) { toast('Selecciona el texto y cópialo manualmente'); } }

/* Entrega de turno (I-PASS) */
const GRAV = { inestable: '🔴 Inestable', vigilar: '🟡 Vigilar', estable: '🟢 Estable', '': 'Sin clasificar' };
const GORD = { inestable: 0, vigilar: 1, '': 2, estable: 3 };
function sugGrav(p) {
  const a = alerts(p), m = pamOf(lastSV(p));
  if (dvaOn(p)) return { g: 'inestable', why: 'Con DVA' };
  if (m != null && m < 65) return { g: 'inestable', why: 'PAM <65' };
  if (a.length >= 3) return { g: 'inestable', why: a.length + ' alertas activas' };
  if (SUP.includes(p.vm.soporte)) return { g: 'vigilar', why: 'En ' + p.vm.soporte };
  if (a.length) return { g: 'vigilar', why: a.length + ' alerta' + (a.length > 1 ? 's' : '') };
  return { g: 'estable', why: 'Sin DVA, soporte ni alertas' };
}
function handoffOne(p) {
  const L = [], sg = sugGrav(p), s = lastSV(p), a = alerts(p), lines = x => tv(x).split('\n').map(y => y.trim()).filter(Boolean);
  L.push(`CAMA ${p.cama || '?'}${p.ini ? ' – ' + p.ini : ''}${p.edad ? ', ' + p.edad + ' a' : ''} · UTI ${dayN(p.ingreso)} · ${GRAV[p.grav || '']}${p.grav !== sg.g ? ` (reglas: ${GRAV[sg.g].slice(3).toLowerCase()})` : ''}`);
  L.push(tv(p.sint) || (lines(p.dx).join('; ') || 'Sin diagnóstico registrado'));
  if (tv(p.ev.h24)) L.push(`24 h${p.ev.fecha && p.ev.fecha !== today() ? ` (del ${dm(p.ev.fecha)})` : ''}: ${lines(p.ev.h24).join(' ')}`);
  const now = [];
  if (s) { const m = pamOf(s); now.push([m != null && `PAM ${m}`, s.fc && 'FC ' + s.fc, s.sat && 'Sat ' + s.sat + '%', s.temp && 'T° ' + dec(s.temp)].filter(Boolean).join(' · ')); }
  const dv = p.dva.filter(r => num(r.vel) > 0); if (dv.length) now.push(dv.map(r => `${r.droga === 'Noradrenalina' ? 'NA' : r.droga} ${dvaTxt(r, p)}`).join(', '));
  if (p.vm.soporte && p.vm.soporte !== 'Aire ambiental') now.push([p.vm.soporte, p.vm.fio2 && 'FiO2 ' + p.vm.fio2 + '%', p.vm.peep && 'PEEP ' + p.vm.peep].filter(Boolean).join(' '));
  if (now.length) L.push('Ahora: ' + now.join(' · '));
  if (a.length) L.push('⚠ ' + a.join(', '));
  const pe = p.pend.filter(x => !x.done).map(x => '☐ ' + x.txt).concat(p.ic.filter(x => x.estado !== 'Respondida').map(x => `☐ IC ${x.esp || '?'} (${x.estado.toLowerCase()})`)).concat(p.cult.filter(r => !tv(r.res)).map(r => `☐ ${r.tipo} (${dm(r.fecha)}) pendiente`));
  if (pe.length) L.push('Pendientes:\n' + pe.map(x => '  ' + x).join('\n'));
  const cn = ckNo(p); if (cn.length) L.push('Checklist pendiente: ' + cn.join(', '));
  if (tv(p.cont)) L.push('Si pasa → hacer:\n' + lines(p.cont).map(x => '  ' + x).join('\n'));
  return L.join('\n');
}
function handoff(id) {
  const real = live().filter(p => !p.demo), base = real.length ? real : live();
  const ps = (id ? base.filter(p => p.id === id) : base).sort((a, b) => (GORD[a.grav || ''] - GORD[b.grav || '']) || byCama(a, b));
  if (!ps.length) return 'Sin pacientes.';
  const n = g => base.filter(p => (p.grav || '') === g).length, d = new Date();
  const head = id ? '' : `ENTREGA DE TURNO ${dm(today())} ${p2(d.getHours())}:${p2(d.getMinutes())} · ${base.length} paciente${base.length === 1 ? "" : "s"} (${n('inestable')} inestables, ${n('vigilar')} vigilar)\n\n`;
  return head + ps.map(handoffOne).join('\n\n———\n\n');
}
$('handBtn').addEventListener('click', () => {
  const ps = live().filter(p => !p.demo).length ? live().filter(p => !p.demo) : live();
  const unc = ps.filter(p => !p.grav).length;
  openDlg(head('Entrega de turno') + `${unc ? `<p class="warn">${unc} paciente${unc > 1 ? 's' : ''} sin gravedad asignada. Asígnala en Resumen → Para la entrega de turno.</p>` : ''}
  <div class="f" style="margin-bottom:10px"><label>Mostrar<select id="hoS"><option value="">Todos (ordenados por gravedad)</option>${ps.sort(byCama).map(p => `<option value="${esc(p.id)}">Cama ${esc(p.cama || '?')}</option>`).join('')}</select></label></div>
  <textarea class="out-t" id="hoT" aria-label="Entrega de turno"></textarea><div class="row" style="justify-content:flex-end"><button class="p" id="hoC">Copiar</button></div>`);
  const fill = () => $('hoT').value = handoff($('hoS').value); fill();
  $('hoS').addEventListener('change', fill); $('hoC').addEventListener('click', () => copyText($('hoT').value));
});

/* Caso des-identificado para consultar */
const scrub = t => tv(t).replace(/\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/g, '[RUT]').replace(/\b\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?\b/g, '[fecha]').replace(/\b\d{1,3}\s*años\b/gi, '[edad]').replace(/\bcama\s*\S+/gi, '[cama]');
function caseText(p) {
  const L = [], sec = (t, b) => { const x = [].concat(b).filter(Boolean); if (x.length) L.push('', t, ...x); }, lines = x => scrub(x).split('\n').map(y => y.trim()).filter(Boolean);
  const e = num(p.edad), ago = f => { const n = dayNum(f); return n == null ? '' : n === 1 ? 'hoy' : `hace ${n - 1} d`; };
  L.push('Soy médico residente de turno en una UTI médico-quirúrgica en Chile. Te comparto un caso des-identificado. Ayúdame a:',
    '1. Priorizar los problemas activos.', '2. Identificar lo que podría no estar considerando (diagnósticos, complicaciones, profilaxis, interacciones, ajustes de dosis por función renal).',
    '3. Sugerir preguntas o puntos a discutir en el pase de visita.', 'Explica el razonamiento fisiopatológico. Las decisiones las toma el equipo tratante.', '', 'CASO');
  L.push(`Paciente ${p.sexo === 'F' ? 'mujer' : p.sexo === 'M' ? 'hombre' : ''} de ${e != null ? Math.floor(e / 10) * 10 + '–' + (Math.floor(e / 10) * 10 + 9) + ' años' : 'edad no registrada'}${p.peso ? ', ' + dec(p.peso) + ' kg' : ''}${p.talla ? ', ' + p.talla + ' cm' : ''}. Día ${dayNum(p.ingSua || p.ingreso) ?? '?'} de hospitalización, día ${dayNum(p.ingreso) ?? '?'} de UTI.`);
  sec('Antecedentes:', ANT.map(([k, l]) => { const v = scrub(k === 'alergias' ? p.alergias : p.ant[k]); return v ? `${l}: ${v}` : null; }));
  if (tv(p.motivo)) sec('Motivo de consulta:', lines(p.motivo));
  if (tv(p.anam)) sec('Anamnesis de ingreso:', lines(p.anam));
  sec('Diagnósticos:', lines(p.dx).map((x, i) => `${i + 1}. ${x}`));
  if (tv(p.sint)) sec('Síntesis:', lines(p.sint));
  if (tv(p.ev.h24)) sec('Últimas 24 h:', lines(p.ev.h24));
  const T = [];
  p.atb.forEach(r => T.push('ATB: ' + scrub(atbTxt(r).replace(/día \d+ \(/, '('))));
  medsOn(p).forEach(r => T.push('Medicamento: ' + scrub(medTxt(r))));
  p.dva.filter(r => num(r.vel) > 0).forEach(r => T.push(`DVA: ${r.droga} ${dvaTxt(r, p)}`));
  if (p.vm.soporte) T.push('Soporte ventilatorio: ' + [p.vm.soporte, p.vm.modo, p.vm.fio2 && 'FiO2 ' + p.vm.fio2 + '%', p.vm.peep && 'PEEP ' + p.vm.peep, p.vm.vt && 'Vt ' + p.vm.vt + ' mL', pafi(p) != null && 'PaFi ' + pafi(p)].filter(Boolean).join(', '));
  const se = [scrub(p.sed.sedo), p.sed.rass !== '' && 'RASS ' + p.sed.rass, p.sed.cam && 'CAM-ICU ' + p.sed.cam.toLowerCase(), p.sed.gcs && 'GCS ' + p.sed.gcs].filter(Boolean); if (se.length) T.push('Sedoanalgesia/neuro: ' + se.join(', '));
  lines(p.tto).forEach(x => T.push(x));
  if (tv(p.ev.tvp) || tv(p.ev.ue)) T.push(`Profilaxis: TVP ${scrub(p.ev.tvp) || '—'}; úlcera por estrés ${scrub(p.ev.ue) || '—'}`);
  sec('Tratamiento actual:', T);
  const s = lastSV(p), E = [];
  if (s) E.push('Últimos SV: ' + [s.pas && `PA ${s.pas}/${s.pad || '?'} (PAM ${pamOf(s) ?? '?'})`, s.fc && 'FC ' + s.fc, s.fr && 'FR ' + s.fr, s.sat && 'Sat ' + s.sat + '%', s.temp && 'T° ' + dec(s.temp), s.hgt && 'HGT ' + s.hgt].filter(Boolean).join(', '));
  if (p.sv.length > 1) E.push('Tendencia PAM (antiguo → reciente): ' + p.sv.slice(0, 6).reverse().map(r => pamOf(r) ?? '?').join(' → '));
  const b = p.bh[0]; if (b) { const d = diuKg(b, p); E.push(`Balance último: ${sgn(balOf(b))} mL, acumulado ${sgn(acum(p, 0))} mL${b.diu ? `, diuresis ${b.diu} mL${d != null ? ` (${fmt(d, 2)} mL/kg/h)` : ''}` : ''}`); }
  EF.forEach(([k, l]) => { const t = scrub(p.ev.ef[k]); if (t) E.push(`${l}: ${t}`); });
  sec('Examen y monitorización:', E);
  sec('Dispositivos:', p.inv.map(r => `${r.tipo}${r.sitio ? ' ' + scrub(r.sitio) : ''}, día ${dayNum(r.fecha) ?? '?'}`));
  if (p.labs.length) sec('Laboratorio (más reciente ← anterior):', allLabs().map(x => { const v = p.labs.map(r => r[x.k]).filter(y => num(y) != null).slice(0, 3); return v.length ? `${x.l.replace(' ×10³', ' (×10³)')}${x.u ? ' (' + x.u + ')' : ''}: ${v.map(dec).join(' ← ')}` : null; }));
  sec('Cultivos:', p.cult.map(r => `${r.tipo} (tomado ${ago(r.fecha)}): ${scrub(r.res) || 'pendiente'}${tv(r.cond) ? '. Conducta: ' + scrub(r.cond) : ''}`));
  const P = [];
  (p.ev.probs || []).forEach(k => { const l = probLabel(k), a = scrub(p.ev.pl[k + '_p']), pl = scrub(p.ev.pl[k + '_plan']); if (a || pl) P.push(`${l}: ${a || '—'}${pl ? ' | Plan: ' + pl : ''}`); });
  sec('Evaluación y plan actuales:', P);
  sec('Pendientes:', p.pend.filter(x => !x.done).map(x => '- ' + scrub(x.txt)));
  return L.join('\n');
}
function openCase(p) {
  openDlg(head('Consultar caso') + `<p class="warn">Sin cama, iniciales ni fechas, y con la edad en década. Las fechas, RUT y edades escritas en texto libre se reemplazan automáticamente, pero <b>revisa el texto antes de copiarlo</b>: nombres, apellidos o detalles muy particulares no se detectan.</p>
  <textarea class="out-t" id="csT" aria-label="Caso des-identificado"></textarea><div class="row" style="justify-content:flex-end"><button class="p" id="csC">Copiar caso</button></div>`);
  $('csT').value = caseText(p); $('csC').addEventListener('click', () => copyText($('csT').value));
}

/* Calculadoras */
const sel = (name, l, opts) => `<label>${l}<select name="${name}">${opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>`;
const inp = (name, l, v = '') => `<label>${l}<input name="${name}" inputmode="decimal" value="${esc(v)}"></label>`;
const CAP = [
  [1, 'Actual o en el último mes', [['Cirugía menor (<45 min) planificada'], ['Cirugía mayor (>45 min) en el último mes'], ['Várices visibles'], ['Antecedente de enfermedad inflamatoria intestinal'], ['Edema de extremidades inferiores (actual)'], ['IMC >25', 'bmi25'], ['Infarto agudo al miocardio'], ['Insuficiencia cardíaca'], ['Infección grave (ej. neumonía, sepsis)'], ['Enfermedad pulmonar (EPOC, enfisema)'], ['Reposo en cama o movilidad restringida <72 h'], ['IMC >40 (suma 1 punto más)', 'bmi40'], ['Tabaquismo en el último mes'], ['Diabetes insulinorrequirente'], ['Quimioterapia'], ['Transfusión(es)'], ['Cirugía de más de 2 horas'],
    ['Mujer: anticonceptivos orales o terapia hormonal'], ['Mujer: embarazo o posparto (<1 mes)'], ['Mujer: mortinato inexplicado, ≥3 abortos espontáneos, o parto prematuro con preeclampsia o RCIU']]],
  [2, '', [['Cirugía mayor (>45 min) planificada'], ['Neoplasia actual o previa (excepto cáncer de piel no melanoma)'], ['Yeso o inmovilización no removible en el último mes'], ['Catéter venoso central en el último mes', 'cvc'], ['Reposo en cama ≥72 h']]],
  [3, '', [['Antecedente de TVP, TEP o trombosis venosa superficial'], ['Antecedente familiar de trombosis'], ['Trombofilia personal o familiar (factor V Leiden, protrombina 20210A, anticoagulante lúpico, anticardiolipinas, homocisteína elevada, TIH u otra)']]],
  [5, 'Actual o en el último mes', [['Artroplastía electiva de cadera o rodilla'], ['Fractura de cadera, pelvis o pierna'], ['Trauma grave'], ['Lesión medular con parálisis'], ['ACV']]]];
const CALC = {
  gcs: { t: 'Glasgow', h: () => `<div class="f">${sel('o', 'Apertura ocular', [[4, '4 Espontánea'], [3, '3 A la voz'], [2, '2 Al dolor'], [1, '1 Ninguna']])}${sel('v', 'Respuesta verbal', [[5, '5 Orientado'], [4, '4 Confuso'], [3, '3 Palabras inapropiadas'], [2, '2 Sonidos incomprensibles'], [1, '1 Ninguna'], ['T', 'T Intubado (no evaluable)']])}${sel('m', 'Respuesta motora', [[6, '6 Obedece órdenes'], [5, '5 Localiza el dolor'], [4, '4 Retira al dolor'], [3, '3 Flexión anormal (decorticación)'], [2, '2 Extensión (descerebración)'], [1, '1 Ninguna']])}</div>`,
    c: v => { const o = +v.o, m = +v.m; if (v.v === 'T') return [`${o + m}T`, `Ocular ${o} + motor ${m}, verbal no evaluable por intubación.`]; const t = o + +v.v + m; return [t, t <= 8 ? 'Grave (≤8): considerar protección de vía aérea.' : t <= 12 ? 'Moderado (9–12).' : 'Leve (13–15).']; } },
  rass: { t: 'RASS', h: () => `<table class="rass">${RASS.map(([v, t, d]) => `<tr><td>${v > 0 ? '+' : ''}${v}</td><td><b>${t}</b>${d ? '<br><span class="muted">' + d + '</span>' : ''}</td></tr>`).join('')}</table><p class="muted">Paso 1: observa sin estimular (0 a +4). Paso 2: si no está alerta, llámalo por su nombre (−1 a −3). Paso 3: si no responde, estímulo físico (−4 o −5). CAM-ICU se evalúa con RASS −3 o mayor.</p>`, c: null },
  sofa: { t: 'SOFA', h: () => { const p = curPt(), s = p ? sofa(p) : null; return `${p ? `<p class="muted">Precargado con los datos de cama ${esc(p.cama)} cuando existen.</p>` : ''}<div class="f">${inp('pf', 'PaFi', p ? pafi(p) ?? '' : '')}<label class="chkl"><span>Con VMI/VMNI/CNAF</span><input type="checkbox" name="sup" ${p && SUP.includes(p.vm.soporte) ? 'checked' : ''} style="width:24px;height:24px"></label>${inp('plq', 'Plaquetas ×10³', p ? lastLab(p, 'plq')?.v ?? '' : '')}${inp('bili', 'Bilirrubina mg/dL', p ? lastLab(p, 'bili')?.v ?? '' : '')}${sel('cv', 'Cardiovascular', [[0, '0 PAM ≥70'], [1, '1 PAM <70'], [2, '2 Dopa ≤5 o dobutamina'], [3, '3 Dopa >5, NA o Adr ≤0,1'], [4, '4 Dopa >15, NA o Adr >0,1']])}${inp('gcs', 'Glasgow', p ? p.sed.gcs : '')}${inp('crea', 'Creatinina mg/dL', p ? lastLab(p, 'crea')?.v ?? '' : '')}${inp('diu', 'Diuresis mL/24 h', '')}</div>${s ? `<input type="hidden" name="cvp" value="${s.parts[3].s ?? ''}">` : ''}`; },
    init: f => { const v = f.querySelector('[name=cvp]')?.value; if (v !== undefined && v !== '') f.querySelector('[name=cv]').value = v; },
    c: (v, f) => {
      const n = k => num(v[k]); let t = 0, d = []; const pf = n('pf'), sup = f.querySelector('[name=sup]').checked;
      const add = (l, s) => { if (s != null) { t += s; d.push(`${l} ${s}`); } };
      add('Resp', pf == null ? null : pf >= 400 ? 0 : pf >= 300 ? 1 : pf >= 200 ? 2 : !sup ? 2 : pf >= 100 ? 3 : 4);
      const pl = n('plq'); add('Coag', pl == null ? null : pl >= 150 ? 0 : pl >= 100 ? 1 : pl >= 50 ? 2 : pl >= 20 ? 3 : 4);
      const bi = n('bili'); add('Híg', bi == null ? null : bi < 1.2 ? 0 : bi < 2 ? 1 : bi < 6 ? 2 : bi < 12 ? 3 : 4);
      add('CV', +v.cv);
      const g = n('gcs'); add('SNC', g == null ? null : g >= 15 ? 0 : g >= 13 ? 1 : g >= 10 ? 2 : g >= 6 ? 3 : 4);
      const cr = n('crea'), du = n('diu'); let r = cr == null ? null : cr < 1.2 ? 0 : cr < 2 ? 1 : cr < 3.5 ? 2 : cr < 5 ? 3 : 4; if (du != null) r = Math.max(r ?? 0, du < 200 ? 4 : du < 500 ? 3 : 0); add('Renal', r);
      return [t, d.join(' · ') + '. Un aumento ≥2 puntos desde la basal por infección define sepsis (Sepsis-3).'];
    } },
  caprini: { t: 'Caprini', h: () => { const p = curPt(); let i = 0; return `${p ? `<p class="muted">Edad, IMC y CVC precargados con los datos de cama ${esc(p.cama)}. Revísalos.</p>` : ''}<div class="f">${sel('edad', 'Edad', [[0, '≤40 años (0)'], [1, '41–60 años (1)'], [2, '61–74 años (2)'], [3, '≥75 años (3)']])}</div>
    ${CAP.map(([pts, sub, items]) => `<h3 style="font-size:16px;margin:14px 0 8px">${pts} punto${pts > 1 ? 's' : ''} cada uno${sub ? ` <small class="muted">${sub}</small>` : ''}</h3><div class="f">${items.map(([t, id]) => `<label class="chkl full"><span>${esc(t)}</span><input type="checkbox" data-pts="${pts}"${id ? ` data-id="${id}"` : ''} name="cp${i++}" style="width:24px;height:24px;flex:none"></label>`).join('')}</div>`).join('')}`; },
    init: f => { const p = curPt(); if (!p) return; const e = num(p.edad); if (e != null) f.querySelector('[name=edad]').value = e >= 75 ? 3 : e >= 61 ? 2 : e >= 41 ? 1 : 0;
      const w = num(p.peso), t = num(p.talla); if (w && t) { const imc = w / (t / 100) ** 2; if (imc > 25) f.querySelector('[data-id=bmi25]').checked = true; if (imc > 40) f.querySelector('[data-id=bmi40]').checked = true; }
      const lim = new Date(); lim.setDate(lim.getDate() - 31); if (p.inv.some(r => ['CVC', 'Catéter HD', 'PICC'].includes(r.tipo) && (!r.fecha || dParse(r.fecha) >= lim))) f.querySelector('[data-id=cvc]').checked = true; },
    c: (v, f) => { let t = +v.edad || 0; f.querySelectorAll('input[data-pts]:checked').forEach(x => t += +x.dataset.pts);
      const cat = t <= 1 ? 'Riesgo bajo (0–1)' : t === 2 ? 'Riesgo moderado (2)' : t <= 4 ? 'Riesgo alto (3–4)' : 'Riesgo muy alto (≥5)';
      const rec = t === 0 ? 'Deambulación precoz.' : t <= 2 ? 'Profilaxis mecánica (compresión neumática intermitente) además de deambulación.' : t <= 4 ? 'HNF o HBPM, o profilaxis mecánica si hay alto riesgo de sangrado.' : 'Profilaxis farmacológica (HNF o HBPM) si no hay alto riesgo de sangrado; agregar mecánica según el caso.';
      return [`${t} puntos · ${cat}`, `${rec} Orientativo según ACCP 2012 para cirugía general. Validado sobre todo en pacientes quirúrgicos; los puntos de corte cambian según la población (≥10 en artroplastía, ≥12 en fractura de cadera). Siempre evalúa el riesgo de sangrado.`]; } },
  qsofa: { t: 'qSOFA', h: () => `<div class="f"><label class="chkl"><span>FR ≥22</span><input type="checkbox" name="a" style="width:24px;height:24px"></label><label class="chkl"><span>PAS ≤100</span><input type="checkbox" name="b" style="width:24px;height:24px"></label><label class="chkl"><span>Alteración de conciencia (GCS &lt;15)</span><input type="checkbox" name="c" style="width:24px;height:24px"></label></div>`,
    c: (v, f) => { const t = ['a', 'b', 'c'].filter(k => f.querySelector(`[name=${k}]`).checked).length; return [t, t >= 2 ? '≥2: mayor riesgo de mortalidad; buscar disfunción orgánica (SOFA). No es criterio diagnóstico de sepsis.' : 'Menor de 2 no descarta sepsis.']; } },
  pam: { t: 'PAM y PaFi', h: () => `<div class="f">${inp('pas', 'PAS')}${inp('pad', 'PAD')}${inp('pao2', 'PaO₂ (mmHg)')}${inp('fio2', 'FiO₂ (%)')}</div>`,
    c: v => { const s = num(v.pas), d = num(v.pad), o = num(v.pao2), f = fio(v.fio2); const m = s != null && d != null ? Math.round((s + 2 * d) / 3) : null, pf = o != null && f ? Math.round(o / f) : null;
      return [`PAM ${m ?? '—'} · PaFi ${pf ?? '—'}`, `PAM = (PAS + 2×PAD)/3; meta habitual ≥65 en shock. ${pf == null ? '' : pf < 100 ? 'PaFi <100: SDRA grave (Berlín, con PEEP ≥5).' : pf < 200 ? 'PaFi 100–200: SDRA moderado.' : pf < 300 ? 'PaFi 200–300: SDRA leve.' : 'PaFi ≥300.'}`]; } },
  dva: { t: 'Dosis de DVA', h: () => { const p = curPt(), r = p && p.dva[0]; return `<div class="f">${sel('dr', 'Droga', DRUGS.filter(x => x !== 'Otra' && x !== 'Milrinona').map(x => [x, x]))}${inp('mg', 'mg (U para vasopresina)', r ? r.mg : '4')}${inp('ml', 'en mL', r ? r.ml : '250')}${inp('peso', 'Peso kg', p ? p.peso : '')}${inp('vel', 'Velocidad mL/h', r ? r.vel : '')}${inp('dos', 'Dosis deseada (µg/kg/min o U/min)')}</div>`; },
    init: f => { const p = curPt(), r = p && p.dva[0]; if (r && DRUGS.includes(r.droga)) f.querySelector('[name=dr]').value = r.droga; },
    c: v => { const mg = num(v.mg), ml = num(v.ml), w = num(v.peso), vel = num(v.vel), dos = num(v.dos); if (mg == null || !ml) return ['—', 'Ingresa la dilución.'];
      const c = mg * 1000 / ml, va = v.dr === 'Vasopresina';
      if (va) { const u = c / 1000; return [`${vel != null ? fmt(u * vel / 60, 3) + ' U/min' : '—'}${dos != null ? ' · ' + fmt(dos * 60 / u, 1) + ' mL/h' : ''}`, `Concentración ${fmt(u, 2)} U/mL. Dosis = U/mL × mL/h ÷ 60.`]; }
      if (!w) return ['—', `Concentración ${fmt(c, 1)} µg/mL. Falta el peso.`];
      return [`${vel != null ? fmt(c * vel / (w * 60), 3) + ' µg/kg/min' : '—'}${dos != null ? ' · ' + fmt(dos * w * 60 / c, 1) + ' mL/h' : ''}`, `Concentración ${fmt(c, 1)} µg/mL. Dosis = µg/mL × mL/h ÷ (peso × 60). Para pasar de dosis a mL/h se invierte la fórmula.`]; } },
  cg: { t: 'Clearance', h: () => { const p = curPt(); return `<div class="f">${inp('edad', 'Edad', p ? p.edad : '')}${inp('peso', 'Peso kg', p ? p.peso : '')}${inp('crea', 'Creatinina mg/dL', p ? lastLab(p, 'crea')?.v ?? '' : '')}${sel('sx', 'Sexo', [['M', 'Masculino'], ['F', 'Femenino']])}</div>`; },
    init: f => { const p = curPt(); if (p && p.sexo) f.querySelector('[name=sx]').value = p.sexo; },
    c: v => { const e = num(v.edad), w = num(v.peso), c = num(v.crea); if (e == null || !w || !c) return ['—', 'Completa edad, peso y creatinina.']; let r = (140 - e) * w / (72 * c); if (v.sx === 'F') r *= 0.85;
      return [fmt(r, 0) + ' mL/min', 'Cockcroft-Gault. Sobreestima la función en falla renal aguda (creatinina no estable) y en obesidad; ahí usa peso ideal o ajustado.']; } }
};
function openCalc(k) {
  const C = CALC[k];
  openDlg(head('Calculadoras') + `<nav class="ctabs scroll">${Object.entries(CALC).map(([key, x]) => `<button data-c="${key}" aria-selected="${key === k}">${x.t}</button>`).join('')}</nav><form id="cf" class="cf">${C.h()}</form>${C.c ? '<div class="res" id="cr"></div>' : ''}`);
  const f = $('cf'); C.init && C.init(f);
  const run = () => { if (!C.c) return; const v = Object.fromEntries(new FormData(f)); const [a, b] = C.c(v, f); $('cr').innerHTML = `<b>${esc(a)}</b><p>${esc(b)}</p>`; };
  f.addEventListener('input', run); f.addEventListener('change', run); f.addEventListener('submit', e => e.preventDefault()); run();
  dlg.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => openCalc(b.dataset.c)));
}
$('calcBtn').addEventListener('click', () => openCalc('gcs'));

/* Ajustes */
function openSettings() {
  const st = DB.sync;
  openDlg(head('Ajustes') + `<section class="card"><h3>Google Drive</h3>
  <p class="muted">${st.on ? `Conectado. Última sincronización: ${st.last ? new Date(st.last).toLocaleString('es-CL') : 'nunca'}.` : 'No conectado.'} Los datos se guardan en el archivo <b>uti-pase-datos.json</b> de tu Drive.</p>
  <div class="f"><label class="full">Client ID de Google<input id="cid" value="${esc(DB.cfg.clientId || window.UTI_CONFIG?.clientId || '')}" placeholder="xxxxx.apps.googleusercontent.com" autocomplete="off" autocapitalize="off" spellcheck="false"></label></div>
  <div class="row"><button class="p" id="conB">${st.on ? 'Sincronizar ahora' : 'Conectar con Drive'}</button>${st.on ? '<button id="disB">Desconectar</button>' : ''}</div>
  <p class="muted">URL de redirección para Google Cloud: <b>${esc(redirectUri())}</b></p></section>
  <section class="card"><h3>Firma de la evolución</h3><div class="f"><label>Tu nombre (firma DR.)<input id="cInt" value="${esc(DB.cfg.int || '')}"></label><label>Servicio<input id="cServ" value="${esc(DB.cfg.serv || '')}"></label></div></section>
  <section class="card"><h3>Textos normales</h3><p class="muted">Los textos que pega el botón "Normal" en examen físico y planes. Escribe "o/a" (orientado/a) y la app lo ajusta al sexo del paciente.</p><button id="nrmB">Editar textos normales</button></section>
  <section class="card"><h3>Seguridad</h3>${SHARED ? `<p class="muted">Modo <b>equipo compartido</b>: los pacientes solo viven en esta pestaña y en tu Drive. Al salir, al cerrar la pestaña o tras ${window.UTI_STORE.lockMin()} minutos sin uso, se borran de este equipo.</p><div class="row"><button class="p" id="outB2">Salir ahora</button><button id="toOwnB">Usar como mi dispositivo</button></div>` : `<p class="muted">Modo <b>mi dispositivo</b>: los datos están cifrados con tu PIN.</p><div class="row"><button class="p" id="lockB">Bloquear ahora</button><button id="pinB">Cambiar PIN</button><button id="toShB">Cambiar a equipo compartido</button></div>`}
  <div class="f" style="margin-top:10px"><label>${SHARED ? 'Cerrar sesión' : 'Bloquear'} tras<select id="lkMin">${[5, 10, 15, 30].map(m => `<option value="${m}"${m === window.UTI_STORE.lockMin() ? ' selected' : ''}>${m} minutos sin uso</option>`).join('')}</select></label></div></section>
  <section class="card"><h3>Respaldo manual</h3>${SHARED ? '<p class="muted">Desactivado en equipo compartido, para no dejar archivos con pacientes en este equipo.</p>' : ''}<div class="row"${SHARED ? ' hidden' : ''}><button id="expB">Descargar respaldo</button><label class="p" style="display:inline-flex;align-items:center;padding:0 14px;border-radius:10px;min-height:44px;background:var(--pri);color:#fff;font-weight:600;cursor:pointer">Importar respaldo<input type="file" id="impF" accept=".json,application/json" hidden></label></div></section>
  <section class="card"><h3>Borrar datos de este dispositivo</h3><p class="muted">Útil al terminar la rotación. No borra el archivo en Drive.</p><button class="danger" id="wipeB">Borrar todo</button></section>`);
  const saveCid = () => { DB.cfg.clientId = $('cid').value.trim(); persist(); };
  $('cid').addEventListener('change', saveCid);
  $('nrmB').addEventListener('click', openNorm);
  $('lkMin').addEventListener('change', e => { window.UTI_STORE.setLockMin(+e.target.value); toast('Guardado'); });
  $('lockB')?.addEventListener('click', () => { closeDlg(); window.UTI_STORE.lock(); });
  $('pinB')?.addEventListener('click', () => { closeDlg(); window.UTI_STORE.changePin(); });
  $('toShB')?.addEventListener('click', () => confirmDlg('¿Cambiar a equipo compartido?', 'Se borran los datos cifrados de este dispositivo y el PIN. Tus pacientes siguen en Drive.' + (DB.sync.dirty ? ' OJO: hay cambios que aún no se suben a Drive y se perderían; sincroniza antes.' : ''), () => window.UTI_STORE.toShared(), 'Cambiar'));
  $('outB2')?.addEventListener('click', () => leaveShared());
  $('toOwnB')?.addEventListener('click', () => confirmDlg('¿Usar este equipo como tu dispositivo?', 'Solo si el equipo es tuyo. Vas a crear un PIN y los pacientes quedarán guardados cifrados aquí.', () => window.UTI_STORE.toOwn(), 'Continuar', false));
  $('cInt').addEventListener('change', e => { DB.cfg.int = e.target.value.trim(); persist(); });
  $('cServ').addEventListener('change', e => { DB.cfg.serv = e.target.value.trim(); persist(); });
  $('conB').addEventListener('click', () => { saveCid(); if (DB.sync.on && tok()) { closeDlg(); sync(true); } else connect(); });
  $('disB')?.addEventListener('click', () => { DB.sync = { dirty: true }; persist(); setStatus(); closeDlg(); toast('Drive desconectado. Los datos siguen en este dispositivo.'); });
  $('expB').addEventListener('click', () => { const b = new Blob([JSON.stringify({ app: 'uti-pase', v: 1, saved: Date.now(), pts: DB.pts })], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `uti-pase-respaldo-${today()}.json`; document.body.appendChild(a); a.click(); a.remove(); });
  $('impF').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.pts)) throw 0; merge(d.pts, true); DB.sync.dirty = true; persist(); scheduleSync(); renderAll(); closeDlg(); toast('Respaldo importado'); } catch (err) { toast('El archivo no es un respaldo válido'); } });
  $('wipeB').addEventListener('click', () => confirmDlg('¿Borrar todos los datos de este dispositivo?', 'Se eliminan los pacientes guardados aquí. El archivo en Google Drive no se toca.', () => { DB.pts = []; DB.sync = {}; DB.seeded = true; persist(); cur = null; setStatus(); renderAll(); }));
}
$('setBtn').addEventListener('click', openSettings);
function openNorm() {
  const ta = (g, k, l, ph = '') => `<label class="full">${l}<textarea data-nrm="${g}.${k}" rows="2" placeholder="${esc(ph)}">${esc(normRaw(g, k))}</textarea></label>`;
  const all = PT.concat(cprobs().map(x => [x.k, x.l, 1]));
  openDlg(head('Textos normales y plantillas') + `<p class="muted">Se guardan solos al salir de cada campo y se sincronizan con Drive. Escribe "o/a" (orientado/a) y se ajusta al sexo del paciente.</p>
  <details class="card"><summary><h3>Examen físico</h3></summary><div class="f">${EF.map(([k, l]) => ta('ef', k, l)).join('')}</div></details>
  ${all.map(([k, l, c]) => `<details class="card"><summary><h3>${esc(l)}${c ? ' <small>nombre propio</small>' : ''}</h3></summary><div class="f">${ta('pl', k + '_p', 'Normal — evaluación')}${ta('pl', k + '_plan', 'Normal — plan')}${ta('alt', k + '_p', 'Alterado — evaluación', 'Ej: ___')}${ta('alt', k + '_plan', 'Alterado — plan')}</div>${c ? `<div class="row"><button class="danger" data-rmcp="${k}">Eliminar este problema</button></div>` : ''}</details>`).join('')}
  <p class="muted">Datos que la plantilla "Alterado" completa sola: ${TOKENS.map(t => `{${t}}`).join(' ')}</p>
  <div class="row" style="justify-content:space-between"><button class="danger" id="nrmR">Restaurar textos originales</button><button class="p" data-close>Listo</button></div>`);
  const save = () => { DB.cfg.nrmUpd = Date.now(); DB.sync.dirty = true; persist(); scheduleSync(); };
  dlg.onchange = e => { const t = e.target; if (!t.dataset.nrm) return; const [g, k] = t.dataset.nrm.split('.'); DB.cfg.nrm = DB.cfg.nrm || {}; DB.cfg.nrm[g] = DB.cfg.nrm[g] || {}; DB.cfg.nrm[g][k] = t.value.trim(); save(); toast('Texto guardado'); };
  dlg.querySelectorAll('[data-rmcp]').forEach(b => b.onclick = () => { const k = b.dataset.rmcp; confirmDlg('¿Eliminar este problema con nombre propio?', 'Deja de estar disponible para agregar. Lo ya escrito en tus pacientes no se borra de sus evoluciones hasta que lo quites ahí.', () => { DB.cfg.nrm.cprobs = cprobs().filter(x => x.k !== k); save(); toast('Problema eliminado'); }); });
  $('nrmR').addEventListener('click', () => confirmDlg('¿Restaurar los textos originales?', 'Se pierden los cambios que hiciste a los textos normales y plantillas. Tus problemas con nombre propio se mantienen.', () => { DB.cfg.nrm = { cprobs: cprobs() }; save(); toast('Textos originales restaurados'); }, 'Restaurar'));
}

/* ============ Google Drive ============ */
const SCOPE = 'https://www.googleapis.com/auth/drive.file', FILE = 'uti-pase-datos.json';
const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
const tok = () => { const s = DB.sync; return s.token && s.exp > Date.now() + 60000 ? s.token : null; };
function connect() {
  const cid = (DB.cfg.clientId || window.UTI_CONFIG?.clientId || '').trim();
  if (!cid) { openSettings(); toast('Primero pega tu Client ID de Google'); return; }
  if (!navigator.onLine) { toast('Sin conexión a internet'); return; }
  const st = uid(); try { sessionStorage.setItem('uti-oauth-state', st); } catch (e) {}
  persist();
  window.UTI_STORE.flush().then(() => location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: cid, redirect_uri: redirectUri(), response_type: 'token', scope: SCOPE, include_granted_scopes: 'true', state: st }));
}
function handleRedirect() {
  const h0 = location.hash; if (!/access_token=|error=/.test(h0)) return false;
  const h = new URLSearchParams(h0.slice(1)); history.replaceState(null, '', location.pathname + location.search);
  let st = null; try { st = sessionStorage.getItem('uti-oauth-state'); sessionStorage.removeItem('uti-oauth-state'); } catch (e) {}
  if (h.get('error')) { toast('Google no autorizó la conexión (' + h.get('error') + ')'); return false; }
  if (!st || h.get('state') !== st) { toast('Respuesta de Google no válida. Intenta de nuevo.'); return false; }
  DB.sync.token = h.get('access_token'); DB.sync.exp = Date.now() + (+h.get('expires_in') || 3600) * 1000; DB.sync.on = true; persist(); return true;
}
async function api(url, o = {}) {
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000); let r;
  try { r = await fetch(url, { ...o, signal: ac.signal, headers: { Authorization: 'Bearer ' + tok(), ...(o.headers || {}) } }); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'Google no respondió en 20 s' : 'sin conexión con Google'); }
  finally { clearTimeout(tm); }
  if (r.status === 401) { DB.sync.token = ''; persist(); throw new Error('auth'); }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
}
function merge(rem, keepDemo) {
  let ch = false; const map = new Map(DB.pts.map(p => [p.id, p]));
  for (const r of rem) { if (!r || !r.id || (r.demo && !keepDemo)) continue; const l = map.get(r.id); if (!l || (r.upd || 0) > (l.upd || 0)) { map.set(r.id, norm(r)); ch = true; } }
  const cut = Date.now() - 30 * 864e5; DB.pts = [...map.values()].filter(p => !(p.deleted && p.upd < cut));
  if (ch) persist(); return ch;
}
let syncing = false, syncT = null, stErr = '';
function scheduleSync() { if (!DB.sync.on || !tok()) return; clearTimeout(syncT); syncT = setTimeout(() => sync(false), 3000); }
async function sync(manual) {
  if (syncing) return;
  if (!DB.sync.on) { if (manual) connect(); return; }
  if (!tok()) { setStatus(); if (manual) connect(); return; }
  if (!navigator.onLine) { setStatus(); if (manual) toast('Sin conexión; se sincronizará al volver internet'); return; }
  syncing = true; stErr = ''; setStatus('busy');
  try {
    let id = DB.sync.fileId, remote = null;
    if (id) { try { remote = await (await api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json(); } catch (e) { if (e.message === 'auth') throw e; id = ''; } }
    if (!id) {
      const q = encodeURIComponent(`name='${FILE}' and trashed=false`);
      const l = await (await api(`https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&orderBy=modifiedTime%20desc&fields=files(id)`)).json();
      if (l.files && l.files[0]) { id = l.files[0].id; remote = await (await api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json(); }
    }
    let changed = remote && Array.isArray(remote.pts) ? merge(remote.pts) : false;
    if (remote && remote.xl && (remote.xl.upd || 0) > (DB.cfg.xlabsUpd || 0)) { DB.cfg.xlabs = remote.xl.data || []; DB.cfg.xlabsUpd = remote.xl.upd; persist(); changed = true; }
    if (remote && remote.nrm && (remote.nrm.upd || 0) > (DB.cfg.nrmUpd || 0)) { DB.cfg.nrm = remote.nrm.data || {}; DB.cfg.nrmUpd = remote.nrm.upd; persist(); changed = true; }
    const body = JSON.stringify({ app: 'uti-pase', v: 1, saved: Date.now(), pts: DB.pts.filter(p => !p.demo), nrm: { data: DB.cfg.nrm || {}, upd: DB.cfg.nrmUpd || 0 }, xl: { data: DB.cfg.xlabs || [], upd: DB.cfg.xlabsUpd || 0 } });
    if (id) await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    else {
      const bd = 'uti' + uid();
      const mp = `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: FILE, mimeType: 'application/json' })}\r\n--${bd}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${bd}--`;
      id = (await (await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + bd }, body: mp })).json()).id;
    }
    DB.sync.fileId = id; DB.sync.last = Date.now(); DB.sync.dirty = false; persist();
    if (changed) { if (cur && !curPt()) { cur = null; view = 'list'; } const a = document.activeElement; if (!a || !D.contains(a)) renderAll(); else renderList(); }
    if (manual) toast('Sincronizado con Drive');
  } catch (e) {
    if (e.message === 'auth') { if (manual) connect(); } else { stErr = e.message; if (manual) toast('Error al sincronizar: ' + e.message); }
  } finally { syncing = false; setStatus(); }
}
window.UTI_SYNC_NOW = async () => { for (let i = 0; i < 60 && syncing; i++) await new Promise(r => setTimeout(r, 250)); if (DB.sync.on && tok() && DB.sync.dirty) await sync(false); return !DB.sync.dirty || !DB.pts.some(p => !p.demo); };
function setStatus(force) {
  const b = $('syncBtn'), s = DB.sync; let st, t;
  if (force === 'busy') { st = 'busy'; t = 'Sincronizando…'; }
  else if (!s.on) { st = 'off'; t = 'Drive: no conectado'; }
  else if (!navigator.onLine) { st = 'exp'; t = 'Sin internet' + (s.dirty ? ' · cambios sin subir' : ''); }
  else if (!tok()) { st = 'exp'; t = 'Drive: tocar para reconectar' + (s.dirty ? ' · cambios sin subir' : ''); }
  else if (stErr) { st = 'err'; t = 'Drive: error, reintentar'; }
  else { st = 'ok'; t = s.dirty ? 'Drive: guardando…' : 'Drive ✓ ' + (s.last ? new Date(s.last).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : ''); }
  b.dataset.st = st; b.textContent = t;
  const sb = $('shBan'); if (sb) { const bad = s.dirty && (!s.on || !navigator.onLine || !tok() || stErr); sb.classList.toggle('bad', !!bad); $('shTxt').textContent = bad ? 'Cambios SIN guardar en Drive: reconecta antes de salir' : 'Equipo compartido · nada se guarda en este equipo'; }
}
$('syncBtn').addEventListener('click', () => DB.sync.on ? sync(true) : openSettings());
addEventListener('online', () => { setStatus(); scheduleSync(); });
addEventListener('offline', () => setStatus());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { setStatus(); if (DB.sync.on && tok()) sync(false); } });
setInterval(setStatus, 60000);

/* ============ inicio ============ */
function leaveShared() { closeDlg(); if (DB.sync.dirty && DB.pts.some(p => !p.demo) && !(DB.sync.on && tok() && navigator.onLine)) confirmDlg('¿Salir sin guardar?', 'Hay cambios que no se han subido a Drive (sin conexión o la conexión con Google venció). Si sales ahora se pierden. Reconecta con el botón de Drive para guardarlos.', () => window.UTI_STORE.endShared(), 'Salir igual'); else window.UTI_STORE.endShared(); }
if (SHARED) {
  const bn = document.createElement('div'); bn.id = 'shBan'; bn.className = 'shban';
  bn.innerHTML = '<span id="shTxt">Equipo compartido · nada se guarda en este equipo</span><button id="outB">Salir</button>';
  document.querySelector('.top').after(bn); $('outB').addEventListener('click', leaveShared);
}
const fromGoogle = handleRedirect();
if (innerWidth >= 900) { const f = live().sort(byCama)[0]; if (f) cur = f.id; }
renderAll(); setStatus();
if (fromGoogle) { toast('Conectado con Google Drive'); sync(false); } else if (DB.sync.on && tok()) sync(false);
else if (SHARED && !DB.sync.on) openDlg(head('Conecta tu Drive') + `<p>En equipo compartido tus pacientes se cargan desde tu Google Drive y no se guardan en este equipo.</p>${(DB.cfg.clientId || window.UTI_CONFIG?.clientId) ? '' : '<p class="warn">Falta tu Client ID. Pégalo en Ajustes, o mejor, déjalo guardado en config.js en GitHub para no escribirlo en cada equipo.</p>'}<div class="row" style="justify-content:flex-end"><button data-close>Ahora no</button><button class="p" id="shCon">Conectar con Google</button></div>`) || $('shCon').addEventListener('click', connect);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
};
if (!window.UTI_STORE) document.addEventListener('DOMContentLoaded', () => { document.body.innerHTML = '<p style="padding:24px;font:16px system-ui">Pase UTI se está actualizando. Tus datos no se tocaron. Cierra y vuelve a abrir la app en unos minutos (en computador: Ctrl + Shift + R).</p>'; });
