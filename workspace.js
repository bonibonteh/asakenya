/* ASAKenya workspace: personalised, customisable dashboard (design + personalisation layer).
   It only DISPLAYS data the signed-in person is already allowed to read (row-level security decides)
   and saves appearance settings to their own row in workspace_preferences. It never changes roles
   or permissions. Position and chapter are cosmetic labels chosen by the person. */
(function () {
  'use strict';
  var W = window.ASA_WS = {};

  var POSITIONS = {
    'President': { head: 'Lead with vision.', sub: 'Strategic oversight of the association: what is moving, what needs a decision.', actions: ['new', 'events', 'list', 'profile'], order: ['attention', 'stats', 'progress', 'events', 'deadlines', 'timeline', 'analytics', 'news', 'notes', 'quick', 'calendar', 'opps'] },
    'Vice President': { head: 'Keep every workstream moving.', sub: 'Coordination and progress across the executive.', actions: ['list', 'events', 'new', 'profile'], order: ['progress', 'stats', 'attention', 'timeline', 'deadlines', 'events', 'calendar', 'notes', 'quick', 'news', 'opps', 'analytics'] },
    'Secretary General': { head: 'Every record in order.', sub: 'Meetings, correspondence and records start with clear dates.', actions: ['events', 'news', 'list', 'profile'], order: ['calendar', 'deadlines', 'notes', 'timeline', 'news', 'stats', 'quick', 'events', 'attention', 'progress', 'opps', 'analytics'] },
    'Deputy Secretary General': { head: 'Prepared, documented, followed up.', sub: 'Keep the next dates and your notes close at hand.', actions: ['events', 'new', 'list', 'profile'], order: ['calendar', 'notes', 'deadlines', 'timeline', 'events', 'quick', 'stats', 'news', 'attention', 'progress', 'opps', 'analytics'] },
    'Treasurer': { head: 'Steady hands, clear numbers.', sub: 'Plan around what is coming up and what has been published.', actions: ['list', 'events', 'new', 'profile'], order: ['stats', 'progress', 'deadlines', 'calendar', 'notes', 'analytics', 'timeline', 'quick', 'events', 'attention', 'news', 'opps'] },
    'PR Officer': { head: 'Tell the ASAKenya story.', sub: 'Partnerships, press and public communication.', actions: ['news', 'new', 'events', 'profile'], order: ['news', 'opps', 'events', 'stats', 'timeline', 'quick', 'notes', 'deadlines', 'calendar', 'attention', 'progress', 'analytics'] },
    'Social Media Strategist': { head: 'Make the work worth sharing.', sub: 'Your content pipeline: events, opportunities and announcements to promote.', actions: ['news', 'events', 'new', 'profile'], order: ['events', 'opps', 'news', 'calendar', 'quick', 'notes', 'timeline', 'stats', 'deadlines', 'attention', 'progress', 'analytics'] },
    'Events Organizer': { head: 'Bring people together.', sub: 'Events, logistics and the calendar.', actions: ['events', 'new', 'list', 'profile'], order: ['events', 'calendar', 'deadlines', 'quick', 'notes', 'timeline', 'stats', 'news', 'attention', 'progress', 'opps', 'analytics'] },
    'University Representative': { head: 'Your campus, your university.', sub: 'Campus activities, opportunities and student engagement.', actions: ['new', 'events', 'list', 'profile'], order: ['chapter', 'events', 'opps', 'stats', 'calendar', 'deadlines', 'quick', 'notes', 'news', 'timeline', 'progress', 'attention', 'analytics'] },
    'Member': { head: 'Build something that lasts.', sub: 'Your ideas, connections and next opportunities start here.', actions: ['new', 'list', 'events', 'profile'], order: ['stats', 'opps', 'events', 'deadlines', 'calendar', 'notes', 'quick', 'news', 'timeline', 'progress', 'attention', 'analytics'] }
  };
  W.POSITIONS = Object.keys(POSITIONS);
  W.CHAPTERS = { 'ASA TUK': 'logo-tuk.png', 'ASA KU': 'logo-ku.png', 'ASA JKUAT': 'logo-jkuat.png', 'ASA UoN': 'logo-uon.png', 'ASA TUM': 'logo-tum.png' };
  var ACTION = {
    new: ['Add an opportunity', 'new'], events: ['Events', 'events'], list: ['Opportunities', 'list'], profile: ['Edit profile', 'profile'],
    meetings: ['Meetings', 'meetings'], tasks: ['Tasks', 'tasks', 'x'], docs: ['Documents', 'docs', 'x'], reports: ['University reports', 'reports', 'x'],
    news: ['Announcements', 'news', true], subs: ['Student submissions', 'subs', true], people: ['Sign-ups', 'people', true], customize: ['Customize dashboard', 'customize']
  };
  var SIZES = ['s', 'm', 'l'], SIZE_LABEL = { s: 'Small', m: 'Medium', l: 'Wide' };
  var QUOTES = ['Every great building starts with a bold idea.', 'Good design is a conversation between people and place.', 'Leadership is shaping the space others can do their best work in.', 'Draw the line, then build the community around it.'];

  var E = function (x) { return x == null ? '' : String(x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function daysUntil(iso, today) { if (!iso) return null; var a = String(iso).slice(0, 10).split('-'), b = today.split('-'); return Math.round((Date.UTC(+a[0], +a[1] - 1, +a[2]) - Date.UTC(+b[0], +b[1] - 1, +b[2])) / 864e5); }
  function countdown(n) { return n == null ? '' : n < 0 ? 'Past' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n + ' days'; }
  var FALL = ['photo-1.jpg', 'event-jkuat-lunchbox-socials.jpg', 'photo-7.jpg', 'photo-6.jpg'];
  function hash(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function icon(n) {
    var p = { pin: 'M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 14v7', grip: 'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10-3a3 3 0 100 6 3 3 0 000-6z', x: 'M6 6l12 12M18 6L6 18', bell: 'M6 9a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7zM10 20a2 2 0 004 0', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4', plus: 'M12 5v14M5 12h14', expand: 'M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6', moon: 'M20 14A8 8 0 019.5 3.5 8 8 0 1020 14z', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5', size: 'M4 14h6v6M20 10h-6V4' }[n] || '';
    return '<svg class="ic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>';
  }
  W.icon = icon;

  /* ------------------------------------------------------------------ state */
  var ST = { prefs: null, ctx: null, edit: false, expanded: {}, calMonth: null, calDay: null, saveTimer: null, persist: 'db', exists: false, root: null };
  var EXEC_FIRST = { 'President': ['meetings', 'tasks', 'initiatives'], 'Vice President': ['tasks', 'meetings', 'initiatives'], 'Secretary General': ['meetings', 'documents', 'tasks'], 'Deputy Secretary General': ['meetings', 'documents', 'tasks'], 'Treasurer': ['documents', 'tasks', 'meetings'], 'PR Officer': ['initiatives', 'meetings', 'tasks'], 'Social Media Strategist': ['tasks', 'initiatives', 'meetings'], 'Events Organizer': ['meetings', 'tasks', 'documents'], 'University Representative': ['reports', 'meetings', 'tasks'] };
  function defaultLayout(pos, exec) { var base = (POSITIONS[pos] || POSITIONS.Member).order.slice(), ord = base; if (!exec) { var si = base.indexOf('stats'); base.splice(si < 0 ? 0 : si + 1, 0, 'meetings'); ord = base; } if (exec) { var f = EXEC_FIRST[pos] || ['meetings', 'tasks', 'documents'], rest = base.filter(function (x) { return f.indexOf(x) < 0; }), at = rest.indexOf('stats') >= 0 ? rest.indexOf('stats') + 1 : 0; ord = rest.slice(0, at).concat(f, rest.slice(at)); } return { order: ord, hidden: [], sizes: {}, pinned: [], collapsed: false }; }
  function layout() { return ST.prefs.layout; }

  /* ------------------------------------------------------------------ widgets */
  function sectionHead(title, extra) { return '<header class="wh"><h3>' + title + '</h3>' + (extra || '') + '</header>'; }
  function tile(n, label, v, tone) { return '<button type="button" class="wt ' + (tone || '') + '" data-v="' + v + '"><b data-count="' + n + '">' + n + '</b><span>' + E(label) + '</span></button>'; }
  function ring(pct, label, sub) {
    var r = 30, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
    return '<div class="ring"><svg viewBox="0 0 76 76" width="88" height="88" role="img" aria-label="' + E(label) + ' ' + Math.round(p) + ' percent"><circle cx="38" cy="38" r="' + r + '" class="rt"/><circle cx="38" cy="38" r="' + r + '" class="rf" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + c.toFixed(1) + '" data-off="' + (c * (1 - p / 100)).toFixed(1) + '" transform="rotate(-90 38 38)"/></svg><b class="rv">' + Math.round(p) + '%</b><span>' + E(label) + '</span><small>' + E(sub) + '</small></div>';
  }
  function evCard(e, c, big) {
    var d = daysUntil(e.event_date, c.today), img = e.image_url || '';
    var when = c.fmtDate(e.event_date) + (e.start_time ? ' · ' + c.fmtTime(e.start_time) : '');
    return '<article class="evc"><div class="evi">' + (img ? '<img src="' + E(img) + '" alt="" loading="lazy" decoding="async" width="640" height="360">' : '<div class="evd" aria-hidden="true"><b>' + E(String(e.event_date).slice(8, 10)) + '</b><span>' + E(new Date(String(e.event_date).slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })) + '</span></div>') +
      (d != null && d >= 0 ? '<span class="chip">' + E(countdown(d)) + '</span>' : '') + '</div><div class="evb"><span class="kick">' + E(e.category || 'Event') + ' · ' + E(e.association || 'ASA Kenya') + '</span><h4>' + E(e.title) + '</h4><p class="muted">' + E(when) + (e.venue ? ' · ' + E(e.venue) : e.online_url ? ' · Online' : '') + '</p>' +
      (big ? '<p class="desc">' + E(String(e.description || '').slice(0, 160)) + '</p>' : '') + '<div class="acts"><button type="button" class="lnk" data-v="events">Manage</button>' + (e.registration_url ? '<a class="lnk" href="' + E(e.registration_url) + '" target="_blank" rel="noopener noreferrer">Register</a>' : '') + '</div></div></article>';
  }
  function oppCard(o, c) {
    var d = daysUntil(o.deadline, c.today);
    return '<article class="opc"><span class="kick">' + E(o.category) + '</span><h4>' + E(o.title) + '</h4><p class="muted">' + E(o.organisation) + (o.location ? ' · ' + E(o.location) : '') + '</p><div class="opf"><span class="' + (d != null && d <= 7 && d >= 0 ? 'due' : 'muted') + '">' + (o.deadline ? (d != null && d >= 0 ? E(countdown(d)) + ' left' : 'Closed') + ' · ' + E(c.fmtDate(o.deadline)) : 'Open deadline') + '</span><button type="button" class="lnk" data-edit="' + E(o.id) + '">Open</button></div></article>';
  }
  function upcomingEvents(c) { return c.ev.filter(function (e) { return e.status === 'published' && e.event_date >= c.today; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : 1; }); }
  function liveOpps(c) { return c.rows.filter(function (r) { return r.status === 'published' && (!r.deadline || r.deadline >= c.today); }); }
  function deadlineList(c) { return c.rows.filter(function (r) { return r.status === 'published' && r.deadline && r.deadline >= c.today; }).sort(function (a, b) { return a.deadline < b.deadline ? -1 : 1; }); }
  function pendingCount(c) { return c.rows.filter(function (r) { return r.status === 'pending'; }).length; }
  function attentionItems(c) {
    var out = [], pf = c.pf.filter(function (p) { return p.status === 'pending'; }).length, ssp = c.ss.filter(function (x) { return x.status === 'pending'; }).length, op = pendingCount(c);
    if (c.isAdmin) {
      if (ssp) out.push([ssp + ' student submission' + (ssp === 1 ? '' : 's') + ' awaiting review', 'subs']);
      if (op) out.push([op + ' opportunit' + (op === 1 ? 'y' : 'ies') + ' awaiting approval', 'list']);
      var evp = (c.ev || []).filter(function (e) { return e.status === 'pending'; }).length; if (evp) out.push([evp + ' event' + (evp === 1 ? '' : 's') + ' awaiting approval', 'events']);
      if (c.gp) out.push([c.gp + ' photo' + (c.gp === 1 ? '' : 's') + ' awaiting review', 'gallery']);
      if (pf) out.push([pf + ' portfolio' + (pf === 1 ? '' : 's') + ' to review', 'people']);
    } else {
      var mine = c.rows.filter(function (r) { return r.status === 'draft'; }).length;
      if (mine) out.push([mine + ' draft' + (mine === 1 ? '' : 's') + ' not yet submitted for approval', 'list']);
      if (op) out.push([op + ' awaiting an administrator', 'list']);
    }
    return out;
  }
  function chapterOf(c) { return c.chapter && W.CHAPTERS[c.chapter] ? c.chapter : ''; }

  var WIDGETS = {
    stats: { t: 'At a glance', size: 'l', render: function (c) {
      var up = upcomingEvents(c).length, k = c.counts;
      return sectionHead('At a glance') + '<div class="tiles">' + (c.isAdmin ? tile(attentionItems(c).reduce(function (a, x) { return a + (parseInt(x[0], 10) || 0); }, 0), 'Waiting for review', 'subs', 'hot') + tile(k.published, 'Published opportunities', 'list') + tile(up, 'Upcoming events', 'events') + tile(c.gi.length, 'Network sign-ups', 'people')
        : tile(k.draft, 'My drafts', 'list') + tile(k.pending, 'Awaiting approval', 'list', k.pending ? 'hot' : '') + tile(k.published, 'Published', 'list') + tile(up, 'Upcoming events', 'events')) + '</div>';
    } },
    progress: { t: 'Progress', size: 'm', render: function (c) {
      var k = c.counts, active = k.published + k.pending + k.draft, ssAll = c.ss.length, ssDone = c.ss.filter(function (x) { return x.status !== 'pending'; }).length;
      var rings = ring(active ? k.published / active * 100 : 0, 'Published', k.published + ' of ' + active + ' active');
      rings += c.isAdmin ? ring(ssAll ? ssDone / ssAll * 100 : 100, 'Reviews cleared', ssDone + ' of ' + ssAll + ' submissions') : ring(k.draft + k.pending ? k.pending / (k.draft + k.pending) * 100 : 0, 'Submitted', k.pending + ' of ' + (k.draft + k.pending) + ' unpublished');
      return sectionHead('Progress') + '<div class="rings">' + rings + '</div>';
    } },
    attention: { t: 'Needs attention', size: 'm', render: function (c, x) {
      var it = attentionItems(c);
      return sectionHead('Needs attention') + (it.length ? '<ul class="lst">' + it.map(function (a) { return '<li><span>' + E(a[0]) + '</span><button type="button" class="lnk" data-v="' + a[1] + '">Review</button></li>'; }).join('') + '</ul>' : '<div class="empty"><b>All clear</b><p>Nothing is waiting for you right now.</p></div>');
    } },
    events: { t: 'Upcoming events', size: 'l', render: function (c, x) {
      var l = upcomingEvents(c).slice(0, x ? 6 : 3);
      return sectionHead('Upcoming events', '<button type="button" class="lnk" data-v="events">All events</button>') + (l.length ? '<div class="cards">' + l.map(function (e) { return evCard(e, c, x); }).join('') + '</div>' : '<div class="empty"><b>No upcoming events</b><p>Published events will appear here.</p><button type="button" class="btn s" data-v="events">Add an event</button></div>');
    } },
    opps: { t: 'Live opportunities', size: 'l', render: function (c, x) {
      var l = liveOpps(c).slice(0, x ? 8 : 4);
      return sectionHead('Live opportunities', '<button type="button" class="lnk" data-v="list">All opportunities</button>') + (l.length ? '<div class="cards">' + l.map(function (o) { return oppCard(o, c); }).join('') + '</div>' : '<div class="empty"><b>Nothing published yet</b><p>Add an opportunity to get started.</p><button type="button" class="btn s" data-v="new">Add an opportunity</button></div>');
    } },
    deadlines: { t: 'Upcoming deadlines', size: 'm', render: function (c, x) {
      var l = deadlineList(c).slice(0, x ? 10 : 5);
      return sectionHead('Upcoming deadlines') + (l.length ? '<ul class="lst">' + l.map(function (r) { var d = daysUntil(r.deadline, c.today); return '<li><span><b>' + E(r.title) + '</b><small>' + E(r.organisation) + ' · ' + E(c.fmtDate(r.deadline)) + '</small></span><span class="chip ' + (d <= 7 ? 'hot' : '') + '">' + E(countdown(d)) + '</span></li>'; }).join('') + '</ul>' : '<div class="empty"><b>No deadlines ahead</b></div>');
    } },
    calendar: { t: 'Calendar', size: 'm', render: function (c) {
      var m = ST.calMonth || (ST.calMonth = c.today.slice(0, 7)), y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1, first = new Date(Date.UTC(y, mo, 1)), n = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(), off = (first.getUTCDay() + 6) % 7;
      var marks = {}; c.ev.filter(function (e) { return e.status === 'published'; }).forEach(function (e) { (marks[e.event_date] = marks[e.event_date] || []).push(['Event', e.title]); });
      c.rows.filter(function (r) { return r.status === 'published' && r.deadline; }).forEach(function (r) { (marks[r.deadline] = marks[r.deadline] || []).push(['Deadline', r.title]); });
      var cells = '', i; for (i = 0; i < off; i++) cells += '<span></span>';
      for (i = 1; i <= n; i++) {
        var iso = m + '-' + String(i).padStart(2, '0'), mk = marks[iso] || [], hasE = mk.some(function (z) { return z[0] === 'Event'; }), hasD = mk.some(function (z) { return z[0] === 'Deadline'; });
        cells += '<button type="button" class="cd' + (iso === c.today ? ' today' : '') + (iso === ST.calDay ? ' sel' : '') + '" data-day="' + iso + '" aria-label="' + E(iso) + (mk.length ? ', ' + mk.length + ' item' + (mk.length === 1 ? '' : 's') : '') + '">' + i + (hasE || hasD ? '<i>' + (hasE ? '<u class="ev"></u>' : '') + (hasD ? '<u class="dl"></u>' : '') + '</i>' : '') + '</button>';
      }
      var sel = ST.calDay && marks[ST.calDay] ? marks[ST.calDay] : [];
      return sectionHead('Calendar', '<span class="cnav"><button type="button" class="ib" data-cal="-1" aria-label="Previous month">‹</button><b>' + E(first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })) + '</b><button type="button" class="ib" data-cal="1" aria-label="Next month">›</button></span>') +
        '<div class="cal" role="group" aria-label="Calendar">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(function (d) { return '<small aria-hidden="true">' + d + '</small>'; }).join('') + cells + '</div><p class="legend"><u class="ev"></u> Event <u class="dl"></u> Deadline</p>' +
        (ST.calDay ? '<ul class="lst">' + (sel.length ? sel.map(function (z) { return '<li><span><small>' + z[0] + '</small><b>' + E(z[1]) + '</b></span></li>'; }).join('') : '<li class="muted">Nothing on ' + E(c.fmtDate(ST.calDay)) + '.</li>') + '</ul>' : '');
    } },
    timeline: { t: 'Recent activity', size: 'm', render: function (c, x) {
      var it = [];
      c.rows.forEach(function (r) { it.push([r.updated_at || r.created_at, 'Opportunity', r.title, r.status]); });
      c.ev.forEach(function (e) { it.push([e.updated_at || e.created_at, 'Event', e.title, e.status]); });
      c.an.forEach(function (a) { it.push([a.updated_at || a.created_at, 'Announcement', a.title, a.status]); });
      it = it.filter(function (a) { return a[0]; }).sort(function (a, b) { return a[0] < b[0] ? 1 : -1; }).slice(0, x ? 14 : 6);
      return sectionHead('Recent activity') + (it.length ? '<ol class="tl">' + it.map(function (a) { return '<li><b>' + E(a[2]) + '</b><small>' + E(a[1]) + ' · ' + E(a[3]) + ' · ' + E(String(a[0]).slice(0, 10)) + '</small></li>'; }).join('') + '</ol>' : '<div class="empty"><b>No activity yet</b></div>');
    } },
    news: { t: 'Announcements', size: 'm', render: function (c, x) {
      var l = c.an.filter(function (a) { return a.status === 'published'; }).sort(function (a, b) { return (a.published_at || '') < (b.published_at || '') ? 1 : -1; }).slice(0, x ? 6 : 2);
      return sectionHead('Announcements', c.isAdmin ? '<button type="button" class="lnk" data-v="news">Manage</button>' : '') + (l.length ? l.map(function (a) { return '<article class="anc"><span class="kick">' + E(a.kind) + ' · ' + E(String(a.published_at || a.created_at || '').slice(0, 10)) + '</span><h4>' + E(a.title) + '</h4><p class="muted">' + E(String(a.body).slice(0, x ? 320 : 130)) + (String(a.body).length > (x ? 320 : 130) ? '…' : '') + '</p></article>'; }).join('') : '<div class="empty"><b>No announcements</b><p>Published announcements appear here.</p></div>');
    } },
    analytics: { t: 'Analytics', admin: true, size: 'm', render: function (c) {
      var CATS = {}, rec = function (r) { return r.created_at && String(r.created_at).slice(0, 10) >= c.addDays(c.today, -30); };
      c.rows.filter(function (r) { return r.status === 'published'; }).forEach(function (r) { CATS[r.category] = (CATS[r.category] || 0) + 1; });
      var by = Object.keys(CATS).map(function (k) { return [k, CATS[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6), max = by.length ? by[0][1] : 1;
      return sectionHead('Analytics') + '<div class="mini"><span><b data-count="' + c.gi.filter(rec).length + '">0</b>new sign-ups (30 days)</span><span><b data-count="' + c.rows.filter(rec).length + '">0</b>new opportunities</span></div>' +
        (by.length ? by.map(function (x) { return '<div class="brow"><span>' + E(x[0]) + '</span><span class="btrack"><span class="bfill" style="width:' + Math.max(4, Math.round(x[1] / max * 100)) + '%"></span></span><b>' + x[1] + '</b></div>'; }).join('') : '<div class="empty"><b>No published opportunities yet</b></div>');
    } },
    meetings: { t: 'Upcoming meetings', shared: true, size: 'l', render: function (c, x) {
      var l = (c.xd.meetings || []).filter(function (m) { return m.status === 'scheduled' && m.meeting_date >= c.today; }).slice(0, x ? 6 : 3);
      return sectionHead('Upcoming meetings', '<button type="button" class="lnk" data-v="meetings">All meetings</button>') + (l.length ? '<div class="cards">' + l.map(function (m) { var n = daysUntil(m.meeting_date, c.today), mine = (c.xd.attendance || []).filter(function (a) { return a.meeting_id === m.id && a.user_id === c.userId; })[0];
        return '<article class="evc"><div class="evb"><span class="kick">' + E(m.category) + ' · ' + E(countdown(n)) + '</span><h4>' + E(m.title) + '</h4><p class="muted">' + E(c.fmtDate(m.meeting_date)) + (m.start_time ? ' · ' + E(c.fmtTime(m.start_time)) : '') + (m.venue ? ' · ' + E(m.venue) : '') + '</p><p class="muted">' + (c.isExec ? (m.agenda ? 'Agenda ready' : 'No agenda yet') + ' · ' : '') + (m.online_url ? 'Online' : 'In person') + (c.isExec ? ' · You: ' + E(mine ? mine.status : 'no reply') : '') + '</p><div class="acts"><button type="button" class="lnk" data-v="meetings">' + (c.isExec ? 'View agenda' : 'Details') + '</button>' + (m.online_url ? '<a class="lnk" href="' + E(m.online_url) + '" target="_blank" rel="noopener noreferrer">Join</a>' : '') + '</div></div></article>'; }).join('') + '</div>' : '<div class="empty"><b>No upcoming meetings</b><p>Scheduled meetings appear here with a countdown.</p>' + (c.isExec ? '<button type="button" class="btn s" data-v="meetings">Schedule a meeting</button>' : '') + '</div>');
    } },
    tasks: { t: 'My tasks', exec: true, size: 'm', render: function (c, x) {
      var mine = (c.xd.tasks || []).filter(function (t) { return t.assignee === c.userId; }), open = mine.filter(function (t) { return t.status !== 'done'; }).sort(function (a, b) { return (a.due_date || '9') < (b.due_date || '9') ? -1 : 1; }), done = mine.length - open.length;
      return sectionHead('My tasks', '<button type="button" class="lnk" data-v="tasks">Open tasks</button>') + '<div class="rings">' + ring(mine.length ? done / mine.length * 100 : 0, 'Completed', done + ' of ' + mine.length) + '</div>' + (open.length ? '<ul class="lst">' + open.slice(0, x ? 10 : 4).map(function (t) { var n = t.due_date ? daysUntil(t.due_date, c.today) : null; return '<li><span><b>' + E(t.title) + '</b><small>' + E(t.status === 'doing' ? 'In progress' : 'To do') + '</small></span>' + (n != null ? '<span class="chip ' + (n < 0 ? 'hot' : '') + '">' + (n < 0 ? 'Overdue' : E(countdown(n))) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<div class="empty"><b>' + (mine.length ? 'All done' : 'No tasks yet') + '</b><button type="button" class="btn s" data-v="tasks">Add a task</button></div>');
    } },
    documents: { t: 'Recent documents', exec: true, size: 'm', render: function (c, x) {
      var l = (c.xd.docs || []).slice(0, x ? 8 : 4), T = { 'application/pdf': 'PDF', 'image/jpeg': 'IMG', 'image/png': 'IMG', 'image/webp': 'IMG' };
      return sectionHead('Recent documents', '<button type="button" class="lnk" data-v="docs">Library</button>') + (l.length ? '<ul class="lst">' + l.map(function (d) { return '<li><span><b>' + E(d.title) + '</b><small>' + E(d.category) + ' · ' + E(String(d.created_at).slice(0, 10)) + '</small></span><span class="chip">' + E(T[d.file_type] || (d.file_type.indexOf('word') >= 0 ? 'DOCX' : d.file_type.indexOf('sheet') >= 0 ? 'XLSX' : 'PPTX')) + '</span></li>'; }).join('') + '</ul>' : '<div class="empty"><b>No documents yet</b><button type="button" class="btn s" data-v="docs">Upload a document</button></div>');
    } },
    reports: { t: 'University reporting', exec: true, size: 'm', render: function (c, x) {
      var mo = c.today.slice(0, 7) + '-01', reps = c.xd.reports || [], ch = c.chapter, list = ch ? [ch] : Object.keys(W.CHAPTERS);
      return sectionHead('University reporting', '<button type="button" class="lnk" data-v="reports">Open reports</button>') + '<ul class="lst">' + list.map(function (k) { var cur = reps.filter(function (r) { return r.chapter === k && r.report_month === mo; })[0], tot = reps.filter(function (r) { return r.chapter === k && r.status === 'submitted'; }).slice(0, 6).reduce(function (s, r) { return s + r.events_held; }, 0);
        return '<li><span><b>' + E(k) + '</b><small>' + tot + ' events in the last 6 reports</small></span><span class="chip ' + (cur && cur.status === 'submitted' ? '' : 'hot') + '">' + (cur ? (cur.status === 'submitted' ? 'Submitted' : 'Draft') : 'Not started') + '</span></li>'; }).join('') + '</ul>';
    } },
    initiatives: { t: 'Collaborations and national initiatives', exec: true, size: 'm', render: function (c, x) {
      var l = (c.xd.initiatives || []).slice(0, x ? 6 : 3);
      return sectionHead('Initiatives', '<button type="button" class="lnk" data-v="reports">All initiatives</button>') + (l.length ? l.map(function (i) { return '<article class="anc"><span class="kick">' + E(i.kind) + ' · ' + E(i.status) + '</span><h4>' + E(i.title) + '</h4><p class="muted">' + E(String(i.description).slice(0, x ? 240 : 110)) + '</p><small>' + (i.chapters || []).map(E).join(', ') + '</small></article>'; }).join('') : '<div class="empty"><b>No initiatives yet</b><p>Collaboration and national initiative cards appear here.</p></div>');
    } },
    notes: { t: 'Personal notes', size: 'm', render: function (c) {
      return sectionHead('Personal notes', '<small class="muted" id="notesState">Private to you</small>') + '<label class="sr" for="wsNotes">Personal notes</label><textarea id="wsNotes" maxlength="3000" rows="6" placeholder="Jot down reminders, follow-ups, ideas…">' + E(ST.prefs.notes || '') + '</textarea>';
    } },
    quick: { t: 'Quick actions', size: 's', render: function (c) {
      return sectionHead('Quick actions') + '<div class="qa">' + actionsFor(c, 6).map(function (a) { return '<button type="button" class="qb" data-v="' + a[1] + '">' + E(a[0]) + '</button>'; }).join('') + '</div>';
    } },
    overview: { t: 'Full overview', admin: true, size: 'l', render: function (c) {
      var k = c.counts, t0 = c.today, ev = c.ev, an = c.an, ss = c.ss, pf = c.pf, exp = c.rows.filter(function (r) { return r.status === 'published' && r.deadline && r.deadline < t0; }).length, n = function (a, s) { return a.filter(function (x) { return x.status === s; }).length; };
      return sectionHead('Full overview') + '<h4 class="sub">Student Hub submissions</h4><div class="tiles">' + tile(n(ss, 'pending'), 'Pending review', 'subs', n(ss, 'pending') ? 'hot' : '') + tile(n(ss, 'approved'), 'Approved', 'subs') + tile(n(ss, 'rejected'), 'Rejected', 'subs') + '</div>' +
        '<h4 class="sub">Opportunities</h4><div class="tiles">' + tile(k.published, 'Published', 'list') + tile(k.pending, 'Awaiting approval', 'list', k.pending ? 'hot' : '') + tile(k.draft, 'Drafts', 'list') + tile(k.archived, 'Archived', 'list') + tile(exp, 'Published but past deadline', 'list') + '</div>' +
        '<h4 class="sub">Events and announcements</h4><div class="tiles">' + tile(ev.filter(function (e) { return e.status === 'published' && e.event_date >= t0; }).length, 'Upcoming events', 'events') + tile(ev.filter(function (e) { return e.status === 'published' && e.event_date < t0; }).length, 'Past events', 'events') + tile(n(ev, 'draft'), 'Event drafts', 'events') + tile(n(an, 'published'), 'Announcements published', 'news') + tile(n(an, 'draft'), 'Announcement drafts', 'news') + '</div>' +
        '<h4 class="sub">Graduate hub</h4><div class="tiles">' + tile(c.gi.length, 'Network sign-ups', 'people') + tile(c.al.length, 'Alert interest', 'people') + tile(n(pf, 'pending'), 'Portfolios to review', 'people', n(pf, 'pending') ? 'hot' : '') + '</div>';
    } },
    chapter: { t: 'My university', size: 'l', render: function (c, x) {
      var ch = chapterOf(c);
      if (!ch) return sectionHead('My university') + '<div class="empty"><b>Choose your university</b><p>Pick your university in your profile to see campus activity here.</p><button type="button" class="btn s" data-v="profile">Open profile</button></div>';
      var mine = c.ev.filter(function (e) { return e.association === ch && e.status === 'published'; }), up = mine.filter(function (e) { return e.event_date >= c.today; }).sort(function (a, b) { return a.event_date < b.event_date ? -1 : 1; }), past = mine.length - up.length;
      return '<div class="chh"><img src="/images/' + W.CHAPTERS[ch] + '" alt="" width="56" height="56" loading="lazy"><div><span class="kick">University</span><h3>' + E(ch) + '</h3><p class="muted">' + E(c.meta.university || 'Your campus') + ' · part of ASAKenya</p></div></div><div class="mini"><span><b data-count="' + up.length + '">0</b>upcoming campus events</span><span><b data-count="' + past + '">0</b>held</span><span><b data-count="' + liveOpps(c).length + '">0</b>live opportunities</span></div>' +
        (up.length ? '<div class="cards">' + up.slice(0, x ? 6 : 3).map(function (e) { return evCard(e, c, x); }).join('') + '</div>' : '<div class="empty"><b>No upcoming campus events</b><p>Events published for ' + E(ch) + ' show here.</p><button type="button" class="btn s" data-v="events">Add an event</button></div>');
    } }
  };
  function actionsFor(c, n) {
    var pos = c.position || 'Member', keys = (c.isExec ? ['meetings', 'tasks'] : ['meetings']).concat((POSITIONS[pos] || POSITIONS.Member).actions, ['docs', 'reports', 'subs', 'customize', 'people']), out = [], seen = {};
    keys.forEach(function (k) { var a = ACTION[k]; if (!a || seen[k] || (a[2] === true && !c.isAdmin) || (a[2] === 'x' && !c.isExec)) return; seen[k] = 1; out.push(a); });
    return out.slice(0, n);
  }
  function allowed(id, c) { var w = WIDGETS[id]; return w && (!w.admin || c.isAdmin) && (!w.exec || c.isExec) && (!w.shared || c.isExec || (c.xd && c.xd.ready)) && (id !== 'chapter' || c.position === 'University Representative'); }
  function sizeOf(id) { return layout().sizes[id] || WIDGETS[id].size; }

  /* ------------------------------------------------------------------ rendering */
  function widgetHtml(id, c) {
    var w = WIDGETS[id], pinned = layout().pinned.indexOf(id) >= 0, ex = !!ST.expanded[id], size = ex ? 'l' : sizeOf(id), edit = ST.edit;
    var tools = '<div class="wtools">' +
      (edit ? '<span class="grip" data-grip aria-hidden="true">' + icon('grip') + '</span><button type="button" class="ib" data-mv="-1" aria-label="Move ' + E(w.t) + ' earlier">' + icon('up') + '</button><button type="button" class="ib" data-mv="1" aria-label="Move ' + E(w.t) + ' later">' + icon('down') + '</button><button type="button" class="ib" data-rs aria-label="Resize ' + E(w.t) + ' (now ' + SIZE_LABEL[sizeOf(id)] + ')" title="Size: ' + SIZE_LABEL[sizeOf(id)] + '">' + icon('size') + '</button><button type="button" class="ib" data-hide aria-label="Hide ' + E(w.t) + '">' + icon('eye') + '</button>' : '') +
      '<button type="button" class="ib' + (pinned ? ' on' : '') + '" data-pin aria-pressed="' + pinned + '" aria-label="' + (pinned ? 'Unpin ' : 'Pin ') + E(w.t) + '" title="' + (pinned ? 'Unpin' : 'Pin to top') + '">' + icon('pin') + '</button>' +
      (id !== 'notes' && id !== 'quick' ? '<button type="button" class="ib' + (ex ? ' on' : '') + '" data-ex aria-expanded="' + ex + '" aria-label="' + (ex ? 'Collapse ' : 'Expand ') + E(w.t) + '" title="' + (ex ? 'Collapse' : 'Expand') + '">' + icon('expand') + '</button>' : '') + '</div>';
    return '<section class="w w-' + size + (pinned ? ' pinned' : '') + (edit ? ' editing' : '') + ' w-' + id + '" data-w="' + id + '"' + (edit ? ' draggable="true"' : '') + ' aria-label="' + E(w.t) + '">' + tools + '<div class="wb">' + w.render(c, ex) + '</div></section>';
  }
  function orderedIds(c) {
    var L = layout(), seen = {}, ids = [];
    L.order.concat(Object.keys(WIDGETS)).forEach(function (id) { if (!seen[id] && allowed(id, c)) { seen[id] = 1; ids.push(id); } });
    var vis = ids.filter(function (id) { return L.hidden.indexOf(id) < 0; });
    return { vis: vis.filter(function (i) { return L.pinned.indexOf(i) >= 0; }).concat(vis.filter(function (i) { return L.pinned.indexOf(i) < 0; })), hidden: ids.filter(function (id) { return L.hidden.indexOf(id) >= 0; }), all: ids };
  }
  function hero(c) {
    var d = new Date(), h = d.getHours(), greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening', pos = c.position || '', ch = chapterOf(c), cfg = POSITIONS[pos] || POSITIONS.Member;
    var first = c.displayName.split(/\s+/)[0] || 'there', ini = c.displayName.split(/\s+/).slice(0, 2).map(function (p) { return p.charAt(0).toUpperCase(); }).join('') || 'A';
    var photo = c.meta.avatar_url ? '<img class="av" src="' + E(c.meta.avatar_url) + '" alt="Your profile photo" width="96" height="96">' : '<span class="av ini" aria-hidden="true">' + E(ini) + '</span>';
    var quote = (c.meta.motivation_message || '').trim() || QUOTES[hash(c.today + c.displayName) % QUOTES.length];
    var acts = actionsFor(c, 3);
    return '<section class="hero" aria-label="Welcome"><svg class="bp" viewBox="0 0 400 160" aria-hidden="true" preserveAspectRatio="xMaxYMid slice"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M20 140h360M60 140V60l70-30 70 30v80M200 140V80h80v60M280 140V50h60v90M0 120h400"/><path d="M90 140V90h30v50M310 70h20M310 90h20M310 110h20" /><circle cx="130" cy="30" r="4"/></g></svg>' +
      '<div class="hid">' + photo + '<div><p class="kick">' + E(c.todayLong) + '</p><h2>' + greet + ', ' + E(first) + '.</h2><p class="role">' + (pos ? E(pos) : 'ASAKenya member') + (ch ? ' · ' + E(ch) : c.meta.university ? ' · ' + E(c.meta.university) : '') + '</p></div></div>' +
      '<div class="hmsg"><p class="hl">' + E(cfg.head) + '</p><p class="muted">' + E(cfg.sub) + '</p><blockquote>“' + E(quote) + '”</blockquote></div>' +
      '<div class="hact">' + acts.map(function (a, i) { return '<button type="button" class="' + (i ? 'btn o s' : 'btn s') + '" data-v="' + a[1] + '">' + E(a[0]) + '</button>'; }).join('') + '</div></section>';
  }
  function toolbar(c) {
    return '<div class="wtb"><div class="srch"><label class="sr" for="wsSearch">Search the workspace</label>' + icon('search') + '<input id="wsSearch" type="search" placeholder="Search opportunities, events, announcements…  (Ctrl K)" autocomplete="off" aria-controls="wsResults"><div id="wsResults" class="results" role="listbox" hidden></div></div>' +
      '<button type="button" class="btn o s" id="wsBell" aria-haspopup="dialog">' + icon('bell') + ' Notifications <span class="badge" id="wsBadge" hidden></span></button>' +
      '<button type="button" class="btn o s" id="wsMode" aria-pressed="' + (ST.prefs.mode === 'dark') + '">' + icon(ST.prefs.mode === 'dark' ? 'sun' : 'moon') + ' ' + (ST.prefs.mode === 'dark' ? 'Light' : 'Dark') + ' mode</button>' +
      '<button type="button" class="btn s" id="wsEdit" aria-pressed="' + ST.edit + '">' + (ST.edit ? 'Done' : 'Customize layout') + '</button></div>';
  }
  function editBar(o) {
    if (!ST.edit) return '';
    return '<div class="editbar" role="region" aria-label="Layout editor"><p><b>Customize your layout.</b> Drag cards, or use the arrow buttons. Resize or hide what you do not need. Changes save automatically' + (ST.persist === 'local' ? ' <i>(in this browser only: run migration 012 to save to your account)</i>' : ' to your account') + '. This changes how your dashboard looks, never what you can access.</p>' +
      (o.hidden.length ? '<p class="hid">Hidden: ' + o.hidden.map(function (id) { return '<button type="button" class="chip" data-show="' + id + '">' + icon('eye') + ' ' + E(WIDGETS[id].t) + '</button>'; }).join(' ') + '</p>' : '') + '<button type="button" class="btn o s" id="wsReset">Reset to default layout</button></div>';
  }
  W.skeleton = function () { return '<div class="ws"><div class="sk hero-sk"></div><div class="grid"><div class="sk w-sk l"></div><div class="sk w-sk m"></div><div class="sk w-sk m"></div></div></div>'; };

  W.html = function (c) {
    ST.ctx = c; var o = orderedIds(c);
    return '<div class="ws">' + hero(c) + toolbar(c) + editBar(o) + '<div class="grid" id="wsGrid">' + o.vis.map(function (id) { return widgetHtml(id, c); }).join('') + '</div></div>' +
      '<button type="button" class="fab" id="wsFab" aria-haspopup="menu" aria-expanded="false" aria-label="Quick actions">' + icon('plus') + '</button><div class="fabm" id="wsFabMenu" role="menu" hidden>' + actionsFor(c, 5).map(function (a) { return '<button type="button" role="menuitem" data-v="' + a[1] + '">' + E(a[0]) + '</button>'; }).join('') + '</div>' +
      '<aside class="drawer" id="wsDrawer" role="dialog" aria-label="Notifications" hidden><header><h3>Notifications</h3><button type="button" class="ib" id="wsDrawerX" aria-label="Close notifications">' + icon('x') + '</button></header><div id="wsDrawerBody"></div></aside>';
  };

  /* ------------------------------------------------------------------ interactions */
  function toast(msg, bad) {
    var box = document.getElementById('wsToasts'); if (!box) { box = document.createElement('div'); box.id = 'wsToasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg; box.appendChild(t); setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, bad ? 5000 : 2600);
  }
  W.toast = toast;
  function animate(root) {
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.querySelectorAll('[data-count]').forEach(function (el) {
      var n = +el.getAttribute('data-count') || 0; if (reduce || n === 0) { el.textContent = n; return; }
      var t0 = performance.now(); (function f(t) { var p = Math.min(1, (t - t0) / 700); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); })(t0);
    });
    root.querySelectorAll('.rf').forEach(function (el) { var off = el.getAttribute('data-off'); if (reduce) el.setAttribute('stroke-dashoffset', off); else requestAnimationFrame(function () { requestAnimationFrame(function () { el.setAttribute('stroke-dashoffset', off); }); }); });
  }
  function notifItems(c) {
    var out = attentionItems(c).map(function (a) { return { t: a[0], v: a[1], tone: 'hot' }; });
    deadlineList(c).filter(function (r) { return daysUntil(r.deadline, c.today) <= 7; }).slice(0, 5).forEach(function (r) { out.push({ t: r.title + ' closes ' + countdown(daysUntil(r.deadline, c.today)).toLowerCase(), v: 'list' }); });
    upcomingEvents(c).filter(function (e) { return daysUntil(e.event_date, c.today) <= 7; }).slice(0, 5).forEach(function (e) { out.push({ t: e.title + ' · ' + countdown(daysUntil(e.event_date, c.today)).toLowerCase(), v: 'events' }); });
    if (c.xd) {
      (c.xd.meetings || []).filter(function (m) { return m.status === 'scheduled' && m.meeting_date >= c.today && daysUntil(m.meeting_date, c.today) <= 7; }).slice(0, 4).forEach(function (m) { out.push({ t: 'Meeting: ' + m.title + ' · ' + countdown(daysUntil(m.meeting_date, c.today)).toLowerCase(), v: 'meetings' }); });
      if (c.isExec) (c.xd.tasks || []).filter(function (t) { return t.assignee === c.userId && t.status !== 'done' && t.due_date && daysUntil(t.due_date, c.today) <= 3; }).slice(0, 4).forEach(function (t) { out.push({ t: 'Task due ' + countdown(daysUntil(t.due_date, c.today)).toLowerCase() + ': ' + t.title, v: 'tasks', tone: 'hot' }); });
    }
    return out;
  }
  function renderGrid() { var g = document.getElementById('wsGrid'); if (!g) return; var o = orderedIds(ST.ctx); g.innerHTML = o.vis.map(function (id) { return widgetHtml(id, ST.ctx); }).join(''); bindGrid(); animate(g); var eb = ST.root.querySelector('.editbar'); if (eb) { eb.outerHTML = editBar(o) || '<span></span>'; bindEdit(); } }
  function save(msg) {
    clearTimeout(ST.saveTimer); ST.saveTimer = setTimeout(function () { persist().then(function (ok) { if (ok && msg) toast(msg); }); }, 500);
  }
  async function persist() {
    var body = { mode: ST.prefs.mode, layout: ST.prefs.layout, notes: ST.prefs.notes || '' }, c = ST.ctx;
    try { localStorage.setItem('asa_ws_' + c.userId, JSON.stringify(body)); localStorage.setItem('asa_ws_mode', body.mode); } catch (e) { }
    if (ST.persist === 'local') { if (!ST.warned) { ST.warned = true; toast('Saved in this browser only. Ask an administrator to run migration 012 to save to your account.', true); } return true; }
    try {
      await c.api(function (t) { return ST.exists ? c.DB.update('workspace_preferences', 'user_id=eq.' + encodeURIComponent(c.userId), body, t) : c.DB.insert('workspace_preferences', Object.assign({ user_id: c.userId }, body), t); });
      ST.exists = true; return true;
    } catch (e) {
      if (e && e.status === 404) { ST.persist = 'local'; toast('Saved in this browser only. Ask an administrator to run migration 012 to save to your account.', true); return true; }
      if (!e.handled) toast('Could not save your changes: ' + (e.message || 'unknown error'), true); return false;
    }
  }
  function bindGrid() {
    var g = document.getElementById('wsGrid'); if (!g) return;
    g.querySelectorAll('[data-w]').forEach(function (sec) {
      var id = sec.dataset.w, q = function (s) { return sec.querySelector(s); }, L = layout();
      var pin = q('[data-pin]'); if (pin) pin.onclick = function () { var i = L.pinned.indexOf(id); if (i < 0) L.pinned.push(id); else L.pinned.splice(i, 1); renderGrid(); save(i < 0 ? 'Pinned to the top' : 'Unpinned'); };
      var ex = q('[data-ex]'); if (ex) ex.onclick = function () { ST.expanded[id] = !ST.expanded[id]; renderGrid(); var el = document.querySelector('[data-w="' + id + '"] [data-ex]'); if (el) el.focus(); };
      sec.querySelectorAll('[data-mv]').forEach(function (b) { b.onclick = function () { var o = orderedIds(ST.ctx).all, i = o.indexOf(id), j = i + (+b.dataset.mv); if (j < 0 || j >= o.length) return; o.splice(j, 0, o.splice(i, 1)[0]); L.order = o; renderGrid(); var el = document.querySelector('[data-w="' + id + '"] [data-mv="' + b.dataset.mv + '"]'); if (el) el.focus(); save('Layout saved'); }; });
      var rs = q('[data-rs]'); if (rs) rs.onclick = function () { L.sizes[id] = SIZES[(SIZES.indexOf(sizeOf(id)) + 1) % 3]; renderGrid(); var el = document.querySelector('[data-w="' + id + '"] [data-rs]'); if (el) el.focus(); save('Layout saved'); };
      var hd = q('[data-hide]'); if (hd) hd.onclick = function () { if (L.hidden.indexOf(id) < 0) L.hidden.push(id); renderGrid(); save('Hidden. Show it again from the layout bar.'); };
      sec.addEventListener('dragstart', function (e) { if (!ST.edit) return; ST.drag = id; sec.classList.add('dragging'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } catch (x) { } });
      sec.addEventListener('dragend', function () { sec.classList.remove('dragging'); g.querySelectorAll('.over').forEach(function (n) { n.classList.remove('over'); }); });
      sec.addEventListener('dragover', function (e) { if (ST.edit && ST.drag && ST.drag !== id) { e.preventDefault(); sec.classList.add('over'); } });
      sec.addEventListener('dragleave', function () { sec.classList.remove('over'); });
      sec.addEventListener('drop', function (e) { if (!ST.edit || !ST.drag) return; e.preventDefault(); var o = orderedIds(ST.ctx).all, a = o.indexOf(ST.drag), b = o.indexOf(id); if (a < 0 || b < 0 || a === b) return; o.splice(b, 0, o.splice(a, 1)[0]); L.order = o; ST.drag = null; renderGrid(); save('Layout saved'); });
    });
    g.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { ST.calDay = ST.calDay === b.dataset.day ? null : b.dataset.day; renderGrid(); }; });
    g.querySelectorAll('[data-cal]').forEach(function (b) { b.onclick = function () { var m = ST.calMonth, y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + (+b.dataset.cal); var d = new Date(Date.UTC(y, mo, 1)); ST.calMonth = d.toISOString().slice(0, 7); ST.calDay = null; renderGrid(); }; });
    var nt = document.getElementById('wsNotes'); if (nt) nt.oninput = function () { ST.prefs.notes = nt.value; var s = document.getElementById('notesState'); if (s) s.textContent = 'Saving…'; clearTimeout(ST.saveTimer); ST.saveTimer = setTimeout(function () { persist().then(function (ok) { var s2 = document.getElementById('notesState'); if (s2) s2.textContent = ok ? 'Saved' : 'Not saved'; }); }, 800); };
    g.querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { ST.ctx.go(b.dataset.v); }; });
    g.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { ST.ctx.go('edit', b.dataset.edit); }; });
  }
  function bindEdit() {
    var r = document.getElementById('wsReset'); if (r) r.onclick = function () { if (!confirm('Reset your dashboard layout to the default for your position?')) return; ST.prefs.layout = defaultLayout(ST.ctx.position, ST.ctx.isExec); ST.expanded = {}; renderGrid(); save('Layout reset to default'); };
    ST.root.querySelectorAll('[data-show]').forEach(function (b) { b.onclick = function () { var L = layout(), i = L.hidden.indexOf(b.dataset.show); if (i >= 0) L.hidden.splice(i, 1); renderGrid(); save('Layout saved'); }; });
  }
  function applyMode() { document.body.setAttribute('data-mode', ST.prefs.mode === 'dark' ? 'dark' : 'light'); }
  W.applyStoredMode = function () { try { var m = localStorage.getItem('asa_ws_mode'); if (m === 'dark' || m === 'light') document.body.setAttribute('data-mode', m); } catch (e) { } };

  function search(q) {
    var c = ST.ctx, box = document.getElementById('wsResults'); q = q.trim().toLowerCase();
    if (q.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
    var r = [];
    c.rows.forEach(function (o) { if ((o.title + ' ' + o.organisation + ' ' + o.category).toLowerCase().indexOf(q) >= 0) r.push(['Opportunity', o.title, 'edit', o.id, o.status]); });
    c.ev.forEach(function (e) { if ((e.title + ' ' + (e.association || '') + ' ' + (e.venue || '')).toLowerCase().indexOf(q) >= 0) r.push(['Event', e.title, 'events', '', e.status]); });
    c.an.forEach(function (a) { if (a.title.toLowerCase().indexOf(q) >= 0) r.push(['Announcement', a.title, c.isAdmin ? 'news' : 'home', '', a.status]); });
    [['Overview', 'home'], ['Opportunities', 'list'], ['Events', 'events'], ['My profile', 'profile'], ['Customize dashboard', 'customize']].forEach(function (n) { if (n[0].toLowerCase().indexOf(q) >= 0) r.push(['Go to', n[0], n[1], '']); });
    box.hidden = false; box.innerHTML = r.length ? r.slice(0, 8).map(function (x, i) { return '<button type="button" role="option" data-r="' + i + '"><small>' + E(x[0]) + (x[4] ? ' · ' + E(x[4]) : '') + '</small>' + E(x[1]) + '</button>'; }).join('') : '<p class="muted pad">No matches for “' + E(q) + '”.</p>';
    box.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { var x = r.slice(0, 8)[+b.dataset.r]; box.hidden = true; c.go(x[2], x[3] || undefined); }; });
  }
  function bindShell() {
    var root = ST.root, c = ST.ctx, g = function (id) { return document.getElementById(id); };
    var nb = notifItems(c).length, bd = g('wsBadge'); if (nb) { bd.hidden = false; bd.textContent = nb; }
    g('wsMode').onclick = function () { ST.prefs.mode = ST.prefs.mode === 'dark' ? 'light' : 'dark'; applyMode(); var b = g('wsMode'); b.setAttribute('aria-pressed', ST.prefs.mode === 'dark'); b.innerHTML = icon(ST.prefs.mode === 'dark' ? 'sun' : 'moon') + ' ' + (ST.prefs.mode === 'dark' ? 'Light' : 'Dark') + ' mode'; save(ST.prefs.mode === 'dark' ? 'Dark mode on' : 'Light mode on'); };
    g('wsEdit').onclick = function () { ST.edit = !ST.edit; var o = orderedIds(c); g('wsEdit').textContent = ST.edit ? 'Done' : 'Customize layout'; g('wsEdit').setAttribute('aria-pressed', ST.edit); var eb = root.querySelector('.editbar'); if (eb) eb.remove(); if (ST.edit) g('wsGrid').insertAdjacentHTML('beforebegin', editBar(o)); renderGrid(); bindEdit(); if (!ST.edit) toast('Layout saved'); };
    var s = g('wsSearch'); s.oninput = function () { search(s.value); }; s.onkeydown = function (e) { if (e.key === 'Escape') { s.value = ''; search(''); } };
    document.addEventListener('keydown', W._k = W._k || function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { var el = document.getElementById('wsSearch'); if (el) { e.preventDefault(); el.focus(); } } if (e.key === 'Escape') { var d = document.getElementById('wsDrawer'); if (d && !d.hidden) { d.hidden = true; var bl = document.getElementById('wsBell'); if (bl) bl.focus(); } var fm = document.getElementById('wsFabMenu'); if (fm && !fm.hidden) { fm.hidden = true; var fb = document.getElementById('wsFab'); if (fb) { fb.setAttribute('aria-expanded', 'false'); fb.focus(); } } } });
    g('wsBell').onclick = function () { var items = notifItems(c); g('wsDrawerBody').innerHTML = items.length ? '<ul class="lst">' + items.map(function (n, i) { return '<li><span>' + E(n.t) + '</span><button type="button" class="lnk" data-n="' + i + '">Open</button></li>'; }).join('') + '</ul>' : '<div class="empty"><b>You are all caught up</b><p>Review requests, deadlines and events in the next 7 days appear here.</p></div>'; g('wsDrawerBody').querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { c.go(items[+b.dataset.n].v); }; }); g('wsDrawer').hidden = false; g('wsDrawerX').focus(); };
    g('wsDrawerX').onclick = function () { g('wsDrawer').hidden = true; g('wsBell').focus(); };
    g('wsFab').onclick = function () { var m = g('wsFabMenu'), o = m.hidden; m.hidden = !o; g('wsFab').setAttribute('aria-expanded', o); if (o) m.querySelector('button').focus(); };
    root.parentNode.querySelectorAll('[data-v]').forEach(function (b) { if (!root.contains(b) || b.closest('.fabm') || b.closest('.hero')) b.onclick = function () { c.go(b.dataset.v); }; });
    bindEdit();
  }

  /* Load this person's saved preferences (database first, this browser as the fallback). */
  W.load = async function (c) {
    var pos = c.position || 'Member', base = { mode: 'light', layout: defaultLayout(pos, c.isExec), notes: '' }, row = null;
    ST.persist = 'db'; ST.exists = false;
    try { var r = await c.api(function (t) { return c.DB.select('workspace_preferences', 'select=mode,layout,notes&user_id=eq.' + encodeURIComponent(c.userId), t); }); row = r && r[0]; ST.exists = !!row; }
    catch (e) { if (e && (e.status === 404 || e.status === 400)) ST.persist = 'local'; else if (e && e.handled) throw e; }
    if (!row && ST.persist === 'local') { try { row = JSON.parse(localStorage.getItem('asa_ws_' + c.userId) || 'null'); } catch (e) { row = null; } }
    var L = row && row.layout && typeof row.layout === 'object' ? row.layout : {};
    var d = defaultLayout(pos, c.isExec);
    ST.prefs = { mode: row && row.mode === 'dark' ? 'dark' : 'light', notes: row && row.notes || '', layout: { order: Array.isArray(L.order) && L.order.length ? L.order.filter(function (x) { return typeof x === 'string'; }) : d.order, hidden: Array.isArray(L.hidden) ? L.hidden : [], sizes: L.sizes && typeof L.sizes === 'object' ? L.sizes : {}, pinned: Array.isArray(L.pinned) ? L.pinned : [], collapsed: !!L.collapsed } };
    Object.keys(ST.prefs.layout.sizes).forEach(function (k) { if (SIZES.indexOf(ST.prefs.layout.sizes[k]) < 0) delete ST.prefs.layout.sizes[k]; });
    applyMode(); try { localStorage.setItem('asa_ws_mode', ST.prefs.mode); } catch (e) { }
  };
  W.mount = function (root, c) { ST.root = root; ST.ctx = c; ST.edit = false; ST.drag = null; if (!ST.calMonth) ST.calMonth = c.today.slice(0, 7); bindGrid(); bindShell(); animate(root); };
})();
