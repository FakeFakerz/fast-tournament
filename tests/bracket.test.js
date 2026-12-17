// Çalıştırma: npm test  (ya da node --test)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Bracket = require('../js/bracket.js');

/** n adaylı veri: a0, a1, ... */
function makeData(n, extra = {}) {
  return { title: 'Test', items: Array.from({ length: n }, (_, i) => ({ id: 'a' + i, name: 'Aday ' + i })), ...extra };
}

const data = makeData(64);
const T = Bracket.create(data);
// 64 adayda ilk tur: maç k → a(2k-2) – a(2k-1)
const A = (k) => 'a' + (2 * k - 2);
const B = (k) => 'a' + (2 * k - 1);

/** Bütün turnuvayı oynatır; pick(m) her maç için 'a' ya da 'b' döndürür. Baylı maçlar atlanır. */
function playAll(pick = () => 'a', t = T, state = t.initialState()) {
  for (let id = 1; id <= t.total; id++) {
    const m = t.match(state, id);
    if (m.bye) continue;
    assert.equal(m.status, 'ready', `Maç ${id} oynanmaya hazır olmalı`);
    state = t.markWinner(state, id, pick(m)).state;
  }
  return state;
}

// ---------- 64 aday (baysız) ----------

test('64 aday: 63 maç üretilir, tur aralıkları ve adları doğru', () => {
  assert.deepEqual(Bracket.validate(data), []);
  assert.equal(T.total, 63);
  assert.equal(T.playableCount, 63);
  const ms = T.matches(T.initialState());
  const ranges = [
    ['Son 64', 1, 32], ['Son 32', 33, 48], ['Son 16', 49, 56],
    ['Çeyrek final', 57, 60], ['Yarı final', 61, 62], ['Final', 63, 63],
  ];
  for (const [name, from, to] of ranges) {
    for (let id = from; id <= to; id++) assert.equal(ms[id - 1].roundName, name, `Maç ${id}`);
  }
  assert.ok(ms.every((m) => !m.bye));
  assert.equal(T.label(17), 'Maç 17');
});

test('tur ilerleme kuralı: maç 2k-1 ve 2k kazananları sonraki turda buluşur', () => {
  const s0 = T.initialState();
  assert.deepEqual(T.match(s0, 1).next, { id: 33, slot: 'a' });
  assert.deepEqual(T.match(s0, 2).next, { id: 33, slot: 'b' });
  assert.deepEqual(T.match(s0, 32).next, { id: 48, slot: 'b' });
  assert.deepEqual(T.match(s0, 33).sources, [1, 2]);
  assert.deepEqual(T.match(s0, 63).sources, [61, 62]);
  assert.equal(T.match(s0, 63).next, null);

  let s = T.markWinner(s0, 1, 'a').state;
  s = T.markWinner(s, 2, 'b').state;
  const m33 = T.match(s, 33);
  assert.equal(m33.a, A(1));
  assert.equal(m33.b, B(2));
  assert.equal(m33.status, 'ready');
});

test('bütün maçlar sırayla oynanır ve şampiyon belirlenir', () => {
  const s = playAll((m) => (m.id % 3 === 0 ? 'b' : 'a'));
  assert.equal(Object.keys(s.results).length, 63);
  assert.ok(T.champion(s));
  assert.ok(T.matches(s).every((m) => m.status === 'done'));
  for (let r = 0; r < T.rounds; r++) assert.ok(T.isRoundComplete(s, r));
  assert.equal(T.nextUnplayed(s), null);
  assert.equal(T.champion(playAll(() => 'a')), 'a0');
  assert.equal(T.champion(playAll(() => 'b')), 'a63');
});

test('rakipleri belli olmayan maç işaretlenemez; aynı sonuç tekrar işaretlenmez', () => {
  assert.throws(() => T.markWinner(T.initialState(), 33, 'a'), /hazır değil/);
  const s1 = T.markWinner(T.initialState(), 1, 'a').state;
  const r = T.markWinner(s1, 1, 'a');
  assert.equal(r.changed, false);
  assert.equal(r.state, s1);
  // Aday id'siyle de işaretlenebilir
  assert.equal(T.match(T.markWinner(T.initialState(), 1, B(1)).state, 1).winner, B(1));
});

