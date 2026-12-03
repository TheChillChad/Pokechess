// Test del motore 2v2: node test/test-team.js
const assert = require('assert');
const T = require('../public/team.js');

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('FAIL  ' + name + '\n      ' + e.message); process.exitCode = 1; }
}
const at = (g, r, c) => Object.values(g.pieces).find((p) => p.alive && p.r === r && p.c === c);
// posizione vuota con soli i quattro Re nelle case di partenza (più i pezzi che servono)
function bare(extra) {
  const g = T.newGame({ quick: true, noTypes: true });
  for (const p of Object.values(g.pieces)) if (p.role !== 're') p.alive = false;
  for (const e of extra || []) {
    const id = e.id || ('x' + Object.keys(g.pieces).length);
    g.pieces[id] = { id, color: e.color, role: e.role, type: e.type || null, hp: e.hp || 5, maxHp: e.hp || 5, atk: e.atk || 3, r: e.r, c: e.c, alive: true, hasMoved: false };
  }
  return g;
}
const P = (g, color, role) => Object.values(g.pieces).find((p) => p.alive && p.color === color && p.role === role);
const movesOf = (g, seat, r, c) => { const p = at(g, r, c); return p ? (T.legalMoves(g, seat)[p.id] || []) : []; };

t('la scacchiera ha 160 caselle valide, senza angoli', () => {
  let n = 0;
  for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) if (T.inb(r, c)) n++;
  assert.strictEqual(n, 160);
  assert.ok(!T.inb(0, 0) && !T.inb(2, 2) && !T.inb(13, 13) && !T.inb(11, 0) && T.inb(3, 3) && T.inb(3, 0) && T.inb(0, 3));
});

t('posizione iniziale come in foto: 16 pezzi a testa, tutti su caselle valide e senza sovrapposizioni', () => {
  const g = T.newGame({ quick: true });
  const seen = new Set();
  for (const s of T.TURN_ORDER) assert.strictEqual(Object.values(g.pieces).filter((p) => p.color === s).length, 16);
  for (const p of Object.values(g.pieces)) {
    assert.ok(T.inb(p.r, p.c), p.id + ' fuori scacchiera');
    const k = p.r + ',' + p.c;
    assert.ok(!seen.has(k), 'sovrapposti in ' + k); seen.add(k);
  }
  assert.strictEqual(at(g, 13, 7).role, 're'); assert.strictEqual(at(g, 13, 6).role, 'regina'); // Rosso
  assert.strictEqual(at(g, 0, 6).role, 're'); assert.strictEqual(at(g, 0, 7).role, 'regina'); // Giallo
  assert.strictEqual(at(g, 6, 0).role, 're'); assert.strictEqual(at(g, 7, 0).role, 'regina'); // Blu
  assert.strictEqual(at(g, 7, 13).role, 're'); assert.strictEqual(at(g, 6, 13).role, 'regina'); // Verde
  assert.strictEqual(at(g, 12, 5).role, 'pedone'); assert.strictEqual(at(g, 5, 12).role, 'pedone');
});

t('tipi a caso: ogni giocatore ha 15 tipi (2 per tipo, uno escluso) e il Re senza tipo', () => {
  const g = T.newGame({ quick: true });
  for (const s of T.TURN_ORDER) {
    const mine = Object.values(g.pieces).filter((p) => p.color === s);
    assert.ok(mine.filter((p) => p.role !== 're').every((p) => p.type));
    assert.strictEqual(mine.find((p) => p.role === 're').type, null);
    const cnt = {}; mine.forEach((p) => { if (p.type) cnt[p.type] = (cnt[p.type] || 0) + 1; });
    assert.ok(Object.values(cnt).every((n) => n <= 2));
  }
});

t('squadre laterali e turni alternati: Rosso, Verde, Blu, Giallo', () => {
  assert.strictEqual(T.teamOf('S'), T.teamOf('W'));
  assert.strictEqual(T.teamOf('N'), T.teamOf('E'));
  assert.notStrictEqual(T.teamOf('S'), T.teamOf('N'));
  const g = T.newGame({ quick: true });
  assert.strictEqual(g.turn, 'S');
  assert.strictEqual(T.move(g, 'S', 'S8', 11, 3), null);
  assert.strictEqual(g.turn, 'E');
  assert.ok(T.move(g, 'S', 'S9', 11, 4)); // non è il suo turno
  assert.strictEqual(T.move(g, 'E', 'E8', 3, 11), null);
  assert.strictEqual(g.turn, 'W');
  assert.strictEqual(T.move(g, 'W', 'W8', 3, 2), null);
  assert.strictEqual(g.turn, 'N');
  assert.strictEqual(T.move(g, 'N', 'N8', 2, 3), null);
  assert.strictEqual(g.turn, 'S');
});

