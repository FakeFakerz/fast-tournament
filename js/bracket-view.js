/*
 * bracket-view.js — eleme ağacını 1920×1080'lik bir alana çizer.
 * Aday sayısına göre kendini ölçekler: sol yarı ilk yarının, sağ yarı ikinci yarının
 * maçları, final ortada. Çok büyük turnuvalarda (128'den fazla aday) ağaç,
 * ekrana sığan turdan başlayarak gösterilir.
 */
(function () {
  'use strict';

  const W = 1920;
  const H = 1080;
  const TOP = 172; // başlık + tur etiketleri
  const BOTTOM = 28;
  const MARGIN = 12;
  const GAP = 14;
  const MAX_PER_SIDE = 32; // bir yarıda alt alta en fazla bu kadar kutu
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /**
   * container: 1920×1080 boyutunda bir öğe.
   * highlightId: çerçevelenecek "sıradaki maç".
   */
  function render(container, T, state, highlightId) {
    const all = T.matches(state);
    const byId = (id) => all[id - 1];
    const rounds = T.rounds;
    const firstCount = T.roundStart[0].count;

    // Ekrana sığmayan ilk turları atla
    let startRound = 0;
    while (startRound < rounds - 1 && firstCount / 2 ** startRound / 2 > MAX_PER_SIDE) startRound++;
    const sideRounds = rounds - 1 - startRound; // final hariç gösterilen tur sayısı

    // Sütun genişlikleri: ilk sütun daha geniş (adlar uzun), diğerleri eşit
    const finalW = sideRounds === 0 ? 640 : sideRounds >= 5 ? 200 : sideRounds >= 3 ? 260 : 340;
    const sideAvail = (W - 2 * MARGIN - finalW) / 2 - GAP * sideRounds;
    const unit = sideRounds ? sideAvail / (1.9 + (sideRounds - 1)) : 0;
    const widths = Array.from({ length: sideRounds }, (_, i) => Math.round(i === 0 ? Math.min(420, 1.9 * unit) : Math.min(320, unit)));
    const sideUsed = widths.reduce((a, b) => a + b, 0) + GAP * sideRounds;
    const offset = Math.round((W - 2 * sideUsed - finalW) / 2);
    const xLeft = [];
    let x = offset;
    for (let i = 0; i < sideRounds; i++) {
      xLeft.push(x);
      x += widths[i] + GAP;
    }
    const availH = H - TOP - BOTTOM;

    const frag = document.createDocumentFragment();
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'bk-lines');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    frag.appendChild(svg);

    // Başlık
    const head = el('div', 'bk-head');
    const t = I18n.t;
    head.appendChild(el('div', 'bk-title', t('bk.title')));
    const champ = T.champion(state);
    const nextM = highlightId ? byId(highlightId) : null;
    let sub = '';
    if (champ) sub = t('ctl.championIs', { name: T.itemName(champ) });
    else if (nextM) {
      const ids = T.roundPlayableIds(nextM.round);
      const played = ids.filter((id) => byId(id).winner).length;
      sub = t('bk.next', { m: T.label(nextM.id), round: nextM.roundName, done: played, total: ids.length });
    }
    if (startRound > 0) sub += (sub ? ' · ' : '') + t('bk.partial', { round: byId(T.roundStart[startRound].start).roundName });
    head.appendChild(el('div', 'bk-sub' + (champ ? ' is-champ' : ''), sub));
    frag.appendChild(head);

    const boxes = new Map(); // id → {x, y, w, side}

    function place(m, bx, w, yCenter, side, step, col) {
      const box = el('div', `bk-match c${col} ${side}`);
      if (col === 0) box.classList.add('r0');
      if (m.id === highlightId && !m.winner) box.classList.add('is-next');
      if (m.status === 'done') box.classList.add('is-done');
      if (m.bye) box.classList.add('is-bye');
      // Satır yüksekliği ve yazı boyutu kutunun dikey payına göre
      // Yazı hem satır yüksekliğine hem kutu genişliğine sığmalı (dar sütunda ~13 karakter)
      const maxFs = clamp(Math.round((w - 40) / 9), 9, side === 'final' ? 26 : 30);
      let rowH = side === 'final' ? 56 : clamp(Math.floor((step - 6) / 2), 12, 64);
      const fs = clamp(Math.round(rowH * 0.62), 9, maxFs);
      rowH = Math.min(rowH, Math.round(fs * 2.3));
      box.style.setProperty('--row-h', rowH + 'px');
      box.style.setProperty('--fs', fs + 'px');
      box.dataset.id = m.id;
      box.appendChild(el('span', 'bk-num', m.bye ? '' : String(m.no)));
      for (const slot of ['a', 'b']) {
        const gid = m[slot];
        const row = el('div', 'bk-row');
        if (m.bye && slot === 'b') {
          row.classList.add('is-tbd');
          row.textContent = T.label(m.id).toLocaleLowerCase(I18n.locale);
        } else if (!gid) {
          row.classList.add('is-tbd');
          row.textContent = T.sourceLabel(state, m, slot);
        } else {
          row.textContent = T.itemName(gid);
          row.title = T.itemName(gid);
          if (!m.bye && m.winner === gid) row.classList.add('is-win');
          else if (!m.bye && m.winner) row.classList.add('is-lose');
        }
        box.appendChild(row);
      }
      box.style.left = bx + 'px';
      box.style.width = w + 'px';
      box.style.top = yCenter + 'px';
      frag.appendChild(box);
      boxes.set(m.id, { x: bx, w, y: yCenter, side });
    }

    // Tur etiketleri ve maç kutuları
    for (let col = 0; col < sideRounds; col++) {
      const r = startRound + col;
      const ids = T.roundMatchIds(r);
      const half = ids.length / 2;
      const step = availH / half;
      const name = byId(ids[0]).roundName;
      for (const side of ['left', 'right']) {
        const bx = side === 'left' ? xLeft[col] : W - xLeft[col] - widths[col];
        const label = el('div', 'bk-round', name);
        label.style.left = bx + 'px';
        label.style.width = widths[col] + 'px';
        frag.appendChild(label);
        for (let j = 0; j < half; j++) {
          const m = byId(ids[side === 'left' ? j : half + j]);
          place(m, bx, widths[col], TOP + (j + 0.5) * step, side, step, col);
        }
      }
    }
    // Final
    const finalM = byId(T.total);
    const fx = Math.round((W - finalW) / 2) + 6;
    const fw = finalW - 12;
    const fLabel = el('div', 'bk-round is-final', finalM.roundName);
    fLabel.style.left = fx + 'px';
    fLabel.style.width = fw + 'px';
    frag.appendChild(fLabel);
    place(finalM, fx, fw, TOP + availH / 2, 'final', availH, sideRounds);
    if (champ) {
      const c = el('div', 'bk-champion');
      c.appendChild(el('div', 'bk-champion-label', t('common.champion')));
      c.appendChild(el('div', 'bk-champion-name', T.itemName(champ)));
      c.style.left = fx - 40 + 'px';
      c.style.width = fw + 80 + 'px';
      c.style.top = TOP + availH / 2 + 90 + 'px';
      frag.appendChild(c);
    }

    // Bağlantı çizgileri
    for (const m of all) {
      if (!m.next) continue;
      const a = boxes.get(m.id);
      const b = boxes.get(m.next.id);
      if (!a || !b) continue;
      let x1, x2;
      if (a.side === 'left') {
        x1 = a.x + a.w;
        x2 = b.x;
      } else {
        x1 = a.x;
        x2 = b.x + b.w;
      }
      const xm = (x1 + x2) / 2;
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', `M${x1} ${a.y} H${xm} V${b.y} H${x2}`);
      path.setAttribute('class', m.bye ? 'is-bye' : m.winner ? 'is-done' : '');
      svg.appendChild(path);
    }

    container.replaceChildren(frag);
  }

  window.BracketView = { render };
})();