test('geri alma: son işaretlemeyi geri alır, sonraki turu boşaltır', () => {
  let s = T.markWinner(T.initialState(), 1, 'a').state;
  s = T.markWinner(s, 2, 'a').state;
  s = T.setCurrent(s, 33);
  s = T.markWinner(s, 33, 'b').state;
  assert.equal(T.match(s, 33).winner, A(2));

  const u = T.undo(s);
  assert.equal(u.changed, true);
  assert.equal(u.matchId, 33);
  s = u.state;
  assert.equal(T.match(s, 33).winner, null);
  assert.equal(s.current, 33);
  s = T.undo(s).state;
  assert.equal(T.match(s, 33).status, 'pending');
  s = T.undo(s).state;
  assert.deepEqual(s.results, {});
  assert.equal(T.undo(s).changed, false);
});

test('geri alma: tam turnuvada her adım geri alınınca başlangıca döner', () => {
  let s = playAll((m) => (m.id % 2 ? 'a' : 'b'));
  for (let i = 0; i < 63; i++) s = T.undo(s).state;
  assert.deepEqual(s.results, {});
  assert.equal(T.champion(s), null);
});

test('sonuç değiştirme: sonraki turda oynanmış maçlar uyarı listesinde ve silinir', () => {
  let s = playAll(() => 'a'); // a0 şampiyon: 1 → 33 → 49 → 57 → 61 → 63
  assert.deepEqual(T.previewChange(s, 1, 'b'), { isChange: true, cleared: [33, 49, 57, 61, 63] });
  const r = T.markWinner(s, 1, 'b');
  assert.deepEqual(r.cleared, [33, 49, 57, 61, 63]);
  s = r.state;
  assert.equal(T.match(s, 33).a, B(1));
  assert.equal(T.match(s, 33).status, 'ready');
  for (const id of [49, 57, 61, 63]) assert.equal(T.match(s, id).status, 'pending', `Maç ${id}`);
  assert.equal(Object.keys(s.results).length, 63 - 5);
  for (const id of [33, 49, 57, 61, 63]) s = T.markWinner(s, id, 'a').state;
  assert.equal(T.champion(s), B(1));
  // Geri alma silinen sonuçları geri getirir
  let t = playAll(() => 'a');
  const before = JSON.stringify(t.results);
  t = T.undo(T.markWinner(t, 1, 'b').state).state;
  assert.equal(JSON.stringify(t.results), before);
});

test('sıradaki oynanabilir maç ve sonuç temizleme', () => {
  let s = playAll(() => 'a');
  s = T.markWinner(s, 17, 'b').state; // 41, 53, 59, 62, 63 silinir
  assert.equal(T.nextPlayable(s, 63), 41);
  assert.equal(T.nextPlayable(playAll(() => 'b')), null);
  const r = T.clearResult(playAll(() => 'a'), 61);
  assert.deepEqual(r.cleared, [63]);
  assert.equal(T.match(r.state, 63).a, null);
});

test('sayfa yenileme: durum JSON\'a yazılıp okununca aynı kalır', () => {
  let s = T.initialState();
  for (let id = 1; id <= 20; id++) s = T.markWinner(s, id, id % 2 ? 'a' : 'b').state;
  s = T.setCurrent(s, 21);
  s = T.setVotes(s, 21, { audA: 55, juryA: 2, juryB: 1 });
  const restored = T.normalize(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.results, s.results);
  assert.equal(restored.current, 21);
  assert.deepEqual(restored.votes[21], { audA: 55, audB: 45, juryA: 2, juryB: 1 });
  assert.deepEqual(T.matches(restored), T.matches(s));
});

test('normalize: bozuk ya da eski veriye ait sonuçlar atılır', () => {
  const bad = { results: { 1: { winner: 'a', a: 'yok', b: 'olmayan' }, 2: { winner: 'b', a: A(2), b: B(2) } }, current: 999, view: 'x' };
  const n = T.normalize(bad);
  assert.equal(n.results[1], undefined);
  assert.equal(n.results[2].winner, 'b');
  assert.equal(n.current, 1);
  assert.equal(n.view, 'match');
  assert.deepEqual(T.normalize(null).results, {});
});

