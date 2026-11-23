// The share page (2026-11-23). Everything after the # stays in this browser: this script reads the
// list from it and shows it, and nothing is sent anywhere (the page's Content-Security-Policy blocks
// every connection). It mirrors decodeShareLink in the app's src/data/share.ts; keep the two in step.
(function () {
  'use strict';
  var hash = location.hash.replace(/^#/, '');
  var MONTHS = ['Nisan', 'Iyar', 'Sivan', 'Tammuz', 'Av', 'Elul', 'Tishrei', 'Cheshvan', 'Kislev', 'Teves', 'Shevat'];
  var ADAR_I = 12, ADAR_II = 13;
  var LINK = /https:\/\/yyenta\.vitursa\.com\/s(?:\/b)?\/?#(\S+)/;

  function $(id) { return document.getElementById(id); }
  function isInt(v) { return typeof v === 'number' && Math.floor(v) === v; }
  function isLeap(y) { return (((7 * y + 1) % 19) + 19) % 19 < 7; }

  function monthName(m, y, item) {
    if (m === ADAR_II) return 'Adar II';
    if (m === ADAR_I) {
      if (y !== null) return isLeap(y) ? 'Adar I' : 'Adar';
      return item.l === 1 || item.d[2] === 30 ? 'Adar I' : 'Adar';
    }
    return MONTHS[m - 1] || '';
  }

  function fromBase64Url(text) {
    var b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var raw = atob(b64);
    var bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  // Returns { from, items, version } or a string: 'cut', 'newer' or 'empty'.
  function read(body) {
    var version = /^v(\d+)\.?/.exec(body || '');
    if (!version) return 'cut';
    if (version[1] !== '1' && version[1] !== '2') return 'newer';
    var wire;
    try { wire = JSON.parse(fromBase64Url(body.slice(version[0].length))); } catch (e) { return 'cut'; }
    if (!wire || typeof wire !== 'object' || !Array.isArray(wire.i)) return 'cut';
    var items = [];
    wire.i.forEach(function (raw) {
      if (!raw || typeof raw.n !== 'string' || !Array.isArray(raw.d)) return;
      var y = raw.d[0], m = raw.d[1], d = raw.d[2];
      if (!isInt(m) || !isInt(d) || m < 1 || m > 13 || d < 1 || d > 30 || (y !== null && !isInt(y))) return;
      items.push({
        name: raw.n.slice(0, 200),
        hebrew: typeof raw.h === 'string' ? raw.h.slice(0, 200) : '',
        date: d + ' ' + monthName(m, y, raw) + (y !== null ? ' ' + y : ''),
        birthday: raw.b === 1,
      });
    });
    if (!items.length) return 'empty';
    return { from: typeof wire.f === 'string' ? wire.f.slice(0, 100) : '', items: items, version: version[1], data: body.slice(version[0].length) };
  }

  function show(id, on) { $(id).hidden = !on; }

  function render(result) {
    var list = $('list');
    while (list.firstChild) list.removeChild(list.firstChild);
    if (typeof result === 'string') {
      show('shared', false);
      show('open', false);
      show('cut', result !== 'newer');
      show('newer', result === 'newer');
      $('title').textContent = result === 'cut' && hash ? 'This link got cut off on the way' : $('title').dataset.plain;
      return;
    }
    var n = result.items.length;
    var births = result.items.filter(function (it) { return it.birthday; }).length;
    var what = births === n ? (n === 1 ? 'a Hebrew birthday' : n + ' Hebrew birthdays')
      : births === 0 ? (n === 1 ? 'a yahrzeit' : n + ' yahrzeits')
      : n + ' yahrzeits and birthdays';
    $('title').textContent = (result.from || 'Someone') + ' shared ' + what + ' with you';
    result.items.forEach(function (it) {
      var li = document.createElement('li');
      var name = document.createElement('strong');
      name.textContent = it.name;
      li.appendChild(name);
      if (it.hebrew && it.hebrew !== it.name) {
        var heb = document.createElement('span');
        heb.className = 'hebrew';
        heb.dir = 'rtl';
        heb.lang = 'he';
        heb.textContent = it.hebrew;
        li.appendChild(heb);
      }
      var date = document.createElement('span');
      date.className = 'date';
      date.textContent = (births && births !== n && it.birthday ? 'Hebrew birthday: ' : '') + it.date;
      li.appendChild(date);
      list.appendChild(li);
    });
    show('shared', true);
    show('cut', false);
    show('newer', false);
    show('open', true);
    // The dotted form ("v1.") is the one every copy of the app reads, including copies installed from a
    // store build that predates the dotless links (2026-11-17).
    $('open').href = 'yyenta://s#v' + result.version + '.' + result.data;
  }

  $('title').dataset.plain = $('title').textContent;
  render(read(hash));

  $('paste').addEventListener('input', function () {
    var match = LINK.exec(this.value);
    if (!match) return;
    var result = read(match[1]);
    if (typeof result !== 'string') render(result);
    else $('pasteNote').textContent = result === 'newer'
      ? 'That link needs a newer version of the app.'
      : 'That copy is cut off too. Ask for the list to be sent again.';
  });
})();
