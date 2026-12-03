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
  const g = T.newGame({ randomTypes: false });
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
  const g = T.newGame();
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
  const g = T.newGame();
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
  const g = T.newGame();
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
  const g = T.newGame();
  assert.strictEqual(T.resign(g, 'W'), null);
  assert.strictEqual(g.phase, 'over'); assert.strictEqual(g.winner, 'B');
});

t('partite a caso: 40 partite con mosse casuali finiscono senza errori e ogni mossa è accettata', () => {
  for (let n = 0; n < 40; n++) {
    const g = T.newGame();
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

console.log(`\n${passed} test passati`);
