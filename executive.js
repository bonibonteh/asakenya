/* ASAKenya executive workspace (Phase 2): meetings, tasks, documents, university reports, initiatives and the
   administrator's Executive team screen. Everything here is protected by row-level security in the
   database (migration 013): this file only decides what to DISPLAY and never grants access. */
(function () {
  'use strict';
  var X = window.ASA_EX = {};
  var A = function () { return window.ASA_ADMIN; };
  var E = function (x) { return A().esc(x); };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var DOC_TYPES = { 'application/pdf': ['pdf', 'PDF'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx', 'DOCX'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx', 'XLSX'], 'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['pptx', 'PPTX'], 'image/jpeg': ['jpg', 'JPG'], 'image/png': ['png', 'PNG'], 'image/webp': ['webp', 'WEBP'] };
  var DOC_MAX = 25 * 1024 * 1024;
  var POSITIONS = ['President', 'Vice President', 'Secretary General', 'Deputy Secretary General', 'Treasurer', 'PR Officer', 'Social Media Strategist', 'Events Organizer', 'University Representative'];
  var CHAPTERS = ['ASA TUK', 'ASA KU', 'ASA JKUAT', 'ASA UoN', 'ASA TUM'];
  var MEET_CATS = ['Executive', 'General', 'Committee', 'Chapter', 'Planning', 'Other'];
  var DOC_CATS = ['Minutes', 'Agenda', 'Budget', 'Report', 'Policy', 'Other'];
  var STATUS_NEXT = { todo: 'doing', doing: 'done', done: 'todo' }, STATUS_LABEL = { todo: 'To do', doing: 'In progress', done: 'Done' };

  function sel(table, q) { var a = A(); return a.api(function (t) { return a.DB.select(table, q, t); }).then(function (r) { return r || []; }); }
  function send(fn) { var a = A(); return a.api(function (t) { return fn(a.DB, t); }); }
  function sendRows(fn) { return send(fn).then(function (r) { if (Array.isArray(r) && r.length === 0) { var e = new Error('That change was not allowed or the item no longer exists.'); e.status = 403; throw e; } return r; }); }
  function me() { return A().S.session.user.id; }
  function isAdmin() { return A().isAdmin(); }
  function days(iso) { var t = A().today().split('-'), d = String(iso).slice(0, 10).split('-'); return Math.round((Date.UTC(+d[0], +d[1] - 1, +d[2]) - Date.UTC(+t[0], +t[1] - 1, +t[2])) / 864e5); }
  function cd(n) { return n < 0 ? 'Past' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days'; }
  function size(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function fail(e) { var a = A(); if (!e.handled) a.say(a.fmtErr(e), true); }
  function missing(e) { return e && (e.status === 404 || e.code === '42P01' || e.code === 'PGRST205'); }
  function shell(active, body) { var a = A(); a.app.innerHTML = a.nav(active) + body; a.bindNav(); }
  function notReady() { var a = A(); a.app.innerHTML = a.nav('home') + '<div class="card"><b>The executive workspace is not switched on yet.</b><p>An administrator needs to run <code>supabase/migrations/013_executive_workspace.sql</code> in the Supabase SQL Editor, then reload.</p></div>'; a.bindNav(); }
  var nameCache = {};
  async function directory() {
    try { var r = await A().api(function (t) { return A().DB.rpc('executive_directory', {}, t); }); (r || []).forEach(function (m) { nameCache[m.user_id] = m; }); return r || []; }
    catch (e) { if (e.handled) throw e; return []; }
  }
  function nm(id) { var m = nameCache[id]; return m ? m.full_name : (id === me() ? 'You' : 'A team member'); }
  async function signedUrl(path, name, download) {
    var a = A(), r = await a.api(function (t) { return a.DB.request('/storage/v1/object/sign/executive-documents/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'POST', token: t, body: { expiresIn: 300 } }); });
    if (!r || !r.signedURL) throw new Error('Could not open the file.');
    return a.DB.BASE + '/storage/v1' + r.signedURL + (download ? (r.signedURL.indexOf('?') < 0 ? '?' : '&') + 'download=' + encodeURIComponent(name || 'document') : '');
  }
  function openFile(path, name, download) { var w = !download ? window.open('about:blank', '_blank') : null; return signedUrl(path, name, download).then(function (u) { if (download) { var l = document.createElement('a'); l.href = u; l.rel = 'noopener'; l.download = name || ''; document.body.appendChild(l); l.click(); l.remove(); } else if (w) { w.opener = null; w.location = u; } }).catch(function (e) { if (w) w.close(); fail(e); }); }
  X.openFile = openFile;

  /* data the dashboard needs (read-only, tolerant of missing tables) */
  X.loadDashboard = async function () {
    var out = { meetings: [], tasks: [], docs: [], reports: [], initiatives: [], attendance: [], ready: true };
    try {
      var r = await Promise.all([sel('meetings', 'select=*&order=meeting_date.asc&limit=200'), sel('tasks', 'select=*&order=due_date.asc.nullslast&limit=300'), sel('documents', 'select=id,title,category,file_type,file_size,file_path,file_name,meeting_id,uploaded_by,created_at&order=created_at.desc&limit=50'), sel('chapter_reports', 'select=*&order=report_month.desc&limit=100'), sel('initiatives', 'select=*&order=created_at.desc&limit=50'), sel('meeting_attendance', 'select=*&limit=1000')]);
      out.meetings = r[0]; out.tasks = r[1]; out.docs = r[2]; out.reports = r[3]; out.initiatives = r[4]; out.attendance = r[5];
      await directory();
    } catch (e) { if (e.handled) throw e; out.ready = !missing(e) ? true : false; }
    return out;
  };

  /* meetings marked "for everyone" are readable by any dashboard login (through shared_meetings()) */
  X.loadShared = async function () {
    try { return await A().api(function (t) { return A().DB.rpc('shared_meetings', {}, t); }) || []; } catch (e) { if (e && e.handled) throw e; return []; }
  };
  async function viewSharedMeetings() {
    var a = A(); shell('meetings', '<h2>Meetings</h2><p>Loading...</p>'); var ms = await X.loadShared(), t0 = a.today();
    var up = ms.filter(function (m) { return m.status === 'scheduled' && m.meeting_date >= t0; });
    shell('meetings', '<h2>Meetings</h2><p class="note">Meetings open to everyone with a dashboard login.</p>' + (up.length ? '<div class="mlist">' + up.map(function (m) { var n = days(m.meeting_date);
      return '<article class="mtc"><div class="mtd" aria-hidden="true"><b>' + E(String(m.meeting_date).slice(8, 10)) + '</b><span>' + E(new Date(m.meeting_date + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })) + '</span></div><div class="mtb"><div class="chips"><span class="chip">' + E(m.category) + '</span>' + (m.online_url ? '<span class="chip">Online</span>' : '') + '<span class="chip ' + (n <= 1 ? 'hot' : '') + '">' + E(cd(n)) + '</span></div><h3>' + E(m.title) + '</h3><p class="muted">' + E(a.fmtDate(m.meeting_date)) + (m.start_time ? ' · ' + E(a.fmtTime(m.start_time)) + (m.end_time ? ' to ' + E(a.fmtTime(m.end_time)) : '') : '') + (m.venue ? ' · ' + E(m.venue) : '') + '</p>' + (m.online_url ? '<div class="acts"><a class="btn s" href="' + E(m.online_url) + '" target="_blank" rel="noopener noreferrer">Join meeting</a></div>' : '') + '</div></article>'; }).join('') + '</div>' : '<div class="card"><b>No upcoming meetings.</b><p class="note">Meetings open to everyone will appear here with their join link.</p></div>'));
  }

  /* =========================== MEETINGS =========================== */
  async function viewMeetings() {
    if (!A().S.exec && !isAdmin()) return viewSharedMeetings();
    var a = A(); shell('meetings', '<h2>Meetings</h2><p>Loading...</p>');
    var meetings, att, docs;
    try { await directory(); meetings = await sel('meetings', 'select=*&order=meeting_date.asc&limit=300'); att = await sel('meeting_attendance', 'select=*&limit=2000'); docs = await sel('documents', 'select=id,title,category,file_path,file_name,file_type,file_size,meeting_id&meeting_id=not.is.null&limit=500'); }
    catch (e) { if (missing(e)) return notReady(); return fail(e); }
    var t0 = a.today(), up = meetings.filter(function (m) { return m.status === 'scheduled' && m.meeting_date >= t0; }), rest = meetings.filter(function (m) { return up.indexOf(m) < 0; }).reverse();
    function card(m) {
      var mine = att.filter(function (x) { return x.meeting_id === m.id && x.user_id === me(); })[0], all = att.filter(function (x) { return x.meeting_id === m.id; }), n = days(m.meeting_date), md = docs.filter(function (d) { return d.meeting_id === m.id; });
      var cnt = function (s) { return all.filter(function (x) { return x.status === s; }).length; }, own = m.created_by === me() || isAdmin(), live = m.status === 'scheduled' && n >= 0;
      return '<article class="mtc" data-m="' + E(m.id) + '"><div class="mtd" aria-hidden="true"><b>' + E(String(m.meeting_date).slice(8, 10)) + '</b><span>' + E(new Date(m.meeting_date + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })) + '</span></div><div class="mtb"><div class="chips"><span class="chip">' + E(m.category) + '</span>' + (m.audience === 'everyone' ? '<span class="chip">Open to everyone</span>' : '') + (m.agenda ? '<span class="chip">Agenda</span>' : '') + (m.online_url ? '<span class="chip">Online</span>' : '') + (m.status !== 'scheduled' ? '<span class="chip hot">' + E(m.status) + '</span>' : live ? '<span class="chip ' + (n <= 1 ? 'hot' : '') + '">' + E(cd(n)) + '</span>' : '') + '</div>' +
        '<h3>' + E(m.title) + '</h3><p class="muted">' + E(a.fmtDate(m.meeting_date)) + (m.start_time ? ' · ' + E(a.fmtTime(m.start_time)) + (m.end_time ? ' to ' + E(a.fmtTime(m.end_time)) : '') : '') + (m.venue ? ' · ' + E(m.venue) : '') + '</p>' +
        (live ? '<div class="att" role="group" aria-label="Your attendance">' + [['attending', 'Attending'], ['maybe', 'Maybe'], ['declined', "Can't attend"]].map(function (s) { return '<button type="button" class="tg" data-att="' + s[0] + '" aria-pressed="' + (mine && mine.status === s[0]) + '">' + s[1] + '</button>'; }).join('') + '</div>' : '') +
        '<p class="note">' + cnt('attending') + ' attending · ' + cnt('maybe') + ' maybe · ' + cnt('declined') + " can't attend" + (all.length ? ' <button type="button" class="lnk" data-who>Who?</button>' : '') + '</p><div class="who" hidden>' + all.map(function (x) { return '<span>' + E(nm(x.user_id)) + ': ' + E(x.status) + '</span>'; }).join('') + '</div>' +
        '<div class="acts">' + (m.agenda ? '<button type="button" class="btn o s" data-agenda aria-expanded="false">View agenda</button>' : '') + (m.online_url && live ? '<a class="btn s" href="' + E(m.online_url) + '" target="_blank" rel="noopener noreferrer">Join meeting</a>' : '') + (md.length ? '<button type="button" class="btn o s" data-docs aria-expanded="false">Documents (' + md.length + ')</button>' : '') + (own ? '<button type="button" class="btn o s" data-edit>Edit</button><button type="button" class="btn o s" data-del>Delete</button>' : '') + '</div>' +
        '<div class="agenda" hidden>' + E(m.agenda || '').replace(/\n/g, '<br>') + '</div><ul class="mdocs" hidden>' + md.map(function (d) { return '<li><span>' + E(d.title) + ' <small>' + E(DOC_TYPES[d.file_type] ? DOC_TYPES[d.file_type][1] : '') + ' · ' + size(d.file_size) + '</small></span><button type="button" class="btn o s" data-dl="' + E(d.id) + '">Download</button></li>'; }).join('') + '</ul></div></article>';
    }
    shell('meetings', '<div class="ph"><h2>Meetings</h2><button type="button" class="btn" id="newMeet">New meeting</button></div><p class="note">Upcoming meetings first. Confirm whether you can attend so the team can plan.</p><h3>Upcoming</h3>' + (up.length ? '<div class="mlist">' + up.map(card).join('') + '</div>' : '<div class="card"><b>No upcoming meetings.</b><p class="note">Schedule one with “New meeting”.</p></div>') + (rest.length ? '<h3>Past and cancelled</h3><div class="mlist">' + rest.slice(0, 20).map(card).join('') + '</div>' : ''));
    $('#newMeet').onclick = function () { meetingForm(null); };
    a.app.querySelectorAll('.mtc').forEach(function (el) {
      var m = meetings.filter(function (x) { return x.id === el.dataset.m; })[0];
      el.querySelectorAll('[data-att]').forEach(function (b) { b.onclick = async function () {
        var mine = att.filter(function (x) { return x.meeting_id === m.id && x.user_id === me(); })[0]; b.disabled = true;
        try { if (mine) await sendRows(function (DB, t) { return DB.update('meeting_attendance', 'meeting_id=eq.' + m.id + '&user_id=eq.' + me(), { status: b.dataset.att }, t); }); else await send(function (DB, t) { return DB.insert('meeting_attendance', { meeting_id: m.id, status: b.dataset.att }, t); });
          a.say('Your attendance is saved.'); viewMeetings(); } catch (e) { fail(e); b.disabled = false; } }; });
      var ag = $('[data-agenda]', el); if (ag) ag.onclick = function () { var p = $('.agenda', el), o = p.hidden; p.hidden = !o; ag.setAttribute('aria-expanded', o); ag.textContent = o ? 'Hide agenda' : 'View agenda'; };
      var dc = $('[data-docs]', el); if (dc) dc.onclick = function () { var p = $('.mdocs', el), o = p.hidden; p.hidden = !o; dc.setAttribute('aria-expanded', o); };
      var wh = $('[data-who]', el); if (wh) wh.onclick = function () { var p = $('.who', el); p.hidden = !p.hidden; };
      el.querySelectorAll('[data-dl]').forEach(function (b) { b.onclick = function () { var d = docs.filter(function (x) { return x.id === b.dataset.dl; })[0]; openFile(d.file_path, d.file_name, true); }; });
      var ed = $('[data-edit]', el); if (ed) ed.onclick = function () { meetingForm(m); };
      var dl = $('[data-del]', el); if (dl) dl.onclick = async function () { if (!confirm('Delete this meeting? Documents attached to it stay in the library.')) return; try { await sendRows(function (DB, t) { return DB.remove('meetings', 'id=eq.' + m.id, t); }); a.say('Meeting deleted.'); viewMeetings(); } catch (e) { fail(e); } };
    });
  }
  function meetingForm(m) {
    var a = A(); m = m || {};
    shell('meetings', '<h2>' + (m.id ? 'Edit meeting' : 'New meeting') + '</h2><form id="mf" class="f card" novalidate><label>Title<input name="title" maxlength="200" value="' + E(m.title) + '" required></label><div class="row"><label>Category<select name="category">' + MEET_CATS.map(function (c) { return '<option' + (c === (m.category || 'Executive') ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label><label>Date<input type="date" name="meeting_date" value="' + E(m.meeting_date) + '" required></label></div><div class="row"><label>Start time (optional)<input type="time" name="start_time" value="' + E(String(m.start_time || '').slice(0, 5)) + '"></label><label>End time (optional)<input type="time" name="end_time" value="' + E(String(m.end_time || '').slice(0, 5)) + '"></label></div><label>Who can see this meeting<select name="audience"><option value="executive"' + (m.audience !== 'everyone' ? ' selected' : '') + '>Executive team only</option><option value="everyone"' + (m.audience === 'everyone' ? ' selected' : '') + '>Everyone with a dashboard login</option></select><small>“Everyone” shares only the title, category, date, time, venue and join link, plus reminders. The agenda, attendance and documents always stay with the executive team.</small></label><label>Venue (optional)<input name="venue" maxlength="300" value="' + E(m.venue) + '"></label><label>Online meeting link (optional)<input type="url" name="online_url" maxlength="2000" value="' + E(m.online_url) + '" placeholder="https://"><small>Must start with https://</small></label><label>Agenda (optional)<textarea name="agenda" rows="6" maxlength="5000">' + E(m.agenda) + '</textarea></label>' + (m.id ? '<label>Status<select name="status">' + ['scheduled', 'held', 'cancelled'].map(function (s) { return '<option' + (s === m.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' : '') + '<div class="acts"><button class="btn" type="submit">Save meeting</button><button class="btn o" type="button" id="cancelMeet">Cancel</button></div></form>');
    $('#cancelMeet').onclick = viewMeetings;
    $('#mf').onsubmit = async function (ev) {
      ev.preventDefault(); var f = ev.target, b = $('button[type=submit]', f), v = { title: f.title.value.trim(), category: f.category.value, meeting_date: f.meeting_date.value, start_time: f.start_time.value || null, end_time: f.end_time.value || null, venue: f.venue.value.trim() || null, online_url: f.online_url.value.trim() || null, agenda: f.agenda.value.trim() || null, audience: f.audience.value };
      if (f.status) v.status = f.status.value;
      if (v.title.length < 3) return a.say('Enter a meeting title (at least 3 characters).', true); if (!v.meeting_date) return a.say('Choose the meeting date.', true);
      if (v.online_url && !/^https:\/\/\S+$/i.test(v.online_url)) return a.say('The meeting link must start with https://', true);
      if (v.start_time && v.end_time && v.end_time < v.start_time) return a.say('The end time cannot be before the start time.', true);
      b.disabled = true;
      try { if (m.id) await sendRows(function (DB, t) { return DB.update('meetings', 'id=eq.' + m.id, v, t); }); else await send(function (DB, t) { return DB.insert('meetings', v, t); }); a.say('Meeting saved.'); viewMeetings(); } catch (e) { fail(e); b.disabled = false; }
    };
  }

  /* =========================== TASKS =========================== */
  async function viewTasks() {
    var a = A(); shell('tasks', '<h2>Tasks</h2><p>Loading...</p>'); var tasks, dir;
    try { dir = await directory(); tasks = await sel('tasks', 'select=*&order=due_date.asc.nullslast&limit=500'); } catch (e) { if (missing(e)) return notReady(); return fail(e); }
    var mine = tasks.filter(function (t) { return t.assignee === me(); }), done = mine.filter(function (t) { return t.status === 'done'; }).length, pct = mine.length ? Math.round(done / mine.length * 100) : 0, t0 = a.today();
    function card(t) { var n = t.due_date ? days(t.due_date) : null, over = n != null && n < 0 && t.status !== 'done';
      return '<article class="tkc ' + t.status + '" data-t="' + E(t.id) + '"><h4>' + E(t.title) + '</h4>' + (t.notes ? '<p class="muted">' + E(t.notes) + '</p>' : '') + '<p class="note">' + (t.due_date ? '<span class="chip ' + (over ? 'hot' : '') + '">' + (over ? 'Overdue · ' : 'Due ') + E(a.fmtDate(t.due_date)) + '</span> ' : '') + (t.assignee !== me() ? 'For ' + E(nm(t.assignee)) : t.created_by !== me() ? 'From ' + E(nm(t.created_by)) : 'Yours') + '</p><div class="acts"><button type="button" class="btn o s" data-move="' + STATUS_NEXT[t.status] + '">' + (t.status === 'done' ? 'Reopen' : t.status === 'todo' ? 'Start' : 'Mark done') + '</button>' + (t.created_by === me() || isAdmin() ? '<button type="button" class="btn o s" data-del>Delete</button>' : '') + '</div></article>'; }
    var col = function (s) { var l = tasks.filter(function (t) { return t.status === s; }); return '<section class="tkcol" aria-label="' + STATUS_LABEL[s] + '"><h3>' + STATUS_LABEL[s] + ' <span class="chip">' + l.length + '</span></h3>' + (l.length ? l.map(card).join('') : '<p class="note">Nothing here.</p>') + '</section>'; };
    var r = 30, c = 2 * Math.PI * r;
    shell('tasks', '<div class="ph"><h2>Tasks</h2></div><div class="card tkh"><div class="ring"><svg viewBox="0 0 76 76" width="88" height="88" role="img" aria-label="Your tasks ' + pct + ' percent complete"><circle cx="38" cy="38" r="' + r + '" class="rt"/><circle cx="38" cy="38" r="' + r + '" class="rf" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - pct / 100)).toFixed(1) + '" transform="rotate(-90 38 38)"/></svg><b class="rv">' + pct + '%</b></div><div><h3>Your progress</h3><p class="muted">' + done + ' of ' + mine.length + ' of your tasks are done.</p></div>' +
      '<form id="tf" class="tfm" novalidate><label>New task<input name="title" maxlength="200" placeholder="What needs doing?" required></label><label>Due (optional)<input type="date" name="due_date" min="' + t0 + '"></label><label>For<select name="assignee">' + (dir.length ? dir.map(function (m) { return '<option value="' + E(m.user_id) + '"' + (m.user_id === me() ? ' selected' : '') + '>' + E(m.user_id === me() ? 'Me' : m.full_name) + '</option>'; }).join('') : '<option value="' + E(me()) + '">Me</option>') + (dir.some(function (m) { return m.user_id === me(); }) ? '' : '<option value="' + E(me()) + '" selected>Me</option>') + '</select></label><button class="btn" type="submit">Add task</button></form></div><div class="tkboard">' + col('todo') + col('doing') + col('done') + '</div>');
    $('#tf').onsubmit = async function (ev) { ev.preventDefault(); var f = ev.target, title = f.title.value.trim(); if (title.length < 3) return a.say('Describe the task (at least 3 characters).', true); f.querySelector('button').disabled = true;
      try { await send(function (DB, t) { return DB.insert('tasks', { title: title, due_date: f.due_date.value || null, assignee: f.assignee.value }, t); }); a.say('Task added.'); viewTasks(); } catch (e) { fail(e); f.querySelector('button').disabled = false; } };
    a.app.querySelectorAll('.tkc').forEach(function (el) { var id = el.dataset.t;
      $('[data-move]', el).onclick = async function (ev) { ev.target.disabled = true; try { await sendRows(function (DB, t) { return DB.update('tasks', 'id=eq.' + id, { status: ev.target.dataset.move }, t); }); viewTasks(); } catch (e) { fail(e); ev.target.disabled = false; } };
      var d = $('[data-del]', el); if (d) d.onclick = async function () { if (!confirm('Delete this task?')) return; try { await sendRows(function (DB, t) { return DB.remove('tasks', 'id=eq.' + id, t); }); a.say('Task deleted.'); viewTasks(); } catch (e) { fail(e); } }; });
  }

  /* =========================== DOCUMENTS =========================== */
  async function viewDocs() {
    var a = A(); shell('docs', '<h2>Documents</h2><p>Loading...</p>'); var docs, meetings;
    try { await directory(); docs = await sel('documents', 'select=*&order=created_at.desc&limit=300'); meetings = await sel('meetings', 'select=id,title,meeting_date&order=meeting_date.desc&limit=100'); } catch (e) { if (missing(e)) return notReady(); return fail(e); }
    var card = function (d) { var ty = DOC_TYPES[d.file_type] || ['', 'FILE'], mt = meetings.filter(function (m) { return m.id === d.meeting_id; })[0];
      return '<article class="dcc" data-d="' + E(d.id) + '"><div class="dci" aria-hidden="true">' + E(ty[1]) + '</div><div><span class="kick">' + E(d.category) + '</span><h4>' + E(d.title) + '</h4><p class="note">' + size(d.file_size) + ' · ' + E(nm(d.uploaded_by)) + ' · ' + E(String(d.created_at).slice(0, 10)) + (mt ? '<br>Meeting: ' + E(mt.title) : '') + '</p><div class="acts"><button type="button" class="btn o s" data-prev>Preview</button><button type="button" class="btn o s" data-get>Download</button>' + (d.uploaded_by === me() || isAdmin() ? '<button type="button" class="btn o s" data-rm>Delete</button>' : '') + '</div></div></article>'; };
    shell('docs', '<h2>Documents</h2><p class="note">Private to the executive team. PDF, Word, Excel, PowerPoint or an image, up to 25 MB each. Files open through short-lived secure links.</p><form id="df" class="f card" novalidate><h3>Upload a document</h3><div class="row"><label>Title<input name="title" maxlength="200" required></label><label>Category<select name="category">' + DOC_CATS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></label></div><label>Attach to a meeting (optional)<select name="meeting_id"><option value="">None</option>' + meetings.map(function (m) { return '<option value="' + E(m.id) + '">' + E(m.title) + ' (' + E(m.meeting_date) + ')</option>'; }).join('') + '</select></label><label>File<input type="file" name="file" accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png,.webp" required></label><div class="acts"><button class="btn" type="submit">Upload</button></div></form><h3>Library</h3>' + (docs.length ? '<div class="dgrid">' + docs.map(card).join('') + '</div>' : '<div class="card"><b>No documents yet.</b><p class="note">Upload minutes, agendas, budgets and reports here.</p></div>'));
    $('#df').onsubmit = async function (ev) {
      ev.preventDefault(); var f = ev.target, b = $('button[type=submit]', f), file = f.file.files && f.file.files[0], title = f.title.value.trim();
      if (title.length < 3) return a.say('Give the document a title (at least 3 characters).', true); if (!file) return a.say('Choose a file.', true);
      var ty = DOC_TYPES[file.type]; if (!ty) return a.say('That file type is not allowed. Use PDF, DOCX, XLSX, PPTX, JPG, PNG or WebP.', true); if (file.size > DOC_MAX) return a.say('That file is over 25 MB.', true); if (file.size < 1) return a.say('That file is empty.', true);
      var path = me() + '/' + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)) + '.' + ty[0]; b.disabled = true;
      try { await send(function (DB, t) { return DB.request('/storage/v1/object/executive-documents/' + path, { method: 'POST', token: t, body: file, raw: true, timeout: 180000, headers: { 'Content-Type': file.type, 'x-upsert': 'false' } }); }); }
      catch (e) { b.disabled = false; return fail(e); }
      try { await send(function (DB, t) { return DB.insert('documents', { title: title, category: f.category.value, meeting_id: f.meeting_id.value || null, file_path: path, file_name: file.name.slice(0, 200), file_type: file.type, file_size: file.size }, t); }); a.say('Document uploaded.'); viewDocs(); }
      catch (e) { try { await send(function (DB, t) { return DB.request('/storage/v1/object/executive-documents/' + path, { method: 'DELETE', token: t }); }); } catch (x) { } b.disabled = false; fail(e); }
    };
    a.app.querySelectorAll('.dcc').forEach(function (el) { var d = docs.filter(function (x) { return x.id === el.dataset.d; })[0];
      $('[data-prev]', el).onclick = function () { openFile(d.file_path, d.file_name, false); }; $('[data-get]', el).onclick = function () { openFile(d.file_path, d.file_name, true); };
      var rm = $('[data-rm]', el); if (rm) rm.onclick = async function () { if (!confirm('Delete this document and its file?')) return;
        try { await sendRows(function (DB, t) { return DB.remove('documents', 'id=eq.' + d.id, t); }); try { await send(function (DB, t) { return DB.request('/storage/v1/object/executive-documents/' + d.file_path, { method: 'DELETE', token: t }); }); } catch (x) { } a.say('Document deleted.'); viewDocs(); } catch (e) { fail(e); } }; });
  }

  /* =========================== CHAPTER REPORTS + INITIATIVES =========================== */
  async function viewReports() {
    var a = A(), S = a.S; shell('reports', '<h2>University reports</h2><p>Loading...</p>'); var reps, inits;
    try { await directory(); reps = await sel('chapter_reports', 'select=*&order=report_month.desc&limit=200'); inits = await sel('initiatives', 'select=*&order=created_at.desc&limit=100'); } catch (e) { if (missing(e)) return notReady(); return fail(e); }
    var ex = S.exec || {}, isRep = ex.position === 'University Representative', canFile = isRep || isAdmin(), mo = a.today().slice(0, 7) + '-01', byCh = {};
    reps.forEach(function (r) { (byCh[r.chapter] = byCh[r.chapter] || []).push(r); });
    var perf = CHAPTERS.map(function (c) { var l = (byCh[c] || []).filter(function (r) { return r.status === 'submitted'; }), last = l[0], tot = l.slice(0, 6).reduce(function (s, r) { return s + r.events_held; }, 0), cur = (byCh[c] || []).filter(function (r) { return r.report_month === mo; })[0];
      return '<article class="chp"><h4>' + E(c) + '</h4><p class="muted">' + (last ? 'Latest report: ' + E(new Date(last.report_month + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })) : 'No submitted report yet') + '</p><div class="mini"><span><b>' + (last ? last.events_held : 0) + '</b>events held</span><span><b>' + (last ? last.members_engaged : 0) + '</b>members engaged</span><span><b>' + tot + '</b>events, last 6 reports</span></div><span class="chip ' + (cur && cur.status === 'submitted' ? '' : 'hot') + '">This month: ' + (cur ? E(cur.status) : 'not started') + '</span></article>'; }).join('');
    var chap = ex.chapter || '', cur0 = reps.filter(function (r) { return r.chapter === chap && r.report_month === mo; })[0] || {};
    var form = canFile ? '<h3>Monthly report</h3><form id="rf" class="f card" novalidate><div class="row"><label>University<select name="chapter"' + (isRep && !isAdmin() ? ' disabled' : '') + '>' + CHAPTERS.map(function (c) { return '<option' + (c === (chap || CHAPTERS[0]) ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label><label>Month<input type="month" name="month" value="' + mo.slice(0, 7) + '" required></label></div><div class="row"><label>Events held<input type="number" min="0" max="1000" name="events_held" value="' + (cur0.events_held || 0) + '"></label><label>Members engaged<input type="number" min="0" max="100000" name="members_engaged" value="' + (cur0.members_engaged || 0) + '"></label></div><label>New members<input type="number" min="0" max="100000" name="new_members" value="' + (cur0.new_members || 0) + '"></label><label>Summary of the month<textarea name="summary" rows="5" maxlength="3000" required>' + E(cur0.summary) + '</textarea></label><label>Challenges (optional)<textarea name="challenges" rows="3" maxlength="2000">' + E(cur0.challenges) + '</textarea></label><div class="acts"><button class="btn o" type="submit" data-st="draft">Save draft</button><button class="btn" type="submit" data-st="submitted">Submit report</button></div></form>' : '<p class="note">Only University Representatives (for their own chapter) and administrators file reports. You can read all of them.</p>';
    var ic = function (i) { return '<article class="inc"><span class="kick">' + E(i.kind) + ' · ' + E(i.status) + '</span><h4>' + E(i.title) + '</h4><p class="muted">' + E(i.description) + '</p><p class="note">' + (i.chapters || []).map(E).join(', ') + (i.start_date ? ' · ' + E(a.fmtDate(i.start_date)) : '') + '</p><div class="acts">' + (i.link ? '<a class="btn o s" href="' + E(i.link) + '" target="_blank" rel="noopener noreferrer">Open</a>' : '') + (isAdmin() ? '<button type="button" class="btn o s" data-idel="' + E(i.id) + '">Delete</button>' : '') + '</div></article>'; };
    var iform = isAdmin() ? '<form id="inf" class="f card" novalidate><h4>Add an initiative (administrators)</h4><div class="row"><label>Title<input name="title" maxlength="200" required></label><label>Type<select name="kind"><option>Inter-university collaboration</option><option>National initiative</option></select></label></div><label>Description<textarea name="description" rows="3" maxlength="3000" required></textarea></label><label>Chapters involved<select name="chapters" multiple size="5">' + CHAPTERS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select><small>Hold Ctrl or ⌘ to choose several.</small></label><label>Link (optional)<input type="url" name="link" placeholder="https://"></label><button class="btn" type="submit">Add initiative</button></form>' : '';
    shell('reports', '<h2>University reports</h2><p class="note">How each university is doing. Reports are visible to the executive team.</p><div class="chgrid">' + perf + '</div>' + form + '<h3>Collaborations and national initiatives</h3>' + (inits.length ? '<div class="cards2">' + inits.map(ic).join('') + '</div>' : '<div class="card"><b>No initiatives yet.</b></div>') + iform);
    var rf = $('#rf'); if (rf) { var load = function () { var r = reps.filter(function (x) { return x.chapter === rf.chapter.value && x.report_month === rf.month.value + '-01'; })[0] || {}; rf.events_held.value = r.events_held || 0; rf.members_engaged.value = r.members_engaged || 0; rf.new_members.value = r.new_members || 0; rf.summary.value = r.summary || ''; rf.challenges.value = r.challenges || ''; }; rf.chapter.onchange = load; rf.month.onchange = load;
      rf.onsubmit = async function (ev) { ev.preventDefault(); var st = ev.submitter ? ev.submitter.dataset.st : 'draft', ch = rf.chapter.value, month = rf.month.value + '-01', summary = rf.summary.value.trim();
        if (!rf.month.value) return a.say('Choose the month.', true); if (summary.length < 10) return a.say('Write a short summary of the month (at least 10 characters).', true);
        var body = { events_held: +rf.events_held.value || 0, members_engaged: +rf.members_engaged.value || 0, new_members: +rf.new_members.value || 0, summary: summary, challenges: rf.challenges.value.trim() || null, status: st }, ex2 = reps.filter(function (x) { return x.chapter === ch && x.report_month === month; })[0];
        rf.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
        try { if (ex2) await sendRows(function (DB, t) { return DB.update('chapter_reports', 'id=eq.' + ex2.id, body, t); }); else await send(function (DB, t) { return DB.insert('chapter_reports', Object.assign({ chapter: ch, report_month: month }, body), t); }); a.say(st === 'submitted' ? 'Report submitted.' : 'Draft saved.'); viewReports(); }
        catch (e) { rf.querySelectorAll('button').forEach(function (b) { b.disabled = false; }); fail(e); } }; }
    var inf = $('#inf'); if (inf) inf.onsubmit = async function (ev) { ev.preventDefault(); var f = ev.target, desc = f.description.value.trim(), title = f.title.value.trim(), link = f.link.value.trim();
      if (title.length < 3 || desc.length < 10) return a.say('Add a title and a description (at least 10 characters).', true); if (link && !/^https:\/\/\S+$/i.test(link)) return a.say('The link must start with https://', true);
      try { await send(function (DB, t) { return DB.insert('initiatives', { title: title, kind: f.kind.value, description: desc, chapters: Array.prototype.slice.call(f.chapters.selectedOptions).map(function (o) { return o.value; }), link: link || null }, t); }); a.say('Initiative added.'); viewReports(); } catch (e) { fail(e); } };
    a.app.querySelectorAll('[data-idel]').forEach(function (b) { b.onclick = async function () { if (!confirm('Delete this initiative?')) return; try { await sendRows(function (DB, t) { return DB.remove('initiatives', 'id=eq.' + b.dataset.idel, t); }); viewReports(); } catch (e) { fail(e); } }; });
  }

  /* =========================== EXECUTIVE TEAM (administrators) =========================== */
  async function viewExec() {
    var a = A(); if (!isAdmin()) { a.go('home'); return setTimeout(function () { a.say('Only administrators manage the executive team.', true); }, 0); }
    shell('exec', '<h2>Executive team</h2><p>Loading...</p>'); var dir;
    try { dir = await A().api(function (t) { return A().DB.rpc('executive_directory', {}, t); }) || []; } catch (e) { if (missing(e)) return notReady(); return fail(e); }
    shell('exec', '<h2>Executive team</h2><p class="note">Only administrators can give someone a position. A position unlocks the meetings, tasks, documents and university reports for that person. People cannot change their own. The person must already have an account; assigning a position also gives them the editor dashboard role if they have none.</p><form id="ef" class="f card" novalidate><h3>Assign a position</h3><div class="row"><label>Account email<input type="email" name="email" required autocomplete="off"></label><label>Position<select name="position">' + POSITIONS.map(function (p) { return '<option>' + p + '</option>'; }).join('') + '</select></label></div><label>Chapter (required for University Representatives)<select name="chapter"><option value="">None</option>' + CHAPTERS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></label><button class="btn" type="submit">Assign position</button></form><h3>Current team</h3>' + (dir.length ? '<div class="tw"><table><thead><tr><th>Name</th><th>Email</th><th>Position</th><th>Chapter</th><th></th></tr></thead><tbody>' + dir.map(function (m) { return '<tr><td>' + E(m.full_name) + '</td><td>' + E(m.email || '') + '</td><td>' + E(m.role_title) + '</td><td>' + E(m.chapter_name || '') + '</td><td><button type="button" class="btn o s" data-rm="' + E(m.user_id) + '">Remove</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card"><b>No positions assigned yet.</b></div>'));
    $('#ef').onsubmit = async function (ev) { ev.preventDefault(); var f = ev.target, em = f.email.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return a.say('Enter the account email address.', true); if (f.position.value === 'University Representative' && !f.chapter.value) return a.say('Choose a chapter for a University Representative.', true);
      f.querySelector('button').disabled = true;
      try { await A().api(function (t) { return A().DB.rpc('assign_executive', { p_email: em, p_position: f.position.value, p_chapter: f.chapter.value || null }, t); }); a.say('Position assigned. They will see the executive workspace the next time they open the dashboard.'); viewExec(); }
      catch (e) { f.querySelector('button').disabled = false; fail(e); } };
    a.app.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = async function () { if (!confirm('Remove this position? They keep their dashboard login but lose the executive workspace.')) return; try { await A().api(function (t) { return A().DB.rpc('remove_executive', { p_user: b.dataset.rm }, t); }); a.say('Position removed.'); viewExec(); } catch (e) { fail(e); } }; });
  }

  X.view = function (v) { if (v === 'meetings') return viewMeetings(); if (v === 'tasks') return viewTasks(); if (v === 'docs') return viewDocs(); if (v === 'reports') return viewReports(); if (v === 'exec') return viewExec(); };
  X.POSITIONS = POSITIONS; X.CHAPTERS = CHAPTERS;
})();
