'use strict';
// Seguridad: PIN de 6 dígitos con cifrado AES-GCM (clave derivada con PBKDF2) en "mi dispositivo",
// y modo "equipo compartido" que no guarda nada en el equipo más allá de la pestaña abierta.
(() => {
const KP = 'uti-pase-v1', KE = 'uti-pase-enc', KM = 'uti-mode', KT = 'uti-lock-min', KF = 'uti-fails', KW = 'uti-wait';
const ITER = 600000, te = new TextEncoder(), td = new TextDecoder();
const toB64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => localStorage.setItem(k, v), del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
const ss = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => sessionStorage.setItem(k, v), del: k => { try { sessionStorage.removeItem(k); } catch (e) {} } };

async function derive(pin, salt) {
  const base = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encWith(k, s, txt) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, te.encode(txt));
  return JSON.stringify({ v: 1, it: ITER, salt: toB64(s), iv: toB64(iv), ct: toB64(ct) });
}
async function tryDecrypt(pin) {
  const e = JSON.parse(ls.get(KE)), s = fromB64(e.salt), k = await derive(pin, s);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(e.iv) }, k, fromB64(e.ct));
  return { k, s, txt: td.decode(pt) };
}

let mode = null, key = null, salt = null, plain = null, chain = Promise.resolve(), started = false, last = Date.now();
const lockMin = () => +(ls.get(KT) || 10);

function saveErr() { const t = document.getElementById('toast'); if (t) { t.textContent = 'No se pudo guardar en este dispositivo'; t.hidden = false; } }
window.UTI_STORE = {
  mode: () => mode,
  load: () => plain,
  save: txt => {
    if (mode === 'shared') { try { ss.set(KP, txt); } catch (e) { saveErr(); } return; }
    plain = txt;
    chain = chain.then(async () => ls.set(KE, await encWith(key, salt, txt))).catch(saveErr);
  },
  flush: () => chain,
  lockMin, setLockMin: m => ls.set(KT, String(m)),
  lock: () => lock(),
  changePin: () => screenChange(),
  endShared: () => endShared('Saliste de la sesión.'),
  toShared: async () => { await settle(); [KE, KP, KM, KF, KW].forEach(ls.del); ss.set(KM, 'shared'); location.reload(); },
  toOwn: async () => { await settle(); ss.set('uti-migrate', ss.get(KP) || ''); ss.del(KM); ss.del(KP); location.reload(); }
};

async function settle() { try { document.activeElement?.blur?.(); } catch (e) {} await new Promise(r => setTimeout(r, 80)); await chain; }
async function lock() { if (mode !== 'own' || !started) return; await settle(); location.reload(); }
async function endShared(msg) {
  if (mode !== 'shared') return;
  await settle();
  let ok = true;
  if (window.UTI_SYNC_NOW) { try { ok = await Promise.race([window.UTI_SYNC_NOW(), new Promise(r => setTimeout(() => r(false), 10000))]); } catch (e) { ok = false; } }
  try { sessionStorage.clear(); } catch (e) {}
  ss.set('uti-ended', JSON.stringify({ msg, ok }));
  location.reload();
}

// inactividad
['pointerdown', 'keydown', 'input', 'scroll', 'touchstart'].forEach(e => addEventListener(e, () => { last = Date.now(); }, { passive: true, capture: true }));
function checkIdle() { if (started && Date.now() - last > lockMin() * 60000) { if (mode === 'own') lock(); else endShared(`Sesión cerrada tras ${lockMin()} minutos sin uso.`); } }
setInterval(checkIdle, 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkIdle(); });