t('pedoni: avanzano verso il centro, doppio passo solo dalla partenza, catturano in diagonale', () => {
  const g = bare([
    { color: 'S', role: 'pedone', r: 12, c: 5 }, { color: 'N', role: 'pedone', r: 1, c: 5 },
    { color: 'W', role: 'pedone', r: 5, c: 1 }, { color: 'E', role: 'pedone', r: 5, c: 12 },
    { color: 'E', role: 'cavallo', r: 10, c: 4 }, { color: 'E', role: 'cavallo', r: 10, c: 6 }, { color: 'E', role: 'cavallo', r: 11, c: 5 },
  ]);
  const key = (ms) => ms.map((m) => m.r + ',' + m.c + (m.kind === 'attack' ? 'x' : '')).sort().join(' ');
  assert.strictEqual(key(movesOf(g, 'N', 1, 5)), '2,5 3,5');
  assert.strictEqual(key(movesOf(g, 'W', 5, 1)), '5,2 5,3');
  assert.strictEqual(key(movesOf(g, 'E', 5, 12)), '5,10 5,11');
  // Rosso: avanti libero? (11,5) è occupato da un nemico: non può avanzare, ma cattura in diagonale (11,4) vuoto -> niente
  const g2 = bare([
    { color: 'S', role: 'pedone', r: 12, c: 5 },
    { color: 'N', role: 'pedone', hp: 1, r: 11, c: 4 }, { color: 'N', role: 'pedone', hp: 1, r: 11, c: 5 }, { color: 'N', role: 'pedone', hp: 1, r: 11, c: 6 },
  ]);
  assert.strictEqual(key(movesOf(g2, 'S', 12, 5)), '11,4x 11,6x');
  // dopo aver mosso non ha più il doppio passo
  const g3 = bare([{ color: 'S', role: 'pedone', r: 11, c: 5 }]);
  assert.strictEqual(key(movesOf(g3, 'S', 11, 5)), '10,5');
});

t('un pedone laterale (Blu) cattura in diagonale in avanti, non di lato', () => {
  const g = bare([
    { color: 'W', role: 'pedone', r: 6, c: 4 },
    { color: 'N', role: 'cavallo', r: 5, c: 5, hp: 20 }, { color: 'N', role: 'cavallo', r: 7, c: 5, hp: 20 }, { color: 'N', role: 'cavallo', r: 5, c: 4, hp: 20 },
  ]);
  const ms = movesOf(g, 'W', 6, 4).map((m) => m.r + ',' + m.c + (m.kind === 'attack' ? 'x' : '')).sort();
  assert.deepStrictEqual(ms, ['5,5x', '6,5', '7,5x']);
});

t('non si colpisce il compagno: pezzi dei compagni bloccano ma non si attaccano', () => {
  const g = bare([
    { color: 'S', role: 'torre', r: 8, c: 5 }, { color: 'W', role: 'pedone', r: 8, c: 8 }, { color: 'N', role: 'pedone', r: 5, c: 5 },
  ]);
  const ms = movesOf(g, 'S', 8, 5);
  assert.ok(!ms.some((m) => m.r === 8 && m.c === 8), 'compagno Blu catturabile');
  assert.ok(!ms.some((m) => m.r === 8 && m.c === 9), 'salta il compagno');
  assert.ok(ms.some((m) => m.r === 5 && m.c === 5 && m.kind === 'attack'), 'il nemico Giallo si può attaccare');
});

t('la scacchiera a croce blocca i pezzi: niente caselle degli angoli', () => {
  const g = bare([{ color: 'S', role: 'regina', r: 3, c: 3 }]);
  const ms = movesOf(g, 'S', 3, 3);
  assert.ok(ms.length > 0);
  assert.ok(ms.every((m) => T.inb(m.r, m.c)));
  assert.ok(!ms.some((m) => m.r === 2 && m.c === 2) && !ms.some((m) => m.r === 1 && m.c === 1));
  const k = bare([{ color: 'S', role: 'cavallo', r: 3, c: 3 }]);
  assert.ok(movesOf(k, 'S', 3, 3).every((m) => T.inb(m.r, m.c)));
});

