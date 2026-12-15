'use strict';
/* HUCSH OPD Information Management System - front-end prototype (HTML/CSS/JS only).
   Data is kept in the browser (localStorage). No server, no real patient data. */
const DEPTS = { IM: 'Internal Medicine', PD: 'Pediatrics', GO: 'Gynecology & Obstetrics', SU: 'Surgery', OP: 'Ophthalmology' };
const PR = { 1: 'Emergency', 2: 'Urgent / vulnerable', 3: 'Appointment', 4: 'Walk-in' };
const USERS = {
  clerk: { pw: 'clerk123', role: 'clerk', name: 'Registration Clerk' }, nurse: { pw: 'nurse123', role: 'nurse', name: 'Triage Nurse' },
  doctor: { pw: 'doctor123', role: 'doctor', name: 'Dr. Consultant' }, lab: { pw: 'lab123', role: 'lab', name: 'Lab Technician' },
  pharmacy: { pw: 'pharm123', role: 'pharmacy', name: 'Pharmacist' }, manager: { pw: 'mgr123', role: 'manager', name: 'OPD Manager' },
  admin: { pw: 'admin123', role: 'admin', name: 'System Administrator' } };
const MENU = { clerk: ['dash', 'register', 'patients', 'appts', 'checkin'], nurse: ['dash', 'triage'], doctor: ['dash', 'consult'], lab: ['lab'],
  pharmacy: ['pharmacy'], manager: ['dash', 'reports'], admin: ['dash', 'users', 'reports'] };
const LABEL = { dash: 'Dashboard', register: 'Register patient', patients: 'Patients', appts: 'Appointments', checkin: 'Check-in and ticket',
  triage: 'Triage', consult: 'Consultation', lab: 'Laboratory', pharmacy: 'Pharmacy', reports: 'Reports', users: 'Users and audit log' };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const hm = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-');
const mins = (a, b) => (a && b ? Math.round((b - a) / 60000) : null);
const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
let db, S = { user: null, view: 'dash', dept: 'IM' };

