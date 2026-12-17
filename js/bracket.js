/*
 * bracket.js — eleme turnuvası mantığı (arayüzden bağımsız).
 *
 * Tarayıcıda window.Bracket, Node'da require('./js/bracket.js') olarak kullanılır.
 * Bütün fonksiyonlar saftır: durumu (state) değiştirmez, yeni durum döndürür.
 *
 * Aday sayısı serbesttir (en az 2). 2'nin kuvveti değilse eksik kalan yerler "bay" olur:
 * baylı ilk tur maçında tek aday vardır ve oynanmadan bir sonraki tura geçer.
 *
 * Veri (data/tournament.json):
 *   {
 *     title: "Etkinlik adı",
 *     items: [ { id, name, image?, video?, logo?, focus?, fit?, logoOutline? }, ... ],
 *     matches?: [ { a, b, theme? }, ... ],   // isteğe bağlı elle ilk tur; b: null → bay
 *     themes?: { "<maç id>": "ortak nokta yazısı" },
 *     roundNames?: ["İlk tur", ..., "Final"]  // isteğe bağlı tur adları (ilk turdan finale)
 *   }
 * "matches" verilmezse ilk tur "items" sırasına göre kurulur (1–2, 3–4, ...).
 *
 * Durum (state) yapısı — JSON'a çevrilebilir, localStorage'a olduğu gibi yazılır:
 *   {
 *     version: 1,
 *     results: { "<maçId>": { winner: "a"|"b", a: adayId, b: adayId, at: zaman } },
 *     votes:   { "<maçId>": { audA, audB, juryA, juryB } },
 *     current: 1,            // sahnede açık olan maç
 *     view: "match",         // "match" | "bracket" | "champion" | "qr"
 *     history: [ ... ]       // geri alma için önceki durumların özeti
 *   }
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Bracket = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const HISTORY_LIMIT = 200;
  const MAX_ITEMS = 256;
  // Sahne ekranları: maç, eleme ağacı, şampiyon, seyirci oylaması QR ekranı
  const VIEWS = ['match', 'bracket', 'champion', 'qr'];

  // ---------- Dil (tr / en) ----------
  // Turnuva mantığının ürettiği metinler: tur adları, maç adları, uyarılar, dışa aktarma başlıkları.
  // Arayüz metinleri js/i18n.js içindedir.
  const TEXT = {
    tr: {
      firstRound: 'İlk tur', final: 'Final', semi: 'Yarı final', quarter: 'Çeyrek final', roundOf: 'Son {n}',
      match: 'Maç {n}', bye: 'Bay', winnerOf: '{m} kazananı',
      hMarked: '{m} işaretlendi', hChanged: '{m} sonucu değişti', hCleared: '{m} sonucu silindi',
      errBye: '{m}: bu adayın rakibi yok, oynanmadan tur atlar.',
      errPending: '{m} henüz hazır değil: rakipler belli olmadı.',
      errSide: 'Geçersiz taraf: {s}', errId: 'Geçersiz maç numarası: {id}', errView: 'Geçersiz ekran: {v}',
      invalid: 'Geçersiz turnuva verisi:',
      vItems: 'tournament.json içinde "items" dizisi olmalı.', vMin: 'En az 2 aday gerekli.',
      vMax: 'En fazla {max} aday desteklenir (şu an {n}).', vNoId: "Id'si olmayan aday var.",
      vDup: "Aday id'si tekrar ediyor: {id}", vMatches: '"matches" bir dizi olmalı.',
      vPow2: "İlk tur maç sayısı 2'nin kuvveti olmalı (şu an {n}). Baylar için b: null yazın.",
      vEmpty: '{i}. maçta hiç aday yok.', vUnknown: '{i}. maç: bilinmeyen aday "{id}".', vTwice: 'Aday birden fazla maçta: {id}',
      wSum: 'Seyirci yüzdeleri toplamı {s}; oranlandı.', wNoAud: 'Seyirci sonucu girilmedi; yalnızca jüri oyu sayıldı.',
      wOdd: 'Jüri sayısı tek olmalı (şu an {n}).', wNoJury: 'Jüri oyu girilmedi; yalnızca seyirci sonucu sayıldı.',
      wTie: 'Tam beraberlik: kazananı operatör seçmeli.',
      csv: ['Maç', 'Tur', 'Ortak nokta', 'Aday A', 'Aday B', 'Kazanan', 'Seyirci A %', 'Seyirci B %', 'Jüri A', 'Jüri B', 'Puan A %', 'Puan B %', 'Aday A id', 'Aday B id', 'Kazanan id', 'Zaman'],
    },
    en: {
      firstRound: 'First round', final: 'Final', semi: 'Semi-final', quarter: 'Quarter-final', roundOf: 'Round of {n}',
      match: 'Match {n}', bye: 'Bye', winnerOf: 'Winner of {m}',
      hMarked: '{m} decided', hChanged: '{m} result changed', hCleared: '{m} result cleared',
      errBye: '{m}: this entry has no opponent and advances without playing.',
      errPending: '{m} is not ready yet: the opponents are not known.',
      errSide: 'Invalid side: {s}', errId: 'Invalid match number: {id}', errView: 'Invalid screen: {v}',
      invalid: 'Invalid tournament data:',
      vItems: 'tournament.json must contain an "items" array.', vMin: 'At least 2 entries are required.',
      vMax: 'At most {max} entries are supported (currently {n}).', vNoId: 'An entry has no id.',
      vDup: 'Duplicate entry id: {id}', vMatches: '"matches" must be an array.',
      vPow2: 'The number of first-round matches must be a power of two (currently {n}). Use b: null for byes.',
      vEmpty: 'Match {i} has no entries.', vUnknown: 'Match {i}: unknown entry "{id}".', vTwice: 'Entry appears in more than one match: {id}',
      wSum: 'Audience percentages add up to {s}; normalised.', wNoAud: 'No audience result entered; only jury votes counted.',
      wOdd: 'The jury should have an odd number of members (currently {n}).', wNoJury: 'No jury votes entered; only the audience result counted.',
      wTie: 'Exact tie: the operator must pick the winner.',
      csv: ['Match', 'Round', 'Subtitle', 'Entry A', 'Entry B', 'Winner', 'Audience A %', 'Audience B %', 'Jury A', 'Jury B', 'Score A %', 'Score B %', 'Entry A id', 'Entry B id', 'Winner id', 'Time'],
    },
  };
  let LANG = 'tr';
  function setLang(l) {
    if (TEXT[l]) LANG = l;
    return LANG;
  }
  function tx(key, params, lang) {
    const d = TEXT[lang || LANG] || TEXT.tr;
    let s = d[key] !== undefined ? d[key] : TEXT.tr[key];
    if (typeof s === 'string' && params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
    return s;
  }

  function nextPow2(n) {
    let p = 1;
    while (p < n) p *= 2;
    return p;
  }

  /** "games" (eski ad) ve "items" ikisi de kabul edilir. */
  function itemsOf(data) {
    if (!data) return null;
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.games)) return data.games;
    return null;
  }

  /**
   * İlk tur eşleşmelerini üretir: N aday → 2'nin kuvvetine tamamlanır, baylar
   * ağaca eşit aralıklarla dağıtılır (her baylı maçta tek aday olur).
   */
  function autoPairs(items) {
    const n = items.length;
    const size = nextPow2(Math.max(2, n));
    const slots = size / 2;
    const byes = size - n;
    const byeAt = new Set();
    for (let k = 0; k < byes; k++) byeAt.add(Math.floor(((k + 0.5) * slots) / byes));
    const out = [];
    let i = 0;
    for (let s = 0; s < slots; s++) {
      if (byeAt.has(s)) out.push({ a: items[i++].id, b: null });
      else {
        out.push({ a: items[i].id, b: items[i + 1].id });
        i += 2;
      }
    }
    return out;
  }

  /** Veriyi doğrular. Hata listesi döndürür (boşsa geçerli). */
  function validate(data) {
    const errors = [];
    const items = itemsOf(data);
    if (!items) return [tx('vItems')];
    if (items.length < 2) errors.push(tx('vMin'));
    if (items.length > MAX_ITEMS) errors.push(tx('vMax', { max: MAX_ITEMS, n: items.length }));
    const ids = new Set();
    for (const g of items) {
      if (!g || typeof g.id !== 'string' || !g.id) errors.push(tx('vNoId'));
      else if (ids.has(g.id)) errors.push(tx('vDup', { id: g.id }));
      else ids.add(g.id);
    }
    if (data.matches != null) {
      if (!Array.isArray(data.matches)) return errors.concat(tx('vMatches'));
      const n = data.matches.length;
      if (n < 1 || (n & (n - 1)) !== 0) errors.push(tx('vPow2', { n }));
      const used = new Set();
      data.matches.forEach((m, i) => {
        const sides = [m && m.a, m && m.b].filter((x) => x !== null && x !== undefined && x !== '');
        if (!sides.length) errors.push(tx('vEmpty', { i: i + 1 }));
        for (const gid of sides) {
          if (!ids.has(gid)) errors.push(tx('vUnknown', { i: i + 1, id: gid }));
          else if (used.has(gid)) errors.push(tx('vTwice', { id: gid }));
          used.add(gid);
        }
      });
    }
    return errors;
  }

  /** Tur adı: sondan sayarak Final, Yarı final, Çeyrek final, Son 16, ... */
  function defaultRoundName(r, rounds, hasByes, lang) {
    const entrants = 2 ** (rounds - r);
    if (r === 0 && hasByes && entrants > 2) return tx('firstRound', null, lang);
    if (entrants === 2) return tx('final', null, lang);
    if (entrants === 4) return tx('semi', null, lang);
    if (entrants === 8) return tx('quarter', null, lang);
    return tx('roundOf', { n: entrants }, lang);
  }

  /**
   * Turnuva nesnesi oluşturur. Maç numaraları ilk turdan finale sırayla gider;
   * maç 2k-1 ve 2k'nın kazananları sonraki turda karşılaşır.
   * (64 aday: İlk tur 1–32, Son 32 33–48, ..., Final 63.)
   * Baylı maçlar da numaralanır (ağaç düzeni bozulmasın diye) ama ekranda
   * gösterilen numara (no) yalnızca oynanan maçları sayar.
   */
  function create(data, opts = {}) {
    const lang = TEXT[opts.lang] ? opts.lang : LANG;
    const t = (key, params) => tx(key, params, lang);
    const errors = validate(data);
    if (errors.length) {
      const e = new Error(t('invalid') + '\n' + errors.join('\n'));
      e.errors = errors;
      throw e;
    }
    const items = itemsOf(data);
    const byId = new Map(items.map((g) => [g.id, g]));
    const first = (data.matches || autoPairs(items)).map((m) => {
      const a = m.a || null;
      const b = m.b || null;
      // Tek adaylı maçta aday her zaman A tarafında dursun
      return a ? { a, b, theme: m.theme || '' } : { a: b, b: null, theme: m.theme || '' };
    });
    const firstCount = first.length;
    const rounds = Math.log2(firstCount) + 1;
    const themes = data.themes || {};
    const hasByes = first.some((m) => !m.b);
    const customNames = Array.isArray(data.roundNames) ? data.roundNames : [];

    // Her tur için maç id aralığı
    const roundStart = [];
    let start = 1;
    for (let r = 0, count = firstCount; r < rounds; r++, count /= 2) {
      roundStart.push({ start, count });
      start += count;
    }
    const total = start - 1;

    // Statik iskelet: her maçın turu, kaynakları ve gideceği yer
    const skeleton = [null];
    for (let r = 0; r < rounds; r++) {
      const { start: s, count } = roundStart[r];
      const roundName = (customNames[r] && String(customNames[r])) || defaultRoundName(r, rounds, hasByes, lang);
      for (let i = 0; i < count; i++) {
        const id = s + i;
        const m = {
          id,
          round: r,
          roundName,
          index: i,
          sources: null,
          next: null,
          bye: false,
          theme: themes[id] || themes[String(id)] || '',
        };
        if (r === 0) {
          m.seedA = first[i].a;
          m.seedB = first[i].b;
          m.bye = !first[i].b;
          m.theme = first[i].theme || m.theme;
        } else {
          const prev = roundStart[r - 1].start;
          m.sources = [prev + 2 * i, prev + 2 * i + 1];
        }
        if (r < rounds - 1) {
          m.next = { id: roundStart[r + 1].start + Math.floor(i / 2), slot: i % 2 === 0 ? 'a' : 'b' };
        }
        skeleton.push(m);
      }
    }
    // Ekranda gösterilen maç numarası: baylar atlanır
    let no = 0;
    for (let id = 1; id <= total; id++) skeleton[id].no = skeleton[id].bye ? null : ++no;
    const playableCount = no;

    function check(id) {
      id = Number(id);
      if (!Number.isInteger(id) || id < 1 || id > total) throw new RangeError(t('errId', { id }));
      return id;
    }

    function isBye(id) {
      return skeleton[check(id)].bye;
    }

    /** dir yönünde (1 / -1) baylı olmayan ilk maç; yoksa null. */
    function step(id, dir) {
      for (let i = check(id) + dir; i >= 1 && i <= total; i += dir) if (!skeleton[i].bye) return i;
      return null;
    }

    const firstId = skeleton[1].bye ? step(1, 1) : 1;

    function initialState() {
      return { version: 1, results: {}, votes: {}, current: firstId, view: 'match', history: [] };
    }

    /** Eski / bozuk durumu güvenli hale getirir. */
    function normalize(state) {
      const s = state && typeof state === 'object' ? state : {};
      let current = Number.isInteger(s.current) && s.current >= 1 && s.current <= total ? s.current : firstId;
      if (skeleton[current].bye) current = step(current, 1) || firstId;
      const out = {
        version: 1,
        results: s.results && typeof s.results === 'object' ? { ...s.results } : {},
        votes: s.votes && typeof s.votes === 'object' ? { ...s.votes } : {},
        current,
        view: VIEWS.includes(s.view) ? s.view : 'match',
        history: Array.isArray(s.history) ? s.history.slice(-HISTORY_LIMIT) : [],
      };
      // Veri dosyası değiştiyse artık tutmayan sonuçları at.
      const derived = deriveAll(out);
      for (const key of Object.keys(out.results)) {
        const d = derived[Number(key)];
        if (!d || d.bye || d.winner === null) delete out.results[key];
      }
      for (const key of Object.keys(out.votes)) {
        const d = derived[Number(key)];
        if (!d || d.bye) delete out.votes[key];
      }
      return out;
    }

    /** Bütün maçları mevcut sonuçlara göre hesaplar. Dizi indeksi = maç id'si (0 boş). */
    function deriveAll(state) {
      const results = (state && state.results) || {};
      const out = [null];
      for (let id = 1; id <= total; id++) {
        const sk = skeleton[id];
        let a, b;
        if (sk.round === 0) {
          a = sk.seedA;
          b = sk.seedB;
        } else {
          a = out[sk.sources[0]].winner;
          b = out[sk.sources[1]].winner;
        }
        let winner = null, loser = null, winnerSide = null, status;
        if (sk.bye) {
          winner = a;
          winnerSide = 'a';
          status = 'bye';
        } else {
          const r = results[id];
          // Sonuç ancak katılımcılar hâlâ aynıysa geçerlidir.
          if (r && a && b && r.a === a && r.b === b && (r.winner === 'a' || r.winner === 'b')) {
            winnerSide = r.winner;
            winner = r.winner === 'a' ? a : b;
            loser = r.winner === 'a' ? b : a;
          }
          status = winner ? 'done' : a && b ? 'ready' : 'pending';
        }
        out.push({
          id,
          no: sk.no,
          round: sk.round,
          roundName: sk.roundName,
          index: sk.index,
          theme: sk.theme,
          sources: sk.sources,
          next: sk.next,
          bye: sk.bye,
          a: a || null,
          b: b || null,
          winner,
          loser,
          winnerSide,
          status,
          votes: (!sk.bye && state && state.votes && state.votes[id]) || null,
        });
      }
      return out;
    }

    function matches(state) {
      return deriveAll(state).slice(1);
    }

    function match(state, id) {
      return deriveAll(state)[check(id)];
    }

    /** Ekranda gösterilecek maç adı: "Maç 5". Baylı maç için "Bay". */
    function label(id) {
      const sk = skeleton[check(id)];
      return sk.bye ? t('bye') : t('match', { n: sk.no });
    }

    /** Henüz belli olmayan taraf için yazı: "Maç 3 kazananı" (kaynak bay ise adayın adı). */
    function sourceLabel(state, m, side) {
      if (!m.sources) return '—';
      const src = match(state, m.sources[side === 'a' ? 0 : 1]);
      if (src.bye) return itemName(src.a);
      return t('winnerOf', { m: label(src.id) });
    }

    function snapshot(state, lbl) {
      return { results: state.results, votes: state.votes, current: state.current, view: state.view, label: lbl };
    }

    function pushHistory(state, lbl) {
      const history = state.history.concat([snapshot(state, lbl)]);
      if (history.length > HISTORY_LIMIT) history.splice(0, history.length - HISTORY_LIMIT);
      return history;
    }

    /** Maç `id`'nin sonucu değişirse silinecek (zaten oynanmış) sonraki tur maçları. */
    function downstreamPlayed(state, id) {
      const all = deriveAll(state);
      const out = [];
      let next = all[check(id)].next;
      while (next && all[next.id].winner) {
        out.push(next.id);
        next = all[next.id].next;
      }
      return out;
    }

    /** Sonuç değişikliğinin etkisini önceden söyler (uyarı için). */
    function previewChange(state, id, side) {
      const m = match(state, id);
      if (m.bye || !m.winner || m.winnerSide === side) return { isChange: false, cleared: [] };
      return { isChange: true, cleared: downstreamPlayed(state, id) };
    }

    /** Sonuçları zincir boyunca siler: `fromId`'nin sonraki maçlarından oynanmış olanlar. */
    function clearChain(results, all, fromId) {
      let next = all[fromId].next;
      const cleared = [];
      while (next && all[next.id].winner) {
        delete results[next.id];
        cleared.push(next.id);
        next = all[next.id].next;
      }
      return cleared;
    }

    /**
     * Kazananı işaretler. side: "a" | "b" (ya da aday id'si).
     * Aynı kazanan zaten işaretliyse değişiklik yapmaz.
     * Farklı kazanan seçilirse sonuç değişir; adayın sonraki turlardaki yeri güncellenir,
     * sonraki turlarda zaten oynanmış maçların sonuçları silinir (cleared).
     * Dönüş: { state, changed, isChange, cleared }
     */
    function markWinner(state, id, side) {
      id = check(id);
      const all = deriveAll(state);
      const m = all[id];
      if (side === m.a && side !== m.b) side = 'a';
      else if (side === m.b) side = 'b';
      if (side !== 'a' && side !== 'b') throw new Error(t('errSide', { s: side }));
      if (m.bye) throw new Error(t('errBye', { m: label(id) }));
      if (m.status === 'pending') throw new Error(t('errPending', { m: label(id) }));
      if (m.winnerSide === side) return { state, changed: false, isChange: false, cleared: [] };

      const isChange = !!m.winner;
      const results = { ...state.results };
      const cleared = isChange ? clearChain(results, all, id) : [];
      results[id] = { winner: side, a: m.a, b: m.b, at: Date.now() };
      const next = {
        ...state,
        results,
        history: pushHistory(state, t(isChange ? 'hChanged' : 'hMarked', { m: label(id) })),
      };
      return { state: next, changed: true, isChange, cleared };
    }

    /** Bir maçın sonucunu (ve ona bağlı sonraki tur sonuçlarını) siler. */
    function clearResult(state, id) {
      id = check(id);
      const all = deriveAll(state);
      if (all[id].bye || !all[id].winner) return { state, changed: false, cleared: [] };
      const results = { ...state.results };
      const cleared = clearChain(results, all, id);
      delete results[id];
      return {
        state: { ...state, results, history: pushHistory(state, t('hCleared', { m: label(id) })) },
        changed: true,
        cleared,
      };
    }

    /** Son işaretlemeyi geri alır. Geri alınacak bir şey yoksa durumu aynen döndürür. */
    function undo(state) {
      if (!state.history.length) return { state, changed: false, label: null };
      const history = state.history.slice(0, -1);
      const snap = state.history[state.history.length - 1];
      return {
        state: { ...state, results: snap.results, votes: snap.votes, current: snap.current, view: 'match', history },
        changed: true,
        label: snap.label,
        matchId: snap.current,
      };
    }

    function setVotes(state, id, votes) {
      id = check(id);
      const v = votes ? sanitizeVotes(votes) : null;
      const all = { ...state.votes };
      if (v) all[id] = v;
      else delete all[id];
      return { ...state, votes: all };
    }

    function setCurrent(state, id) {
      id = check(id);
      if (skeleton[id].bye) id = step(id, 1) || step(id, -1) || id;
      return { ...state, current: id, view: 'match' };
    }

    function setView(state, view) {
      if (!VIEWS.includes(view)) throw new Error(t('errView', { v: view }));
      return { ...state, view };
    }

    /** Sonraki oynanan maçın id'si; yoksa null. */
    function nextId(id) {
      return step(id, 1);
    }

    /** Önceki oynanan maçın id'si; yoksa null. */
    function prevId(id) {
      return step(id, -1);
    }

    /** Sıradaki oynanacak maç: `fromId` dahil, ondan sonraki ilk sonuçsuz maç. Yoksa null. */
    function nextUnplayed(state, fromId = firstId) {
      const all = deriveAll(state);
      for (let id = check(fromId); id <= total; id++) if (!all[id].winner) return id;
      for (let id = 1; id < fromId; id++) if (!all[id].winner) return id;
      return null;
    }

    /**
     * Sıradaki oynanabilir maç (rakipleri belli, sonucu yok): `fromId`'den başlayarak,
     * yoksa baştan aranır. Hiç yoksa null.
     */
    function nextPlayable(state, fromId = firstId) {
      const all = deriveAll(state);
      for (let id = check(fromId); id <= total; id++) if (all[id].status === 'ready') return id;
      for (let id = 1; id < fromId; id++) if (all[id].status === 'ready') return id;
      return null;
    }

    function roundMatchIds(round) {
      const { start: s, count } = roundStart[round];
      return Array.from({ length: count }, (_, i) => s + i);
    }

    /** Turun oynanan (bay olmayan) maçları. */
    function roundPlayableIds(round) {
      return roundMatchIds(round).filter((id) => !skeleton[id].bye);
    }

    function isRoundComplete(state, round) {
      const all = deriveAll(state);
      return roundMatchIds(round).every((id) => all[id].winner);
    }

    function champion(state) {
      return deriveAll(state)[total].winner;
    }

    function item(id) {
      return byId.get(id) || null;
    }

    function itemName(id) {
      const g = byId.get(id);
      return g ? g.name || g.id : id || '';
    }

    // ---------- Dışa aktarma ----------

    function exportRows(state) {
      return matches(state)
        .filter((m) => !m.bye)
        .map((m) => {
          const v = m.votes;
          const calc = v ? computeWinner(v, lang) : null;
          return {
            match: m.no,
            round: m.roundName,
            theme: m.theme,
            itemA: m.a,
            itemAName: m.a ? itemName(m.a) : '',
            itemB: m.b,
            itemBName: m.b ? itemName(m.b) : '',
            winner: m.winner,
            winnerName: m.winner ? itemName(m.winner) : '',
            audienceA: v && v.audA != null ? v.audA : null,
            audienceB: v && v.audB != null ? v.audB : null,
            juryA: v && v.juryA != null ? v.juryA : null,
            juryB: v && v.juryB != null ? v.juryB : null,
            scoreA: calc ? round2(calc.scoreA) : null,
            scoreB: calc ? round2(calc.scoreB) : null,
            decidedAt: state.results[m.id] && m.winner ? new Date(state.results[m.id].at).toISOString() : null,
          };
        });
    }

    function exportJSON(state) {
      const champ = champion(state);
      return JSON.stringify(
        {
          title: data.title || '',
          exportedAt: new Date().toISOString(),
          champion: champ,
          championName: champ ? itemName(champ) : null,
          matches: exportRows(state),
        },
        null,
        2
      );
    }

    /** CSV: noktalı virgülle ayrılır (Türkçe Excel'de doğrudan sütunlara ayrılır), UTF-8. */
    function exportCSV(state) {
      const rows = exportRows(state);
      const keys = ['match', 'round', 'theme', 'itemAName', 'itemBName', 'winnerName', 'audienceA', 'audienceB', 'juryA', 'juryB', 'scoreA', 'scoreB', 'itemA', 'itemB', 'winner', 'decidedAt'];
      const heads = t('csv');
      const cols = keys.map((k, i) => [k, heads[i]]);
      const esc = (val) => {
        if (val === null || val === undefined) return '';
        const s = String(val);
        return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      const lines = [cols.map((c) => esc(c[1])).join(';')];
      for (const r of rows) lines.push(cols.map((c) => esc(r[c[0]])).join(';'));
      return lines.join('\r\n') + '\r\n';
    }

    return {
      lang,
      total,
      rounds,
      roundStart,
      playableCount,
      firstId,
      items,
      title: data.title || '',
      ui: data.ui || {},
      initialState,
      normalize,
      matches,
      match,
      label,
      sourceLabel,
      isBye,
      markWinner,
      previewChange,
      downstreamPlayed,
      clearResult,
      undo,
      setVotes,
      setCurrent,
      setView,
      nextId,
      prevId,
      nextUnplayed,
      nextPlayable,
      roundMatchIds,
      roundPlayableIds,
      isRoundComplete,
      champion,
      item,
      itemName,
      exportRows,
      exportJSON,
      exportCSV,
    };
  }

  // ---------- Puanlama ----------

  function num(v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }

  function sanitizeVotes(v) {
    const out = { audA: num(v.audA), audB: num(v.audB), juryA: num(v.juryA), juryB: num(v.juryB) };
    if (out.audA !== null && out.audB === null) out.audB = round2(100 - out.audA);
    if (out.audB !== null && out.audA === null) out.audA = round2(100 - out.audB);
    for (const k of Object.keys(out)) if (out[k] !== null && out[k] < 0) out[k] = 0;
    if (out.juryA !== null) out.juryA = Math.round(out.juryA);
    if (out.juryB !== null) out.juryB = Math.round(out.juryB);
    return out;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /**
   * %50 seyirci + %50 jüri kuralı.
   *  - Seyirci yüzdeleri toplamı 100 değilse oranlanır (ör. 30/50 → %37,5/%62,5).
   *  - Jüri yüzdesi = taraf oyu / toplam jüri oyu.
   *  - Puan = (seyirci % + jüri %) / 2. Beraberlikte jüri oyu kazanır.
   *  - Yalnızca biri girilmişse o tek başına belirler.
   * Dönüş: { side, scoreA, scoreB, audPctA, audPctB, juryPctA, juryPctB, tieBreak, warnings } ya da null.
   */
  function computeWinner(votes, lang) {
    const t = (key, params) => tx(key, params, lang);
    const v = sanitizeVotes(votes || {});
    const warnings = [];
    const hasAud = v.audA !== null && v.audB !== null && v.audA + v.audB > 0;
    const hasJury = v.juryA !== null && v.juryB !== null && v.juryA + v.juryB > 0;
    if (!hasAud && !hasJury) return null;

    let audPctA = null, audPctB = null, juryPctA = null, juryPctB = null;
    if (hasAud) {
      const sum = v.audA + v.audB;
      if (Math.abs(sum - 100) > 0.5) warnings.push(t('wSum', { s: round2(sum) }));
      audPctA = (v.audA / sum) * 100;
      audPctB = 100 - audPctA;
    } else warnings.push(t('wNoAud'));
    if (hasJury) {
      const sum = v.juryA + v.juryB;
      if (sum % 2 === 0) warnings.push(t('wOdd', { n: sum }));
      juryPctA = (v.juryA / sum) * 100;
      juryPctB = 100 - juryPctA;
    } else warnings.push(t('wNoJury'));

    let scoreA, scoreB;
    if (hasAud && hasJury) {
      scoreA = (audPctA + juryPctA) / 2;
      scoreB = (audPctB + juryPctB) / 2;
    } else if (hasAud) {
      scoreA = audPctA;
      scoreB = audPctB;
    } else {
      scoreA = juryPctA;
      scoreB = juryPctB;
    }

    let side = null, tieBreak = false;
    const EPS = 1e-9;
    if (scoreA - scoreB > EPS) side = 'a';
    else if (scoreB - scoreA > EPS) side = 'b';
    else if (hasJury && v.juryA !== v.juryB) {
      side = v.juryA > v.juryB ? 'a' : 'b';
      tieBreak = true;
    } else {
      warnings.push(t('wTie'));
    }
    return { side, scoreA, scoreB, audPctA, audPctB, juryPctA, juryPctB, tieBreak, warnings, votes: v };
  }

  return { create, validate, computeWinner, sanitizeVotes, autoPairs, itemsOf, nextPow2, setLang, LANGS: Object.keys(TEXT), MAX_ITEMS };
});
