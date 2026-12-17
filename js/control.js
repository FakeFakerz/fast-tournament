/*
 * control.js — operatör kontrol paneli (control.html).
 * Sahne ile BroadcastChannel üzerinden senkron çalışır (Store).
 */
(async function () {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];

  try {
    await Store.init();
  } catch (err) {
    const div = document.createElement('div');
    div.className = 'fatal';
    div.textContent = err.message;
    document.body.appendChild(div);
    return;
  }
  const T = Store.T;
  document.title = `Kontrol paneli · ${T.title || 'Kapışma'}`;
  $('#title').textContent = `Kontrol paneli · ${T.title || 'Kapışma'}`;

  let selectedId = Store.state.current;
  let editedId = null; // inputların doldurulduğu maç
  let lastPong = 0;
  let stageInfo = null;

  const list = $('#matchList');
  const inputs = Object.fromEntries($$('[data-field]').map((i) => [i.dataset.field, i]));
  const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString('tr-TR');

  // ---------- Liste ----------
  function renderList() {
    const s = Store.state;
    const all = T.matches(s);
    const frag = document.createDocumentFragment();
    for (let r = 0; r < T.rounds; r++) {
      const ids = T.roundMatchIds(r);
      const pids = T.roundPlayableIds(r);
      const done = pids.filter((id) => all[id - 1].winner).length;
      const wrap = document.createElement('div');
      wrap.className = 'round';
      const h = document.createElement('h3');
      h.innerHTML = `<span></span><span>${done}/${pids.length}</span>`;
      const nos = pids.map((id) => all[id - 1].no);
      const byes = ids.length - pids.length;
      h.firstChild.textContent =
        `${all[ids[0] - 1].roundName}` +
        (nos.length ? ` · Maç ${nos[0]}${nos.length > 1 ? '–' + nos[nos.length - 1] : ''}` : '') +
        (byes ? ` · ${byes} bay` : '');
      wrap.appendChild(h);
      const rows = document.createElement('div');
      rows.className = 'rows';
      for (const id of ids) rows.appendChild(rowFor(all[id - 1], s));
      wrap.appendChild(rows);
      frag.appendChild(wrap);
    }
    list.replaceChildren(frag);
    const done = all.filter((m) => !m.bye && m.winner).length;
    const champ = T.champion(s);
    $('#progress').textContent = champ ? `Şampiyon: ${T.itemName(champ)}` : `${done}/${T.playableCount} maç oynandı`;
  }

  function rowFor(m, s) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'row';
    row.dataset.id = m.id;
    if (m.id === selectedId) row.classList.add('is-selected');
    if (m.id === s.current) row.classList.add('is-current');
    if (m.bye) row.classList.add('is-bye');
    const num = span('num', m.bye ? '–' : String(m.no));
    const a = gameSpan(m, 'a');
    const vs = span('vs', 'vs');
    const b = gameSpan(m, 'b');
    let tagText = '';
    let tagCls = 'tag';
    if (m.id === s.current) {
      tagText = s.view === 'match' ? 'SAHNEDE' : 'SIRADA';
      tagCls += ' live';
    } else if (m.bye) tagText = 'bay';
    else if (m.status === 'done') tagText = '✓';
    else if (m.status === 'pending') tagText = 'bekliyor';
    row.append(num, a, vs, b, span(tagCls, tagText));
    if (m.bye) {
      row.title = 'Rakibi yok: oynanmadan sonraki tura geçer';
      row.disabled = true;
      return row;
    }
    row.title = 'Tıkla: düzenle · Çift tıkla: sahnede aç';
    row.addEventListener('click', () => select(m.id));
    row.addEventListener('dblclick', () => {
      Actions.goto(m.id);
      log(`${T.label(m.id)} sahnede açıldı`);
    });
    return row;
  }

  function gameSpan(m, side) {
    const gid = m[side];
    if (!gid) return span('g tbd', m.bye ? 'rakipsiz' : T.sourceLabel(Store.state, m, side));
    const cls = m.bye ? 'g' : m.winner ? (m.winner === gid ? 'g win' : 'g lose') : 'g';
    const el = span(cls, T.itemName(gid));
    el.title = T.itemName(gid);
    return el;
  }

  function span(cls, text) {
    const e = document.createElement('span');
    e.className = cls;
    e.textContent = text;
    return e;
  }

  function select(id) {
    selectedId = id;
    renderList();
    renderEditor(true);
  }

  // ---------- Editör ----------
  function renderEditor(forceInputs) {
    const s = Store.state;
    const m = T.match(s, selectedId);
    $('#edKicker').textContent = `${m.roundName}${m.id === s.current ? ' · sahnedeki maç' : ''}`;
    $('#edTitle').textContent = T.label(m.id);
    $('#edTheme').textContent = m.theme || '';

    for (const side of ['a', 'b']) {
      const card = $(`.side[data-side="${side}"]`);
      const gid = m[side];
      $('.side-name', card).textContent = gid ? T.itemName(gid) : T.sourceLabel(s, m, side);
      card.classList.toggle('is-win', !!m.winner && m.winner === gid);
      const thumb = $('.thumb', card);
      const img = $('img', thumb);
      $('.thumb-fallback', thumb).textContent = gid ? 'Görsel yok' : '?';
      loadThumb(thumb, img, gid);
      $('.pick', card).disabled = m.status === 'pending';
      card.dataset.game = gid || '';
      renderArtControls(card, gid);
    }

    // Kullanıcı yazarken alanların üzerine yazma
    const typing = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.field;
    if (forceInputs || editedId !== m.id || !typing) {
      const v = m.votes || {};
      for (const k of Object.keys(inputs)) inputs[k].value = v[k] ?? '';
      editedId = m.id;
    }
    for (const i of Object.values(inputs)) i.disabled = m.status === 'pending';
    $('#btnConfirm').disabled = m.status === 'pending';
    $('#btnSaveVotes').disabled = m.status === 'pending';
    $('#btnClear').disabled = !m.winner;
    updateCalc();
    renderStatus(m, s);
    renderLive();
  }

  // ---------- Görsel ayarı (sahnedeki arka planın konumu ve yakınlaştırması) ----------
  /** Küçük önizleme: sahnedeki yarım ekranla aynı oranda, aynı ayarlarla. */
  function loadThumb(thumb, img, gid) {
    if (thumb.dataset.game === (gid || '')) return styleThumb(thumb, img);
    thumb.dataset.game = gid || '';
    thumb.classList.remove('missing', 'has-bg');
    img.dataset.game = gid || '';
    img.style.objectPosition = img.style.transform = img.style.transformOrigin = '';
    if (!gid) {
      img.removeAttribute('src');
      thumb.classList.add('missing');
      return;
    }
    const current = () => img.dataset.game === gid;
    Media.applyBackground(
      img,
      gid,
      () => current() && Media.applyCover(img, gid, () => current() && thumb.classList.add('missing')),
      () => {
        if (!current()) return;
        thumb.classList.add('has-bg');
        styleThumb(thumb, img);
      }
    );
  }

  function styleThumb(thumb, img) {
    const gid = img.dataset.game;
    if (!gid || !thumb.classList.contains('has-bg')) return;
    const a = Store.artFor(gid);
    const pos = `${a.x}% ${a.y}%`;
    img.style.objectPosition = pos;
    img.style.transformOrigin = pos;
    img.style.transform = a.zoom !== 100 ? `scale(${a.zoom / 100})` : '';
  }

  function renderArtControls(card, gid) {
    const box = $('.art-ctl', card);
    box.classList.toggle('hidden', !gid);
    if (!gid) return;
    const a = Store.artFor(gid);
    for (const r of $$('[data-art]', box)) {
      if (document.activeElement !== r) r.value = a[r.dataset.art];
    }
    $('.art-reset', box).disabled = !Store.hasLocalArt(gid);
  }

  for (const card of $$('.side')) {
    const box = $('.art-ctl', card);
    const push = () => {
      const gid = card.dataset.game;
      if (!gid) return;
      const v = {};
      for (const r of $$('[data-art]', box)) v[r.dataset.art] = Number(r.value);
      Store.setArt(gid, v);
    };
    for (const r of $$('[data-art]', box)) {
      r.addEventListener('input', push);
    }
    $('.art-reset', box).addEventListener('click', () => {
      const gid = card.dataset.game;
      if (!gid) return;
      Store.setArt(gid, null);
      log(`${T.itemName(gid)}: görsel ayarı sıfırlandı`);
    });
  }

  Store.onArt(() => {
    $('#btnExportArt').classList.toggle('has-pending', Object.keys(Store.pendingArt()).length > 0);
    for (const card of $$('.side')) {
      const thumb = $('.thumb', card);
      styleThumb(thumb, $('img', thumb));
      renderArtControls(card, card.dataset.game);
    }
  });

  function readVotes() {
    return { audA: inputs.audA.value, audB: inputs.audB.value, juryA: inputs.juryA.value, juryB: inputs.juryB.value };
  }

  function updateCalc() {
    const out = $('#calc');
    const m = T.match(Store.state, selectedId);
    const calc = Bracket.computeWinner(readVotes());
    out.replaceChildren();
    if (!calc) {
      out.textContent = 'Seyirci yüzdesi ve jüri oylarını girin; kazanan %50/%50 kuralıyla hesaplanır.';
      return;
    }
    const pieces = [];
    if (calc.audPctA !== null) pieces.push(`Seyirci ${fmt(calc.audPctA)} / ${fmt(calc.audPctB)}`);
    if (calc.juryPctA !== null) pieces.push(`Jüri ${fmt(calc.juryPctA)} / ${fmt(calc.juryPctB)}`);
    out.append(`${pieces.join(' · ')} → Puan A %${fmt(calc.scoreA)} – B %${fmt(calc.scoreB)}. Kazanan: `);
    const b = document.createElement('b');
    b.textContent = calc.side
      ? T.itemName(calc.side === 'a' ? m.a : m.b) + (calc.tieBreak ? ' (beraberlik → jüri oyu)' : '')
      : 'belirsiz';
    out.append(b);
    for (const w of calc.warnings) out.append(span('warn', w));
  }

  function renderStatus(m, s) {
    const el = $('#edStatus');
    el.replaceChildren();
    if (m.winner) {
      el.append(`Sonuç: ${T.itemName(m.winner)} tura çıktı. `);
    } else if (m.status === 'pending') {
      el.append('Rakipler henüz belli değil. ');
    }
    if (m.next) {
      const nm = T.match(s, m.next.id);
      el.append(`Kazanan ${T.label(nm.id)} maçına (${nm.roundName}) gider. `);
      const played = T.downstreamPlayed(s, m.id);
      if (m.winner && played.length) {
        el.append(span('warn', `Sonraki turlarda oynandı: ${played.map(T.label).join(', ')}. Sonucu değiştirirseniz bunlar silinir.`));
      }
    }
  }

  inputs.audA.addEventListener('input', () => complement(inputs.audA, inputs.audB));
  inputs.audB.addEventListener('input', () => complement(inputs.audB, inputs.audA));
  inputs.juryA.addEventListener('input', updateCalc);
  inputs.juryB.addEventListener('input', updateCalc);
  for (const i of Object.values(inputs)) {
    i.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) $('#btnConfirm').click();
        else $('#btnSaveVotes').click();
      }
      if (e.key === 'Escape') i.blur();
    });
  }

  function complement(src, dst) {
    const n = Number(src.value.replace(',', '.'));
    if (src.value.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100) {
      dst.value = String(Math.round((100 - n) * 100) / 100).replace('.', ',');
    }
    updateCalc();
  }

  const confirmChange = (cleared, m) => window.confirm(Actions.changeWarning(cleared, m));

  $('#btnLive').addEventListener('click', () => {
    const live = Actions.liveVotes(selectedId);
    if (!live) return log('Bu maç için canlı oy yok.', true);
    for (const k of Object.keys(inputs)) inputs[k].value = live[k] ?? '';
    updateCalc();
    log(`${T.label(selectedId)}: canlı oylar alındı`);
  });
  function renderLive() {
    $('#edLive').textContent = Actions.liveText(selectedId);
  }
  $('#btnSaveVotes').addEventListener('click', () => {
    if (!Bracket.computeWinner(readVotes())) return log('Önce oyları girin.', true);
    Actions.saveVotes(selectedId, readVotes());
    log(`${T.label(selectedId)}: oylar kaydedildi`);
  });
  $('#btnConfirm').addEventListener('click', () => {
    const r = Actions.confirmComputed(selectedId, readVotes(), confirmChange);
    log(r.message, !r.ok);
  });
  $$('.pick').forEach((b) =>
    b.addEventListener('click', () => {
      const r = Actions.mark(selectedId, b.dataset.pick, confirmChange);
      log(r.message, !r.ok);
    })
  );
  $('#btnClear').addEventListener('click', () => {
    const m = T.match(Store.state, selectedId);
    if (!m.winner) return;
    const played = T.downstreamPlayed(Store.state, m.id);
    const msg = played.length
      ? `${T.label(m.id)} sonucu silinecek. Sonraki turlarda oynanmış ${played.map(T.label).join(', ')} sonuçları da silinir. Devam edilsin mi?`
      : `${T.label(m.id)} sonucu silinsin mi?`;
    if (!window.confirm(msg)) return;
    const r = Actions.clear(m.id);
    log(r.message, !r.ok);
  });
  $('#btnShow').addEventListener('click', () => {
    Actions.goto(selectedId);
    log(`${T.label(selectedId)} sahnede açıldı`);
  });

  // ---------- Araç çubuğu ----------
  $('#btnPrev').addEventListener('click', () => report(Actions.prev()));
  $('#btnNext').addEventListener('click', () => report(Actions.next()));
  $('#btnUndo').addEventListener('click', () => report(Actions.undo(), true));
  $('#btnMute').addEventListener('click', () => Store.send('mute'));
  $$('.seg [data-view]').forEach((b) => b.addEventListener('click', () => Actions.setView(b.dataset.view)));
  $('#btnOpenStage').addEventListener('click', () => {
    const w = window.open('index.html', 'kapisma-sahne');
    if (!w) log('Açılır pencere engellendi.', true);
  });
  $('#btnExportJson').addEventListener('click', () => {
    download(`turnuva-sonuclari-${stamp()}.json`, T.exportJSON(Store.state), 'application/json');
    log('JSON indirildi');
  });
  $('#btnExportCsv').addEventListener('click', () => {
    // BOM: Excel'in Türkçe karakterleri doğru okuması için
    download(`turnuva-sonuclari-${stamp()}.csv`, '﻿' + T.exportCSV(Store.state), 'text/csv;charset=utf-8');
    log('CSV indirildi');
  });
  $('#btnExportArt').addEventListener('click', async () => {
    const art = Store.pendingArt();
    if (!Object.keys(art).length) return log('Kaydedilecek yeni görsel ayarı yok.');
    try {
      const r = await fetch('api/admin/art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ art }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(d.error || `HTTP ${r.status}`);
      Store.clearLocalArt();
      log('Görsel ayarları turnuva dosyasına kaydedildi');
    } catch (err) {
      log(`Görsel ayarları kaydedilemedi (${err.message}). Sunucu bu bilgisayarda çalışıyor olmalı.`, true);
    }
  });
  $('#btnReset').addEventListener('click', () => {
    const ok = window.confirm(
      'Turnuvayı sıfırlamak istediğinize emin misiniz?\n\nBütün sonuçlar ve oylar silinir, ilk maça dönülür. Bu işlem geri alınamaz.\n(Önce "Sonuçları dışa aktar" ile yedek almanız önerilir.)'
    );
    if (!ok) return;
    Store.reset();
    selectedId = T.firstId;
    renderAll(true);
    log('Turnuva sıfırlandı');
  });

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function stamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  }

  function report(r, always) {
    if (r && r.message && (always || !r.ok)) log(r.message, !r.ok);
  }

  function log(text, isErr) {
    if (!text) return;
    const li = document.createElement('li');
    const t = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    li.textContent = `${t} · ${text}`;
    if (isErr) li.className = 'err';
    const ol = $('#log');
    ol.prepend(li);
    while (ol.children.length > 40) ol.lastChild.remove();
  }

  // ---------- Klavye (panel penceresi seçiliyken) ----------
  document.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const key = e.key.length === 1 ? e.key.toLocaleLowerCase('en') : e.key;
    const s = Store.state;
    switch (key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        e.preventDefault();
        const r = Actions.mark(s.current, key === 'ArrowLeft' ? 'a' : 'b', confirmChange);
        log(r.message, !r.ok);
        break;
      }
      case ' ':
      case 'Enter':
        if (e.target && e.target.tagName === 'BUTTON') return; // butona basılıyor
        e.preventDefault();
        report(Actions.next());
        break;
      case 'Backspace':
        e.preventDefault();
        report(Actions.prev());
        break;
      case 'u':
        report(Actions.undo(), true);
        break;
      case 'b':
        Actions.toggleBracket();
        break;
      case 'q':
        Actions.toggleQr();
        break;
      case 'v':
        e.preventDefault();
        select(s.current);
        inputs.audA.focus();
        inputs.audA.select();
        break;
      case 'm':
        Store.send('mute');
        break;
    }
  });

  // ---------- Senkron ----------
  function renderAll(forceInputs) {
    renderList();
    renderEditor(forceInputs);
    $$('.seg [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === Store.state.view));
    $('#btnExportArt').classList.toggle('has-pending', Object.keys(Store.pendingArt()).length > 0);
  }

  Store.onChange((next, prev) => {
    // Sahnedeki maç değiştiyse editör onu takip eder
    if (!prev || next.current !== prev.current) selectedId = next.current;
    const prevM = prev ? T.match(prev, selectedId) : null;
    const nowM = T.match(next, selectedId);
    const votesChanged = !prevM || JSON.stringify(prevM.votes) !== JSON.stringify(nowM.votes);
    renderAll(votesChanged && !document.activeElement?.dataset?.field);
  });

  Store.onCommand((cmd, payload) => {
    if (cmd === 'poll') renderLive();
    if (cmd === 'pong') {
      lastPong = Date.now();
      stageInfo = payload;
      renderStageStatus();
    }
  });

  function renderStageStatus() {
    const el = $('#stageStatus');
    const alive = Date.now() - lastPong < 5000;
    el.classList.toggle('ok', alive);
    el.classList.toggle('bad', !alive);
    if (alive && stageInfo) {
      const v = { match: 'maç ekranı', bracket: 'eleme ağacı', champion: 'şampiyon ekranı', qr: 'QR ekranı' }[stageInfo.view] || '';
      el.textContent = `Sahne bağlı · ${v} · ${T.label(stageInfo.current)} · ${stageInfo.muted ? 'ses kapalı' : 'ses açık'}`;
      $('#btnMute').textContent = stageInfo.muted ? 'Sesi aç' : 'Sesi kapat';
    } else {
      el.textContent = 'Sahne penceresi bulunamadı';
    }
  }

  setInterval(() => {
    Store.send('ping');
    renderStageStatus();
  }, 2000);
  Store.send('ping');

  // Telefon kumandası adresi ve PIN (yalnızca sunucuyla açıldıysa ve bu bilgisayardaysa)
  function renderPhone() {
    const n = Store.net;
    const el = $('#phoneInfo');
    if (!n.enabled || !n.local) return el.classList.add('hidden');
    el.classList.remove('hidden');
    el.classList.toggle('bad', !n.connected);
    el.textContent = n.urls.length
      ? `Telefon: ${n.urls[0]}/kumanda.html · PIN ${n.pin}`
      : `Telefon kumandası için Wi-Fi'ye bağlanın · PIN ${n.pin}`;
    el.title = n.urls.map((u) => u + '/kumanda.html').join('\n');
  }
  Store.onNet(renderPhone);
  renderPhone();

  renderAll(true);
  window.Control ={ select, state: () => Store.state };
})();
