/*
 * stage.js — projeksiyondaki sahne ekranı (index.html).
 * Maç ekranı, kazanan anı, eleme ağacı ve şampiyon ekranı; klavye kontrolleri.
 */
(async function () {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const stage = $('#stage');
  const views = { match: $('#matchView'), bracket: $('#bracketView'), champion: $('#championView'), qr: $('#qrView') };
  const matchView = views.match;
  const halves = { a: $('.side-a', matchView), b: $('.side-b', matchView) };
  const voteBox = $('#voteBox');
  const help = $('#help');
  const toastEl = $('#toast');

  const WIN_DIM_MS = 650; // kaybeden kararır
  const BANNER_DELAY_MS = 950; // kazanan yayıldıktan sonra yazı
  const BANNER_MS = 3000; // "Tura çıktı" ~3 sn
  const AUTO_NEXT_MS = BANNER_DELAY_MS + BANNER_MS + 400; // tur sonu → eleme ağacı

  let T = null;
  let currentView = null;
  let timers = [];
  let confetti = null;

  // ---------- Ölçekleme: 1920×1080 tasarım; pencere farklı orandaysa sahne
  // kenarlara kadar uzar (siyah şerit kalmaz), yazı boyutları aynı oranda ölçeklenir ----------
  function fitStage() {
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    const w = Math.round(window.innerWidth / s);
    const h = Math.round(window.innerHeight / s);
    stage.style.width = w + 'px';
    stage.style.height = h + 'px';
    stage.style.transform = `scale(${s})`;
    const canvas = document.querySelector('.confetti');
    if (canvas && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
  }
  fitStage();
  window.addEventListener('resize', fitStage);

  try {
    await Store.init();
  } catch (err) {
    console.error(err);
    const div = document.createElement('div');
    div.className = 'fatal';
    div.textContent = err.message;
    document.body.appendChild(div);
    return;
  }
  T = Store.T;
  const t = I18n.t;
  document.title = t('stage.docTitle', { title: T.title || 'Fast Tournament' });
  // Başlatma dosyanın sonunda (start): aşağıdaki sabitler önce tanımlanmalı.

  // ---------- Durum değişiklikleri ----------
  function onState(next, prev) {
    if (!prev || next.view !== prev.view) {
      clearTimers();
      showView(next.view, next);
      announce();
      return;
    }
    if (next.view === 'match') {
      if (next.current !== prev.current) {
        clearTimers();
        renderMatch(next);
        announce();
        return;
      }
      const pm = T.match(prev, next.current);
      const nm = T.match(next, next.current);
      const sameTeams = pm.a === nm.a && pm.b === nm.b;
      if (!pm.winner && nm.winner && sameTeams) {
        animateWin(next, nm);
      } else if (pm.winner !== nm.winner || !sameTeams) {
        clearTimers();
        renderMatch(next);
      } else if (JSON.stringify(pm.votes) !== JSON.stringify(nm.votes)) {
        updateVotes(nm, true);
      }
      preloadNext(next);
    } else if (next.view === 'qr') {
      renderQr();
    } else if (next.view === 'bracket') {
      renderBracket(next);
    } else if (next.view === 'champion') {
      if (T.champion(next) !== T.champion(prev)) renderChampion(next);
    }
  }

  function showView(view, state) {
    for (const [k, el] of Object.entries(views)) el.classList.toggle('hidden', k !== view);
    if (view !== 'champion') stopConfetti();
    if (view !== 'match') closeVote();
    currentView = view;
    if (view === 'match') renderMatch(state);
    else if (view === 'bracket') renderBracket(state);
    else if (view === 'qr') renderQr();
    else renderChampion(state);
  }

  // ---------- Maç ekranı ----------
  function renderMatch(state) {
    const m = T.match(state, state.current);
    matchView.classList.add('no-anim');
    matchView.classList.remove('lose-a', 'lose-b', 'won-a', 'won-b');
    for (const h of Object.values(halves)) h.classList.remove('is-winner', 'show-banner');

    $('.meta-line', matchView).textContent = `${T.label(m.id)} · ${m.roundName}`;
    const theme = $('.meta-theme', matchView);
    theme.textContent = m.theme || '';
    theme.classList.toggle('hidden', !m.theme);

    fillHalf('a', m);
    fillHalf('b', m);

    if (m.winner) {
      matchView.classList.add('won-' + m.winnerSide);
      halves[m.winnerSide].classList.add('is-winner');
    }
    updateVotes(m, false);
    playVisible(m);
    preloadNext(state);
    // Geçişleri yeniden aç (anlık çizimden sonra)
    void matchView.offsetWidth;
    requestAnimationFrame(() => matchView.classList.remove('no-anim'));
  }

  function fillHalf(side, m) {
    const half = halves[side];
    const gid = m[side];
    const nameEl = $('.name', half);
    const img = $('.art-img', half);
    const blur = $('.art-blur', half);
    const bg = $('.bg', half);
    $('.win-banner', half).textContent = m.id === T.total ? t('common.champion') : t('stage.advance');

    half.classList.toggle('is-tbd', !gid);
    const old = $('video', bg);
    if (old && old.dataset.game !== gid) Media.park(old);

    if (!gid) {
      nameEl.textContent = T.sourceLabel(Store.state, m, side);
      applyLogo(half, $('.game-logo', half), null, false);
      half.classList.add('no-cover');
      half.classList.remove('has-bg');
      img.dataset.game = '';
      img.removeAttribute('src');
      blur.removeAttribute('src');
      bg.replaceChildren();
      fitName(nameEl, true);
      return;
    }
    nameEl.textContent = T.itemName(gid);
    applyLogo(half, $('.game-logo', half), gid, false);
    half.classList.remove('no-cover');
    fitName(nameEl, false);
    applyArt(half, img, blur, gid, () => {
      // Hiç görsel yok: adı büyük yaz
      half.classList.add('no-cover');
      fitName(nameEl, true);
    });
    if (!old || old.dataset.game !== gid) {
      const v = Media.attach(bg, gid);
      if (v) v.addEventListener('mediafail', () => bg.replaceChildren(), { once: true });
    }
  }

  /**
   * Görsel: adayın "image" alanı tam kaplar (odak noktasıyla); "fit: contain" ise
   * kırpılmadan bulanık arka planla gösterilir; görsel yoksa onNone().
   */
  function applyArt(el, img, blur, gid, onNone) {
    el.classList.remove('has-bg');
    styleArt(img, null);
    blur.removeAttribute('src');
    img.dataset.game = gid;
    const current = () => img.dataset.game === gid;
    Media.applyBackground(
      img,
      gid,
      () => {
        if (!current()) return;
        Media.applyCover(
          img,
          gid,
          () => current() && onNone(),
          () => current() && (blur.src = img.src)
        );
      },
      () => {
        if (!current()) return;
        el.classList.add('has-bg');
        styleArt(img, gid);
      }
    );
  }

  /** Görselin konumu ve yakınlaştırması (kontrol panelinden ayarlanır). gid=null sıfırlar. */
  function styleArt(img, gid) {
    if (!gid) {
      img.style.objectPosition = img.style.transformOrigin = img.style.transform = '';
      return;
    }
    const a = Store.artFor(gid);
    const pos = `${a.x}% ${a.y}%`;
    img.style.objectPosition = pos;
    img.style.transformOrigin = pos;
    img.style.transform = a.zoom && a.zoom !== 100 ? `scale(${a.zoom / 100})` : '';
  }

  /** Panelden görsel ayarı değişince ekrandaki görselleri güncelle. */
  function onArtChange(id) {
    for (const el of [halves.a, halves.b, views.champion]) {
      const img = $('.art-img', el);
      if (!el.classList.contains('has-bg') || !img.dataset.game) continue;
      if (id === null || img.dataset.game === id) styleArt(img, img.dataset.game);
    }
  }

  /**
   * Aday logosu ("logo" alanı, şeffaf PNG). Yüklenirse ad yazısının yerine geçer;
   * yoksa ad yazısı görünür. Farklı oranlardaki logolar benzer alan kaplasın diye boyutlanır.
   */
  function applyLogo(el, img, gid, big) {
    el.classList.remove('has-logo');
    img.onload = img.onerror = null;
    img.dataset.game = gid || '';
    img.removeAttribute('src');
    // Koyu logolar alttaki siyah gradyana karışmasın: tournament.json'da logoOutline: true
    img.classList.toggle('logo-outline', !!(gid && T.item(gid) && T.item(gid).logoOutline));
    if (!gid) return;
    const url = Media.logoUrl(gid);
    if (!url) return;
    img.alt = T.itemName(gid);
    img.onload = () => {
      if (img.dataset.game !== gid) return;
      sizeLogo(img, big);
      el.classList.add('has-logo');
    };
    img.src = url;
  }

  function sizeLogo(img, big) {
    const r = img.naturalWidth / img.naturalHeight || 2;
    const area = big ? 320000 : 190000;
    const maxW = big ? 1150 : 820;
    const maxH = big ? 440 : 320;
    let w = Math.min(maxW, Math.sqrt(area * r));
    let h = w / r;
    if (h > maxH) {
      h = maxH;
      w = h * r;
    }
    img.style.width = Math.round(w) + 'px';
    img.style.height = Math.round(h) + 'px';
  }

  /** Adı en fazla iki satıra sığdır; en küçük 64 px. */
  function fitName(el, big) {
    const max = big ? 150 : 112;
    const min = 64;
    let size = max;
    el.style.fontSize = size + 'px';
    // 2,5 satır eşiği: harf taşmaları (parantez, ğ, ş) yüzünden 2 satır yanlışlıkla 3 sanılmasın
    const fits = () => el.scrollHeight < size * 1.06 * 2.5;
    while (size > min && !fits()) {
      size -= 2;
      el.style.fontSize = size + 'px';
    }
  }

  function playVisible(m) {
    const va = $('video', halves.a);
    const vb = $('video', halves.b);
    const playing = [];
    if (!m.winner) playing.push(va, vb);
    else playing.push(m.winnerSide === 'a' ? va : vb);
    for (const v of playing) if (v) Media.play(v);
    // Ekranda en fazla iki video oynar; diğerleri (önceden yüklenenler dahil) durur.
    Media.pauseAllExcept(playing);
  }

  const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString(I18n.locale);

  function updateVotes(m, animate) {
    const calc = m.votes ? Bracket.computeWinner(m.votes) : null;
    for (const side of ['a', 'b']) {
      const box = $('.votes', halves[side]);
      const bar = $('.bar i', box);
      if (!calc) {
        box.classList.remove('show', 'is-leader');
        bar.style.width = '0%';
        continue;
      }
      const score = side === 'a' ? calc.scoreA : calc.scoreB;
      const aud = side === 'a' ? calc.audPctA : calc.audPctB;
      const jury = side === 'a' ? calc.votes.juryA : calc.votes.juryB;
      const parts = [];
      if (aud !== null) parts.push(t('stage.audPct', { v: fmt(aud) }));
      if (calc.juryPctA !== null) parts.push(t('stage.juryN', { n: jury }));
      $('.score', box).textContent = t('common.pct', { v: fmt(score) });
      $('.detail', box).textContent = parts.join(' · ');
      box.classList.toggle('is-leader', calc.side === side);
      const wasShown = box.classList.contains('show');
      box.classList.add('show');
      if (animate && !wasShown) {
        bar.style.width = '0%';
        void bar.offsetWidth;
      }
      bar.style.width = Math.max(0, Math.min(100, score)) + '%';
    }
  }

  // ---------- Kazanan anı ----------
  function animateWin(state, m) {
    clearTimers();
    const w = m.winnerSide;
    const l = w === 'a' ? 'b' : 'a';
    updateVotes(m, true);
    matchView.classList.add('lose-' + l);
    Media.pause($('video', halves[l]));
    later(WIN_DIM_MS, () => {
      matchView.classList.remove('lose-' + l);
      matchView.classList.add('won-' + w);
      halves[w].classList.add('is-winner');
    });
    later(BANNER_DELAY_MS, () => halves[w].classList.add('show-banner'));
    later(BANNER_DELAY_MS + BANNER_MS, () => halves[w].classList.remove('show-banner'));

    // Tur bitti → eleme ağacı (ardından sonraki turun ilk maçı). Final → şampiyon ekranı.
    const stillSame = () => {
      const s = Store.state;
      return s.view === 'match' && s.current === m.id && T.match(s, m.id).winner === m.winner;
    };
    if (m.id === T.total) {
      later(AUTO_NEXT_MS, () => stillSame() && Store.set(T.setView(Store.state, 'champion'), { action: 'auto' }));
    } else if (T.isRoundComplete(state, m.round)) {
      const first = T.roundStart[m.round + 1].start;
      later(AUTO_NEXT_MS, () => {
        if (stillSame()) Store.set({ ...T.setCurrent(Store.state, first), view: 'bracket' }, { action: 'round-end' });
      });
    }
  }

  function later(ms, fn) {
    timers.push(setTimeout(fn, ms));
  }
  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function preloadNext(state) {
    const cur = T.match(state, state.current);
    const keep = [cur.a, cur.b];
    const champ = T.champion(state);
    if (state.view === 'champion' && champ) keep.push(champ);
    const nextId = T.nextId(state.current);
    if (nextId) {
      const nm = T.match(state, nextId);
      keep.push(nm.a, nm.b);
      Media.prune(keep);
      Media.preload([nm.a, nm.b]);
    } else {
      if (champ) keep.push(champ);
      Media.prune(keep);
    }
  }

  // ---------- Eleme ağacı ----------
  function renderBracket(state) {
    Media.pauseAllExcept([]);
    BracketView.render(views.bracket, T, state, T.nextPlayable(state, state.current));
  }

  // ---------- Şampiyon ----------
  function renderChampion(state) {
    const view = views.champion;
    const champ = T.champion(state);
    const bg = $('.bg', view);
    const img = $('.art-img', view);
    const blur = $('.art-blur', view);
    const name = $('.champ-name', view);
    if (!champ) {
      view.classList.add('no-cover');
      name.textContent = t('stage.noFinal');
      applyLogo(view, $('.champ-logo', view), null, true);
      bg.replaceChildren();
      stopConfetti();
      return;
    }
    name.textContent = T.itemName(champ);
    applyLogo(view, $('.champ-logo', view), champ, true);
    view.classList.remove('no-cover');
    applyArt(view, img, blur, champ, () => view.classList.add('no-cover'));
    // Maç ekranındaki videoları durdur, şampiyonun videosunu tam ekran oynat
    for (const h of Object.values(halves)) {
      const v = $('video', h);
      if (v) Media.park(v);
    }
    const v = Media.attach(bg, champ);
    if (v) v.addEventListener('mediafail', () => bg.replaceChildren(), { once: true });
    Media.pauseAllExcept([v]);
    startConfetti($('.confetti', view));
  }

  function startConfetti(canvas) {
    stopConfetti();
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const colors = ['#ffc53d', '#ffd978', '#ffffff', '#ffe9b0', '#f0a800'];
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const N = reduce ? 60 : 260;
    const started = performance.now();
    const spawn = (initial) => ({
      x: Math.random() * W,
      y: initial ? -Math.random() * H : -20 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 3,
      vy: 2 + Math.random() * 3,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.25,
      w: 10 + Math.random() * 10,
      h: 6 + Math.random() * 8,
      c: colors[(Math.random() * colors.length) | 0],
      sway: Math.random() * Math.PI * 2,
    });
    const parts = Array.from({ length: N }, () => spawn(true));
    let raf = 0;
    const tick = (now) => {
      const age = now - started;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.sway += 0.04;
        p.x += p.vx + Math.sin(p.sway) * 0.8;
        p.y += p.vy;
        p.r += p.vr;
        if (p.y > H + 30) {
          // İlk 8 saniye yoğun, sonra seyrek yağmaya devam eder
          if (age < 8000 || Math.random() < 0.25) parts[i] = spawn(false);
          else p.y = H + 1000;
        }
        if (p.y > H + 100) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.sway)));
        ctx.restore();
      }
      if (age > 8000 && parts.every((p) => p.y > H + 100)) for (let i = 0; i < 40; i++) parts[i] = spawn(false);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    confetti = { stop: () => cancelAnimationFrame(raf), ctx, W, H };
  }

  function stopConfetti() {
    if (confetti) {
      confetti.stop();
      confetti.ctx.clearRect(0, 0, confetti.W, confetti.H);
      confetti = null;
    }
  }

  // ---------- Klavye ----------
  function onKey(e) {
    if (!voteBox.classList.contains('hidden')) return onVoteKey(e);
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toLocaleLowerCase('en') : e.key;
    switch (key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        e.preventDefault();
        if (!e.repeat) markFromStage(key === 'ArrowLeft' ? 'a' : 'b');
        break;
      case ' ':
      case 'Enter':
        e.preventDefault();
        if (!e.repeat) report(Actions.next());
        break;
      case 'Backspace':
        e.preventDefault();
        if (!e.repeat) report(Actions.prev());
        break;
      case 'u':
        if (!e.repeat) report(Actions.undo(), true);
        break;
      case 'b':
        if (!e.repeat) Actions.toggleBracket();
        break;
      case 'q':
        if (!e.repeat) Actions.toggleQr();
        break;
      case 'v':
        e.preventDefault();
        openVote();
        break;
      case 'm':
        toggleMute();
        break;
      case 'f':
        toggleFullscreen();
        break;
      case 'c':
        openControl();
        break;
      case 'l':
        if (!e.repeat) I18n.toggle();
        break;
      case 'h':
      case '?':
        help.classList.toggle('hidden');
        break;
      case 'Escape':
        help.classList.add('hidden');
        break;
    }
  }

  function markFromStage(side) {
    const s = Store.state;
    if (s.view !== 'match') return toast(t('stage.backToMatch'));
    const m = T.match(s, s.current);
    if (m.status === 'pending') return toast(t('common.notReady', { m: T.label(m.id) }));
    if (m.winner && m.winnerSide !== side) {
      const played = T.downstreamPlayed(s, m.id);
      if (played.length) {
        return toast(t('stage.playedLater', { list: played.map(T.label).join(', ') }));
      }
    }
    report(Actions.mark(m.id, side), false);
  }

  function report(res, always) {
    if (!res) return;
    if (!res.ok || always) if (res.message) toast(res.message);
  }

  let toastTimer = 0;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function toggleMute() {
    const m = Media.setMuted(!Media.muted);
    if (!m && currentView === 'match') playVisible(T.match(Store.state, Store.state.current));
    toast(m ? t('stage.soundOff') : t('stage.soundOn'));
    announce();
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => toast(t('stage.noFullscreen')));
  }

  function openControl() {
    const w = window.open('control.html', 'fast-tournament-kontrol', 'width=1400,height=900');
    if (!w) toast(t('stage.popupBlocked'));
  }

  function announce() {
    Store.send('pong', { view: Store.state.view, current: Store.state.current, muted: Media.muted });
  }

  // ---------- Oy giriş kutusu (V) ----------
  const inputs = { audA: $('#audA'), audB: $('#audB'), juryA: $('#juryA'), juryB: $('#juryB') };
  let voteMatchId = null;

  function openVote() {
    const s = Store.state;
    if (s.view !== 'match') return toast(t('stage.voteNeedsMatch'));
    const m = T.match(s, s.current);
    if (m.status === 'pending') return toast(t('common.notReady', { m: T.label(m.id) }));
    voteMatchId = m.id;
    $('#voteTitle').textContent = t('stage.voteTitle', { m: T.label(m.id) });
    $('#voteGameA').textContent = `A · ${T.itemName(m.a)}`;
    $('#voteGameB').textContent = `B · ${T.itemName(m.b)}`;
    const v = m.votes || Actions.liveVotes(m.id) || {};
    for (const k of Object.keys(inputs)) inputs[k].value = v[k] ?? '';
    help.classList.add('hidden');
    voteBox.classList.remove('hidden');
    updateVotePreview();
    inputs.audA.focus();
    inputs.audA.select();
  }

  function closeVote() {
    voteBox.classList.add('hidden');
    voteMatchId = null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function readVotes() {
    return { audA: inputs.audA.value, audB: inputs.audB.value, juryA: inputs.juryA.value, juryB: inputs.juryB.value };
  }

  inputs.audA.addEventListener('input', () => complement(inputs.audA, inputs.audB));
  inputs.audB.addEventListener('input', () => complement(inputs.audB, inputs.audA));
  inputs.juryA.addEventListener('input', updateVotePreview);
  inputs.juryB.addEventListener('input', updateVotePreview);

  function complement(src, dst) {
    const n = Number(src.value.replace(',', '.'));
    if (src.value.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100) {
      dst.value = String(Math.round((100 - n) * 100) / 100).replace('.', I18n.decimal);
    }
    updateVotePreview();
  }

  function updateVotePreview() {
    const out = $('#voteResult');
    const calc = Bracket.computeWinner(readVotes());
    if (!calc) {
      out.textContent = t('stage.enterVotes');
      return;
    }
    const m = T.match(Store.state, voteMatchId || Store.state.current);
    const winner = calc.side ? T.itemName(calc.side === 'a' ? m.a : m.b) : null;
    out.replaceChildren();
    out.append(`A ${t('common.pct', { v: fmt(calc.scoreA) })} – B ${t('common.pct', { v: fmt(calc.scoreB) })} → `);
    const b = document.createElement('b');
    b.textContent = winner ? winner + (calc.tieBreak ? t('common.tieJury') : '') : t('common.noWinner');
    out.append(b);
    for (const w of calc.warnings) {
      const span = document.createElement('span');
      span.className = 'warn';
      span.textContent = w;
      out.append(span);
    }
  }

  function onVoteKey(e) {
    if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey) {
      const live = Actions.liveVotes(voteMatchId);
      e.preventDefault();
      if (!live) return toast(t('common.noLive'));
      for (const k of Object.keys(inputs)) inputs[k].value = live[k] ?? '';
      updateVotePreview();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeVote();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const id = voteMatchId;
      const votes = readVotes();
      const calc = Bracket.computeWinner(votes);
      if (!calc) return updateVotePreview();
      if (e.ctrlKey || e.metaKey) {
        const m = T.match(Store.state, id);
        if (m.winner && calc.side && calc.side !== m.winnerSide && T.downstreamPlayed(Store.state, id).length) {
          toast(t('stage.playedLaterShort'));
          return;
        }
        closeVote();
        report(Actions.confirmComputed(id, votes));
      } else {
        closeVote();
        Actions.saveVotes(id, votes);
      }
    }
  }

  // ---------- Süsler: etkinlik logosu ve VS görseli (isteğe bağlı, tournament.json → ui) ----------
  function initDecor() {
    const logo = $('.logo');
    logo.onload = () => logo.classList.remove('hidden');
    logo.onerror = () => logo.remove();
    if (T.ui.logo) logo.src = T.ui.logo;
    if (!T.ui.vs) return;
    const vsImg = new Image();
    vsImg.alt = 'VS';
    vsImg.onload = () => {
      const vs = $('.vs', matchView);
      vs.textContent = '';
      vs.appendChild(vsImg);
      vs.classList.add('has-img');
    };
    vsImg.src = T.ui.vs;
  }

  function setupIdleCursor() {
    let t = 0;
    const wake = () => {
      document.body.classList.remove('idle');
      clearTimeout(t);
      t = setTimeout(() => document.body.classList.add('idle'), 2000);
    };
    document.addEventListener('mousemove', wake);
    wake();
  }

  // ---------- Online oylama rozeti ----------
  const badge = $('#voteBadge');
  {
    const qr = $('.vb-qr', badge);
    qr.onerror = () => badge.classList.add('no-qr');
    if (T.ui.qr) qr.src = T.ui.qr;
    else badge.classList.add('no-qr');
  }
  function renderBadge() {
    const s = Store.state;
    const p = Store.poll;
    const show = s.view === 'match' && p && p.matchId === s.current && (p.open || p.offline);
    badge.classList.toggle('hidden', !show);
    if (!show) return;
    badge.classList.toggle('offline', !!p.offline);
    const n = p.audience ? p.audience.a + p.audience.b : 0;
    $('.vb-count', badge).textContent = p.offline ? t('stage.voteOffline') : t('stage.votesN', { n });
  }

  // ---------- Seyirci oylaması QR ekranı ----------
  const qrView = views.qr;
  {
    const img = $('.qr-code img', qrView);
    img.onerror = () => qrView.classList.add('no-qr');
    if (T.ui.qr) img.src = T.ui.qr;
    else qrView.classList.add('no-qr');
    if (T.ui.votingUrl) $('.qr-url', qrView).textContent = T.ui.votingUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
    fetch('api/oylama', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.page) $('.qr-url', qrView).textContent = d.page.replace(/^https?:\/\//, '').replace(/\/$/, '');
      })
      .catch(() => {});
  }
  function renderQr() {
    Media.pauseAllExcept([]);
    const out = $('.qr-now', qrView);
    const s = Store.state;
    const p = Store.poll;
    out.replaceChildren();
    if (!p || p.matchId !== s.current || p.offline || !p.open) return;
    const m = T.match(s, s.current);
    const b = document.createElement('b');
    b.textContent = `${T.itemName(m.a)} – ${T.itemName(m.b)}`;
    const n = p.audience ? p.audience.a + p.audience.b : 0;
    out.append(t('stage.nowVoting', { m: T.label(m.id) }), b, ` · ${t('stage.votesN', { n })}`);
  }

  // ---------- Başlat ----------
  initDecor();
  showView(Store.state.view, Store.state);
  Store.onChange(onState);
  Store.onArt(onArtChange);
  Store.onChange(renderBadge);
  Store.onCommand((cmd) => {
    if (cmd === 'poll') {
      renderBadge();
      if (Store.state.view === 'qr') renderQr();
    }
    if (cmd === 'mute') toggleMute();
    if (cmd === 'ping') announce();
  });
  announce();
  document.addEventListener('keydown', onKey);
  window.addEventListener('store-error', () => toast(t('common.storeError')));
  setupIdleCursor();

  // Test ve teşhis için konsoldan erişim
  window.Stage = { media: Media, state: () => Store.state };
})();