// ---------- İstenen sayıda aday ve baylar ----------

test('her aday sayısında (2–130) turnuva N−1 maçla biter', () => {
  for (let n = 2; n <= 130; n++) {
    const t = Bracket.create(makeData(n));
    assert.equal(t.playableCount, n - 1, `${n} aday`);
    assert.equal(t.total + 1, Bracket.nextPow2(n), `${n} aday: iskelet 2'nin kuvveti`);
    const s = playAll((m) => (m.id % 2 ? 'a' : 'b'), t);
    assert.ok(t.champion(s), `${n} aday: şampiyon var`);
    // Her aday tam bir kez ilk turda
    const seen = t.matches(t.initialState()).filter((m) => m.round === 0).flatMap((m) => [m.a, m.b]).filter(Boolean);
    assert.equal(new Set(seen).size, n);
  }
});

test('baylar: tek adaylı maç oynanmadan tur atlar, ikinci tur hazır olur', () => {
  const t = Bracket.create(makeData(6)); // 8'e tamamlanır: 2 bay
  const s0 = t.initialState();
  const first = t.roundMatchIds(0).map((id) => t.match(s0, id));
  assert.equal(first.filter((m) => m.bye).length, 2);
  for (const m of first.filter((x) => x.bye)) {
    assert.equal(m.status, 'bye');
    assert.equal(m.b, null);
    assert.equal(m.winner, m.a);
    assert.equal(m.no, null);
    assert.equal(t.label(m.id), 'Bay');
    assert.throws(() => t.markWinner(s0, m.id, 'a'), /rakibi yok/);
  }
  // Baysız maçlar 1'den sırayla numaralanır
  assert.deepEqual(t.matches(s0).filter((m) => !m.bye).map((m) => m.no), [1, 2, 3, 4, 5]);
  // Bayın gittiği maçta aday zaten yerinde
  const byeMatch = first.find((m) => m.bye);
  const next = t.match(s0, byeMatch.next.id);
  assert.equal(next[byeMatch.next.slot], byeMatch.a);
  // Kaynak bay ise "kazananı" yerine adayın adı yazılır
  const other = byeMatch.next.slot === 'a' ? 'b' : 'a';
  assert.match(t.sourceLabel(s0, next, other), /Maç \d+ kazananı|Aday/);
  assert.equal(t.isRoundComplete(s0, 0), false);
});

test('baylar: gezinme ve başlangıç baylı maçları atlar', () => {
  const t = Bracket.create(makeData(5)); // 3 bay; ilk maç bay olabilir
  const s0 = t.initialState();
  assert.equal(t.match(s0, s0.current).bye, false);
  assert.equal(s0.current, t.firstId);
  let id = t.firstId;
  const seen = [id];
  while ((id = t.nextId(id))) seen.push(id);
  assert.equal(seen.length, 4);
  assert.ok(seen.every((x) => !t.isBye(x)));
  assert.equal(t.prevId(t.firstId), null);
  // Baylı maça gitmek bir sonrakine götürür; normalize de bayı düzeltir
  const byeId = t.matches(s0).find((m) => m.bye).id;
  assert.equal(t.isBye(t.setCurrent(s0, byeId).current), false);
  assert.equal(t.isBye(t.normalize({ current: byeId }).current), false);
  // Bay sonuçları/oyları kayda girmez
  const n = t.normalize({ results: { [byeId]: { winner: 'a', a: 'x', b: null } }, votes: { [byeId]: { audA: 1 } } });
  assert.deepEqual(n.results, {});
  assert.deepEqual(n.votes, {});
});

test('baylar ağaca dağıtılır: iki yarı da bay alır', () => {
  const pairs = Bracket.autoPairs(makeData(12).items); // 16'ya: 4 bay, 8 maç
  assert.equal(pairs.length, 8);
  const byes = pairs.map((p, i) => (p.b ? null : i)).filter((x) => x !== null);
  assert.equal(byes.length, 4);
  assert.ok(byes.some((i) => i < 4) && byes.some((i) => i >= 4));
});

