/* ASAKenya University Representative workspace and photo review.
   Events and opportunities reuse the existing forms/tables (migration 015 tags them with the rep's own university
   and database policies decide what anyone can read or change). This file only decides what to DISPLAY. */
(function () {
  'use strict';
  var U = window.ASA_UNI = {};
  var A = function () { return window.ASA_ADMIN; };
  var E = function (x) { return A().esc(x); };
  var CATS = ['University event', 'Student exhibition', 'Workshop', 'Site visit', 'Competition', 'Community engagement'];
  var IMG = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }, MAXP = 10 * 1024 * 1024;
  var TABS = [['overview', 'Overview'], ['events', 'Events'], ['opps', 'Opportunities'], ['reports', 'Reports'], ['gallery', 'Gallery'], ['history', 'Submission history'], ['perf', 'Content performance']];
  var STL = { draft: 'Draft', pending: 'Awaiting approval', published: 'Published', archived: 'Not published', approved: 'Published', rejected: 'Rejected' };
  function sel(t, q) { var a = A(); return a.api(function (tk) { return a.DB.select(t, q, tk); }).then(function (r) { return r || []; }); }
  function soft(p) { return p.catch(function (e) { if (e && e.handled) throw e; return null; }); }
  function chapter() { var x = A().S.exec; return x && x.position === 'University Representative' ? x.chapter : ''; }
  U.isRep = function () { return !!chapter(); };
  function chip(s) { return '<span class="chip st-' + E(s) + '" style="cursor:default">' + E(STL[s] || s) + '</span>'; }
  function tile(n, l, hot) { return '<div class="tile2' + (hot ? ' hot' : '') + '"><b>' + n + '</b><span>' + E(l) + '</span></div>'; }
  function month() { return A().today().slice(0, 7) + '-01'; }

  async function load() {
    var me = A().S.session.user.id, ch = chapter();
    var r = await Promise.all([
      soft(sel('events', 'select=id,title,status,event_date,image_url,created_at,updated_at&created_by=eq.' + me + '&order=created_at.desc&limit=200')),
      soft(sel('opportunities', 'select=id,title,category,status,deadline,file_url,created_at,updated_at&created_by=eq.' + me + '&order=created_at.desc&limit=200')),
      soft(sel('gallery_photos', 'select=id,category,caption,file_url,status,created_at&chapter=eq.' + encodeURIComponent(ch) + '&order=created_at.desc&limit=200')),
      soft(sel('chapter_reports', 'select=id,report_month,status&chapter=eq.' + encodeURIComponent(ch) + '&order=report_month.desc&limit=24'))]);
    return { ev: r[0] || [], op: r[1] || [], ph: r[2], rp: r[3] || [], galleryReady: r[2] !== null };
  }
  function count(rows, s) { return rows.filter(function (x) { return x.status === s; }).length; }
  function list(rows, cols) {
    if (!rows.length) return '<div class="card"><b>Nothing here yet.</b></div>';
    return '<div class="card"><table class="t"><tbody>' + rows.map(function (r) { return '<tr><td><b>' + E(r.title || r.caption || r.category) + '</b></td><td class="note">' + E(cols(r)) + '</td><td>' + chip(r.status) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function tabs(cur) { return '<div class="cats" role="tablist">' + TABS.map(function (t) { return '<button type="button" class="chip" role="tab" data-t="' + t[0] + '" aria-pressed="' + (t[0] === cur) + '">' + t[1] + '</button>'; }).join('') + '</div>'; }

  async function viewUni(tab) {
    var a = A(), ch = chapter(); tab = tab || 'overview';
    a.app.innerHTML = a.nav('uni') + '<h2>University workspace</h2><p>Loading...</p>'; a.bindNav();
    var d; try { d = await load(); } catch (e) { if (!e.handled) a.say(a.fmtErr(e), true); return; }
    var body = '', t0 = a.today();
    if (tab === 'overview') {
      var up = d.ev.filter(function (e) { return e.status === 'published' && e.event_date >= t0; }).length, pend = count(d.ev, 'pending') + count(d.op, 'pending') + (d.ph ? count(d.ph, 'pending') : 0), pub = count(d.ev, 'published') + count(d.op, 'published') + (d.ph ? count(d.ph, 'approved') : 0);
      var due = !d.rp.some(function (x) { return String(x.report_month).slice(0, 7) === t0.slice(0, 7); });
      body = '<div class="tiles2">' + tile(pend, 'Pending approval', pend) + tile(pub, 'Published', 0) + tile(up, 'Upcoming events', 0) + tile(count(d.ev, 'draft') + count(d.op, 'draft'), 'Drafts', 0) + '</div>' +
        '<div class="card" style="margin-top:14px"><b>' + (due ? 'Monthly report due' : 'This month\'s report is in') + '</b><p class="note">' + (due ? 'No report has been filed for ' + E(ch) + ' this month yet.' : 'Thank you. Reports go to the national executive only and are never shown on the public site.') + '</p><button type="button" class="btn s" data-go="reports">' + (due ? 'Write the report' : 'Open reports') + '</button></div>' +
        '<div class="acts" style="margin-top:14px"><button type="button" class="btn" data-go="events">Add an event</button> <button type="button" class="btn o" data-go="new">Add an opportunity</button> <button type="button" class="btn o" data-t="gallery">Upload photos</button></div>';
    } else if (tab === 'events') {
      body = '<p class="note">Events you submit are saved as <b>Awaiting approval</b>. When a national administrator approves one it appears on the public Events page automatically. A poster is required.</p><p><button type="button" class="btn" data-go="events">Add or edit events</button></p>' + list(d.ev, function (r) { return a.fmtDate(r.event_date); });
    } else if (tab === 'opps') {
      body = '<p class="note">Opportunities appear on the public Student Hub once an administrator approves them, tagged with ' + E(ch) + '.</p><p><button type="button" class="btn" data-go="new">Add an opportunity</button> <button type="button" class="btn o" data-go="list">My opportunities</button></p>' + list(d.op, function (r) { return r.category + (r.deadline ? ' · deadline ' + a.fmtDate(r.deadline) : ''); });
    } else if (tab === 'reports') {
      body = '<p class="note">University reports are private to the national executive. They never appear on the public website.</p><p><button type="button" class="btn" data-go="reports">Open university reports</button></p>' + (d.rp.length ? '<div class="card"><table class="t"><tbody>' + d.rp.map(function (r) { return '<tr><td><b>' + E(String(r.report_month).slice(0, 7)) + '</b></td><td>' + chip(r.status === 'submitted' ? 'published' : 'draft').replace('Published', 'Submitted') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '');
    } else if (tab === 'gallery') {
      if (!d.galleryReady) body = '<div class="card"><b>The gallery is not switched on yet.</b><p>An administrator needs to run migration 015 in the Supabase SQL Editor.</p></div>';
      else body = '<form class="f" id="gf"><label>Photograph<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required><small>JPG, PNG or WebP, up to 10 MB.</small></label><label>Type<select name="category">' + CATS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></label><label>Caption (optional)<input name="caption" maxlength="300"></label><span id="ge" class="m er" role="alert" style="padding:0;color:#B5452A"></span><div class="acts"><button class="btn" type="submit">Upload for approval</button></div></form>' +
        '<div class="gal" style="margin-top:18px">' + d.ph.map(function (p) { return '<figure><img src="' + E(p.file_url) + '" alt="' + E(p.caption || p.category) + '"><figcaption>' + E(p.category) + ' · ' + E(STL[p.status] || p.status) + (p.status === 'pending' ? ' · <button type="button" class="lnk" data-del="' + E(p.id) + '">Remove</button>' : '') + '</figcaption></figure>'; }).join('') + '</div>';
    } else if (tab === 'history') {
      var all = d.ev.map(function (r) { return { k: 'Event', t: r.title, s: r.status, at: r.created_at }; }).concat(d.op.map(function (r) { return { k: 'Opportunity', t: r.title, s: r.status, at: r.created_at }; }), (d.ph || []).filter(function (p) { return p.created_by !== false; }).map(function (r) { return { k: 'Photo', t: r.caption || r.category, s: r.status, at: r.created_at }; }));
      all.sort(function (x, y) { return String(y.at).localeCompare(String(x.at)); });
      body = all.length ? '<div class="card"><table class="t"><tbody>' + all.map(function (r) { return '<tr><td><b>' + E(r.t) + '</b></td><td class="note">' + r.k + ' · ' + E(String(r.at).slice(0, 10)) + '</td><td>' + chip(r.s) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="card"><b>Nothing submitted yet.</b></div>';
    } else if (tab === 'perf') {
      var sub = d.ev.length + d.op.length, ok = count(d.ev, 'published') + count(d.op, 'published');
      body = '<div class="tiles2">' + tile(sub, 'Events and opportunities submitted', 0) + tile(ok, 'Approved and published', 0) + tile(sub ? Math.round(ok / sub * 100) + '%' : '-', 'Approval rate', 0) + tile(d.ph ? count(d.ph, 'approved') : 0, 'Photos in the public gallery', 0) + '</div><p class="note">Page views are not tracked on the public site yet, so only submission and approval figures are shown.</p>';
    }
    a.app.innerHTML = a.nav('uni') + '<h2>University workspace</h2><p class="note">' + E(ch) + '</p>' + tabs(tab) + '<div id="ub" style="margin-top:16px">' + body + '</div>'; a.bindNav();
    a.app.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { viewUni(b.getAttribute('data-t')); }; });
    a.app.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { a.go(b.getAttribute('data-go')); }; });
    var gf = a.app.querySelector('#gf');
    if (gf) gf.onsubmit = async function (e) {
      e.preventDefault(); var f = gf.elements.file.files[0], er = a.app.querySelector('#ge'); er.textContent = '';
      if (!f || !IMG[f.type]) { er.textContent = 'Choose a JPG, PNG or WebP photo.'; return; } if (f.size > MAXP) { er.textContent = 'That photo is larger than 10 MB.'; return; }
      var btn = gf.querySelector('button'); btn.disabled = true;
      try {
        var uid = a.S.session.user.id, path = uid + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '' + Math.random().toString(16).slice(2)) + '.' + IMG[f.type];
        await a.api(function (t) { return a.DB.request('/storage/v1/object/gallery-photos/' + path, { method: 'POST', token: t, body: f, raw: true, timeout: 180000, headers: { 'Content-Type': f.type, 'x-upsert': 'false' } }); });
        await a.api(function (t) { return a.DB.insert('gallery_photos', { chapter: chapter(), category: gf.elements.category.value, caption: gf.elements.caption.value.trim() || null, file_url: a.DB.BASE + '/storage/v1/object/public/gallery-photos/' + path, created_by: uid, status: 'pending' }, t); });
        a.say('Photo uploaded. It will appear on the public gallery once an administrator approves it.'); viewUni('gallery');
      } catch (x) { if (!x.handled) er.textContent = a.fmtErr(x); btn.disabled = false; }
    };
    a.app.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = async function () { try { await a.api(function (t) { return a.DB.remove('gallery_photos', 'id=eq.' + encodeURIComponent(b.getAttribute('data-del')), t); }); viewUni('gallery'); } catch (x) { if (!x.handled) a.say(a.fmtErr(x), true); } }; });
  }

  /* administrators: review photos submitted by university representatives */
  async function viewReview() {
    var a = A(); if (!a.isAdmin()) { a.go('home'); return; }
    a.app.innerHTML = a.nav('gallery') + '<h2>Photo review</h2><p>Loading...</p>'; a.bindNav();
    var rows; try { rows = await sel('gallery_photos', 'select=id,chapter,category,caption,file_url,status,created_at&order=created_at.desc&limit=300'); }
    catch (e) { if (!e.handled) a.say(a.fmtErr(e), true); return; }
    var pend = rows.filter(function (r) { return r.status === 'pending'; });
    a.app.innerHTML = a.nav('gallery') + '<h2>Photo review</h2><p class="note">Approved photos appear in the public gallery on the Journal page. ' + pend.length + ' awaiting review.</p>' +
      (rows.length ? '<div class="gal">' + rows.map(function (p) { return '<figure><img src="' + E(p.file_url) + '" alt="' + E(p.caption || p.category) + '"><figcaption>' + E(p.chapter) + ' · ' + E(p.category) + '<br>' + chip(p.status) + '<br>' +
        (p.status !== 'approved' ? '<button type="button" class="btn s" data-s="approved" data-id="' + E(p.id) + '">Approve</button> ' : '') + (p.status !== 'rejected' ? '<button type="button" class="btn o s" data-s="rejected" data-id="' + E(p.id) + '">' + (p.status === 'approved' ? 'Unpublish' : 'Reject') + '</button>' : '') + '</figcaption></figure>'; }).join('') + '</div>' : '<div class="card"><b>No photos submitted yet.</b></div>'); a.bindNav();
    a.app.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = async function () { b.disabled = true; try { var r = await a.api(function (t) { return a.DB.update('gallery_photos', 'id=eq.' + encodeURIComponent(b.getAttribute('data-id')), { status: b.getAttribute('data-s') }, t); }); if (!r || !r.length) throw new Error('That change was not allowed.'); a.say(b.getAttribute('data-s') === 'approved' ? 'Photo approved and published.' : 'Photo ' + (b.textContent === 'Unpublish' ? 'unpublished.' : 'rejected.')); viewReview(); } catch (x) { if (!x.handled) a.say(a.fmtErr(x), true); b.disabled = false; } }; });
  }
  U.view = function (v) { return v === 'gallery' ? viewReview() : viewUni(); };
  U.pendingPhotos = async function () { try { return (await sel('gallery_photos', 'select=id&status=eq.pending&limit=200')).length; } catch (e) { return 0; } };
})();