function seed() {
  return { seq: {}, audit: [], tickets: [],
    patients: [{ mrn: 'HU-10001', name: 'Abebe Kebede', sex: 'M', age: 45, phone: '0911000001', woreda: 'Hawassa' },
      { mrn: 'HU-10002', name: 'Tigist Alemu', sex: 'F', age: 28, phone: '0911000002', woreda: 'Hawassa Zuria' },
      { mrn: 'HU-10003', name: 'Dawit Tadesse', sex: 'M', age: 3, phone: '', woreda: 'Shashemene' },
      { mrn: 'HU-10004', name: 'Almaz Bekele', sex: 'F', age: 70, phone: '0911000004', woreda: 'Dale' }],
    appts: [{ id: 1, mrn: 'HU-10002', dept: 'GO', date: today(), time: '09:00', status: 'BOOKED' },
      { id: 2, mrn: 'HU-10003', dept: 'PD', date: today(), time: '09:30', status: 'BOOKED' }] };
}
try { db = JSON.parse(localStorage.getItem('hucsh_opd')) || seed(); } catch (e) { db = seed(); }
const save = () => { try { localStorage.setItem('hucsh_opd', JSON.stringify(db)); } catch (e) { /* storage unavailable */ } };
const log = (a) => { db.audit.unshift({ t: Date.now(), u: S.user ? S.user.name : '-', a }); db.audit = db.audit.slice(0, 60); };
function toast(m, err) { const t = $('#toast'); t.textContent = m; t.className = 'show' + (err ? ' err' : ''); clearTimeout(toast.h); toast.h = setTimeout(() => (t.className = ''), 2600); }
const pat = (m) => db.patients.find((p) => p.mrn === m) || { name: '(unknown)', age: 0 };
const tk = (id) => db.tickets.find((t) => t.id === +id);
const waiting = (d) => db.tickets.filter((t) => t.dept === d && t.stage === 'waiting').sort((a, b) => a.prio - b.prio || a.tin - b.tin);
const deptSel = (id, v) => `<select id="${id}">${Object.entries(DEPTS).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
const tag = (p) => `<span class="tag p${p}">${PR[p]}</span>`;
const tbl = (h, r, empty) => (r.length ? `<table><thead><tr>${h.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.join('')}</tbody></table>` : `<div class="empty">${empty}</div>`);

/* ---------- actions ---------- */
function login() {
  const u = USERS[$('#lu').value];
  if (u && u.pw === $('#lp').value) { S.user = u; S.view = MENU[u.role][0]; log('Login'); save(); render(); } else toast('Wrong username or password. Check the demo accounts below the form.', true);
}
function logout() { log('Logout'); save(); S.user = null; render(); }
function go(v) { S.view = v; render(); }
function resetDemo() { if (confirm('Delete all demo data and start again?')) { db = seed(); save(); toast('Demo data reset'); render(); } }
function register() {
  const n = $('#rn').value.trim(), age = +$('#ra').value;
  if (!n || !(age >= 0) || $('#ra').value === '') return toast('Enter the patient name and age.', true);
  const mrn = 'HU-' + (10001 + db.patients.length);
  db.patients.push({ mrn, name: n, sex: $('#rs').value, age, phone: $('#rp').value.trim(), woreda: $('#rw').value.trim() });
  log('Registered ' + mrn); save(); toast('Registered. MRN: ' + mrn); render();
}
function bookAppt() {
  const m = $('#am').value.trim().toUpperCase();
  if (!db.patients.some((p) => p.mrn === m)) return toast('MRN not found. Search the patient first.', true);
  if (!$('#ad').value || !$('#at').value) return toast('Choose a date and time.', true);
  const d = $('#adp').value;
  if (db.appts.some((a) => a.dept === d && a.date === $('#ad').value && a.time === $('#at').value && a.status === 'BOOKED')) return toast('That slot is already booked. Choose another time.', true);
  db.appts.push({ id: Date.now(), mrn: m, dept: d, date: $('#ad').value, time: $('#at').value, status: 'BOOKED' });
  log('Booked appointment ' + m); save(); toast('Appointment booked'); render();
}
function apptStatus(id, s) { db.appts.find((a) => a.id === id).status = s; save(); render(); }
function checkIn(m, d, quiet) {
  m = (m || $('#cm').value).trim().toUpperCase(); d = d || $('#cd').value;
  const p = db.patients.find((x) => x.mrn === m);
  if (!p) return toast('MRN not found. Register the patient first.', true);
  if (db.tickets.some((t) => t.mrn === m && t.dept === d && !['done', 'emergency'].includes(t.stage))) return toast('This patient already has an active ticket in this department.', true);
  const ap = db.appts.find((a) => a.mrn === m && a.dept === d && a.date === today() && a.status === 'BOOKED');
  if (ap) ap.status = 'CHECKED_IN';
  let prio = ap ? 3 : 4; if (p.age < 5 || p.age >= 65) prio = 2;
  db.seq[d] = (db.seq[d] || 0) + 1;
  const t = { id: Date.now(), no: d + '-' + String(db.seq[d]).padStart(3, '0'), mrn: m, dept: d, prio, stage: 'triage', tin: Date.now() };
  db.tickets.push(t); log('Check-in ' + t.no); save(); S.last = t.id; render();
}
function triage(id) {
  const t = tk(id); t.triage = { temp: $('#tm' + id).value, bp: $('#bp' + id).value, pulse: $('#pu' + id).value, cc: $('#cc' + id).value };
  t.prio = +$('#pr' + id).value; t.stage = 'waiting'; t.ttri = Date.now(); log('Triage ' + t.no); save(); toast('Sent to ' + DEPTS[t.dept] + ' queue'); render();
}
function emergency(id) { const t = tk(id); t.prio = 1; t.stage = 'emergency'; t.tend = Date.now(); log('Emergency referral ' + t.no); save(); toast('Referred to Emergency Department'); render(); }
const cur = () => db.tickets.find((t) => t.dept === S.dept && t.stage === 'consult');
function callNext() {
  if (cur()) return toast('Finish the current patient first.', true);
  const q = waiting(S.dept); if (!q.length) return toast('No patients waiting.');
  q[0].stage = 'consult'; q[0].tcall = q[0].tcall || Date.now(); log('Called ' + q[0].no); save(); render();
}
function orderLab() { const t = cur(), v = $('#lt').value.trim(); if (!v) return toast('Enter the tests to order.', true); t.lab = { tests: v, done: false }; t.notes = $('#nt').value; t.stage = 'lab'; log('Lab order ' + t.no); save(); toast('Sent to laboratory'); render(); }
function addRx() { const t = cur(), d = $('#rd').value.trim(); if (!d) return toast('Enter the medicine, dose and duration.', true); (t.rx = t.rx || []).push(d); t.notes = $('#nt').value; save(); render(); }
function finish() {
  const t = cur(); t.notes = $('#nt').value; t.tend = Date.now();
  const f = $('#fu').value; if (f) db.appts.push({ id: Date.now(), mrn: t.mrn, dept: t.dept, date: f, time: '09:00', status: 'BOOKED' });
  t.stage = t.rx && t.rx.length ? 'pharmacy' : 'done'; log('Finished ' + t.no); save(); toast('Visit completed'); render();
}
function labDone(id) { const t = tk(id); t.lab.done = true; t.stage = 'waiting'; t.prio = Math.min(t.prio, 2); log('Lab done ' + t.no); save(); toast('Patient returned to doctor queue'); render(); }
function dispense(id) { const t = tk(id); t.stage = 'done'; t.tdisp = Date.now(); log('Dispensed ' + t.no); save(); toast('Dispensed. Visit closed.'); render(); }
function csv() {
  const rows = [['Ticket', 'MRN', 'Department', 'Priority', 'Stage', 'Check-in', 'Called', 'Waiting (min)']].concat(db.tickets.map((t) => [t.no, t.mrn, DEPTS[t.dept], PR[t.prio], t.stage, hm(t.tin), hm(t.tcall), mins(t.tin, t.tcall) ?? '']));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' })); a.download = 'opd_report.csv'; a.click();
}

/* ---------- views ---------- */
const V = {};
V.dash = () => {
  const T = db.tickets, w = T.filter((t) => t.tcall).map((t) => mins(t.tin, t.tcall));
  const rows = Object.entries(DEPTS).map(([k, n]) => `<tr><td>${n}</td><td>${T.filter((t) => t.dept === k && ['triage', 'waiting'].includes(t.stage)).length}</td><td>${T.filter((t) => t.dept === k && ['consult', 'lab', 'pharmacy'].includes(t.stage)).length}</td><td>${T.filter((t) => t.dept === k && t.stage === 'done').length}</td></tr>`);
  return `<div class="grid"><div class="stat"><b>${db.patients.length}</b><span>Registered patients</span></div><div class="stat"><b>${T.length}</b><span>Tickets issued</span></div>
  <div class="stat"><b>${T.filter((t) => ['triage', 'waiting'].includes(t.stage)).length}</b><span>Patients waiting</span></div><div class="stat"><b>${avg(w)} min</b><span>Average wait to see a doctor</span></div></div>
  <div class="card"><h3>Patient flow by department</h3>${tbl(['Department', 'Waiting', 'In service (doctor, lab, pharmacy)', 'Completed'], rows)}</div>
  <button class="btn alt" onclick="board()">Open waiting-room display</button>`;
};
V.register = () => `<div class="card"><h3>New patient</h3><form class="row" onsubmit="event.preventDefault();register()">
  <label>Full name<input id="rn" required></label><label>Sex<select id="rs"><option value="M">Male</option><option value="F">Female</option></select></label>
  <label>Age (years)<input id="ra" type="number" min="0" max="120" required></label><label>Phone (optional)<input id="rp"></label>
  <label>Kebele / woreda<input id="rw"></label><button class="btn">Register and issue MRN</button></form></div>`;
V.patients = () => `<div class="card"><label>Search by name, MRN or phone<input id="q" oninput="ptbl()" placeholder="Type to search"></label><div id="pt"></div></div>`;
function ptbl() {
  const q = ($('#q') ? $('#q').value : '').toLowerCase();
  const r = db.patients.filter((p) => [p.name, p.mrn, p.phone].join(' ').toLowerCase().includes(q)).map((p) => `<tr><td>${esc(p.mrn)}</td><td>${esc(p.name)}</td><td>${p.sex}</td><td>${p.age}</td><td>${esc(p.phone) || '-'}</td><td>${esc(p.woreda)}</td><td><button class="btn sm alt" onclick="S.mrn='${p.mrn}';go('checkin')">Check in</button></td></tr>`);
  $('#pt').innerHTML = tbl(['MRN', 'Name', 'Sex', 'Age', 'Phone', 'Kebele / woreda', ''], r, 'No patient matches. Register a new patient.');
}
V.appts = () => {
  const r = db.appts.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map((a) => `<tr><td>${a.date} ${a.time}</td><td>${esc(a.mrn)} ${esc(pat(a.mrn).name)}</td><td>${DEPTS[a.dept]}</td><td><span class="tag">${a.status}</span></td><td>${a.status === 'BOOKED' ? `<button class="btn sm alt" onclick="apptStatus(${a.id},'CANCELLED')">Cancel</button> <button class="btn sm warn" onclick="apptStatus(${a.id},'MISSED')">Mark missed</button>` : ''}</td></tr>`);
  return `<div class="card"><h3>Book appointment</h3><form class="row" onsubmit="event.preventDefault();bookAppt()"><label>Patient MRN<input id="am" list="ml" required placeholder="HU-10001"></label>
  <datalist id="ml">${db.patients.map((p) => `<option value="${p.mrn}">${esc(p.name)}</option>`).join('')}</datalist><label>Department${deptSel('adp')}</label>
  <label>Date<input id="ad" type="date" min="${today()}" value="${today()}"></label><label>Time<input id="at" type="time" value="09:00"></label><button class="btn">Book slot</button></form></div>
  <div class="card"><h3>All appointments</h3>${tbl(['When', 'Patient', 'Clinic', 'Status', ''], r, 'No appointments yet.')}</div>`;
};
V.checkin = () => {
  const l = S.last && tk(S.last), r = db.tickets.slice().reverse().slice(0, 12).map((t) => `<tr><td>${t.no}</td><td>${esc(pat(t.mrn).name)}</td><td>${DEPTS[t.dept]}</td><td>${tag(t.prio)}</td><td>${t.stage}</td><td>${hm(t.tin)}</td></tr>`);
  return `<div class="card"><h3>Check in a patient</h3><form class="row" onsubmit="event.preventDefault();checkIn()"><label>Patient MRN<input id="cm" list="ml" value="${S.mrn || ''}" required></label>
  <datalist id="ml">${db.patients.map((p) => `<option value="${p.mrn}">${esc(p.name)}</option>`).join('')}</datalist><label>Department${deptSel('cd')}</label><button class="btn">Issue ticket</button></form>
  <p class="empty" style="text-align:left">Priority is set automatically: appointment, child under 5 or adult 65 and over (urgent), otherwise walk-in. The triage nurse can change it.</p></div>
  ${l ? `<div class="ticket"><div>${DEPTS[l.dept]}</div><b>${l.no}</b><div>${esc(pat(l.mrn).name)}</div>${tag(l.prio)}<div class="noprint"><button class="btn sm" style="margin-top:.6rem" onclick="print()">Print ticket</button></div></div>` : ''}
  <div class="card" style="margin-top:1rem"><h3>Recent tickets</h3>${tbl(['Ticket', 'Patient', 'Clinic', 'Priority', 'Stage', 'In'], r, 'No tickets yet.')}</div>`;
};
V.triage = () => {
  const q = db.tickets.filter((t) => t.stage === 'triage');
  return `<h3>Patients waiting for triage (${q.length})</h3>` + (q.length ? q.map((t) => `<div class="card"><b>${t.no}</b> ${esc(pat(t.mrn).name)}, ${pat(t.mrn).age} yrs, ${DEPTS[t.dept]} ${tag(t.prio)}
  <div class="row" style="margin-top:.6rem"><label>Temp (°C)<input id="tm${t.id}" style="min-width:80px"></label><label>BP<input id="bp${t.id}" style="min-width:90px"></label><label>Pulse<input id="pu${t.id}" style="min-width:80px"></label>
  <label>Complaint<input id="cc${t.id}"></label><label>Priority<select id="pr${t.id}">${[2, 3, 4].map((p) => `<option value="${p}" ${p === t.prio ? 'selected' : ''}>${PR[p]}</option>`).join('')}</select></label>
  <button class="btn go" onclick="triage(${t.id})">Send to doctor queue</button><button class="btn warn" onclick="emergency(${t.id})">Refer to Emergency</button></div></div>`).join('') : '<div class="empty">No patients waiting for triage.</div>');
};
V.consult = () => {
  const c = cur(), q = waiting(S.dept);
  const panel = c ? `<div class="card"><h3>Now seeing: ${c.no} ${esc(pat(c.mrn).name)} (${pat(c.mrn).age} yrs) ${tag(c.prio)}</h3>
   <p>Triage: temp ${esc(c.triage?.temp) || '-'}, BP ${esc(c.triage?.bp) || '-'}, pulse ${esc(c.triage?.pulse) || '-'}. Complaint: ${esc(c.triage?.cc) || '-'}.${c.lab?.done ? ` Lab done: ${esc(c.lab.tests)}.` : ''}</p>
   <label>Consultation notes<textarea id="nt">${esc(c.notes || '')}</textarea></label>
   <div class="cols" style="margin-top:.8rem"><div><label>Order lab tests<input id="lt" placeholder="e.g. CBC, urinalysis"></label><button class="btn alt sm" style="margin-top:.4rem" onclick="orderLab()">Send to laboratory</button></div>
   <div><label>Prescribe medicine<input id="rd" placeholder="Amoxicillin 500 mg, 3 times daily, 5 days"></label><button class="btn alt sm" style="margin-top:.4rem" onclick="addRx()">Add to prescription</button>
   <ul>${(c.rx || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
   <div class="row" style="margin-top:.8rem"><label>Follow-up date (optional)<input id="fu" type="date" min="${today()}"></label><button class="btn go" onclick="finish()">Finish visit</button></div></div>`
   : `<div class="card"><button class="btn" onclick="callNext()">Call next patient</button> <span class="tag">${q.length} waiting</span></div>`;
  return `<div class="row"><label>Clinic<select onchange="S.dept=this.value;render()">${Object.entries(DEPTS).map(([k, n]) => `<option value="${k}" ${k === S.dept ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><br>${panel}
  <div class="card"><h3>Waiting list (highest priority first)</h3>${tbl(['Ticket', 'Patient', 'Priority', 'Waiting since'], q.map((t) => `<tr><td>${t.no}</td><td>${esc(pat(t.mrn).name)}</td><td>${tag(t.prio)}</td><td>${hm(t.tin)}</td></tr>`), 'No patients waiting.')}</div>`;
};
V.lab = () => { const q = db.tickets.filter((t) => t.stage === 'lab'); return `<div class="card"><h3>Lab queue</h3>${tbl(['Ticket', 'Patient', 'Tests', ''], q.map((t) => `<tr><td>${t.no}</td><td>${esc(pat(t.mrn).name)}</td><td>${esc(t.lab.tests)}</td><td><button class="btn sm go" onclick="labDone(${t.id})">Mark completed</button></td></tr>`), 'No lab orders waiting.')}</div>`; };
V.pharmacy = () => { const q = db.tickets.filter((t) => t.stage === 'pharmacy'); return `<div class="card"><h3>Prescription queue</h3>${tbl(['Ticket', 'Patient', 'Prescription', ''], q.map((t) => `<tr><td>${t.no}</td><td>${esc(pat(t.mrn).name)}</td><td>${t.rx.map(esc).join('<br>')}</td><td><button class="btn sm go" onclick="dispense(${t.id})">Mark dispensed</button></td></tr>`), 'No prescriptions waiting.')}</div>`; };
V.reports = () => {
  const rows = Object.entries(DEPTS).map(([k, n]) => { const T = db.tickets.filter((t) => t.dept === k), w = T.filter((t) => t.tcall).map((t) => mins(t.tin, t.tcall));
    return `<tr><td>${n}</td><td>${T.length}</td><td>${T.filter((t) => t.stage === 'done').length}</td><td>${avg(w)}</td><td>${db.appts.filter((a) => a.dept === k && a.status === 'MISSED').length}</td></tr>`; });
  const hrs = {}; db.tickets.forEach((t) => { const h = new Date(t.tin).getHours(); hrs[h] = (hrs[h] || 0) + 1; }); const mx = Math.max(1, ...Object.values(hrs));
  return `<div class="card"><h3>Performance by department</h3>${tbl(['Department', 'Tickets', 'Completed', 'Average wait (min)', 'Missed appointments'], rows)}<br><button class="btn alt" onclick="csv()">Download CSV</button></div>
  <div class="card"><h3>Busiest hours (tickets issued)</h3>${Object.keys(hrs).length ? Object.entries(hrs).map(([h, n]) => `<div class="row" style="margin:.3rem 0"><span style="width:60px">${h}:00</span><div class="bar" style="width:${(n / mx) * 60}%"></div><span>${n}</span></div>`).join('') : '<div class="empty">No data yet. Issue some tickets first.</div>'}</div>`;
};
V.users = () => `<div class="card"><h3>Demo accounts</h3>${tbl(['Username', 'Password', 'Role'], Object.entries(USERS).map(([u, x]) => `<tr><td>${u}</td><td>${x.pw}</td><td>${x.name}</td></tr>`))}</div>
  <div class="card"><h3>Audit log</h3>${tbl(['Time', 'User', 'Action'], db.audit.slice(0, 20).map((a) => `<tr><td>${hm(a.t)}</td><td>${esc(a.u)}</td><td>${esc(a.a)}</td></tr>`), 'No actions recorded yet.')}</div>`;

function board() {
  const d = document.createElement('div'); d.className = 'board'; d.id = 'board';
  const draw = () => { d.innerHTML = `<button class="btn alt" onclick="clearInterval(window.bt);this.parentNode.remove()">Close display</button><h2>Hawassa University Comprehensive and Specialized Hospital: OPD queue</h2><div class="bgrid">` +
    Object.entries(DEPTS).map(([k, n]) => { const c = db.tickets.find((t) => t.dept === k && t.stage === 'consult'); return `<div class="b"><small>${n}</small><div>Now serving</div><div class="now">${c ? c.no : '--'}</div><small>Next</small><div class="nx">${waiting(k).slice(0, 3).map((t) => t.no).join('  ') || 'none waiting'}</div></div>`; }).join('') + '</div>'; };
  document.body.appendChild(d); draw(); window.bt = setInterval(() => { try { db = JSON.parse(localStorage.getItem('hucsh_opd')) || db; } catch (e) {} if ($('#board')) draw(); }, 3000);
}

/* ---------- shell ---------- */
function render() {
  const app = $('#app');
  if (!S.user) {
    app.innerHTML = `<form class="login" onsubmit="event.preventDefault();login()"><h1>Hawassa University Comprehensive and Specialized Hospital</h1><p>Outpatient Department Information Management System (prototype)</p>
    <label>Username<select id="lu">${Object.keys(USERS).map((u) => `<option>${u}</option>`).join('')}</select></label><br><label>Password<input id="lp" type="password" autocomplete="off"></label><br><button class="btn">Log in</button>
    <div class="hint">Demo passwords: clerk123, nurse123, doctor123, lab123, pharm123, mgr123, admin123. Data stays in this browser only.</div></form>`; return;
  }
  const m = MENU[S.user.role];
  app.innerHTML = `<div class="shell"><nav aria-label="Main"><div class="brand">HUCSH OPD<small>${S.user.name}</small></div>${m.map((v) => `<button class="${v === S.view ? 'on' : ''}" onclick="go('${v}')">${LABEL[v]}</button>`).join('')}
  <button onclick="board()">Waiting-room display</button><div class="sp"></div><button onclick="resetDemo()">Reset demo data</button><button onclick="logout()">Log out</button></nav>
  <main><div class="top"><h2>${LABEL[S.view]}</h2><span>${new Date().toLocaleDateString([], { dateStyle: 'full' })}</span></div>${V[S.view]()}</main></div>`;
  if (S.view === 'patients') ptbl();
}
render();