test('tur adları: baylı turnuvada ilk tur "İlk tur", özel adlar kullanılabilir', () => {
  const t = Bracket.create(makeData(6));
  assert.deepEqual([...new Set(t.matches(t.initialState()).map((m) => m.roundName))], ['İlk tur', 'Yarı final', 'Final']);
  const t2 = Bracket.create(makeData(8, { roundNames: ['Grup', 'Yarı', 'Büyük final'] }));
  assert.deepEqual([...new Set(t2.matches(t2.initialState()).map((m) => m.roundName))], ['Grup', 'Yarı', 'Büyük final']);
  const t3 = Bracket.create(makeData(2));
  assert.equal(t3.total, 1);
  assert.equal(t3.match(t3.initialState(), 1).roundName, 'Final');
});

test('elle eşleşme (matches) ve bay (b: null) desteklenir', () => {
  const d = makeData(3, { matches: [{ a: 'a2', b: null }, { a: 'a0', b: 'a1', theme: 'Klasik' }] });
  assert.deepEqual(Bracket.validate(d), []);
  const t = Bracket.create(d);
  const s0 = t.initialState();
  assert.equal(t.match(s0, 1).bye, true);
  assert.equal(t.match(s0, 2).theme, 'Klasik');
  assert.equal(s0.current, 2);
  const s = t.markWinner(s0, 2, 'b').state;
  assert.equal(t.match(s, 3).a, 'a2');
  assert.equal(t.match(s, 3).b, 'a1');
});

test('eski "games" alanı da okunur', () => {
  const t = Bracket.create({ games: makeData(4).items });
  assert.equal(t.items.length, 4);
  assert.equal(t.itemName('a1'), 'Aday 1');
});

test('geçersiz veri reddedilir', () => {
  assert.throws(() => Bracket.create({ items: [] }));
  assert.ok(Bracket.validate({ items: [{ id: 'x' }] }).some((e) => /en az 2/i.test(e)));
  assert.ok(Bracket.validate({ items: [{ id: 'x' }, { id: 'x' }] }).some((e) => /tekrar/.test(e)));
  assert.ok(Bracket.validate(makeData(4, { matches: [{ a: 'a0', b: 'a1' }, { a: 'a0', b: 'a2' }] })).some((e) => /birden fazla/.test(e)));
  assert.ok(Bracket.validate(makeData(6, { matches: [{ a: 'a0', b: 'a1' }, { a: 'a2', b: 'a3' }, { a: 'a4', b: 'a5' }] })).some((e) => /kuvveti/.test(e)));
  assert.ok(Bracket.validate({ title: 'x' }).length);
});

test('örnek turnuva dosyası geçerli ve görselleri depoda var', () => {
  const file = path.join(__dirname, '..', 'data', 'ornek-turnuva.json');
  const ex = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(Bracket.validate(ex), []);
  for (const it of ex.items) {
    for (const k of ['image', 'video', 'logo']) {
      if (it[k] && !/^https?:/.test(it[k])) assert.ok(fs.existsSync(path.join(__dirname, '..', it[k])), `${it.id}.${k}: ${it[k]}`);
    }
  }
});

// ---------- Puanlama ----------

test('puanlama: %50 seyirci + %50 jüri', () => {
  let c = Bracket.computeWinner({ audA: 60, audB: 40, juryA: 1, juryB: 2 });
  assert.equal(c.side, 'b');
  assert.ok(Math.abs(c.scoreA - 46.6667) < 0.001);
  c = Bracket.computeWinner({ audA: 80, juryA: 1, juryB: 2 });
  assert.equal(c.side, 'a');
  assert.equal(c.votes.audB, 20);
  c = Bracket.computeWinner({ audA: 45, audB: 55, juryA: 3, juryB: 2 });
  assert.ok(Math.abs(c.scoreA - 52.5) < 1e-9);
});

