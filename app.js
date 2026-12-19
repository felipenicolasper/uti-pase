'use strict';
(() => {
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
try { const s = JSON.parse(localStorage.getItem(K)); if (s && Array.isArray(s.pts)) DB = Object.assign(DB, s); } catch (e) {}
DB.cfg = DB.cfg || {}; DB.sync = DB.sync || {};
if (DB.cfg.serv == null) DB.cfg.serv = 'SERVICIO MEDICINA HFBC';
const persist = () => { try { localStorage.setItem(K, JSON.stringify(DB)); } catch (e) { toast('No se pudo guardar en este dispositivo'); } };
const live = () => DB.pts.filter(p => !p.deleted);
const newPt = () => ({ id: uid(), cama: '', ini: '', edad: '', sexo: '', peso: '', talla: '', ingreso: today(), dx: '', alergias: '', tto: '', nota: '',
  prop: '', ingSua: '', ingSala: '', motivo: '', anam: '', labsIng: '', sint: '',
  ant: { med: '', farm: '', qx: '', hosp: '', hab: '', inm: '', func: '', soc: '' },
  ev: { fecha: '', h24: '', ef: {}, pl: {}, tvp: '', ue: '', social: '' },
  sed: { rass: '', cam: '', gcs: '', sedo: '' }, vm: { soporte: '', modo: '', fio2: '', peep: '', vt: '', pao2: '' },
  sv: [], dva: [], inv: [], atb: [], cult: [], bh: [], labs: [], ic: [], pend: [], alta: [], upd: Date.now() });
function norm(p) { if (p.deleted) return p; const b = newPt(); for (const k in b) if (p[k] == null) p[k] = b[k]; p.sed = Object.assign(b.sed, p.sed); p.vm = Object.assign(b.vm, p.vm); p.ant = Object.assign(b.ant, p.ant); p.ev = Object.assign(b.ev, p.ev); p.ev.ef = Object.assign({}, p.ev.ef); p.ev.pl = Object.assign({}, p.ev.pl); return p; }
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
    tto: 'Meropenem 1 g c/8 h EV\nVancomicina según niveles\nHeparina profiláctica\nInsulina en infusión según protocolo', nota: 'Tendencia a menor requerimiento de NA. Evaluar prueba de ventilación espontánea mañana.' });
  p.sed = { rass: '-2', cam: 'Negativo', gcs: '10', sedo: 'Fentanilo 50 µg/h, propofol 10 mL/h' };
  p.vm = { soporte: 'VMI', modo: 'VC', fio2: '40', peep: '8', vt: '420', pao2: '84' };
  p.sv = [{ t: hAgo(1), pas: '98', pad: '54', fc: '104', fr: '18', temp: '37.9', sat: '94', hgt: '168' }, { t: hAgo(5), pas: '92', pad: '50', fc: '112', fr: '18', temp: '38.3', sat: '93', hgt: '190' }, { t: hAgo(11), pas: '88', pad: '48', fc: '118', fr: '20', temp: '38.6', sat: '92', hgt: '205' }];
  p.dva = [{ droga: 'Noradrenalina', mg: '16', ml: '250', vel: '9' }];
  p.inv = [{ tipo: 'CVC', sitio: 'Yugular D', fecha: d(3) }, { tipo: 'Línea arterial', sitio: 'Radial I', fecha: d(3) }, { tipo: 'TOT', sitio: '', fecha: d(3) }, { tipo: 'Sonda Foley', sitio: '', fecha: d(3) }];
  p.atb = [{ nombre: 'Meropenem', dosis: '1 g c/8 h', inicio: d(3) }, { nombre: 'Vancomicina', dosis: 'según niveles', inicio: d(3) }];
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
if (!DB.pts.length && !DB.sync.last && !DB.seeded) { DB.pts.push(demoPt()); DB.seeded = true; persist(); }

/* ============ cálculos clínicos ============ */
const lastSV = p => p.sv[0] || null;
const pamOf = r => { const s = num(r?.pas), d = num(r?.pad); return s != null && d != null ? Math.round((s + 2 * d) / 3) : null; };
const lastLab = (p, k) => { for (const r of p.labs) { const v = num(r[k]); if (v != null) return { v, f: r.fecha }; } return null; };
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
const dvaOn = p => p.dva.some(r => num(r.vel) > 0);
const SUP = ['CNAF', 'VMNI', 'VMI'];