t('danno: tipo forte ×2, resistente ×0,5, pezzo che sopravvive resta fermo', () => {
  const g = bare([
    { color: 'S', role: 'cavallo', type: 'acqua', hp: 7, atk: 4, r: 8, c: 5 },
    { color: 'N', role: 'cavallo', type: 'fuoco', hp: 7, atk: 4, r: 6, c: 4 },
  ]);
  const m = movesOf(g, 'S', 8, 5).find((x) => x.r === 6 && x.c === 4);
  assert.strictEqual(m.dmg, 8); assert.strictEqual(m.kill, true);
  const g2 = bare([
    { color: 'S', role: 'cavallo', type: 'fuoco', hp: 7, atk: 4, r: 8, c: 5 },
    { color: 'N', role: 'cavallo', type: 'acqua', hp: 7, atk: 4, r: 6, c: 4 },
  ]);
  assert.strictEqual(T.move(g2, 'S', P(g2, 'S', 'cavallo').id, 6, 4), null);
  const d = at(g2, 6, 4); const a = P(g2, 'S', 'cavallo');
  assert.strictEqual(d.hp, 5); assert.strictEqual(a.r, 8); assert.strictEqual(a.c, 5);
});

t('il Re uccide in un colpo e non si può colpire', () => {
  const g = bare([{ color: 'N', role: 'torre', type: 'acqua', hp: 8, r: 12, c: 6 }]);
  // il Re rosso (13,7) è adiacente alla Torre gialla (12,6): la elimina in un colpo
  const m = T.legalMoves(g, 'S')[P(g, 'S', 're').id].find((x) => x.r === 12 && x.c === 6);
  assert.ok(m && m.ko && m.kill);
  // nessun pezzo ha come mossa l'attacco al Re
  for (const s of T.TURN_ORDER) for (const ms of Object.values(T.legalMoves(g, s))) assert.ok(!ms.some((x) => at(g, x.r, x.c) && at(g, x.r, x.c).role === 're'));
});

t('scacco da una squadra nemica (anche dal lato) e mosse che lasciano il Re sotto scacco vietate', () => {
  // Torre verde sulla colonna del Re rosso: scacco
  const g = bare([{ color: 'E', role: 'torre', r: 5, c: 7 }]);
  assert.strictEqual(T.inCheck(g, 'S'), true);
  assert.strictEqual(T.inCheck(g, 'W'), false);
  // un pezzo rosso che si mette in mezzo è l'unica difesa oltre a muovere il Re
  const g2 = bare([{ color: 'E', role: 'torre', r: 5, c: 7 }, { color: 'S', role: 'torre', r: 9, c: 3 }]);
  const mv = T.legalMoves(g2, 'S');
  const rook = P(g2, 'S', 'torre');
  assert.ok(mv[rook.id].every((m) => m.c === 7), 'la torre può solo mettersi in mezzo o catturare sulla colonna del Re');
  // uno scacco dei compagni non esiste
  const g3 = bare([{ color: 'W', role: 'torre', r: 5, c: 7 }]);
  assert.strictEqual(T.inCheck(g3, 'S'), false);
});

t('eliminazione: Re senza mosse e sotto scacco -> eliminato, pezzi rimossi, turno passa oltre', () => {
  const g = bare([
    { color: 'N', role: 'torre', r: 13, c: 10 }, { color: 'N', role: 'torre', r: 12, c: 10 },
  ]);
  // Re rosso in (13,7) senza altri pezzi: scacco dalla torre (13,10), fuga (12,x) coperta dalla seconda torre, (13,6)/(13,8) sulla riga di scacco
  assert.strictEqual(T.inCheck(g, 'S'), true);
  assert.strictEqual(Object.keys(T.legalMoves(g, 'S')).length, 0);
  // il turno arriva al Rosso: portiamo il turno a Giallo (precede il Rosso) e facciamo muovere un Re giallo
  g.turn = 'N';
  const kn = P(g, 'N', 're');
  const mn = T.legalMoves(g, 'N')[kn.id][0];
  assert.strictEqual(T.move(g, 'N', kn.id, mn.r, mn.c), null);
  assert.strictEqual(g.alive.S, false);
  assert.ok(!Object.values(g.pieces).some((p) => p.color === 'S' && p.alive));
  assert.strictEqual(g.phase, 'play');
  assert.strictEqual(g.turn, 'E'); // dopo il Giallo toccava a Rosso: eliminato, quindi Verde
});

t('vince la squadra che elimina entrambi i nemici', () => {
  const g = bare([
    { color: 'N', role: 'torre', r: 13, c: 10 }, { color: 'N', role: 'torre', r: 12, c: 10 },
  ]);
  g.alive.W = false; for (const p of Object.values(g.pieces)) if (p.color === 'W') p.alive = false; // il Blu è già fuori
  g.turn = 'N';
  const kn = P(g, 'N', 're');
  const mn = T.legalMoves(g, 'N')[kn.id][0];
  T.move(g, 'N', kn.id, mn.r, mn.c);
  assert.strictEqual(g.alive.S, false);
  assert.strictEqual(g.phase, 'over');
  assert.strictEqual(g.winner, 'B');
});

