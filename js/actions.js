/*
 * actions.js — sahne, kontrol paneli ve telefon kumandasının ortak operatör işlemleri.
 * Her işlem Store'daki durumu Bracket fonksiyonlarıyla günceller.
 * Dönüş: { ok, message } — arayüz mesajı kullanıcıya gösterebilir.
 */
(function () {
  'use strict';

  const list = (T, ids) => ids.map((id) => T.label(id)).join(', ');

  const Actions = {
    /**
     * Kazananı işaretle. Sonuç değişiyor ve sonraki turlarda oynanmış maçlar
     * etkileniyorsa confirmChange(cleared) çağrılır; false dönerse vazgeçilir.
     */
    mark(id, side, confirmChange) {
      const { T, state } = Store;
      const m = T.match(state, id);
      if (m.bye) return { ok: false, message: `${T.itemName(m.a)} rakipsiz, oynanmadan tur atlar.` };
      if (m.status === 'pending') return { ok: false, message: `${T.label(id)}: rakipler henüz belli değil.` };
      const preview = T.previewChange(state, id, side);
      if (preview.isChange && preview.cleared.length) {
        if (!confirmChange || !confirmChange(preview.cleared, m)) {
          return { ok: false, message: 'Değişiklik iptal edildi.' };
        }
      }
      const r = T.markWinner(state, id, side);
      if (!r.changed) return { ok: true, message: 'Bu sonuç zaten işaretli.' };
      Store.set(r.state, { action: r.isChange ? 'change' : 'mark', id, cleared: r.cleared });
      const name = T.itemName(side === 'a' ? m.a : m.b);
      let message = r.isChange ? `${T.label(id)} sonucu değişti: ${name}` : `${T.label(id)}: ${name} tura çıktı`;
      if (r.cleared.length) message += ` · Silinen sonuçlar: ${list(T, r.cleared)}`;
      return { ok: true, message, result: r };
    },

    clear(id, confirmFn) {
      const { T, state } = Store;
      const cleared = T.downstreamPlayed(state, id);
      if (cleared.length && confirmFn && !confirmFn(cleared)) return { ok: false, message: 'İptal edildi.' };
      const r = T.clearResult(state, id);
      if (!r.changed) return { ok: false, message: `${T.label(id)} için sonuç yok.` };
      Store.set(r.state, { action: 'clear', id, cleared: r.cleared });
      return { ok: true, message: `${T.label(id)} sonucu silindi` + (r.cleared.length ? ` (ve ${list(T, r.cleared)})` : '') };
    },

    undo() {
      const r = Store.T.undo(Store.state);
      if (!r.changed) return { ok: false, message: 'Geri alınacak işaretleme yok.' };
      Store.set(r.state, { action: 'undo', id: r.matchId });
      return { ok: true, message: `Geri alındı: ${r.label}` };
    },

    /** Boşluk/Enter: sonraki maça geç (ağaç ekranındaysa maça dön). Baylı maçlar atlanır. */
    next() {
      const { T, state } = Store;
      if (state.view === 'bracket' || state.view === 'qr') {
        Store.set(T.setView(state, 'match'), { action: 'view' });
        return { ok: true };
      }
      if (state.view === 'champion') return { ok: false, message: 'Turnuva bitti.' };
      const m = T.match(state, state.current);
      const nextId = T.nextId(state.current);
      if (!nextId) {
        if (m.winner) {
          Store.set(T.setView(state, 'champion'), { action: 'view' });
          return { ok: true };
        }
        return { ok: false, message: 'Final henüz oynanmadı.' };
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
      if (!prevId) return { ok: false, message: 'İlk maçtasınız.' };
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
      if (!calc) return { ok: false, message: 'Önce seyirci yüzdesi ya da jüri oylarını girin.' };
      if (!calc.side) return { ok: false, message: 'Tam beraberlik: kazananı elle seçin.' };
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
    if (p.offline) return 'Online oylamaya ulaşılamıyor';
    const a = p.audience ? p.audience.a : 0;
    const b = p.audience ? p.audience.b : 0;
    let t = `Canlı oy: A ${a} – B ${b}`;
    if (p.jury && p.jury.a + p.jury.b > 0) t += ` · Jüri ${p.jury.a} – ${p.jury.b}`;
    return t + (p.open ? ' (açık)' : ' (kapandı)');
  };

  /** Sonuç değişikliği uyarısı (sonraki turlarda silinecek maçlar). */
  Actions.changeWarning = function (cleared, m) {
    const T = Store.T;
    return (
      `${T.label(m.id)} sonucunu değiştiriyorsunuz.\n\n` +
      `Sonraki turlarda bu adayın maçı zaten oynandı. Şu maçların sonuçları silinecek ve yeniden oynanmaları gerekecek:\n` +
      cleared.map((id) => `  • ${T.label(id)} (${T.match(Store.state, id).roundName})`).join('\n') +
      `\n\nDevam edilsin mi? (U ile geri alınabilir)`
    );
  };

  window.Actions = Actions;
})();