function alerts(p) {
  const a = [], s = lastSV(p);
  if (s) {
    const x = k => num(s[k]), m = pamOf(s);
    if (m != null && m < 65) a.push('PAM ' + m);
    const fc = x('fc'); if (fc != null && (fc > 120 || fc < 50)) a.push('FC ' + fc);
    const fr = x('fr'); if (fr != null && (fr > 25 || fr < 10)) a.push('FR ' + fr);
    const sat = x('sat'); if (sat != null && sat < 92) a.push('Sat ' + sat + '%');
    const t = x('temp'); if (t != null && t >= 38) a.push('Fiebre ' + fmt(t)); if (t != null && t < 36) a.push('Hipotermia');
    const g = x('hgt'); if (g != null && (g < 70 || g > 180)) a.push('HGT ' + g);
  }
  const l = lastLab(p, 'lact'); if (l && l.v > 2) a.push('Lactato ' + fmt(l.v));
  const k = lastLab(p, 'k'); if (k && (k.v < 3.5 || k.v > 5.5)) a.push('K ' + fmt(k.v));
  const na = lastLab(p, 'na'); if (na && (na.v < 130 || na.v > 150)) a.push('Na ' + na.v);
  if (p.sed.cam === 'Positivo') a.push('Delirium');
  const b = p.bh[0]; if (b) { const d = diuKg(b, p); if (d != null && d < 0.5) a.push('Oliguria'); }
  return a;
}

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
const LIST = {
  sv: { add: () => ({ t: nowLocal() }), cols: [{ k: 't', l: 'Fecha y hora', type: 'datetime-local' }, { k: 'pas', l: 'PAS', n: 1, bad: v => v < 90 || v > 180 }, { k: 'pad', l: 'PAD', n: 1 },
    { l: 'PAM', calc: r => pamOf(r) ?? '—', cls: r => { const m = pamOf(r); return m != null && m < 65 ? 'r' : ''; } },
    { k: 'fc', l: 'FC', n: 1, bad: v => v < 50 || v > 120 }, { k: 'fr', l: 'FR', n: 1, bad: v => v < 10 || v > 25 }, { k: 'temp', l: 'T°', n: 1, bad: v => v < 36 || v >= 38 },
    { k: 'sat', l: 'Sat %', n: 1, bad: v => v < 92 }, { k: 'hgt', l: 'HGT', n: 1, bad: v => v < 70 || v > 180 }] },
  dva: { add: () => ({ droga: 'Noradrenalina', mg: '4', ml: '250', vel: '' }), cols: [{ k: 'droga', l: 'Droga', type: 'select', opts: DRUGS }, { k: 'mg', l: 'mg (U)', n: 1 }, { k: 'ml', l: 'en mL', n: 1 }, { k: 'vel', l: 'mL/h', n: 1 }, { l: 'Dosis', calc: (r, p) => dvaTxt(r, p) }] },
  inv: { add: () => ({ tipo: 'CVC', sitio: '', fecha: today() }), cols: [{ k: 'tipo', l: 'Dispositivo', type: 'select', opts: ['CVC', 'Línea arterial', 'Catéter HD', 'PICC', 'Vía venosa periférica', 'Sonda Foley', 'SNG / SNY', 'TOT', 'TQT', 'Drenaje', 'Otro'] }, { k: 'sitio', l: 'Sitio / detalle' }, { k: 'fecha', l: 'Instalado', type: 'date' }, { l: 'Día', calc: r => dayN(r.fecha) }] },
  atb: { add: () => ({ nombre: '', dosis: '', inicio: today() }), cols: [{ k: 'nombre', l: 'Antibiótico' }, { k: 'dosis', l: 'Dosis' }, { k: 'inicio', l: 'Inicio', type: 'date' }, { l: 'Día', calc: r => dayN(r.inicio) }] },
  cult: { add: () => ({ tipo: 'Hemocultivo', fecha: today(), res: '' }), cols: [{ k: 'tipo', l: 'Muestra', type: 'select', opts: ['Hemocultivo', 'Urocultivo', 'Cultivo aspirado traqueal', 'LBA', 'Punta de catéter', 'Cultivo de herida', 'Líquido pleural', 'LCR', 'Otro'] }, { k: 'fecha', l: 'Tomado', type: 'date' }, { k: 'res', l: 'Resultado (vacío = pendiente)' }] },
  bh: { add: () => ({ fecha: today(), h: '24', ing: '', egr: '', diu: '' }), cols: [{ k: 'fecha', l: 'Fecha', type: 'date' }, { k: 'h', l: 'Horas', n: 1 }, { k: 'ing', l: 'Ingresos mL', n: 1 }, { k: 'egr', l: 'Egresos totales mL', n: 1 }, { k: 'diu', l: 'Diuresis mL', n: 1 },
    { l: 'Balance', calc: r => sgn(balOf(r)) }, { l: 'mL/kg/h', calc: (r, p) => fmt(diuKg(r, p), 2), cls: (r, p) => { const d = diuKg(r, p); return d != null && d < 0.5 ? 'r' : ''; } }, { l: 'Acumulado', calc: (r, p, i) => sgn(acum(p, i)) }] },
  labs: { add: () => ({ fecha: today(), hora: nowLocal().slice(11, 16) }), cols: [{ k: 'fecha', l: 'Fecha', type: 'date' }, { k: 'hora', l: 'Hora', type: 'time' }, ...LABS.map(x => ({ k: x.k, l: x.l, n: 1, bad: x.bad, trend: 1 }))] },
  ic: { add: () => ({ esp: '', fecha: today(), estado: 'Solicitada', nota: '' }), cols: [{ k: 'esp', l: 'Especialidad' }, { k: 'fecha', l: 'Solicitada', type: 'date' }, { k: 'estado', l: 'Estado', type: 'select', opts: ['Solicitada', 'Evaluado', 'Respondida'] }, { k: 'nota', l: 'Indicaciones' }] }
};
const RASS = [[4, 'Combativo', 'Violento, peligro inmediato para el personal'], [3, 'Muy agitado', 'Se retira tubos o catéteres; agresivo'], [2, 'Agitado', 'Movimientos frecuentes sin propósito; lucha con el ventilador'], [1, 'Inquieto', 'Ansioso, movimientos no agresivos'], [0, 'Alerta y tranquilo', ''], [-1, 'Somnoliento', 'Despierta a la voz y mantiene contacto visual >10 s'], [-2, 'Sedación leve', 'Despierta a la voz, contacto visual <10 s'], [-3, 'Sedación moderada', 'Se mueve o abre los ojos a la voz, sin contacto visual'], [-4, 'Sedación profunda', 'Sin respuesta a la voz; se mueve al estímulo físico'], [-5, 'No despertable', 'Sin respuesta a la voz ni al estímulo físico']];
const ALTA_SUG = ['Sin drogas vasoactivas ≥24 h', 'Respiración espontánea estable / extubado', 'Retiro de invasivos innecesarios', 'Tolera alimentación oral o enteral', 'Sin arritmias ni sangrado activo', 'Cama en sala o intermedio disponible', 'Epicrisis e indicaciones de traslado'];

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
    neuro_p: 'VIGIL, ORIENTADO/A, SIN DÉFICIT NEUROLÓGICO FOCAL. SIN SEDACIÓN, DOLOR CONTROLADO, SIN DELIRIUM (CAM-ICU NEGATIVO).',
    neuro_plan: 'ANALGESIA SOS. PREVENCIÓN DE DELIRIUM: REORIENTACIÓN, CICLO SUEÑO-VIGILIA, MOVILIZACIÓN PRECOZ.',
    hemo_p: 'HD ESTABLE, BIEN PERFUNDIDO/A, SIN REQUERIMIENTO DE DVA. SERIE ROJA CONSERVADA, SIN CRITERIOS DE TRANSFUSIÓN.',
    hemo_plan: 'MONITORIZACIÓN HEMODINÁMICA.',
    resp_p: 'BUENA MECÁNICA VENTILATORIA, SIN APREMIO RESPIRATORIO. NORMOSATURANDO AMBIENTAL.',
    resp_plan: 'O2 SOS PARA MANTENER SAT >93%.',
    inf_p: 'AFEBRIL, PII BAJOS, SIN EVIDENCIA DE FOCO INFECCIOSO ACTIVO, SIN INDICACIÓN DE ANTIBIOTERAPIA.',
    inf_plan: 'SI FIEBRE, PANCULTIVAR.',
    nefro_p: 'FUNCIÓN RENAL CONSERVADA, ELP EN RANGO, DIURESIS ESPONTÁNEA.',
    nefro_plan: 'MANTENER EUVOLEMIA, EVITAR NEFROTÓXICOS.',
    dig_p: 'ABDOMEN BLANDO E INDOLORO, TRÁNSITO INTESTINAL CONSERVADO. TOLERANDO RÉGIMEN ___.',
    dig_plan: 'AVANZAR RÉGIMEN SEGÚN TOLERANCIA.',
    meta_p: 'BUEN CONTROL METABÓLICO, GLICEMIAS EN RANGO.',
    meta_plan: 'CONTROL CON HGT CADA 12 H.',
    hema_p: 'SIN SANGRADO ACTIVO, PLAQUETAS EN RANGO, SIN COAGULOPATÍA.',
    hema_plan: 'MANTENER PROFILAXIS DE TVP Y DE ÚLCERA POR ESTRÉS.',
    social: 'PENDIENTE ENTREGA DE INFORMACIÓN A FAMILIARES.'
  }
};
const normRaw = (g, k) => { const o = DB.cfg.nrm?.[g]?.[k]; return o != null ? o : (NORM_DEF[g][k] ?? ''); };
const sexed = (t, p) => p.sexo === 'F' || p.sexo === 'M' ? t.replace(/([a-záéíóúñ]+)(o)\/(a)\b/gi, (m, r, o, a) => r + (p.sexo === 'M' ? o : a)) : t;
const normalTxt = (k, p) => sexed(normRaw('ef', k), p);
const normalPl = (k, p) => sexed(normRaw('pl', k), p);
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
  T.push('ATB: ' + (p.atb.map(r => `${tv(r.nombre) || '?'}${r.dosis ? ' ' + tv(r.dosis) : ''} (${dayN(r.inicio)})`).join('; ') || 'Sin antibióticos'));
  const dv = p.dva.filter(r => num(r.vel) > 0); T.push('DVA: ' + (dv.map(r => `${r.droga} ${dvaTxt(r, p)} (${dec(r.vel)} mL/h)`).join('; ') || 'Sin DVA'));
  if (p.vm.soporte) T.push('SOPORTE VENTILATORIO: ' + [p.vm.soporte, p.vm.modo, p.vm.fio2 && 'FiO2 ' + p.vm.fio2 + '%', p.vm.peep && 'PEEP ' + p.vm.peep, p.vm.vt && 'Vt ' + p.vm.vt + ' mL', pafi(p) != null && 'PaFi ' + pafi(p)].filter(Boolean).join(', '));
  const se = [p.sed.sedo, p.sed.rass !== '' && 'RASS ' + p.sed.rass, p.sed.cam && 'CAM-ICU ' + p.sed.cam.toLowerCase(), p.sed.gcs && 'GCS ' + p.sed.gcs].filter(Boolean); T.push('SEDOANALGESIA: ' + (se.join(', ') || '—'));
  T.push('OTROS: ' + (lines(p.tto).join('; ') || '—'));
  sec('TRATAMIENTO ACTUAL:', T);
  const E = [], s = lastSV(p);
  if (s) { const ox = p.vm.soporte && p.vm.soporte !== 'Aire ambiental' ? ` (${p.vm.soporte}${p.vm.fio2 ? ' FiO2 ' + p.vm.fio2 + '%' : ''})` : '';
    E.push(`Signos vitales (${dm(s.t)} ${hm(s.t)}): ` + [s.pas && `PA ${s.pas}/${s.pad || '?'} (PAM ${pamOf(s) ?? '?'})`, s.fc && 'FC ' + s.fc, s.fr && 'FR ' + s.fr, s.sat && 'SAT. O2 ' + s.sat + '%' + ox, s.temp && 'T° ' + dec(s.temp), s.hgt && 'HGT ' + s.hgt].filter(Boolean).join('   ')); }
  else E.push('Signos vitales: —');
  const b = p.bh[0]; if (b) { const d = diuKg(b, p); E.push(`Balance ${dm(b.fecha)}: ${sgn(balOf(b))} mL (acumulado ${sgn(acum(p, 0))})${b.diu ? ` | Diuresis: ${b.diu} mL${d != null ? ` (${fmt(d, 2)} mL/kg/h)` : ''}` : ''}`); }
  EF.forEach(([k, l]) => { const t = tv(p.ev.ef[k]); if (t) E.push(`${l}: ${t}`); });
  sec('EXAMEN FÍSICO:', E);
  sec('DISPOSITIVOS INVASIVOS:', p.inv.length ? p.inv.map(r => `${r.tipo}${r.sitio ? ' ' + tv(r.sitio) : ''} (inst. ${dm(r.fecha) || '?'}, ${dayN(r.fecha)})`) : ['Sin dispositivos invasivos']);
  const l0 = p.labs[0];
  if (l0) {
    const prev = k => { for (let j = 1; j < p.labs.length; j++) if (num(p.labs[j][k]) != null) return p.labs[j][k]; return null; };
    const lab = k => { const x = LABS.find(y => y.k === k), pv = prev(k); return `${x.l.replace(' ×10³', '')} ${dec(l0[k])}${pv != null ? ' ← ' + dec(pv) : ''}`; };
    sec(`LABORATORIO ${dm(l0.fecha)}${l0.hora ? ' ' + l0.hora : ''} (ACTUAL ← PREVIO):`, LABG.map(([g, ks]) => { const h = ks.filter(k => num(l0[k]) != null); return h.length ? `${g}: ${h.map(lab).join('   ')}` : null; }).filter(Boolean));
  }
  if (p.cult.length) sec('CULTIVOS:', p.cult.map(r => `${r.tipo} (${dm(r.fecha)}): ${tv(r.res) || 'pendiente'}`));
  const P = [];
  PL.forEach(([k, l]) => {
    const pr = tv(p.ev.pl[k + '_p']), pn = tv(p.ev.pl[k + '_plan']);
    const pro = k === 'hema' && (tv(p.ev.tvp) || tv(p.ev.ue)) ? [pr, `TVP: ${tv(p.ev.tvp) || '—'} | Úlcera por estrés: ${tv(p.ev.ue) || '—'}`].filter(Boolean).join('. ') : pr;
    if (!pro && !pn) return;
    P.push(`${l.toUpperCase()}: ${pro || '—'}`); if (pn) P.push('PLAN: ' + pn);
  });
  if (tv(p.ev.social)) P.push('SOCIAL: ' + tv(p.ev.social));
  if (P.length) sec('PLANES Y PROBLEMAS:', P);
  const pe = p.pend.filter(x => !x.done).map(x => '☐ ' + x.txt).concat(p.ic.filter(x => x.estado !== 'Respondida').map(x => `☐ IC ${x.esp || '?'} (${x.estado.toLowerCase()})`));
  if (pe.length) sec('PENDIENTES:', pe);
  L.push('', 'DR.', 'INT.' + (tv(DB.cfg.int) ? ' ' + tv(DB.cfg.int) : ''));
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
    return `<button class="pt${p.id === cur ? ' on' : ''}${a.length ? ' al' : ''}" data-pt="${esc(p.id)}"><span class="ph"><b>Cama ${esc(p.cama || '?')}</b><span>${esc([p.ini, p.edad && p.edad + ' a', p.ingreso && dayN(p.ingreso)].filter(Boolean).join(' · '))}</span></span>
    <span class="pdx">${esc((p.dx || 'Sin diagnóstico').split('\n')[0])}</span>
    <span class="tags">${p.demo ? '<i>Ejemplo</i>' : ''}${a.length ? `<i class="r">${a.length} alerta${a.length > 1 ? 's' : ''}</i>` : ''}${dvaOn(p) ? '<i class="r">DVA</i>' : ''}${SUP.includes(p.vm.soporte) ? `<i>${esc(p.vm.soporte)}</i>` : ''}${pend ? `<i class="w">${pend} pend.</i>` : ''}</span></button>`;
  }).join('') || `<p class="muted">${q ? 'Sin resultados.' : 'Sin pacientes. Toca + Paciente.'}</p>`;
  $('nPt').textContent = live().length + (live().length === 1 ? ' paciente' : ' pacientes');
}
const TABS = [['res', 'Resumen'], ['evo', 'Evolución'], ['sv', 'Signos vitales'], ['hemo', 'Hemodinamia y VM'], ['bh', 'Balance'], ['lab', 'Laboratorio'], ['inv', 'Invasivos y ATB'], ['pend', 'Pendientes']];
const curPt = () => live().find(x => x.id === cur);
function renderDetail() {
  const p = curPt(), el = $('detail');
  document.body.classList.toggle('show-detail', !!p && view === 'detail');
  if (!p) { el.innerHTML = '<div class="empty"><h2>Selecciona un paciente</h2><p>o agrega uno con <b>+ Paciente</b>.</p></div>'; return; }
  const a = alerts(p);
  el.innerHTML = `<div class="dh"><button class="back" data-act="back">‹ Pacientes</button>
  <h2>Cama ${esc(p.cama || '?')} <small>${esc(p.ini)}${p.edad ? ' · ' + esc(p.edad) + ' años' : ''}${p.peso ? ' · ' + esc(p.peso) + ' kg' : ''}${p.ingreso ? ' · UTI ' + dayN(p.ingreso) : ''}</small></h2>
  ${p.demo ? '<p class="warn">Paciente de ejemplo para que veas cómo funciona. Elimínalo desde Resumen cuando quieras.</p>' : ''}
  ${a.length ? `<div class="badges">${a.map(x => `<span class="bd">${esc(x)}</span>`).join('')}</div>` : ''}</div>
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

function table(p, key) {
  const C = LIST[key], rows = p[key];
  if (!rows.length) return '<p class="muted">Sin registros.</p>';
  return `<div class="scroll"><table class="et"><thead><tr><th></th>${C.cols.map(c => `<th>${c.l}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) =>
    `<tr><td><button class="x" data-del="${key}" data-i="${i}" aria-label="Eliminar fila">✕</button></td>${C.cols.map(c => `<td>${cell(p, key, c, r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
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
    const w = p.ev.fecha && p.ev.fecha !== today();
    return `<section class="card"><div class="sh"><h3>Evolución del día <small>${p.ev.fecha ? 'del ' + dm(p.ev.fecha) : ''}</small></h3><div class="row" style="margin:0"><button data-act="newday">Nuevo día</button><button class="p" data-act="evo">Generar evolución</button></div></div>
    ${w ? `<p class="warn">La evolución de 24 h y el examen físico son del ${dm(p.ev.fecha)}. Si ya examinaste hoy, toca <b>Nuevo día</b>: borra esos campos y mantiene los planes.</p>` : ''}
    <div class="f">${fta(p, 'sint', 'Síntesis (una línea)', { rows: 2, ph: 'Paciente de __ años, cursando ___, día __ UTI…' })}${ftp(p, 'ev.h24', 'Evolución últimas 24 h', { rows: 3, ph: 'Subjetivo, eventos de la noche…' })}</div>
    <p class="muted">Signos vitales, balance, tratamiento, dispositivos, laboratorio, cultivos y pendientes se toman solos de las otras pestañas.</p></section>
    <section class="card"><h3>Examen físico <small>parte en blanco; "Normal" pega el texto estándar</small></h3><div class="f">${EF.map(([k, l]) => `<label class="full"><span class="sysh">${l}<button type="button" class="mini" data-norm="${k}">Normal</button></span><textarea data-path="ev.ef.${k}" rows="2">${esc(p.ev.ef[k] ?? '')}</textarea></label>`).join('')}</div></section>
    <section class="card"><h3>Planes y problemas <small>"Normal" pega tu texto estándar; revísalo siempre</small></h3><div class="f">${PL.map(([k, l]) => `<div class="full sysb"><span class="sysh"><b>${l}</b><button type="button" class="mini" data-npl="${k}">Normal</button></span>${k === 'hema' ? `<div class="f" style="margin:6px 0">${ftpIn(p, 'ev.tvp', 'Profilaxis TVP')}${ftpIn(p, 'ev.ue', 'Profilaxis úlcera por estrés')}</div>` : ''}${ftp(p, `ev.pl.${k}_p`, 'Evaluación', { rows: 2 })}${ftp(p, `ev.pl.${k}_plan`, 'Plan', { rows: 2 })}</div>`).join('')}<div class="full sysb"><span class="sysh"><b>Social</b><button type="button" class="mini" data-npl="social">Normal</button></span>${ftp(p, 'ev.social', '', { rows: 2 })}</div></div></section>
    <div class="row"><button class="p" data-act="evo">Generar evolución</button></div>`;
  },
  res: p => {
    const s = sofa(p);
    return `<section class="card"><h3>Datos del paciente</h3><div class="f">${fin(p, 'cama', 'Cama')}${fin(p, 'ini', 'Iniciales')}${fin(p, 'edad', 'Edad (años)', { n: 1 })}${fsel(p.sexo, 'data-f="sexo"', 'Sexo', [['', ''], ['M', 'Masculino'], ['F', 'Femenino']])}${fin(p, 'peso', 'Peso (kg)', { n: 1 })}${fin(p, 'talla', 'Talla (cm)', { n: 1 })}${fin(p, 'ingreso', 'Ingreso a UTI', { type: 'date' })}${fin(p, 'alergias', 'Alergias', { ph: 'No conocidas' })}
    ${fta(p, 'dx', 'Diagnósticos', { ph: 'Uno por línea' })}${fta(p, 'tto', 'Tratamiento', { rows: 4 })}${fta(p, 'nota', 'Evolución y plan')}</div></section>
    <section class="card"><h3>Ficha de ingreso <small>se llena una vez y se repite en cada evolución</small></h3><div class="f">${fin(p, 'prop', 'Proporcionalidad terapéutica', { ph: 'UPC' })}${fin(p, 'ingSua', 'Ingreso a SUA', { type: 'date' })}${fin(p, 'ingSala', 'Ingreso a sala', { type: 'date' })}
    ${ANT.filter(([k]) => k !== 'alergias').map(([k, l]) => ftp(p, 'ant.' + k, l, { rows: 2 })).join('')}${fta(p, 'motivo', 'Motivo de consulta', { rows: 2 })}${fta(p, 'anam', 'Anamnesis de ingreso', { rows: 4 })}${fta(p, 'labsIng', 'Laboratorios de ingreso', { rows: 3 })}</div></section>
    <section class="card"><h3>SOFA <span class="big">${s.total}</span><small>${s.n} de 6 componentes con datos</small></h3><div class="sofa">${s.parts.map(x => `<div class="${x.s >= 3 ? 'bad' : ''}"><small>${x.n}</small><b>${x.s ?? '—'}</b><span>${esc(x.t)}</span></div>`).join('')}</div>
    <p class="muted">Se calcula con el último dato de cada pestaña (SOFA clásico, Vincent 1996). Si faltan componentes, el total subestima la disfunción.</p></section>
    <div class="row"><button class="danger" data-act="delpt">Eliminar paciente (alta o traslado)</button></div>`;
  },
  sv: p => `<section class="card"><div class="sh"><h3>Controles</h3><button class="p" data-add="sv">+ Control</button></div>${spark(p)}${table(p, 'sv')}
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
  lab: p => `<section class="card"><div class="sh"><h3>Laboratorio</h3><button class="p" data-add="labs">+ Exámenes</button></div>${table(p, 'labs')}
    <p class="muted">Desliza la tabla hacia el lado. ↑ ↓ comparan con el examen anterior. Unidades: Crea, BUN y BT en mg/dL; lactato en mmol/L; plaquetas ×10³/µL. Los rangos en rojo son orientativos.</p></section>`,
  inv: p => `<section class="card"><div class="sh"><h3>Invasivos</h3><button class="p" data-add="inv">+ Dispositivo</button></div>${table(p, 'inv')}</section>
    <section class="card"><div class="sh"><h3>Antibióticos</h3><button class="p" data-add="atb">+ Antibiótico</button></div>${table(p, 'atb')}</section>
    <section class="card"><div class="sh"><h3>Cultivos</h3><button class="p" data-add="cult">+ Cultivo</button></div>${table(p, 'cult')}</section>`,
  pend: p => check(p, 'pend', 'Pendientes', 'Ej: TAC de tórax, niveles de vancomicina') +
    `<section class="card"><div class="sh"><h3>Interconsultas</h3><button class="p" data-add="ic">+ Interconsulta</button></div>${table(p, 'ic')}</section>` +
    check(p, 'alta', 'Pendiente para el alta de UTI', 'Ej: retiro de CVC', '<button data-act="sug">Lista sugerida</button>')
};

/* ============ eventos ============ */
$('list').addEventListener('click', e => { const b = e.target.closest('[data-pt]'); if (!b) return; cur = b.dataset.pt; view = 'detail'; renderAll(); window.scrollTo(0, 0); });
$('q').addEventListener('input', renderList);
$('addPt').addEventListener('click', () => { const p = newPt(); DB.pts.push(p); cur = p.id; tab = 'res'; view = 'detail'; touch(p); renderAll(); setTimeout(() => document.querySelector('[data-f="cama"]')?.focus(), 50); });
const D = $('detail');
D.addEventListener('change', e => {
  const t = e.target, p = curPt(); if (!p) return; const d = t.dataset;
  if (d.path) { setPath(p, d.path, t.value.trim()); if (d.path.startsWith('ev.') && !p.ev.fecha) p.ev.fecha = today(); touch(p); renderList(); return; }
  if (d.f) p[d.f] = t.value.trim();
  else if (d.o) p[d.o][d.k] = t.value.trim();
  else if (d.l) { const r = p[d.l][+d.i]; if (r) r[d.k] = t.value.trim(); }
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
  if (d.act === 'evo') { openEvo(p); return; }
  if (d.norm) { const ta = D.querySelector(`[data-path="ev.ef.${d.norm}"]`), put = () => { setPath(p, 'ev.ef.' + d.norm, normalTxt(d.norm, p)); if (!p.ev.fecha) p.ev.fecha = today(); touch(p); renderDetail(); };
    if (tv(ta?.value || p.ev.ef[d.norm])) confirmDlg('¿Reemplazar el texto?', 'Este sistema ya tiene texto escrito. Se reemplazará por el texto normal estándar.', put, 'Reemplazar', false); else put(); return; }
  if (d.npl) { const k = d.npl, paths = k === 'social' ? [['ev.social', 'social']] : [[`ev.pl.${k}_p`, k + '_p'], [`ev.pl.${k}_plan`, k + '_plan']];
    const put = () => { paths.forEach(([path, nk]) => { const t = normalPl(nk, p); if (t) setPath(p, path, t); }); if (!p.ev.fecha) p.ev.fecha = today(); touch(p); renderDetail(); };
    const has = paths.some(([path]) => tv(D.querySelector(`[data-path="${path}"]`)?.value || getPath(p, path)));
    if (has) confirmDlg('¿Reemplazar el texto?', 'Este sistema ya tiene evaluación o plan escritos. Se reemplazarán por tu texto normal.', put, 'Reemplazar', false); else put(); return; }
  if (d.act === 'newday') { confirmDlg('¿Empezar la evolución de hoy?', 'Se borran la evolución de 24 h y el examen físico. Se mantienen la síntesis, los planes y todo lo demás.', () => { p.ev.h24 = ''; p.ev.ef = {}; p.ev.fecha = today(); touch(p); renderAll(); }, 'Empezar día', false); return; }
  if (d.act === 'sug') { const have = new Set(p.alta.map(x => x.txt)); ALTA_SUG.forEach(t => have.has(t) || p.alta.push({ txt: t, done: false })); touch(p); renderAll(); return; }
  if (d.act === 'delpt') confirmDlg(`¿Eliminar la cama ${p.cama || '?'}?`, 'Se borrarán todos sus datos en este dispositivo y en Drive. No se puede deshacer.', () => {
    const i = DB.pts.indexOf(p); DB.pts[i] = { id: p.id, deleted: true, upd: Date.now() }; DB.sync.dirty = true; cur = null; view = 'list'; persist(); scheduleSync(); setStatus(); renderAll(); });
});
D.addEventListener('submit', e => { e.preventDefault(); const f = e.target, k = f.dataset.addc, p = curPt(); if (!k || !p) return; const v = f.querySelector('input').value.trim(); if (!v) return; p[k].push({ txt: v, done: false }); touch(p); renderAll(); document.querySelector(`[data-addc="${k}"] input`)?.focus(); });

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

/* Entrega de turno */
function handoff() {
  const ps = live().filter(p => !p.demo).sort(byCama), list = ps.length ? ps : live().sort(byCama);
  return list.map(p => {
    const s = lastSV(p), a = alerts(p), sf = sofa(p), L = [];
    L.push(`CAMA ${p.cama || '?'}${p.ini ? ' – ' + p.ini : ''}${p.edad ? ', ' + p.edad + ' a' : ''}${p.sexo ? ' ' + p.sexo : ''}${p.peso ? ', ' + p.peso + ' kg' : ''}${p.ingreso ? ' · UTI ' + dayN(p.ingreso) : ''}`);
    if (p.dx) L.push('Dg: ' + p.dx.split('\n').filter(Boolean).join('; '));
    if (p.alergias) L.push('Alergias: ' + p.alergias);
    if (s) L.push(`SV ${hm(s.t)}: ` + [s.pas && `PA ${s.pas}/${s.pad || '?'} (PAM ${pamOf(s) ?? '?'})`, s.fc && 'FC ' + s.fc, s.fr && 'FR ' + s.fr, s.temp && 'T° ' + s.temp, s.sat && 'Sat ' + s.sat + '%', s.hgt && 'HGT ' + s.hgt].filter(Boolean).join(' · '));
    const dv = p.dva.filter(r => num(r.vel) > 0); if (dv.length) L.push('DVA: ' + dv.map(r => r.droga + ' ' + dvaTxt(r, p)).join('; '));
    if (p.vm.soporte) L.push('Soporte: ' + [p.vm.soporte, p.vm.modo, p.vm.fio2 && 'FiO₂ ' + p.vm.fio2 + '%', p.vm.peep && 'PEEP ' + p.vm.peep, p.vm.vt && 'Vt ' + p.vm.vt, pafi(p) != null && 'PaFi ' + pafi(p)].filter(Boolean).join(', '));
    const se = [p.sed.rass !== '' && 'RASS ' + p.sed.rass, p.sed.cam && 'CAM-ICU ' + p.sed.cam.toLowerCase(), p.sed.gcs && 'GCS ' + p.sed.gcs, p.sed.sedo].filter(Boolean); if (se.length) L.push('Neuro: ' + se.join(', '));
    const b = p.bh[0]; if (b) L.push(`BH ${dm(b.fecha)}: ${sgn(balOf(b))} mL (acum ${sgn(acum(p, 0))})` + (diuKg(b, p) != null ? `, diuresis ${fmt(diuKg(b, p), 2)} mL/kg/h` : ''));
    if (p.atb.length) L.push('ATB: ' + p.atb.map(r => `${r.nombre || '?'} ${dayN(r.inicio)}`).join('; '));
    if (p.inv.length) L.push('Invasivos: ' + p.inv.map(r => `${r.tipo}${r.sitio ? ' ' + r.sitio : ''} ${dayN(r.fecha)}`).join('; '));
    const cp = p.cult.filter(r => !r.res); if (cp.length) L.push('Cultivos pendientes: ' + cp.map(r => `${r.tipo} (${dm(r.fecha)})`).join('; '));
    const cr = p.cult.filter(r => r.res); if (cr.length) L.push('Cultivos: ' + cr.map(r => `${r.tipo}: ${r.res}`).join('; '));
    const lb = p.labs[0]; if (lb) { const v = LABS.filter(x => num(lb[x.k]) != null).map(x => `${x.l} ${lb[x.k]}`); if (v.length) L.push(`Lab ${dm(lb.fecha)}${lb.hora ? ' ' + lb.hora : ''}: ${v.join(', ')}`); }
    if (sf.n) L.push(`SOFA ${sf.total}${sf.n < 6 ? ` (${sf.n}/6 componentes)` : ''}`);
    if (a.length) L.push('⚠ ' + a.join(', '));
    if (p.tto) L.push('Tto: ' + p.tto.split('\n').filter(Boolean).join('; '));
    if (p.nota) L.push('Plan: ' + p.nota);
    const pe = p.pend.filter(x => !x.done); if (pe.length) L.push('Pendientes:\n' + pe.map(x => '  ☐ ' + x.txt).join('\n'));
    const ic = p.ic.filter(x => x.estado !== 'Respondida'); if (ic.length) L.push('IC: ' + ic.map(x => `${x.esp || '?'} (${x.estado.toLowerCase()})`).join('; '));
    const al = p.alta.filter(x => !x.done); if (al.length) L.push('Para el alta:\n' + al.map(x => '  ☐ ' + x.txt).join('\n'));
    return L.join('\n');
  }).join('\n\n———\n\n') || 'Sin pacientes.';
}
$('handBtn').addEventListener('click', () => {
  openDlg(head('Entrega de turno') + `<textarea class="out-t" id="hoT" aria-label="Entrega de turno"></textarea><div class="row" style="justify-content:flex-end"><button class="p" id="hoC">Copiar</button></div>`);
  $('hoT').value = handoff(); $('hoC').addEventListener('click', () => copyText($('hoT').value));
});

/* Calculadoras */
const sel = (name, l, opts) => `<label>${l}<select name="${name}">${opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>`;
const inp = (name, l, v = '') => `<label>${l}<input name="${name}" inputmode="decimal" value="${esc(v)}"></label>`;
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
  <section class="card"><h3>Firma de la evolución</h3><div class="f"><label>Tu nombre (INT.)<input id="cInt" value="${esc(DB.cfg.int || '')}"></label><label>Servicio<input id="cServ" value="${esc(DB.cfg.serv || '')}"></label></div></section>
  <section class="card"><h3>Textos normales</h3><p class="muted">Los textos que pega el botón "Normal" en examen físico y planes. Escribe "o/a" (orientado/a) y la app lo ajusta al sexo del paciente.</p><button id="nrmB">Editar textos normales</button></section>
  <section class="card"><h3>Respaldo manual</h3><div class="row"><button id="expB">Descargar respaldo</button><label class="p" style="display:inline-flex;align-items:center;padding:0 14px;border-radius:10px;min-height:44px;background:var(--pri);color:#fff;font-weight:600;cursor:pointer">Importar respaldo<input type="file" id="impF" accept=".json,application/json" hidden></label></div></section>
  <section class="card"><h3>Borrar datos de este dispositivo</h3><p class="muted">Útil al terminar la rotación. No borra el archivo en Drive.</p><button class="danger" id="wipeB">Borrar todo</button></section>`);
  const saveCid = () => { DB.cfg.clientId = $('cid').value.trim(); persist(); };
  $('cid').addEventListener('change', saveCid);
  $('nrmB').addEventListener('click', openNorm);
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
  const ta = (g, k, l) => `<label class="full">${l}<textarea data-nrm="${g}.${k}" rows="3">${esc(normRaw(g, k))}</textarea></label>`;
  openDlg(head('Textos normales') + `<p class="muted">Se guardan solos al salir de cada campo y se sincronizan con Drive.</p>
  <section class="card"><h3>Examen físico</h3><div class="f">${EF.map(([k, l]) => ta('ef', k, l)).join('')}</div></section>
  <section class="card"><h3>Planes y problemas</h3><div class="f">${PL.map(([k, l]) => ta('pl', k + '_p', l + ' — evaluación') + ta('pl', k + '_plan', l + ' — plan')).join('')}${ta('pl', 'social', 'Social')}</div></section>
  <div class="row" style="justify-content:space-between"><button class="danger" id="nrmR">Restaurar textos originales</button><button class="p" data-close>Listo</button></div>`);
  dlg.onchange = e => { const t = e.target; if (!t.dataset.nrm) return; const [g, k] = t.dataset.nrm.split('.'); DB.cfg.nrm = DB.cfg.nrm || {}; DB.cfg.nrm[g] = DB.cfg.nrm[g] || {}; DB.cfg.nrm[g][k] = t.value.trim(); DB.cfg.nrmUpd = Date.now(); DB.sync.dirty = true; persist(); scheduleSync(); toast('Texto guardado'); };
  $('nrmR').addEventListener('click', () => confirmDlg('¿Restaurar los textos originales?', 'Se pierden los cambios que hiciste a los textos normales.', () => { DB.cfg.nrm = {}; DB.cfg.nrmUpd = Date.now(); DB.sync.dirty = true; persist(); scheduleSync(); toast('Textos originales restaurados'); }, 'Restaurar'));
}

/* ============ Google Drive ============ */
const SCOPE = 'https://www.googleapis.com/auth/drive.file', FILE = 'uti-pase-datos.json';
const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');
const tok = () => { const s = DB.sync; return s.token && s.exp > Date.now() + 60000 ? s.token : null; };
function connect() {
  const cid = (DB.cfg.clientId || window.UTI_CONFIG?.clientId || '').trim();
  if (!cid) { openSettings(); toast('Primero pega tu Client ID de Google'); return; }
  if (!navigator.onLine) { toast('Sin conexión a internet'); return; }
  const st = uid(); try { localStorage.setItem('uti-oauth-state', st); } catch (e) {}
  persist();
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: cid, redirect_uri: redirectUri(), response_type: 'token', scope: SCOPE, include_granted_scopes: 'true', state: st });
}
function handleRedirect() {
  const h0 = location.hash; if (!/access_token=|error=/.test(h0)) return false;
  const h = new URLSearchParams(h0.slice(1)); history.replaceState(null, '', location.pathname + location.search);
  let st = null; try { st = localStorage.getItem('uti-oauth-state'); localStorage.removeItem('uti-oauth-state'); } catch (e) {}
  if (h.get('error')) { toast('Google no autorizó la conexión (' + h.get('error') + ')'); return false; }
  if (!st || h.get('state') !== st) { toast('Respuesta de Google no válida. Intenta de nuevo.'); return false; }
  DB.sync.token = h.get('access_token'); DB.sync.exp = Date.now() + (+h.get('expires_in') || 3600) * 1000; DB.sync.on = true; persist(); return true;
}
async function api(url, o = {}) {
  const r = await fetch(url, { ...o, headers: { Authorization: 'Bearer ' + tok(), ...(o.headers || {}) } });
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
    if (remote && remote.nrm && (remote.nrm.upd || 0) > (DB.cfg.nrmUpd || 0)) { DB.cfg.nrm = remote.nrm.data || {}; DB.cfg.nrmUpd = remote.nrm.upd; persist(); changed = true; }
    const body = JSON.stringify({ app: 'uti-pase', v: 1, saved: Date.now(), pts: DB.pts.filter(p => !p.demo), nrm: { data: DB.cfg.nrm || {}, upd: DB.cfg.nrmUpd || 0 } });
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
function setStatus(force) {
  const b = $('syncBtn'), s = DB.sync; let st, t;
  if (force === 'busy') { st = 'busy'; t = 'Sincronizando…'; }
  else if (!s.on) { st = 'off'; t = 'Drive: no conectado'; }
  else if (!navigator.onLine) { st = 'exp'; t = 'Sin internet' + (s.dirty ? ' · cambios sin subir' : ''); }
  else if (!tok()) { st = 'exp'; t = 'Drive: tocar para reconectar' + (s.dirty ? ' · cambios sin subir' : ''); }
  else if (stErr) { st = 'err'; t = 'Drive: error, reintentar'; }
  else { st = 'ok'; t = s.dirty ? 'Drive: guardando…' : 'Drive ✓ ' + (s.last ? new Date(s.last).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : ''); }
  b.dataset.st = st; b.textContent = t;
}
$('syncBtn').addEventListener('click', () => DB.sync.on ? sync(true) : openSettings());
addEventListener('online', () => { setStatus(); scheduleSync(); });
addEventListener('offline', () => setStatus());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { setStatus(); if (DB.sync.on && tok()) sync(false); } });
setInterval(setStatus, 60000);

/* ============ inicio ============ */
const fromGoogle = handleRedirect();
if (innerWidth >= 900) { const f = live().sort(byCama)[0]; if (f) cur = f.id; }
renderAll(); setStatus();
if (fromGoogle) { toast('Conectado con Google Drive'); sync(false); } else if (DB.sync.on && tok()) sync(false);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