t('stallo: il giocatore senza mosse e non sotto scacco salta il turno e resta in gioco', () => {
  // Re rosso solo in (13,7); nemici controllano tutte le sue caselle senza dare scacco
  const g = bare([
    { color: 'N', role: 'torre', r: 12, c: 9 }, // controlla riga 12
    { color: 'N', role: 'torre', r: 11, c: 5 }, // non serve alla riga 13
    { color: 'E', role: 'torre', r: 9, c: 6 }, // colonna 6: (13,6) e (12,6)
    { color: 'E', role: 'torre', r: 9, c: 8 }, // colonna 8: (13,8) e (12,8)
  ]);
  // Re (13,7): vie (13,6),(13,8) controllate dalle colonne, (12,x) dalla riga 12 e dalle colonne; (13,7) stessa non attaccata
  assert.strictEqual(T.inCheck(g, 'S'), false);
  assert.strictEqual(Object.keys(T.legalMoves(g, 'S')).length, 0);
  g.turn = 'N';
  const kn = P(g, 'N', 're');
  T.move(g, 'N', kn.id, T.legalMoves(g, 'N')[kn.id][0].r, T.legalMoves(g, 'N')[kn.id][0].c);
  assert.strictEqual(g.alive.S, true);
  assert.strictEqual(g.turn, 'E');
});

t('promozione: il pedone all\'11ª fila diventa Cavallo con HP pieni', () => {
  const g = bare([{ color: 'S', role: 'pedone', r: 4, c: 5, hp: 1 }]);
  const p = P(g, 'S', 'pedone');
  assert.strictEqual(T.move(g, 'S', p.id, 3, 5), null);
  assert.strictEqual(p.role, 'cavallo');
  assert.strictEqual(p.hp, 7);
  const g2 = bare([{ color: 'W', role: 'pedone', r: 5, c: 9 }]);
  const q = P(g2, 'W', 'pedone');
  g2.turn = 'W';
  assert.strictEqual(T.move(g2, 'W', q.id, 5, 10), null);
  assert.strictEqual(q.role, 'cavallo');
});

t('arrendersi: vince l\'altra squadra', () => {
  const g = T.newGame({ quick: true });
  assert.strictEqual(T.resign(g, 'W'), null);
  assert.strictEqual(g.phase, 'over'); assert.strictEqual(g.winner, 'B');
});

t('partite a caso: 40 partite con mosse casuali finiscono senza errori e ogni mossa è accettata', () => {
  for (let n = 0; n < 40; n++) {
    const g = T.newGame({ quick: true });
    let plies = 0;
    while (g.phase === 'play' && plies < 1500) {
      const seat = g.turn;
      const lm = T.legalMoves(g, seat);
      const ids = Object.keys(lm);
      assert.ok(ids.length > 0, 'turno di ' + seat + ' senza mosse legali ma partita in corso');
      const id = ids[Math.floor(Math.random() * ids.length)];
      const m = lm[id][Math.floor(Math.random() * lm[id].length)];
      assert.strictEqual(T.move(g, seat, id, m.r, m.c), null);
      // nessun Re colpito, nessun pezzo fuori scacchiera, nessuna sovrapposizione
      const seen = new Set();
      for (const p of Object.values(g.pieces)) if (p.alive) { assert.ok(T.inb(p.r, p.c)); const k = p.r + ',' + p.c; assert.ok(!seen.has(k)); seen.add(k); assert.ok(g.alive[p.color]); }
      plies++;
    }
  }
});


// ---------- draft, strumenti, promozione ----------
const S = require('../public/shared.js');
const withItems = (g, seat, list) => { g.items[seat] = list.slice(); return g; };
const useOk = (g, seat, a) => assert.strictEqual(T.useItem(g, seat, a), null);

t('draft: serpentina a 4 (Rosso, Verde, Blu, Giallo, Giallo, Blu, Verde, Rosso…), 60 scelte, max 2 per tipo', () => {
  const g = T.newGame();
  assert.strictEqual(g.phase, 'draft');
  const order = []; for (let i = 0; i < 16; i++) order.push(T.draftTurn(i));
  assert.deepStrictEqual(order.slice(0, 8), ['S', 'E', 'W', 'N', 'N', 'W', 'E', 'S']);
  assert.strictEqual(T.draftTurn(59), 'N'); // chi muove per ultimo sceglie per ultimo
  assert.ok(T.draftPick(g, 'E', 'E0', 'fuoco')); // non è il suo turno
  assert.strictEqual(T.draftPick(g, 'S', 'S0', 'fuoco'), null);
  assert.strictEqual(g.turn, 'E');
  assert.ok(T.draftPick(g, 'E', 'E4', 'fuoco')); // il Re non ha tipo
  assert.ok(T.draftPick(g, 'E', 'S1', 'fuoco')); // pezzo di un altro
  assert.ok(T.draftPick(g, 'E', 'E0', 'inesistente'));
});

