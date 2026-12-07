/* ASA Kenya - poster cards and detail pages for opportunities and events.
   Pure rendering helpers (no network). Data arrives already HTML-escaped from app.js (mapOpp / mapEvent),
   so every string here is safe to place in markup. Only https links are ever used. */
(function () {
  'use strict';
  var IMG = /\.(jpe?g|png|webp)(\?|#|$)/i, PDF = /\.pdf(\?|#|$)/i;
  var https = function (u) { return u && /^https:\/\//.test(u) ? u : ''; };
  var isImg = function (u) { return !!https(u) && IMG.test(u); };
  var isPdf = function (u) { return !!https(u) && PDF.test(u); };

  /* a designed cover for items with no poster: forest green, architectural lines, the category as a label */
  function fallback(label) {
    return '<div class="pc-ph" role="img" aria-label="No poster uploaded"><svg viewBox="0 0 200 250" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.2" opacity=".55"><path d="M20 210h160M36 210V96l64-44 64 44v114M70 210v-62h60v62M52 120h18m60 0h18M100 52v-24"/><path d="M20 230h160" opacity=".5"/></g></svg><span>' + (label || 'ASA Kenya') + '</span></div>';
  }
  function cover(poster, title, label) {
    return poster
      ? '<img class="pc-img" src="' + poster + '" alt="Poster for ' + title + '" loading="lazy" decoding="async" data-ph="' + (label || '') + '">'
      : fallback(label);
  }
  /* if a poster file is missing or blocked, swap in the fallback instead of a broken-image icon */
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG' || !t.classList.contains('pc-img')) return;
    var d = document.createElement('div'); d.innerHTML = fallback(t.getAttribute('data-ph'));
    t.replaceWith(d.firstChild);
  }, true);

  function dl(label, v) { return v ? '<div><dt>' + label + '</dt><dd>' + v + '</dd></div>' : ''; }
  function plain(h) { return String(h || '').replace(/<br\s*\/?>/gi, ' '); }
  function fmtDeadline(d) {
    if (!d) return '';
    var p = String(d).slice(0, 10).split('-'); if (p.length !== 3) return d;
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  function daysLeft(d) { return d ? Math.ceil((new Date(String(d).slice(0, 10) + 'T23:59:59') - new Date()) / 864e5) : null; }

  /* ---------- the shapes the cards read ----------
     opportunity: {id,title,organisation,category,description,location,applyUrl,download,deadline,eligibility,audience}
     event:       {id,title,association,category,show,date,location,description,link,lt,doc,pics} */
  function oPoster(o) { return isImg(o.download) ? o.download : ''; }
  function ePoster(e) { return e.pics && e.pics[0] && e.pics[0][0] ? e.pics[0][0] : ''; }

  var IC = {
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4m6-4v4"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    uni: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 12v5c3 2.5 7 2.5 10 0v-5"/></svg>'
  };
  function meta(icon, text) { return text ? '<li>' + IC[icon] + '<span>' + text + '</span></li>' : ''; }
  /* one card design for national and university events and opportunities; the whole card is the link */
  function card(o) {
    return '<article class="pc' + (o.past ? ' past' : '') + '"><div class="pc-cover">' + cover(o.poster, o.title, o.label) +
      '<span class="pc-badge on">' + o.category + '</span>' + (o.flag ? '<span class="pc-flag ' + (o.flagCls || '') + '">' + o.flag + '</span>' : '') + '</div>' +
      '<div class="pc-b"><h3><a class="pc-link" href="' + o.url + '">' + o.title + '</a></h3><ul class="pc-meta">' + meta('uni', o.org) + meta('cal', o.when) + meta('pin', o.where) + '</ul>' +
      '<p class="pc-d">' + plain(o.description) + '</p><span class="pc-cta">' + o.cta + '<span aria-hidden="true"> &rarr;</span></span></div></article>';
  }
  function oCard(o) {
    var d = daysLeft(o.deadline), url = '#opportunity/' + encodeURIComponent(o.id);
    return card({ url: url, poster: oPoster(o), title: o.title, label: o.category, category: o.category, org: o.university || o.organisation, where: o.location,
      when: o.deadline ? (d !== null && d < 0 ? 'Closed ' : 'Deadline ') + fmtDeadline(o.deadline) : '', description: o.description, cta: 'View opportunity',
      flag: d !== null && d >= 0 && d <= 14 ? 'Closing soon' : '' });
  }
  function eCard(e, past) {
    return card({ url: '#event/' + encodeURIComponent(e.id), poster: ePoster(e), title: e.title, label: e.category || e.association, category: e.category || 'Event', org: e.association,
      when: e.show, where: e.location, description: e.description, cta: 'Explore event', past: past, flag: past ? 'Past event' : '', flagCls: past ? 'mut' : '' });
  }
  function grid(cards) { return '<div class="pgrid">' + cards.join('') + '</div>'; }

  /* ---------- detail pages ---------- */
  function fullPoster(poster, title, label) {
    return '<div class="dt-poster">' + (poster ? '<a href="' + poster + '" target="_blank" rel="noopener noreferrer" title="Open the full-size poster">' + cover(poster, title, label) + '</a>' : fallback(label)) + '</div>';
  }
  function oDetail(o) {
    var d = daysLeft(o.deadline), poster = oPoster(o), back = o.audience === 'graduates' ? '#graduates' : '#hub';
    var doc = o.download && !poster ? '<a class="btn o" href="' + o.download + '" target="_blank" rel="noopener noreferrer">Download ' + (isPdf(o.download) ? 'document (PDF)' : 'attachment') + '</a>' : (poster ? '<a class="btn o" href="' + poster + '" target="_blank" rel="noopener noreferrer">Open full-size poster</a>' : '');
    return '<div class="wrap dt"><p class="note"><a href="' + back + '">&larr; ' + (back === '#hub' ? 'Student Hub' : 'Graduate Hub') + '</a> / ' + o.category + '</p>' +
      '<div class="dt-grid">' + fullPoster(poster, o.title, o.category) + '<div class="dt-main"><span class="pc-badge">' + o.category + '</span>' + (d !== null && d >= 0 && d <= 14 ? '<span class="pc-flag">Closing soon</span>' : '') +
      '<h2>' + o.title + '</h2><p class="pc-org">' + [o.organisation, o.location].filter(Boolean).join(' · ') + '</p>' +
      '<dl class="dt-facts">' + dl('Organiser', o.organisation) + dl('University', o.university) + dl('Location', o.location) + dl('Application deadline', o.deadline ? fmtDeadline(o.deadline) + (d !== null && d < 0 ? ' (closed)' : d === 0 ? ' (today)' : d !== null && d <= 14 ? ' (' + d + ' day' + (d === 1 ? '' : 's') + ' left)' : '') : '') + '</dl>' +
      '<h3>About this opportunity</h3><p class="dt-text">' + String(o.description || '').replace(/\n/g, '<br>') + '</p>' +
      (o.eligibility ? '<h3>Eligibility</h3><p class="dt-text">' + String(o.eligibility).replace(/\n/g, '<br>') + '</p>' : '') +
      '<h3>How to apply</h3>' + (o.applyUrl ? '<p class="dt-text">Apply through the official link below before the deadline.</p>' : '<p class="dt-text">No application link was provided. Use the poster or attached document for the details.</p>') +
      '<div class="dt-acts">' + (o.applyUrl ? '<a class="btn" href="' + o.applyUrl + '" target="_blank" rel="noopener noreferrer">Apply now</a>' : '') + doc + '</div></div></div></div>';
  }
  function eDetail(e) {
    var poster = ePoster(e), more = (e.pics || []).slice(1);
    return '<div class="wrap dt"><p class="note"><a href="#events">&larr; Events</a> / ' + e.association + '</p>' +
      '<div class="dt-grid">' + fullPoster(poster, e.title, e.category || e.association) + '<div class="dt-main"><span class="pc-badge">' + (e.category || 'Event') + '</span><span class="pc-badge alt">' + e.association + '</span>' +
      '<h2>' + e.title + '</h2>' +
      '<dl class="dt-facts">' + dl('Date and time', e.show) + dl('Venue', e.location) + dl('Organiser', e.association) + '</dl>' +
      '<h3>About this event</h3><p class="dt-text">' + e.description + '</p>' +
      (e.tagline ? '<p class="note">' + e.tagline + '</p>' : '') +
      '<div class="dt-acts">' + (e.link ? '<a class="btn" href="' + e.link + '" target="_blank" rel="noopener noreferrer">' + (e.lt || 'Register') + '</a>' : '') + (e.doc ? '<a class="btn o" href="' + e.doc + '" target="_blank" rel="noopener noreferrer">Open attachment</a>' : '') + '</div>' +
      (more.length ? '<div class="pics">' + more.map(function (p) { return '<img src="' + p[0] + '" alt="' + p[1] + '" loading="lazy">'; }).join('') + '</div>' : '') + '</div></div></div>';
  }
  function missing(kind) {
    var back = kind === 'event' ? '#events' : '#hub';
    return '<div class="wrap dt"><div class="empty"><b>That ' + kind + ' could not be found</b><p>It may have been unpublished or the link may be old.</p><a class="btn" href="' + back + '">Back to ' + (kind === 'event' ? 'events' : 'the Student Hub') + '</a></div></div>';
  }
  function loading() { return '<div class="wrap dt"><div class="empty"><b>Loading...</b></div></div>'; }

  window.ASA_CARDS = { oCard: oCard, eCard: eCard, grid: grid, oDetail: oDetail, eDetail: eDetail, missing: missing, loading: loading, isImg: isImg, isPdf: isPdf, oPoster: oPoster };
})();
