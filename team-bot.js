// Computer per il 2 contro 2: sceglie tipi, strumenti e mosse con una valutazione a 1 mossa + minaccia.
const T = require('./public/team.js');
const Sh = require('./public/shared.js');

const VAL = { pedone: 1, cavallo: 3, alfiere: 3, torre: 5, regina: 9, re: 0 };
const live = (g, f) => Object.values(g.pieces).filter((p) => p.alive && (!f || f(p)));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const worth = (p) => (VAL[p.role] || 0) * (p.maxHp ? 0.4 + 0.6 * (p.hp / p.maxHp) : 1);
const KIT = ['pozione', 'pozione', 'bomba'];

// punteggio della posizione per un posto: pezzi miei e del compagno meno pezzi nemici
function material(g, seat) {
  const team = T.teamOf(seat);
  let s = 0;
  for (const p of live(g)) s += (T.teamOf(p.color) === team ? 1 : -1) * worth(p);
  for (const o of T.TURN_ORDER) if (!g.alive[o]) s += (T.teamOf(o) === team ? -1 : 1) * 60;
  return s;
}
// quanto può far male subito il nemico dopo la mia mossa (miglior colpo)
function threat(g, seat) {
  const team = T.teamOf(seat);
  let best = 0;
  for (const e of T.TURN_ORDER) {
    if (T.teamOf(e) === team || !g.alive[e]) continue;
    const lm = T.legalMoves(g, e);
    for (const id of Object.keys(lm)) for (const m of lm[id]) {
      if (m.kind !== 'attack') continue;
      const t = live(g, (p) => p.r === m.r && p.c === m.c)[0];
      if (!t || T.teamOf(t.color) !== team) continue;
      const v = t.role === 're' ? 40 : m.kill ? worth(t) : (VAL[t.role] || 1) * (m.dmg / (t.maxHp || 1));
      if (v > best) best = v;
    }
  }
  return best;
}

function needsAction(g, seat) {
  if (!g) return false;
  if (g.phase === 'draft') return g.turn === seat;
  if (g.phase === 'items') return T.itemsSeat(g) === seat;
  return g.phase === 'play' && g.turn === seat && g.alive[seat];
}

function act(g, seat) {
  if (g.phase === 'draft') {
    const mine = live(g, (p) => p.color === seat && p.role !== 're' && !p.type);
    mine.sort((a, b) => VAL[b.role] - VAL[a.role]);
    const cnt = T.typeCounts(g, seat);
    const types = Sh.TYPES.filter((t) => cnt[t] < Sh.MAX_PER_TYPE);
    return T.draftPick(g, seat, mine[0].id, pick(types));
  }
  if (g.phase === 'items') return T.setItems(g, seat, KIT.slice());
  if (g.pending) return T.choosePromotion(g, seat, 'regina');
  const lm = T.legalMoves(g, seat);
  const ids = Object.keys(lm);
  const kit = g.items[seat] || [];
  const mine = live(g, (p) => p.color === seat);
  const foes = live(g, (p) => T.teamOf(p.color) !== T.teamOf(seat) && p.role !== 're');
  // sotto scacco senza mosse: prova gli strumenti
  if (!ids.length) {
    for (const item of kit) {
      const cands = item === 'bomba' ? foes : mine;
      for (const t of cands) if (T.useItem(g, seat, { item, id: t.id }) === null) return null;
    }
    return 'Nessuna azione';
  }
  // strumenti utili: Bomba che elimina, Pozione su un pezzo di valore ferito
  if (kit.includes('bomba')) {
    const t = foes.filter((p) => p.hp <= 3).sort((a, b) => worth(b) - worth(a))[0];
    if (t && worth(t) >= 3 && T.useItem(g, seat, { item: 'bomba', id: t.id }) === null) return null;
  }
  if (kit.includes('pozione')) {
    const t = mine.filter((p) => p.maxHp && p.hp <= p.maxHp * 0.4 && VAL[p.role] >= 3).sort((a, b) => worth(b) - worth(a))[0];
    if (t && T.useItem(g, seat, { item: 'pozione', id: t.id }) === null) return null;
  }
  // scelta della mossa
  const base = material(g, seat);
  let best = null, bs = -1e9;
  for (const id of ids) {
    for (const m of lm[id]) {
      const c = structuredClone(g);
      if (T.move(c, seat, id, m.r, m.c)) continue;
      let sc = material(c, seat) - base;
      const mover = c.pieces[id];
      if (c.phase === 'play' && mover && mover.alive) sc -= 0.9 * threat(c, seat);
      else if (c.phase === 'play') sc -= 0; // il pezzo è caduto: già nel materiale
      if (c.pending) sc += 4; // promozione
      sc += Math.random() * 0.6;
      if (sc > bs) { bs = sc; best = { id, m }; }
    }
  }
  if (!best) { const id = pick(ids); best = { id, m: pick(lm[id]) }; }
  return T.move(g, seat, best.id, best.m.r, best.m.c);
}

module.exports = { act, needsAction };