t('draft completo: ogni giocatore assegna 15 tipi, max 2 per tipo, poi si passa agli strumenti', () => {
  const g = T.newGame();
  let n = 0;
  while (g.phase === 'draft') {
    const seat = g.turn;
    const untyped = Object.values(g.pieces).filter((p) => p.color === seat && p.role !== 're' && !p.type);
    const cnt = T.typeCounts(g, seat);
    const type = S.TYPES.find((x) => cnt[x] < 2);
    assert.strictEqual(T.draftPick(g, seat, untyped[0].id, type), null);
    n++;
  }
  assert.strictEqual(n, 60);
  assert.strictEqual(g.phase, 'items');
  for (const s of T.TURN_ORDER) assert.ok(Object.values(T.typeCounts(g, s)).every((x) => x <= 2));
  // limite di 2 per tipo
  const g2 = T.newGame();
  assert.strictEqual(T.draftPick(g2, 'S', 'S0', 'fuoco'), null); g2.turn = 'S';
  assert.strictEqual(T.draftPick(g2, 'S', 'S1', 'fuoco'), null); g2.turn = 'S';
  assert.ok(T.draftPick(g2, 'S', 'S2', 'fuoco'));
});

t('strumenti iniziali: 3 a testa nell\'ordine Rosso, Verde, Blu, Giallo, con i limiti del kit', () => {
  const g = T.newGame({ randomTypes: true });
  assert.strictEqual(g.phase, 'items');
  assert.strictEqual(T.itemsSeat(g), 'S');
  assert.ok(T.setItems(g, 'E', ['pozione', 'pozione', 'pozione'])); // non tocca a lui
  assert.ok(T.setItems(g, 'S', ['pozione', 'pozione'])); // ne servono 3
  assert.ok(T.setItems(g, 'S', ['scudo', 'scudo', 'pozione'])); // Scudo al massimo 1
  assert.strictEqual(T.setItems(g, 'S', ['pozione', 'pozione', 'pozione']), null);
  assert.strictEqual(T.itemsSeat(g), 'E');
  assert.strictEqual(g.phase, 'items');
  T.setItems(g, 'E', ['bomba', 'cristallo', 'scudo']); T.setItems(g, 'W', ['cambio', 'cambio', 'pozione']);
  assert.strictEqual(g.phase, 'items');
  assert.strictEqual(T.setItems(g, 'N', ['paralisi', 'bomba', 'bomba']), null);
  assert.strictEqual(g.phase, 'play'); assert.strictEqual(g.turn, 'S');
});

t('Pozione: +5 HP, solo ai propri pezzi feriti; costa il turno', () => {
  const g = withItems(bare([{ color: 'S', role: 'torre', hp: 3, r: 8, c: 5 }]), 'S', ['pozione']);
  g.pieces[P(g, 'S', 'torre').id].maxHp = 8;
  const id = P(g, 'S', 'torre').id;
  assert.ok(T.useItem(g, 'W', { item: 'pozione', id })); // non è il suo turno
  assert.strictEqual(T.useItem(g, 'S', { item: 'pozione', id }), null);
  assert.strictEqual(g.pieces[id].hp, 8);
  assert.strictEqual(g.turn, 'E');
  assert.deepStrictEqual(g.items.S, []);
});

t('Pozione e Cristallo non si usano sul pezzo del compagno', () => {
  const g = withItems(bare([{ color: 'W', role: 'torre', hp: 3, r: 8, c: 2 }]), 'S', ['pozione', 'cristallo']);
  const id = P(g, 'W', 'torre').id;
  assert.ok(T.useItem(g, 'S', { item: 'pozione', id }));
  assert.ok(T.useItem(g, 'S', { item: 'cristallo', id }));
});

t('Cristallo: il prossimo attacco fa ×1,5 e poi si consuma', () => {
  const g = withItems(bare([
    { color: 'S', role: 'cavallo', type: 'fuoco', hp: 7, atk: 4, r: 8, c: 5 },
    { color: 'N', role: 'torre', type: 'psico', hp: 20, atk: 5, r: 6, c: 4 },
  ]), 'S', ['cristallo']);
  const a = P(g, 'S', 'cavallo');
  useOk(g, 'S', { item: 'cristallo', id: a.id });
  assert.strictEqual(a.boost, true);
  g.turn = 'S';
  const m = T.legalMoves(g, 'S')[a.id].find((x) => x.r === 6 && x.c === 4);
  assert.strictEqual(m.dmg, 6); // 4 × 1,5
  assert.strictEqual(T.move(g, 'S', a.id, 6, 4), null);
  assert.strictEqual(a.boost, false);
});

