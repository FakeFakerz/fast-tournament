/*
 * remote.js — telefon kumandası (kumanda.html).
 * Sunucu (node server.js) üzerinden sahne ve kontrol paneliyle senkron çalışır.
 * Kazanan işaretleme yanlışlıkla olmasın diye iki dokunuş ister.
 */
(async function () {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const cards = { a: $('.game[data-side="a"]'), b: $('.game[data-side="b"]') };
  const inputs = Object.fromEntries($$('[data-field]').map((i) => [i.dataset.field, i]));
  const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString('tr-TR');

  try {
    await Store.init({ seed: false });
  } catch (err) {
    const div = document.createElement('div');
    div.className = 'fatal';
    div.textContent = err.message;
    document.body.appendChild(div);
    return;
  }
  const T = Store.T;
  let armed = null; // { side, id, timer }
  let lastPong = 0;
  let stageInfo = null;
  let shownMatch = null;

  // ---------- Bağlantı ve PIN ----------
  function renderConn() {
    const n = Store.net;
    const stageAlive = Date.now() - lastPong < 6000;
    $('#conn').classList.toggle('ok', n.enabled && n.connected && !n.pinError);
    $('#noServer').classList.toggle('hidden', n.enabled);
    $('#pin').classList.toggle('hidden', !n.enabled || n.local || !n.pinError);
    const chip = $('#view');
    if (!n.connected) chip.textContent = 'bağlantı yok';
    else if (!stageAlive) chip.textContent = 'sahne kapalı';
    else {
      const v = { match: 'maç', bracket: 'ağaç', champion: 'şampiyon', qr: 'QR' }[stageInfo && stageInfo.view] || '';
      chip.textContent = `sahne · ${v}${stageInfo && !stageInfo.muted ? ' · 🔊' : ''}`;
    }
    $('#mute').textContent = stageInfo && !stageInfo.muted ? 'Sesi kapat' : 'Sesi aç';
  }
  Store.onNet(renderConn);

  if (Store.net.enabled && !Store.net.local) await Store.checkPin();
  renderConn();

  $('#pinOk').addEventListener('click', submitPin);
  $('#pinInput').addEventListener('keydown', (e) => e.key === 'Enter' && submitPin());
  async function submitPin() {
    const v = $('#pinInput').value.trim();
    if (!v) return;
    const ok = await Store.checkPin(v);
    $('#pinErr').textContent = ok ? '' : 'PIN yanlış.';
    if (ok) toast('Bağlandı');
  }

  Store.onCommand((cmd, payload) => {
    if (cmd === 'poll') $('#live').textContent = Actions.liveText(Store.state.current);
    if (cmd === 'pong') {
      lastPong = Date.now();
      stageInfo = payload;
      renderConn();
    }
  });
  setInterval(() => {
    Store.send('ping');
    renderConn();
  }, 2500);
  Store.send('ping');

  // ---------- Maç görünümü ----------
  function render() {
    const s = Store.state;
    const m = T.match(s, s.current);
    $('#title').textContent = `${T.label(m.id)} · ${m.roundName}`;
    const done = T.matches(s).filter((x) => !x.bye && x.winner).length;
    $('#sub').textContent = m.theme ? `${m.theme} · ${done}/${T.playableCount}` : `${done}/${T.playableCount} maç oynandı`;

    for (const side of ['a', 'b']) fillCard(cards[side], m, side);

    const res = $('#result');
    res.replaceChildren();
    if (m.winner) {
      res.append('Tura çıktı: ');
      const b = document.createElement('b');
      b.textContent = T.itemName(m.winner);
      res.append(b, ' · değiştirmek için diğer adaya iki kez dokunun');
    } else if (m.status === 'pending') {
      res.textContent = 'Rakipler henüz belli değil.';
    } else {
      res.textContent = 'Kazananı seçmek için adaya iki kez dokunun.';
    }

    $('#prev').disabled = s.view === 'match' && !T.prevId(s.current);
    $('#next').textContent = s.view === 'bracket' || s.view === 'qr' ? 'Maça dön ▶' : s.current === T.total && m.winner ? 'Şampiyon ▶' : 'Sonraki ▶';
    $('#bracket').textContent = s.view === 'bracket' ? 'Maç' : 'Ağaç';
    $('#qr').textContent = s.view === 'qr' ? 'Maç' : 'QR';

    // Oy alanları: maç değişince ya da başka cihazdan oy gelince güncelle (yazarken değil)
    const typing = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.field;
    if (shownMatch !== m.id || !typing) {
      const v = m.votes || {};
      for (const k of Object.keys(inputs)) inputs[k].value = v[k] ?? '';
      shownMatch = m.id;
    }
    $('#vA').textContent = m.a ? 'A · ' + T.itemName(m.a) : 'A';
    $('#vB').textContent = m.b ? 'B · ' + T.itemName(m.b) : 'B';
    const pending = m.status === 'pending';
    for (const i of Object.values(inputs)) i.disabled = pending;
    $('#saveVotes').disabled = pending;
    $('#confirmVotes').disabled = pending;
    updateCalc();
  }

  function fillCard(card, m, side) {
    const gid = m[side];
    const isArmed = armed && armed.id === m.id && armed.side === side;
    card.classList.toggle('tbd', !gid);
    card.classList.toggle('won', !!m.winner && m.winner === gid);
    card.classList.toggle('lost', !!m.winner && m.winner !== gid);
    card.classList.toggle('armed', !!isArmed);
    card.disabled = !gid || m.status === 'pending';
    const nm = $('.nm', card);
    const act = $('.act', card);
    const bg = $('.bg', card);
    const logo = $('.logo', card);
    if (!gid) {
      nm.textContent = T.sourceLabel(Store.state, m, side);
      act.textContent = '';
      bg.style.backgroundImage = '';
      card.classList.remove('has-logo');
      logo.dataset.game = '';
      logo.removeAttribute('src');
      return;
    }
    nm.textContent = T.itemName(gid);
    act.textContent = isArmed
      ? 'Onaylamak için tekrar dokun'
      : m.winner === gid
        ? 'Tura çıktı'
        : `${side.toUpperCase()} kazandı`;
    const a = Store.artFor(gid);
    const image = Media.imageUrl(gid);
    bg.style.backgroundImage = image ? `url("${image.replace(/"/g, '%22')}")` : '';
    bg.style.backgroundPosition = `${a.x}% ${a.y}%`;
    bg.style.backgroundSize = Media.isContain(gid) ? 'contain' : 'cover';
    if (logo.dataset.game !== gid) {
      logo.dataset.game = gid;
      logo.classList.toggle('logo-outline', !!(T.item(gid) && T.item(gid).logoOutline));
      card.classList.remove('has-logo');
      const url = Media.logoUrl(gid);
      logo.onload = () => logo.dataset.game === gid && card.classList.add('has-logo');
      logo.onerror = () => card.classList.remove('has-logo');
      if (url) logo.src = url;
      else logo.removeAttribute('src');
      logo.alt = T.itemName(gid);
    }
  }

  // ---------- Kazanan: iki dokunuş ----------
  for (const side of ['a', 'b']) {
    cards[side].addEventListener('click', () => {
      const s = Store.state;
      const m = T.match(s, s.current);
      if (m.status === 'pending') return;
      if (m.winner && m.winnerSide === side) return toast('Bu aday zaten tura çıktı.');
      if (armed && armed.id === m.id && armed.side === side) {
        clearArmed();
        const r = Actions.mark(m.id, side, (cleared, mm) => window.confirm(Actions.changeWarning(cleared, mm)));
        if (r.message) toast(r.message);
        if (navigator.vibrate) navigator.vibrate(30);
        render();
        return;
      }
      clearArmed();
      armed = { id: m.id, side, timer: setTimeout(() => (clearArmed(), render()), 3500) };
      render();
    });
  }
  function clearArmed() {
    if (armed) clearTimeout(armed.timer);
    armed = null;
  }

  // ---------- Diğer butonlar ----------
  const report = (r, always) => r && r.message && (always || !r.ok) && toast(r.message);
  $('#prev').addEventListener('click', () => (clearArmed(), report(Actions.prev())));
  $('#next').addEventListener('click', () => (clearArmed(), report(Actions.next())));
  $('#undo').addEventListener('click', () => (clearArmed(), report(Actions.undo(), true)));
  $('#bracket').addEventListener('click', () => Actions.toggleBracket());
  $('#qr').addEventListener('click', () => Actions.toggleQr());
  $('#mute').addEventListener('click', () => Store.send('mute'));

  // ---------- Oy girişi ----------
  function readVotes() {
    return { audA: inputs.audA.value, audB: inputs.audB.value, juryA: inputs.juryA.value, juryB: inputs.juryB.value };
  }
  function complement(src, dst) {
    const n = Number(src.value.replace(',', '.'));
    if (src.value.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100) {
      dst.value = String(Math.round((100 - n) * 100) / 100).replace('.', ',');
    }
    updateCalc();
  }
  inputs.audA.addEventListener('input', () => complement(inputs.audA, inputs.audB));
  inputs.audB.addEventListener('input', () => complement(inputs.audB, inputs.audA));
  inputs.juryA.addEventListener('input', updateCalc);
  inputs.juryB.addEventListener('input', updateCalc);

  function updateCalc() {
    const out = $('#calc');
    const m = T.match(Store.state, Store.state.current);
    const calc = Bracket.computeWinner(readVotes());
    out.replaceChildren();
    if (!calc) {
      out.textContent = 'Puan = (seyirci % + jüri %) / 2. Beraberlikte jüri kazanır.';
      return;
    }
    out.append(`A %${fmt(calc.scoreA)} – B %${fmt(calc.scoreB)} → `);
    const b = document.createElement('b');
    b.textContent = calc.side
      ? T.itemName(calc.side === 'a' ? m.a : m.b) + (calc.tieBreak ? ' (jüri)' : '')
      : 'belirsiz';
    out.append(b);
    for (const w of calc.warnings) {
      const sp = document.createElement('span');
      sp.className = 'warn';
      sp.textContent = w;
      out.append(sp);
    }
  }

  $('#liveVotes').addEventListener('click', () => {
    const live = Actions.liveVotes(Store.state.current);
    if (!live) return toast('Bu maç için canlı oy yok.');
    for (const k of Object.keys(inputs)) inputs[k].value = live[k] ?? '';
    updateCalc();
    toast('Canlı oylar alındı');
  });
  $('#saveVotes').addEventListener('click', () => {
    const v = readVotes();
    if (!Bracket.computeWinner(v)) return toast('Önce oyları girin.');
    Actions.saveVotes(Store.state.current, v);
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    toast('Oylar sahnede gösteriliyor');
  });
  $('#confirmVotes').addEventListener('click', () => {
    const r = Actions.confirmComputed(Store.state.current, readVotes(), (cleared, mm) =>
      window.confirm(Actions.changeWarning(cleared, mm))
    );
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    if (r.message) toast(r.message);
  });

  // ---------- Bildirim ----------
  let toastTimer = 0;
  function toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  Store.onChange((next, prev) => {
    if (!prev || next.current !== prev.current) clearArmed();
    render();
  });
  Store.onArt(render);
  render();
})();
