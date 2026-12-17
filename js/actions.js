/*
 * actions.js — sahne, kontrol paneli ve telefon kumandasının ortak operatör işlemleri.
 * Her işlem Store'daki durumu Bracket fonksiyonlarıyla günceller.
 * Dönüş: { ok, message } — arayüz mesajı kullanıcıya gösterebilir.
 */
(function () {
  'use strict';

  const list = (T, ids) => ids.map((id) => T.label(id)).join(', ');
  const t = (key, params) => I18n.t(key, params);

  const Actions = {
    /**
     * Kazananı işaretle. Sonuç değişiyor ve sonraki turlarda oynanmış maçlar
     * etkileniyorsa confirmChange(cleared) çağrılır; false dönerse vazgeçilir.
     */
    mark(id, side, confirmChange) {
      const { T, state } = Store;
      const m = T.match(state, id);
      if (m.bye) return { ok: false, message: t('act.bye', { name: T.itemName(m.a) }) };
      if (m.status === 'pending') return { ok: false, message: t('common.notReady', { m: T.label(id) }) };
      const preview = T.previewChange(state, id, side);
      if (preview.isChange && preview.cleared.length) {
        if (!confirmChange || !confirmChange(preview.cleared, m)) {
          return { ok: false, message: t('act.changeCancelled') };
        }
      }
      const r = T.markWinner(state, id, side);
      if (!r.changed) return { ok: true, message: t('act.already') };
      Store.set(r.state, { action: r.isChange ? 'change' : 'mark', id, cleared: r.cleared });
      const name = T.itemName(side === 'a' ? m.a : m.b);
      let message = t(r.isChange ? 'act.changed' : 'act.marked', { m: T.label(id), name });
      if (r.cleared.length) message += ' · ' + t('act.clearedList', { list: list(T, r.cleared) });
      return { ok: true, message, result: r };
    },

    clear(id, confirmFn) {
      const { T, state } = Store;
      const cleared = T.downstreamPlayed(state, id);
      if (cleared.length && confirmFn && !confirmFn(cleared)) return { ok: false, message: t('act.cancelled') };
      const r = T.clearResult(state, id);
      if (!r.changed) return { ok: false, message: t('act.noResult', { m: T.label(id) }) };
      Store.set(r.state, { action: 'clear', id, cleared: r.cleared });
      return { ok: true, message: t('act.cleared', { m: T.label(id) }) + (r.cleared.length ? ` (+ ${list(T, r.cleared)})` : '') };
    },

    undo() {
      const r = Store.T.undo(Store.state);
      if (!r.changed) return { ok: false, message: t('act.nothingToUndo') };
      Store.set(r.state, { action: 'undo', id: r.matchId });
      return { ok: true, message: t('act.undone', { label: r.label }) };
    },

    /** Boşluk/Enter: sonraki maça geç (ağaç ekranındaysa maça dön). Baylı maçlar atlanır. */
    next() {
      const { T, state } = Store;
      if (state.view === 'bracket' || state.view === 'qr') {
        Store.set(T.setView(state, 'match'), { action: 'view' });
        return { ok: true };
      }
      if (state.view === 'champion') return { ok: false, message: t('act.over') };
      const m = T.match(state, state.current);
      const nextId = T.nextId(state.current);
      if (!nextId) {
        if (m.winner) {
          Store.set(T.setView(state, 'champion'), { action: 'view' });
          return { ok: true };
        }
        return { ok: false, message: t('stage.noFinal') };
      }
      const nextRound = T.match(state, nextId).round;
      // Tur sonu: önce eleme ağacını göster, sonra yeni turun ilk maçına geç.
      if (nextRound !== m.round && T.isRoundComplete(state, m.round)) {
        Store.set({ ...T.setCurrent(state, nextId), view: 'bracket' }, { action: 'round-end' });
        return { ok: true };
      }
      Store.set(T.setCurrent(state, nextId), { action: 'goto' });
      return { ok: true };
    },

    /** Backspace: önceki maça dön (başka ekrandaysa maç ekranına dön). */
    prev() {
      const { T, state } = Store;
      if (state.view !== 'match') {
        Store.set(T.setView(state, 'match'), { action: 'view' });
        return { ok: true };
      }
      const prevId = T.prevId(state.current);
      if (!prevId) return { ok: false, message: t('act.first') };
      Store.set(T.setCurrent(state, prevId), { action: 'goto' });
      return { ok: true };
    },

    goto(id) {
      Store.set(Store.T.setCurrent(Store.state, id), { action: 'goto' });
      return { ok: true };
    },

    setView(view) {
      Store.set(Store.T.setView(Store.state, view), { action: 'view' });
      return { ok: true };
    },

    toggleQr() {
      return this.setView(Store.state.view === 'qr' ? 'match' : 'qr');
    },

    toggleBracket() {
      return this.setView(Store.state.view === 'bracket' ? 'match' : 'bracket');
    },

    saveVotes(id, votes) {
      Store.set(Store.T.setVotes(Store.state, id, votes), { action: 'votes', id });
      return { ok: true };
    },

    /** Oyları kaydet ve hesaplanan kazananı işaretle. */
    confirmComputed(id, votes, confirmChange) {
      const calc = Bracket.computeWinner(votes);
      if (!calc) return { ok: false, message: t('act.enterVotes') };
      if (!calc.side) return { ok: false, message: t('act.tie') };
      this.saveVotes(id, votes);
      return this.mark(id, calc.side, confirmChange);
    },
  };

  /**
   * Online oylamadan gelen canlı sonuç → { audA, audB, juryA, juryB } (oy alanlarını doldurmak için).
   * Bu maç için veri yoksa null.
   */
  Actions.liveVotes = function (matchId) {
    const p = Store.poll;
    if (!p || p.offline || p.matchId !== matchId || !p.audience) return null;
    const a = p.audience.a || 0;
    const b = p.audience.b || 0;
    const ja = (p.jury && p.jury.a) || 0;
    const jb = (p.jury && p.jury.b) || 0;
    if (a + b + ja + jb === 0) return null;
    const out = { audA: '', audB: '', juryA: '', juryB: '' };
    if (a + b > 0) {
      out.audA = Math.round((a / (a + b)) * 1000) / 10;
      out.audB = Math.round((100 - out.audA) * 10) / 10;
    }
    if (ja + jb > 0) {
      out.juryA = ja;
      out.juryB = jb;
    }
    return out;
  };

  /** "Canlı oy: A 23 – B 14 · Jüri 2 – 1" gibi kısa metin. */
  Actions.liveText = function (matchId) {
    const p = Store.poll;
    if (!p || p.matchId !== matchId) return '';
    if (p.offline) return t('act.liveOffline');
    const a = p.audience ? p.audience.a : 0;
    const b = p.audience ? p.audience.b : 0;
    let s = t('act.live', { a, b });
    if (p.jury && p.jury.a + p.jury.b > 0) s += ' · ' + t('act.liveJury', { a: p.jury.a, b: p.jury.b });
    return s + ' ' + (p.open ? t('act.open') : t('act.closed'));
  };

  /** Sonuç değişikliği uyarısı (sonraki turlarda silinecek maçlar). */
  Actions.changeWarning = function (cleared, m) {
    const T = Store.T;
    return (
      t('act.warnHead', { m: T.label(m.id) }) +
      '\n\n' +
      t('act.warnBody') +
      '\n' +
      cleared.map((id) => `  • ${T.label(id)} (${T.match(Store.state, id).roundName})`).join('\n') +
      '\n\n' +
      t('act.warnFoot')
    );
  };

  window.Actions = Actions;
})();