t('Scudo (gratuito): blocca il prossimo attacco, il pezzo protetto non muove, una sola azione gratuita per turno', () => {
  const g = withItems(bare([
    { color: 'S', role: 'cavallo', type: 'fuoco', hp: 7, atk: 4, r: 8, c: 5 }, { color: 'S', role: 'torre', hp: 8, atk: 5, r: 9, c: 9 },
    { color: 'N', role: 'torre', type: 'erba', hp: 20, atk: 5, r: 6, c: 4 },
  ]), 'S', ['scudo', 'paralisi']);
  g.items.S = ['scudo', 'scudo', 'paralisi'];
  const k = P(g, 'S', 'cavallo');
  useOk(g, 'S', { item: 'scudo', id: P(g, 'S', 'torre').id });
  assert.strictEqual(g.turn, 'S'); // gratuita: tocca ancora a lui
  assert.ok(T.useItem(g, 'S', { item: 'paralisi', id: P(g, 'N', 'torre').id })); // seconda azione gratuita: no
  const rook = P(g, 'S', 'torre');
  assert.ok(T.move(g, 'S', rook.id, 9, 8)); // il pezzo con lo Scudo non muove
  assert.strictEqual(T.move(g, 'S', k.id, 6, 4), null);
  assert.strictEqual(g.turn, 'E');
});

t('Scudo: un attacco contro un pezzo protetto viene bloccato (e anche la Bomba)', () => {
  const g = withItems(bare([
    { color: 'S', role: 'cavallo', type: 'fuoco', hp: 7, atk: 4, r: 8, c: 5 },
    { color: 'N', role: 'torre', type: 'erba', hp: 8, atk: 5, r: 6, c: 4 },
  ]), 'S', []);
  const d = P(g, 'N', 'torre'); d.shield = true;
  g.items.S = ['bomba'];
  const a = P(g, 'S', 'cavallo');
  assert.strictEqual(T.move(g, 'S', a.id, 6, 4), null);
  assert.strictEqual(d.shield, false); assert.strictEqual(d.hp, 8); assert.strictEqual(a.r, 8);
  d.shield = true; g.turn = 'S';
  useOk(g, 'S', { item: 'bomba', id: d.id });
  assert.strictEqual(d.shield, false); assert.strictEqual(d.hp, 8);
});

t('Bomba: 3 danni a un pezzo di una squadra nemica (anche di lato), mai al compagno né al Re', () => {
  const g = withItems(bare([
    { color: 'E', role: 'torre', hp: 8, r: 8, c: 8 }, { color: 'W', role: 'torre', hp: 8, r: 9, c: 2 },
  ]), 'S', ['bomba', 'bomba', 'bomba']);
  assert.ok(T.useItem(g, 'S', { item: 'bomba', id: P(g, 'W', 'torre').id }));
  assert.ok(T.useItem(g, 'S', { item: 'bomba', id: P(g, 'N', 're').id }));
  useOk(g, 'S', { item: 'bomba', id: P(g, 'E', 'torre').id });
  assert.strictEqual(P(g, 'E', 'torre').hp, 5);
});

t('Paralisi (gratuita): il pezzo nemico non muove e non dà scacco, e riprende dopo il suo turno', () => {
  const g = withItems(bare([{ color: 'E', role: 'torre', r: 5, c: 7, hp: 8 }]), 'S', ['paralisi']);
  assert.strictEqual(T.inCheck(g, 'S'), true);
  const rook = P(g, 'E', 'torre');
  useOk(g, 'S', { item: 'paralisi', id: rook.id });
  assert.strictEqual(rook.frozen, true);
  assert.strictEqual(T.inCheck(g, 'S'), false);
  assert.strictEqual(g.turn, 'S');
  const k = P(g, 'S', 're');
  assert.strictEqual(T.move(g, 'S', k.id, 13, 6), null);
  assert.strictEqual(g.turn, 'E');
  assert.ok(Object.keys(T.legalMoves(g, 'E')).every((id) => id !== rook.id)); // non muove
  const ke = P(g, 'E', 're'); const mk = T.legalMoves(g, 'E')[ke.id][0];
  T.move(g, 'E', ke.id, mk.r, mk.c); // passa il suo turno
  assert.strictEqual(rook.frozen, false);
});