test('puanlama: beraberlikte jüri kazanır, tam beraberlikte operatör seçer', () => {
  const c = Bracket.computeWinner({ audA: 60, audB: 40, juryA: 2, juryB: 3 });
  assert.equal(c.side, 'b');
  assert.equal(c.tieBreak, true);
  const t = Bracket.computeWinner({ audA: 50, audB: 50, juryA: 1, juryB: 1 });
  assert.equal(t.side, null);
  assert.ok(t.warnings.some((w) => /tek olmalı/.test(w)));
  assert.ok(t.warnings.some((w) => /operatör/.test(w)));
});

test('puanlama: tek kaynak, oranlama ve boş giriş', () => {
  assert.equal(Bracket.computeWinner({}), null);
  assert.equal(Bracket.computeWinner({ juryA: 2, juryB: 1 }).side, 'a');
  assert.equal(Bracket.computeWinner({ audA: '30,5' }).side, 'b');
  const c = Bracket.computeWinner({ audA: 30, audB: 50, juryA: 0, juryB: 3 });
  assert.ok(Math.abs(c.audPctA - 37.5) < 1e-9);
  assert.ok(c.warnings.some((w) => /oranlandı/.test(w)));
});

// ---------- Dışa aktarma ve ekranlar ----------

test('dışa aktarma: JSON ve CSV oynanan maçları ve sonuçları içerir (baylar hariç)', () => {
  let s = playAll(() => 'a');
  s = T.setVotes(s, 1, { audA: 60, audB: 40, juryA: 2, juryB: 1 });
  const json = JSON.parse(T.exportJSON(s));
  assert.equal(json.matches.length, 63);
  assert.equal(json.champion, 'a0');
  assert.equal(json.matches[0].scoreA, 63.33);
  const csv = T.exportCSV(s).trim().split('\r\n');
  assert.equal(csv.length, 64);
  assert.match(csv[0], /^Maç;Tur;Ortak nokta;Aday A;Aday B;Kazanan/);
  assert.match(csv[1], /^1;Son 64;;Aday 0;Aday 1;Aday 0;60;40;2;1;63\.33;36\.67/);
  const T2 = Bracket.create(makeData(4, { themes: { 1: 'a;b "c"' } }));
  assert.match(T2.exportCSV(T2.initialState()).split('\r\n')[1], /^1;Yarı final;"a;b ""c""";/);
  const T3 = Bracket.create(makeData(5));
  assert.equal(JSON.parse(T3.exportJSON(T3.initialState())).matches.length, 4);
});

test('QR ekranı geçerli bir sahne ekranıdır ve kayıttan geri gelir', () => {
  const s = T.setView(T.initialState(), 'qr');
  assert.equal(T.normalize(JSON.parse(JSON.stringify(s))).view, 'qr');
  assert.throws(() => T.setView(s, 'yok'));
});

test('İngilizce: tur adları, maç adları, uyarılar ve CSV başlıkları', () => {
  const t = Bracket.create(makeData(6), { lang: 'en' });
  const s0 = t.initialState();
  assert.equal(t.lang, 'en');
  assert.deepEqual([...new Set(t.matches(s0).map((m) => m.roundName))], ['First round', 'Semi-final', 'Final']);
  assert.equal(t.label(1), 'Match 1');
  assert.equal(t.label(t.matches(s0).find((m) => m.bye).id), 'Bye');
  assert.match(t.sourceLabel(s0, t.match(s0, t.total), 'a'), /^Winner of Match \d+$/);
  assert.match(t.exportCSV(s0).split('\r\n')[0], /^Match;Round;Subtitle;Entry A;Entry B;Winner/);
  assert.throws(() => t.markWinner(s0, t.total, 'a'), /not ready/);
  assert.equal(Bracket.create(makeData(64), { lang: 'en' }).match(T.initialState(), 1).roundName, 'Round of 64');
  const c = Bracket.computeWinner({ audA: 50, audB: 50, juryA: 1, juryB: 1 }, 'en');
  assert.ok(c.warnings.some((w) => /odd number/.test(w)));
  // Varsayılan dil değişmedi
  assert.equal(T.label(1), 'Maç 1');
});
