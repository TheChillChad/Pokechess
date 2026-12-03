// EleMate 2v2: motore di gioco a 4 giocatori su scacchiera a croce 14×14 (nessuna dipendenza da rete o grafica).
// Funziona sia in Node (test) sia nel browser (modalità locale sullo stesso dispositivo).
// Coordinate: r = riga 0..13 (0 in alto), c = colonna 0..13 (0 a sinistra). Gli angoli 3×3 non esistono.
// Posti (come in foto): S = Rosso in basso, W = Blu a sinistra, N = Giallo in alto, E = Verde a destra.
// Squadre laterali: A = Rosso + Blu, B = Giallo + Verde. Ordine dei turni alternato: Rosso, Verde, Blu, Giallo.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./shared.js'));
  else root.Team = factory(root.Shared);
})(typeof self !== 'undefined' ? self : this, function (S) {
  const N = 14;
  const SEATS = {
    S: { team: 'A', name: 'Rosso', f: [-1, 0] },
    W: { team: 'A', name: 'Blu', f: [0, 1] },
    N: { team: 'B', name: 'Giallo', f: [1, 0] },
    E: { team: 'B', name: 'Verde', f: [0, -1] },
  };
  const TURN_ORDER = ['S', 'E', 'W', 'N'];
  const TEAM_NAME = { A: 'Rosso e Blu', B: 'Giallo e Verde' };
  // fila di fondo: dal punto di vista di ogni giocatore (come in foto, il Re del Rosso e del Verde è a destra della Regina, per gli altri a sinistra)
  const BACK = {
    S: ['torre', 'cavallo', 'alfiere', 'regina', 're', 'alfiere', 'cavallo', 'torre'],
    N: ['torre', 'cavallo', 'alfiere', 're', 'regina', 'alfiere', 'cavallo', 'torre'],
    W: ['torre', 'cavallo', 'alfiere', 're', 'regina', 'alfiere', 'cavallo', 'torre'],
    E: ['torre', 'cavallo', 'alfiere', 'regina', 're', 'alfiere', 'cavallo', 'torre'],
  };
  // casella di partenza dell'indice k (0..7) lungo la fila di fondo (back = true) o la fila dei pedoni
  const HOME = {
    S: (k, back) => [back ? 13 : 12, 3 + k],
    N: (k, back) => [back ? 0 : 1, 3 + k],
    W: (k, back) => [3 + k, back ? 0 : 1],
    E: (k, back) => [3 + k, back ? 13 : 12],
  };

  const teamOf = (seat) => SEATS[seat].team;
  const inb = (r, c) => Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < N && c >= 0 && c < N && !((r < 3 || r > 10) && (c < 3 || c > 10));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function mkPiece(id, color, role, r, c) {
    const st = S.ROLES[role];
    return { id, color, role, type: null, hp: st.hp, maxHp: st.hp, atk: st.atk, r, c, alive: true, hasMoved: false };
  }

  // opts.randomTypes (default true): stessa «mano» di tipi per i quattro giocatori (2 per tipo, uno escluso a caso), assegnata a caso ai pezzi
  function newGame(opts) {
    opts = opts || {};
    const pieces = {};
    for (const seat of TURN_ORDER) {
      let k = 0;
      BACK[seat].forEach((role, i) => { const [r, c] = HOME[seat](i, true); pieces[seat + k] = mkPiece(seat + k, seat, role, r, c); k++; });
      for (let i = 0; i < 8; i++) { const [r, c] = HOME[seat](i, false); pieces[seat + k] = mkPiece(seat + k, seat, 'pedone', r, c); k++; }
    }
    const g = {
      phase: 'play', // play -> over
      turn: 'S',
      pieces,
      alive: { S: true, E: true, W: true, N: true }, // un giocatore matto è eliminato
      winner: null, // 'A' | 'B'; null con phase 'over' = patta
      reason: null,
      log: [],
      lastMove: null,
      event: null,
      seq: 0,
      ply: 0,
      promo: null, // ultima promozione, per l'interfaccia
    };
    if (opts.randomTypes !== false) {
      const hand = S.TYPES.flatMap((t) => [t, t]);
      hand.splice(Math.floor(Math.random() * hand.length), 1);
      for (const seat of TURN_ORDER) {
        const types = hand.slice();
        for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
        let i = 0;
        for (const p of Object.values(pieces)) if (p.color === seat && p.role !== 're') p.type = types[i++];
      }
    }
    log(g, 'Si parte! Muove il Rosso.');
    return g;
  }

  // ---------- utilità ----------
  function log(g, msg) { g.log.push(msg); if (g.log.length > 80) g.log.shift(); }
  function event(g, r, c, text, kind) { g.event = { seq: ++g.seq, r, c, text, kind }; }
  const pname = (p) => cap(p.role) + (p.type ? ' ' + cap(p.type) : '') + ' (' + SEATS[p.color].name + ')';
  function grid(g) {
    const gr = [];
    for (let r = 0; r < N; r++) gr.push(new Array(N).fill(null));
    for (const p of Object.values(g.pieces)) if (p.alive) gr[p.r][p.c] = p;
    return gr;
  }
  const kingOf = (g, seat) => Object.values(g.pieces).find((p) => p.alive && p.color === seat && p.role === 're') || null;

  // ---------- movimento ----------
  const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  // direzione perpendicolare al «avanti» di un giocatore (per le catture in diagonale dei pedoni)
  const perp = (f) => [Math.abs(f[1]), Math.abs(f[0])];
  // il pedone parte dalla seconda fila del suo giocatore (indice 1 dal bordo) e promuove all'11ª fila (a 3 caselle dal bordo opposto)
  const isStart = (p) => { const [r, c] = HOME[p.color](0, false); return SEATS[p.color].f[0] !== 0 ? p.r === r : p.c === c; };
  const promoReached = (p) => ({ S: p.r <= 3, N: p.r >= 10, W: p.c >= 10, E: p.c <= 3 }[p.color]);

  function movesFor(p, gr) {
    const out = [];
    const team = teamOf(p.color);
    const tryPush = (r, c) => {
      if (!inb(r, c)) return false;
      const t = gr[r][c];
      if (!t) { out.push({ r, c, kind: 'move' }); return true; }
      if (teamOf(t.color) !== team) out.push({ r, c, kind: 'attack' });
      return false;
    };
    const slide = (dirs) => {
      for (const [dr, dc] of dirs) {
        let r = p.r + dr, c = p.c + dc;
        while (tryPush(r, c)) { r += dr; c += dc; }
      }
    };
    switch (p.role) {
      case 'pedone': {
        const f = SEATS[p.color].f, pp = perp(f);
        const r1 = p.r + f[0], c1 = p.c + f[1];
        if (inb(r1, c1) && !gr[r1][c1]) {
          out.push({ r: r1, c: c1, kind: 'move' });
          const r2 = r1 + f[0], c2 = c1 + f[1];
          if (isStart(p) && inb(r2, c2) && !gr[r2][c2]) out.push({ r: r2, c: c2, kind: 'move' });
        }
        for (const s of [-1, 1]) {
          const r = r1 + s * pp[0], c = c1 + s * pp[1];
          if (inb(r, c) && gr[r][c] && teamOf(gr[r][c].color) !== team) out.push({ r, c, kind: 'attack' });
        }
        break;
      }
      case 'cavallo': for (const [dr, dc] of KNIGHT) tryPush(p.r + dr, p.c + dc); break;
      case 're': for (const [dr, dc] of KING) tryPush(p.r + dr, p.c + dc); break;
      case 'alfiere': slide(DIAG); break;
      case 'torre': slide(ORTH); break;
      case 'regina': slide(DIAG.concat(ORTH)); break;
    }
    return out;
  }

  // ---------- scacco ----------
  // La casella (r,c) è minacciata dalla squadra `byTeam` se un suo pezzo potrebbe attaccarla.
  function threatened(gr, r, c, byTeam) {
    const foe = (t, role) => t && teamOf(t.color) === byTeam && t.role === role;
    for (const [dr, dc] of KNIGHT) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && foe(gr[rr][cc], 'cavallo')) return true; }
    for (const [dr, dc] of KING) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && foe(gr[rr][cc], 're')) return true; }
    for (const seat of TURN_ORDER) {
      if (teamOf(seat) !== byTeam) continue;
      const f = SEATS[seat].f, pp = perp(f);
      for (const s of [-1, 1]) {
        const rr = r - f[0] - s * pp[0], cc = c - f[1] - s * pp[1];
        if (inb(rr, cc) && gr[rr][cc] && gr[rr][cc].color === seat && gr[rr][cc].role === 'pedone') return true;
      }
    }
    for (const [dirs, roles] of [[DIAG, ['alfiere', 'regina']], [ORTH, ['torre', 'regina']]]) {
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (inb(rr, cc)) {
          const t = gr[rr][cc];
          if (t) { if (teamOf(t.color) === byTeam && roles.includes(t.role)) return true; break; }
          rr += dr; cc += dc;
        }
      }
    }
    return false;
  }
  const otherTeam = (team) => (team === 'A' ? 'B' : 'A');
  function inCheck(g, seat) {
    const king = kingOf(g, seat);
    return !!king && threatened(grid(g), king.r, king.c, otherTeam(teamOf(seat)));
  }
  const checks = (g) => { const o = {}; for (const s of TURN_ORDER) o[s] = g.alive[s] && inCheck(g, s); return o; };

  // ---------- danno ----------
  function calcDamage(att, def) {
    if (att.role === 're') return { dmg: def.hp, eff: 1, ko: true }; // il Re elimina in un colpo qualsiasi pezzo
    const eff = S.mult(att.type, def.type);
    return { dmg: Math.max(1, Math.round(att.atk * eff)), eff, ko: false };
  }
  function preview(att, def) {
    const { dmg, eff, ko } = calcDamage(att, def);
    return { dmg, eff, kill: dmg >= def.hp, ko };
  }

  // Mosse legali di un giocatore: quelle che non lasciano il suo Re sotto scacco (simulando anche i danni).
  function legalMoves(g, seat) {
    const gr = grid(g);
    const res = {};
    if (!g.alive[seat]) return res;
    const foeTeam = otherTeam(teamOf(seat));
    const king = kingOf(g, seat);
    for (const p of Object.values(g.pieces)) {
      if (!p.alive || p.color !== seat) continue;
      const mv = [];
      for (const m of movesFor(p, gr)) {
        const target = m.kind === 'attack' ? gr[m.r][m.c] : null;
        if (target && target.role === 're') continue; // il Re non si colpisce: si dà scacco e si cerca il matto
        const lands = !target || calcDamage(p, target).dmg >= target.hp; // se il bersaglio sopravvive nulla si muove
        let bad = false;
        if (king) {
          if (!lands) bad = threatened(gr, king.r, king.c, foeTeam);
          else {
            const fr = p.r, fc = p.c;
            gr[fr][fc] = null; gr[m.r][m.c] = p; p.r = m.r; p.c = m.c;
            if (target) target.alive = false;
            const kk = p === king ? p : king;
            bad = threatened(gr, kk.r, kk.c, foeTeam);
            p.r = fr; p.c = fc; gr[fr][fc] = p; gr[m.r][m.c] = target;
            if (target) target.alive = true;
          }
        }
        if (bad) continue;
        if (target) Object.assign(m, preview(p, target));
        mv.push(m);
      }
      if (mv.length) res[p.id] = mv;
    }
    return res;
  }
  const hasMoves = (g, seat) => Object.keys(legalMoves(g, seat)).length > 0;

  // ---------- giocare ----------
  function applyMove(g, p, r, c) {
    const t = grid(g)[r][c];
    const from = [p.r, p.c];
    let moved = false;
    if (!t) { p.r = r; p.c = c; moved = true; log(g, `${pname(p)} si sposta.`); }
    else {
      const head = `${pname(p)} attacca ${pname(t)}`;
      const { dmg, eff, ko } = calcDamage(p, t);
      t.hp = Math.max(0, t.hp - dmg);
      const txt = ko ? ' il Re non perdona!' : eff > 1 ? ' super efficace!' : eff < 1 ? ' poco efficace…' : '';
      if (t.hp === 0) {
        t.alive = false; p.r = r; p.c = c; moved = true;
        log(g, `${head}:${txt} −${dmg} HP, sconfitto!`);
        event(g, r, c, ko ? 'KO' : `−${dmg}`, 'kill');
      } else {
        log(g, `${head}:${txt} −${dmg} HP (restano ${t.hp}).`);
        event(g, r, c, `−${dmg}`, eff > 1 ? 'super' : eff < 1 ? 'weak' : 'hit');
      }
    }
    if (moved) p.hasMoved = true;
    g.lastMove = { from, to: [r, c] };
    return moved;
  }

  function eliminate(g, seat) {
    g.alive[seat] = false;
    for (const p of Object.values(g.pieces)) if (p.color === seat) p.alive = false;
    log(g, `Scacco matto! ${SEATS[seat].name} è eliminato: i suoi pezzi spariscono.`);
  }

  // Passa il turno al prossimo giocatore: chi è matto viene eliminato, chi è in stallo salta il turno.
  function advance(g) {
    const alive = () => TURN_ORDER.filter((s) => g.alive[s]);
    let cur = g.turn;
    for (let guard = 0; guard < 12; guard++) {
      const order = TURN_ORDER;
      let i = order.indexOf(cur);
      let next = null;
      for (let k = 1; k <= 4; k++) { const s = order[(i + k) % 4]; if (g.alive[s]) { next = s; break; } }
      if (!next) break;
      cur = next;
      g.turn = cur;
      if (hasMoves(g, cur)) return;
      if (inCheck(g, cur)) {
        eliminate(g, cur);
        const left = new Set(alive().map(teamOf));
        if (left.size === 1) { g.phase = 'over'; g.winner = [...left][0]; g.reason = `Scacco matto: vince la squadra ${TEAM_NAME[g.winner]}`; return; }
        if (left.size === 0) { g.phase = 'over'; g.winner = null; g.reason = 'Patta'; return; }
      } else {
        log(g, `${SEATS[cur].name} è in stallo: salta il turno.`);
        // se nessuno può muovere è patta
        if (alive().every((s) => !hasMoves(g, s))) { g.phase = 'over'; g.winner = null; g.reason = 'Patta: nessuno può muovere'; return; }
      }
    }
  }

  function move(g, seat, id, r, c) {
    if (g.phase !== 'play') return 'La partita è finita';
    if (g.turn !== seat) return 'Non è il tuo turno';
    const p = g.pieces[id];
    if (!p || !p.alive || p.color !== seat) return 'Pezzo non valido';
    const m = (legalMoves(g, seat)[id] || []).find((x) => x.r === r && x.c === c);
    if (!m) return 'Mossa non valida';
    const moved = applyMove(g, p, r, c);
    g.promo = null;
    if (moved && p.role === 'pedone' && promoReached(p)) {
      const st = S.ROLES.cavallo; p.role = 'cavallo'; p.atk = st.atk; p.maxHp = st.hp; p.hp = st.hp; // come nel gioco normale: HP pieni
      g.promo = { id: p.id, r: p.r, c: p.c };
      log(g, `${SEATS[seat].name}: il pedone diventa Cavallo!`);
      event(g, p.r, p.c, 'Cavallo!', 'buff');
    }
    g.ply++;
    advance(g);
    if (g.phase === 'play') log(g, `Muove ${SEATS[g.turn].name}.`);
    return null;
  }

  function resign(g, seat) {
    if (g.phase !== 'play' || !g.alive[seat]) return 'Non puoi arrenderti ora';
    const team = teamOf(seat);
    g.phase = 'over'; g.winner = otherTeam(team); g.reason = `${SEATS[seat].name} si arrende: vince la squadra ${TEAM_NAME[g.winner]}`;
    log(g, g.reason);
    return null;
  }

  return { N, SEATS, TURN_ORDER, TEAM_NAME, teamOf, otherTeam, inb, newGame, grid, movesFor, legalMoves, inCheck, checks, calcDamage, move, resign, isStart, promoReached };
});