t('Metamorfosi cambia il tipo di un proprio pezzo (non del Re né del compagno)', () => {
  const g = withItems(bare([{ color: 'S', role: 'torre', type: 'fuoco', r: 8, c: 5 }, { color: 'W', role: 'torre', type: 'fuoco', r: 8, c: 2 }]), 'S', ['metamorfosi', 'metamorfosi', 'metamorfosi']);
  assert.ok(T.useItem(g, 'S', { item: 'metamorfosi', id: P(g, 'W', 'torre').id, type: 'acqua' }));
  assert.ok(T.useItem(g, 'S', { item: 'metamorfosi', id: P(g, 'S', 're').id, type: 'acqua' }));
  assert.ok(T.useItem(g, 'S', { item: 'metamorfosi', id: P(g, 'S', 'torre').id, type: 'fuoco' })); // stesso tipo
  useOk(g, 'S', { item: 'metamorfosi', id: P(g, 'S', 'torre').id, type: 'acqua' });
  assert.strictEqual(P(g, 'S', 'torre').type, 'acqua');
});

t('Cambio scambia due propri pezzi; un alfiere non cambia colore di casella', () => {
  const g = withItems(bare([
    { color: 'S', role: 'alfiere', r: 8, c: 5 }, { color: 'S', role: 'torre', r: 9, c: 6 }, { color: 'S', role: 'torre', r: 9, c: 5 },
  ]), 'S', ['cambio', 'cambio', 'cambio']);
  const b = P(g, 'S', 'alfiere'); const rooks = Object.values(g.pieces).filter((p) => p.alive && p.color === 'S' && p.role === 'torre');
  // (8,5) e (9,6) stesso colore (13 e 15, entrambi dispari) -> ok; (8,5) e (9,5) colori diversi -> no
  assert.ok(T.useItem(g, 'S', { item: 'cambio', a: b.id, b: rooks.find((r) => r.c === 5).id }));
  useOk(g, 'S', { item: 'cambio', a: b.id, b: rooks.find((r) => r.c === 6).id });
  assert.strictEqual(b.r, 9); assert.strictEqual(b.c, 6);
});

t('Revitalizzante: riporta un pezzo caduto nelle proprie prime due file con metà HP (pedone sulla seconda fila)', () => {
  const g = withItems(bare([{ color: 'W', role: 'regina', hp: 10, r: 8, c: 8 }]), 'W', []);
  const q = P(g, 'W', 'regina'); q.alive = false; g.graveyard.W.push(q.id);
  g.items.W = ['revitalizzante', 'revitalizzante'];
  g.turn = 'W';
  assert.ok(T.useItem(g, 'W', { item: 'revitalizzante', id: q.id, r: 6, c: 5 })); // non è casa del Blu
  assert.ok(T.useItem(g, 'W', { item: 'revitalizzante', id: q.id, r: 5, c: 3 })); // terza fila
  useOk(g, 'W', { item: 'revitalizzante', id: q.id, r: 5, c: 1 });
  assert.strictEqual(q.alive, true); assert.strictEqual(q.hp, 5);
  assert.deepStrictEqual(g.graveyard.W, []);
});

t('Pietra Evolutiva: il pedone che promuove sceglie il ruolo (consuma la Pietra); senza Pietra diventa Cavallo', () => {
  const g = withItems(bare([{ color: 'S', role: 'pedone', r: 4, c: 5 }]), 'S', ['pietra']);
  const p = P(g, 'S', 'pedone');
  assert.strictEqual(T.move(g, 'S', p.id, 3, 5), null);
  assert.ok(g.pending); assert.strictEqual(g.turn, 'S');
  assert.ok(T.move(g, 'S', P(g, 'S', 're').id, 13, 6)); // prima la scelta
  assert.ok(T.choosePromotion(g, 'S', 'drago'));
  assert.strictEqual(T.choosePromotion(g, 'S', 'regina'), null);
  assert.strictEqual(p.role, 'regina'); assert.strictEqual(p.hp, 10);
  assert.deepStrictEqual(g.items.S, []);
  assert.strictEqual(g.turn, 'E');
});