/* ---------- pantallas ---------- */
let root;
function show(html) {
  if (!root) { root = document.createElement('div'); root.id = 'lockScr'; document.body.appendChild(root); }
  root.innerHTML = `<div class="lk">${html}</div>`; root.hidden = false; document.body.classList.add('locked');
}
function hide() { if (root) { root.hidden = true; root.innerHTML = ''; } document.body.classList.remove('locked'); }
const logo = '<img src="icon-192.png" alt="" width="64" height="64" style="border-radius:16px">';
const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// teclado de PIN reutilizable
function pinPad(title, sub, onDone, extra = '', after = null) {
  show(`${logo}<h1>${escH(title)}</h1><p class="lks" id="lkSub">${escH(sub)}</p>
    <div class="dots" id="dots">${'<i></i>'.repeat(6)}</div><p class="lke" id="lkErr" role="alert"></p>
    <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}<span></span><button type="button" data-n="0">0</button><button type="button" data-n="del" aria-label="Borrar">⌫</button></div>${extra}`);
  let v = '', busy = false;
  const draw = () => document.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i < v.length));
  const push = async n => {
    if (busy) return;
    if (n === 'del') v = v.slice(0, -1); else if (v.length < 6) v += n;
    draw();
    if (v.length === 6) { busy = true; const pin = v; const r = await onDone(pin, msg => { v = ''; draw(); document.getElementById('lkErr').textContent = msg; const d = document.getElementById('dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); }); busy = false; if (r === 'reset') { v = ''; draw(); } }
  };
  root.querySelectorAll('.pad button').forEach(b => b.addEventListener('click', () => push(b.dataset.n)));
  if (after) after();
  const kh = e => { if (root.hidden) return; if (/^\d$/.test(e.key)) push(e.key); else if (e.key === 'Backspace') push('del'); };
  document.removeEventListener('keydown', window.__lkKey || (() => {})); window.__lkKey = kh; document.addEventListener('keydown', kh);
}
const status = t => { const s = document.getElementById('lkSub'); if (s) s.textContent = t; };

function screenChoose() {
  show(`${logo}<h1>Pase UTI</h1><p class="lks">¿Dónde estás usando la app?</p>
    <div class="ch"><button type="button" id="chOwn"><b>Mi dispositivo</b><span>Mi iPad o mi computador. Los datos se guardan cifrados aquí, protegidos con un PIN.</span></button>
    <button type="button" id="chSh"><b>Equipo compartido</b><span>Un PC del hospital o de otra persona. No se guarda nada en el equipo: trabajas directo con tu Drive.</span></button></div>`);
  document.getElementById('chOwn').onclick = () => screenSetPin(null);
  document.getElementById('chSh').onclick = () => { ss.set(KM, 'shared'); mode = 'shared'; plain = null; start(); };
}

function screenSetPin(migrateTxt) {
  let first = '';
  const ask = () => pinPad(first ? 'Confirma tu PIN' : 'Crea tu PIN', first ? 'Escríbelo de nuevo' : (migrateTxt ? 'Tus pacientes se van a cifrar en este dispositivo. Elige un PIN de 6 números.' : 'Elige un PIN de 6 números para proteger tus pacientes en este dispositivo.'), async (pin, err) => {
    if (!first) { if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) { err('Ese PIN es muy fácil de adivinar. Elige otro.'); return; } first = pin; ask(); return; }
    if (pin !== first) { first = ''; ask(); setTimeout(() => { const e = document.getElementById('lkErr'); if (e) e.textContent = 'Los PIN no coincidieron. Empieza de nuevo.'; }, 0); return; }
    status('Protegiendo tus datos…');
    try {
      salt = crypto.getRandomValues(new Uint8Array(16)); key = await derive(pin, salt);
      const txt = migrateTxt || ls.get(KP) || JSON.stringify({ pts: [], cfg: {}, sync: {} });
      ls.set(KE, await encWith(key, salt, txt));
      const chk = await tryDecrypt(pin); if (chk.txt !== txt) throw new Error('verificación');
      ls.set(KM, 'own'); [KF, KW].forEach(ls.del);
      mode = 'own'; plain = txt; start(); ls.del(KP); ss.del('uti-migrate');
    } catch (e) { first = ''; ask(); setTimeout(() => { const x = document.getElementById('lkErr'); if (x) x.textContent = 'No se pudo cifrar en este dispositivo (' + e.message + ').'; }, 0); }
  });
  ask();
}

function mergeLeftover(txt) {
  const raw = ls.get(KP); if (!raw) return txt;
  try {
    const a = JSON.parse(txt), b = JSON.parse(raw); if (!b || !Array.isArray(b.pts)) return txt;
    const m = new Map((a.pts || []).map(p => [p.id, p]));
    b.pts.forEach(p => { const o = m.get(p.id); if (p && p.id && (!o || (p.upd || 0) > (o.upd || 0))) m.set(p.id, p); });
    a.pts = [...m.values()]; if (b.sync && (b.sync.last || 0) > ((a.sync || {}).last || 0)) a.sync = b.sync; return JSON.stringify(a);
  } catch (e) { return txt; }
}
function screenUpdating() {
  show(`${logo}<h1>Actualizando Pase UTI</h1><p class="lks">Se cargó una mezcla de la versión nueva y la anterior. Tus datos no se tocaron.</p><p class="lks">Cierra la app y vuelve a abrirla en unos minutos. En un computador puedes forzar la recarga con <b>Ctrl + Shift + R</b> (en Mac, <b>Cmd + Shift + R</b>).</p><div class="ch"><button type="button" id="lkRe"><b>Reintentar ahora</b><span>Recargar la página</span></button></div>`);
  document.getElementById('lkRe').onclick = () => location.reload();
}
function screenUnlock() {
  pinPad('Pase UTI', 'Ingresa tu PIN', async (pin, err) => {
    const wait = +(ls.get(KW) || 0) - Date.now();
    if (wait > 0) { err(`Demasiados intentos. Espera ${Math.ceil(wait / 1000)} s.`); return; }
    status('Verificando…');
    try { const r = await tryDecrypt(pin); key = r.k; salt = r.s; plain = mergeLeftover(r.txt); [KF, KW].forEach(ls.del); mode = 'own'; if (plain !== r.txt) ls.set(KE, await encWith(key, salt, plain)); start(); ls.del(KP); }
    catch (e) {
      const f = +(ls.get(KF) || 0) + 1; ls.set(KF, String(f));
      if (f >= 5) { const s = 30 * 2 ** (f - 5); ls.set(KW, String(Date.now() + s * 1000)); err(`PIN incorrecto. Espera ${s} s para reintentar.`); }
      else err(`PIN incorrecto (${f} de 5 intentos antes de esperar).`);
      status('Ingresa tu PIN');
    }
  }, `<button type="button" class="lkl" id="lkForgot">Olvidé mi PIN</button>`);
  document.getElementById('lkForgot').onclick = () => {
    if (!confirm('¿Olvidaste tu PIN?\n\nSe borrarán los datos cifrados de este dispositivo; no se pueden recuperar sin el PIN. Tus pacientes siguen en tu Google Drive: después de crear un PIN nuevo, conecta Drive y vuelven.')) return;
    [KE, KP, KM, KF, KW].forEach(ls.del); location.reload();
  };
}

function screenChange() {
  let step = 0, np = '';
  const back = () => { hide(); started = true; last = Date.now(); };
  const cancel = () => { const c = document.getElementById('lkCancel'); if (c) c.onclick = back; };
  const run = () => pinPad(['Cambiar PIN', 'PIN nuevo', 'Confirma el PIN nuevo'][step], ['Ingresa tu PIN actual', 'Elige 6 números', 'Escríbelo de nuevo'][step], async (pin, err) => {
    if (step === 0) { status('Verificando…'); try { await tryDecrypt(pin); step = 1; run(); } catch (e) { err('PIN incorrecto.'); status('Ingresa tu PIN actual'); } return; }
    if (step === 1) { if (/^(\d)\1{5}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) { err('Ese PIN es muy fácil de adivinar.'); return; } np = pin; step = 2; run(); return; }
    if (pin !== np) { step = 1; run(); setTimeout(() => { const e = document.getElementById('lkErr'); if (e) e.textContent = 'No coincidieron. Elige el PIN nuevo otra vez.'; }, 0); return; }
    status('Guardando…'); await chain;
    const s2 = crypto.getRandomValues(new Uint8Array(16)), k2 = await derive(np, s2);
    ls.set(KE, await encWith(k2, s2, plain)); salt = s2; key = k2; back();
    const t = document.getElementById('toast'); if (t) { t.textContent = 'PIN cambiado'; t.hidden = false; setTimeout(() => t.hidden = true, 3000); }
  }, `<button type="button" class="lkl" id="lkCancel">Cancelar</button>`, cancel);
  started = false; run();
}

function screenEnded(info) {
  show(`${logo}<h1>Sesión cerrada</h1><p class="lks">${escH(info.msg)} No quedó ningún paciente guardado en este equipo.</p>
    ${info.ok ? '' : '<p class="lke">Algunos cambios de los últimos minutos podrían no haberse subido a Drive (sin conexión o la conexión con Google había vencido).</p>'}
    <p class="lks">Si este equipo no es tuyo, <b>cierra también tu sesión de Google</b> y cierra la pestaña.</p>
    <div class="ch"><button type="button" id="lkAgain"><b>Volver a entrar</b><span>Iniciar otra sesión en modo equipo compartido</span></button></div>`);
  document.getElementById('lkAgain').onclick = () => { ss.set(KM, 'shared'); location.reload(); };
}

function start() { hide(); started = true; last = Date.now(); window.UTI_START(); }

function boot() {
  if (typeof window.UTI_START !== 'function') return screenUpdating();
  const ended = ss.get('uti-ended');
  if (ended) { ss.del('uti-ended'); let i = { msg: 'Saliste de la sesión.', ok: true }; try { i = JSON.parse(ended); } catch (e) {} return screenEnded(i); }
  if (ss.get(KM) === 'shared') { mode = 'shared'; plain = ss.get(KP); return start(); }
  const mig = ss.get('uti-migrate'); if (mig != null) return screenSetPin(mig || null);
  if (ls.get(KE)) { mode = 'own'; return screenUnlock(); }
  if (ls.get(KP)) return screenSetPin(null);
  return screenChoose();
}
if (!window.crypto || !crypto.subtle) { document.addEventListener('DOMContentLoaded', () => show(`${logo}<h1>Pase UTI</h1><p class="lks">Este navegador no permite cifrar los datos. Ábrela en Safari, Chrome o Edge actualizados, desde la dirección https.</p>`)); }
else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