t('sotto scacco senza mosse ma con uno strumento che lo salva: non è matto, deve usare lo strumento', () => {
  const g = bare([{ color: 'N', role: 'torre', r: 13, c: 10, hp: 8 }, { color: 'N', role: 'torre', r: 12, c: 10, hp: 8 }]);
  g.items.S = ['paralisi'];
  g.turn = 'N';
  const kn = P(g, 'N', 're'); const mn = T.legalMoves(g, 'N')[kn.id][0];
  T.move(g, 'N', kn.id, mn.r, mn.c);
  assert.strictEqual(g.alive.S, true); // la Paralisi lo può salvare
  assert.strictEqual(g.turn, 'S');
  assert.strictEqual(T.inCheck(g, 'S'), true);
  assert.strictEqual(Object.keys(T.legalMoves(g, 'S')).length, 0);
  assert.strictEqual(T.useItem(g, 'S', { item: 'paralisi', id: P(g, 'N', 'torre').id === undefined ? '' : Object.values(g.pieces).find((p) => p.alive && p.color === 'N' && p.r === 13 && p.c === 10).id }), null);
  assert.ok(Object.keys(T.legalMoves(g, 'S')).length > 0);
  // senza strumenti è matto: eliminato
  const h = bare([{ color: 'N', role: 'torre', r: 13, c: 10, hp: 8 }, { color: 'N', role: 'torre', r: 12, c: 10, hp: 8 }]);
  h.turn = 'N';
  const k2 = P(h, 'N', 're'); const m2 = T.legalMoves(h, 'N')[k2.id][0];
  T.move(h, 'N', k2.id, m2.r, m2.c);
  assert.strictEqual(h.alive.S, false);
});

t('partite complete a caso con draft e strumenti: nessun errore e turno sempre valido', () => {
  for (let n = 0; n < 10; n++) {
    const g = T.newGame({ randomTypes: n % 2 === 0 });
    let plies = 0;
    while (g.phase !== 'play' && plies++ < 200) {
      if (g.phase === 'draft') {
        const seat = g.turn;
        const untyped = Object.values(g.pieces).filter((p) => p.color === seat && p.role !== 're' && !p.type);
        const cnt = T.typeCounts(g, seat);
        const types = S.TYPES.filter((x) => cnt[x] < 2);
        assert.strictEqual(T.draftPick(g, seat, untyped[0].id, types[Math.floor(Math.random() * types.length)]), null);
      } else {
        const seat = T.itemsSeat(g);
        const pool = S.ITEM_IDS.slice().sort(() => Math.random() - 0.5);
        const kit = [];
        for (const id of pool) { if (kit.length < 3 && kit.filter((x) => x === id).length < S.itemMax(id)) kit.push(id); }
        assert.strictEqual(T.setItems(g, seat, kit), null);
      }
    }
    assert.strictEqual(g.phase, 'play');
    plies = 0;
    while (g.phase === 'play' && plies < 1200) {
      const seat = g.turn;
      if (g.pending) { assert.strictEqual(T.choosePromotion(g, seat, 'regina'), null); plies++; continue; }
      const lm = T.legalMoves(g, seat);
      // a volte prova a usare uno strumento a caso
      if (g.items[seat].length && Math.random() < 0.15) {
        const item = g.items[seat][0];
        const mine = Object.values(g.pieces).filter((p) => p.alive && p.color === seat);
        const foes = Object.values(g.pieces).filter((p) => p.alive && T.teamOf(p.color) !== T.teamOf(seat));
        const pick = (a) => a[Math.floor(Math.random() * a.length)];
        const a = { item, id: pick(item === 'bomba' || item === 'paralisi' ? foes : mine).id, type: pick(S.TYPES), a: pick(mine).id, b: pick(mine).id };
        if (item === 'revitalizzante') { const gy = g.graveyard[seat]; if (!gy.length) { /* niente */ } else { a.id = gy[0]; a.r = 12; a.c = 5; } }
        T.useItem(g, seat, a); // può fallire: va bene
        if (g.phase !== 'play') break;
        if (g.turn !== seat) { plies++; continue; }
      }
      const lm2 = T.legalMoves(g, seat);
      const ids = Object.keys(lm2);
      if (!ids.length) {
        // sotto scacco con uno strumento che lo salva: li prova tutti, come fa il motore per decidere se è matto
        let done = false;
        const live = Object.values(g.pieces).filter((p) => p.alive);
        for (const item of g.items[seat].slice()) {
          if (done) break;
          if (item === 'cambio') { for (const x of live) for (const y of live) if (!done && x.id < y.id && T.useItem(g, seat, { item, a: x.id, b: y.id }) === null) done = true; }
          else if (item === 'revitalizzante') { for (const id of g.graveyard[seat].slice()) for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) if (!done && T.inb(r, c) && T.useItem(g, seat, { item, id, r, c }) === null) done = true; }
          else for (const t2 of live) if (!done && T.useItem(g, seat, { item, id: t2.id, type: 'fuoco' }) === null) done = true;
        }
        assert.ok(done || g.turn !== seat || g.phase !== 'play', 'turno bloccato senza mosse né strumenti');
        plies++; if (!done) break; else continue;
      }
      const id = ids[Math.floor(Math.random() * ids.length)];
      const m = lm2[id][Math.floor(Math.random() * lm2[id].length)];
      assert.strictEqual(T.move(g, seat, id, m.r, m.c), null);
      void lm;
      plies++;
    }
  }
});

console.log(`\n${passed} test passati`);
