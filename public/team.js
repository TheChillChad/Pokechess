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

  // Modalità di inizio: draft dei tipi a serpentina (predefinito), oppure opts.randomTypes (tipi a caso, poi si scelgono gli strumenti).
  // opts.quick = si parte subito, con tipi a caso e senza strumenti (usato dai test); opts.noTypes = anche senza tipi.
  const PICKS = 60; // 15 pezzi a testa (il Re non ha tipo)
  const ORDER8 = ['S', 'E', 'W', 'N', 'N', 'W', 'E', 'S']; // serpentina sull'ordine dei turni: chi muove per primo sceglie per primo, chi muove per ultimo sceglie per ultimo
  const draftTurn = (i) => ORDER8[i % 8];
  function randomTypes(pieces) {
    const hand = S.TYPES.flatMap((t) => [t, t]);
    hand.splice(Math.floor(Math.random() * hand.length), 1);
    for (const seat of TURN_ORDER) {
      const types = hand.slice();
      for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
      let i = 0;
      for (const p of Object.values(pieces)) if (p.color === seat && p.role !== 're') p.type = types[i++];
    }
  }
  function newGame(opts) {
    opts = opts || {};
    const pieces = {};
    for (const seat of TURN_ORDER) {
      let k = 0;
      BACK[seat].forEach((role, i) => { const [r, c] = HOME[seat](i, true); pieces[seat + k] = mkPiece(seat + k, seat, role, r, c); k++; });
      for (let i = 0; i < 8; i++) { const [r, c] = HOME[seat](i, false); pieces[seat + k] = mkPiece(seat + k, seat, 'pedone', r, c); k++; }
    }
    const g = {
      phase: 'draft', // draft -> items -> play -> over
      turn: 'S',
      pieces,
      alive: { S: true, E: true, W: true, N: true }, // un giocatore matto è eliminato
      picks: 0, // scelte di tipo fatte (60 in tutto)
      items: { S: [], E: [], W: [], N: [] },
      itemsReady: { S: false, E: false, W: false, N: false },
      graveyard: { S: [], E: [], W: [], N: [] },
      pending: null, // { id }: promozione in attesa di scelta (Pietra Evolutiva)
      shieldLock: null, // id del pezzo che ha appena ricevuto lo Scudo: in questo turno non può muovere
      freeUsed: false, // un'azione gratuita (Scudo, Paralisi) è già stata usata in questo turno
      winner: null, // 'A' | 'B'; null con phase 'over' = patta
      reason: null,
      log: [],
      lastMove: null,
      event: null,
      seq: 0,
      ply: 0,
    };
    if (opts.quick) {
      if (!opts.noTypes) randomTypes(pieces);
      g.phase = 'play'; g.picks = PICKS; g.itemsReady = { S: true, E: true, W: true, N: true };
      log(g, 'Si parte! Muove il Rosso.');
    } else if (opts.randomTypes) {
      randomTypes(pieces); g.picks = PICKS; g.phase = 'items';
      log(g, 'Tipi assegnati a caso. Ora ognuno sceglie 3 strumenti, a partire dal Rosso.');
    } else log(g, 'Draft dei tipi: sceglie per primo il Rosso (serpentina). Ogni giocatore può usare ogni tipo al massimo 2 volte.');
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
  // La casella (r,c) è minacciata dalla squadra `byTeam` se un suo pezzo (non paralizzato) potrebbe attaccarla.
  function threatened(gr, r, c, byTeam) {
    const foe = (t, role) => t && teamOf(t.color) === byTeam && !t.frozen && t.role === role;
    for (const [dr, dc] of KNIGHT) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && foe(gr[rr][cc], 'cavallo')) return true; }
    for (const [dr, dc] of KING) { const rr = r + dr, cc = c + dc; if (inb(rr, cc) && foe(gr[rr][cc], 're')) return true; }
    for (const seat of TURN_ORDER) {
      if (teamOf(seat) !== byTeam) continue;
      const f = SEATS[seat].f, pp = perp(f);
      for (const s of [-1, 1]) {
        const rr = r - f[0] - s * pp[0], cc = c - f[1] - s * pp[1];
        if (inb(rr, cc) && gr[rr][cc] && gr[rr][cc].color === seat && !gr[rr][cc].frozen && gr[rr][cc].role === 'pedone') return true;
      }
    }
    for (const [dirs, roles] of [[DIAG, ['alfiere', 'regina']], [ORTH, ['torre', 'regina']]]) {
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (inb(rr, cc)) {
          const t = gr[rr][cc];
          if (t) { if (teamOf(t.color) === byTeam && !t.frozen && roles.includes(t.role)) return true; break; }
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
    if (att.role === 're') return { dmg: def.hp, eff: 1, ko: true }; // il Re elimina in un colpo qualsiasi pezzo (lo Scudo lo ferma comunque)
    const eff = S.mult(att.type, def.type);
    let base = att.atk * eff;
    if (att.boost) base *= 1.5;
    return { dmg: Math.max(1, Math.round(base)), eff, ko: false };
  }
  function preview(att, def) {
    if (def.shield) return { shield: true, dmg: 0 };
    const { dmg, eff, ko } = calcDamage(att, def);
    return { dmg, eff, kill: dmg >= def.hp, ko };
  }
  // copia leggera per simulare un'azione senza toccare la partita vera
  function simClone(g) {
    const pieces = {};
    for (const [k, p] of Object.entries(g.pieces)) pieces[k] = { ...p };
    const gy = {}; for (const s of TURN_ORDER) gy[s] = g.graveyard[s].slice();
    return { ...g, pieces, graveyard: gy, alive: { ...g.alive }, log: [], lastMove: null, event: null };
  }

  // Mosse legali di un giocatore: quelle che non lasciano il suo Re sotto scacco (simulando anche i danni).
  function legalMoves(g, seat) {
    const gr = grid(g);
    const res = {};
    if (!g.alive[seat] || g.phase !== 'play' || g.pending) return res;
    const foeTeam = otherTeam(teamOf(seat));
    const king = kingOf(g, seat);
    for (const p of Object.values(g.pieces)) {
      if (!p.alive || p.color !== seat) continue;
      if (p.frozen || g.shieldLock === p.id) continue; // paralizzato, o appena protetto dallo Scudo
      const mv = [];
      for (const m of movesFor(p, gr)) {
        const target = m.kind === 'attack' ? gr[m.r][m.c] : null;
        if (target && target.role === 're') continue; // il Re non si colpisce: si dà scacco e si cerca il matto
        const lands = !target || (!target.shield && calcDamage(p, target).dmg >= target.hp); // se il bersaglio sopravvive (o ha lo Scudo) nulla si muove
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

  // ---------- draft e strumenti iniziali ----------
  const typeCounts = (g, seat) => { const o = {}; for (const t of S.TYPES) o[t] = 0; for (const p of Object.values(g.pieces)) if (p.color === seat && p.type) o[p.type]++; return o; };

  function draftPick(g, seat, pieceId, type) {
    if (g.phase !== 'draft') return 'Non è il momento di scegliere i tipi';
    if (g.turn !== seat) return 'Non è il tuo turno di scelta';
    const p = g.pieces[pieceId];
    if (!p || !p.alive || p.color !== seat || p.role === 're') return 'Scegli uno dei tuoi pezzi (il Re non ha tipo)';
    if (p.type) return 'Questo pezzo ha già un tipo';
    if (!S.TYPES.includes(type)) return 'Tipo non valido';
    if (typeCounts(g, seat)[type] >= S.MAX_PER_TYPE) return `Puoi usare ogni tipo al massimo ${S.MAX_PER_TYPE} volte`;
    p.type = type;
    g.picks++;
    log(g, `${SEATS[seat].name} assegna ${cap(type)} a ${cap(p.role)}.`);
    if (g.picks >= PICKS) { g.phase = 'items'; g.turn = 'S'; log(g, 'Draft finito. Ora ognuno sceglie 3 strumenti, a partire dal Rosso.'); }
    else g.turn = draftTurn(g.picks);
    return null;
  }

  // chi deve ancora scegliere gli strumenti (nell'ordine dei turni)
  const itemsSeat = (g) => TURN_ORDER.find((s) => !g.itemsReady[s]) || null;
  function setItems(g, seat, list) {
    if (g.phase !== 'items') return 'Non è il momento di scegliere gli strumenti';
    if (itemsSeat(g) !== seat) return 'Non è il tuo turno di scegliere';
    if (!Array.isArray(list) || list.length !== S.KIT_SIZE || !list.every((i) => S.ITEM_IDS.includes(i))) return `Scegli esattamente ${S.KIT_SIZE} strumenti`;
    for (const id of S.ITEM_IDS) if (list.filter((i) => i === id).length > S.itemMax(id)) return `${S.ITEMS[id].label}: al massimo ${S.itemMax(id)} nel kit`;
    g.items[seat] = list.slice();
    g.itemsReady[seat] = true;
    log(g, `${SEATS[seat].name} ha scelto gli strumenti.`);
    const nxt = itemsSeat(g);
    if (nxt) g.turn = nxt;
    else { g.phase = 'play'; g.turn = 'S'; log(g, 'Si parte! Muove il Rosso.'); advance(g, true); if (g.phase === 'play') log(g, `Muove ${SEATS[g.turn].name}.`); }
    return null;
  }

  // ---------- giocare ----------
  function applyMove(g, p, r, c) {
    const t = grid(g)[r][c];
    const from = [p.r, p.c];
    let moved = false;
    if (!t) { p.r = r; p.c = c; moved = true; log(g, `${pname(p)} si sposta.`); }
    else {
      const head = `${pname(p)} attacca ${pname(t)}`;
      if (t.shield) {
        t.shield = false; p.boost = false;
        log(g, `${head}: lo Scudo blocca il colpo!`);
        event(g, r, c, 'Bloccato', 'block');
      } else {
        const { dmg, eff, ko } = calcDamage(p, t);
        p.boost = false;
        t.hp = Math.max(0, t.hp - dmg);
        const txt = ko ? ' il Re non perdona!' : eff > 1 ? ' super efficace!' : eff < 1 ? ' poco efficace…' : '';
        if (t.hp === 0) {
          t.alive = false; g.graveyard[t.color].push(t.id); p.r = r; p.c = c; moved = true;
          log(g, `${head}:${txt} −${dmg} HP, sconfitto!`);
          event(g, r, c, ko ? 'KO' : `−${dmg}`, 'kill');
        } else {
          log(g, `${head}:${txt} −${dmg} HP (restano ${t.hp}).`);
          event(g, r, c, `−${dmg}`, eff > 1 ? 'super' : eff < 1 ? 'weak' : 'hit');
        }
      }
    }
    if (moved) p.hasMoved = true;
    g.lastMove = { from, to: [r, c] };
    return moved;
  }

  function eliminate(g, seat) {
    g.alive[seat] = false;
    for (const p of Object.values(g.pieces)) if (p.color === seat) p.alive = false;
    g.graveyard[seat] = [];
    log(g, `Scacco matto! ${SEATS[seat].name} è eliminato: i suoi pezzi spariscono.`);
  }

  // Chi prende la mano: se il giocatore è matto (nessuna mossa, sotto scacco e nessuno strumento lo salva) è eliminato, se è in stallo salta il turno.
  // `fromSame` = comincia controllando il giocatore di turno invece del successivo (inizio partita).
  function advance(g, fromSame) {
    const alive = () => TURN_ORDER.filter((s) => g.alive[s]);
    let cur = g.turn;
    for (let guard = 0; guard < 12; guard++) {
      if (!fromSame || guard > 0) {
        const i = TURN_ORDER.indexOf(cur);
        let next = null;
        for (let k = 1; k <= 4; k++) { const s = TURN_ORDER[(i + k) % 4]; if (g.alive[s]) { next = s; break; } }
        if (!next) break;
        cur = next;
      }
      g.turn = cur;
      if (hasMoves(g, cur)) { announceCheck(g, cur); return; }
      if (inCheck(g, cur)) {
        if (itemCanResolve(g, cur)) { announceCheck(g, cur); return; } // uno strumento lo può ancora salvare: deve usarlo
        eliminate(g, cur);
        const left = new Set(alive().map(teamOf));
        if (left.size === 1) { g.phase = 'over'; g.winner = [...left][0]; g.reason = `Scacco matto: vince la squadra ${TEAM_NAME[g.winner]}`; return; }
        if (left.size === 0) { g.phase = 'over'; g.winner = null; g.reason = 'Patta'; return; }
      } else {
        log(g, `${SEATS[cur].name} non ha mosse: salta il turno.`);
        for (const p of Object.values(g.pieces)) if (p.color === cur) p.frozen = false; // la Paralisi finisce con il turno saltato
        if (alive().every((s) => !hasMoves(g, s))) { g.phase = 'over'; g.winner = null; g.reason = 'Patta: nessuno può muovere'; return; }
      }
    }
  }
  function announceCheck(g, seat) {
    if (inCheck(g, seat)) {
      log(g, `Scacco al Re ${SEATS[seat].name}!`);
      const k = kingOf(g, seat); if (k) event(g, k.r, k.c, 'Scacco!', 'check');
    }
  }

  // Fine del turno del giocatore: la Paralisi dei suoi pezzi finisce, si azzerano Scudo-blocco e azione gratuita, passa al prossimo
  function endTurn(g) {
    if (g.phase !== 'play') return;
    const prev = g.turn;
    for (const p of Object.values(g.pieces)) if (p.color === prev) p.frozen = false;
    g.shieldLock = null; g.freeUsed = false;
    g.ply++;
    advance(g);
    if (g.phase === 'play') log(g, `Muove ${SEATS[g.turn].name}.`);
  }

  function promote(g, p, role) {
    const st = S.ROLES[role];
    p.role = role; p.maxHp = st.hp; p.hp = st.hp; p.atk = st.atk;
    log(g, `${SEATS[p.color].name}: il pedone diventa ${cap(role)}!`);
    event(g, p.r, p.c, cap(role) + '!', 'buff');
  }

  function move(g, seat, id, r, c) {
    if (g.phase !== 'play') return 'La partita non è in corso';
    if (g.turn !== seat) return 'Non è il tuo turno';
    if (g.pending) return 'Scegli prima la promozione';
    const p = g.pieces[id];
    if (!p || !p.alive || p.color !== seat) return 'Pezzo non valido';
    if (p.frozen) return 'Questo pezzo è paralizzato';
    if (g.shieldLock === p.id) return 'Ha appena ricevuto lo Scudo: muovi un altro pezzo';
    const m = (legalMoves(g, seat)[id] || []).find((x) => x.r === r && x.c === c);
    if (!m) return inCheck(g, seat) ? 'Sei sotto scacco: quella mossa non lo risolve' : 'Mossa non valida';
    const moved = applyMove(g, p, r, c);
    if (moved && p.role === 'pedone' && promoReached(p)) {
      if (g.items[seat].includes('pietra')) { g.pending = { id: p.id }; return null; }
      promote(g, p, 'cavallo'); // senza Pietra il pedone diventa Cavallo
    }
    endTurn(g);
    return null;
  }

  function choosePromotion(g, seat, role) {
    if (g.phase !== 'play' || g.turn !== seat || !g.pending) return 'Nessuna promozione in attesa';
    if (!['regina', 'torre', 'alfiere', 'cavallo'].includes(role)) return 'Ruolo non valido';
    const p = g.pieces[g.pending.id];
    if (role !== 'cavallo') {
      const i = g.items[seat].indexOf('pietra');
      if (i < 0) return 'Ti serve una Pietra Evolutiva';
      g.items[seat].splice(i, 1);
    }
    promote(g, p, role);
    g.pending = null;
    endTurn(g);
    return null;
  }

  // ---------- strumenti ----------
  // un alfiere resta sul colore di casella in cui si trova
  const sameShade = (r1, c1, r2, c2) => (r1 + c1) % 2 === (r2 + c2) % 2;
  const shadeName = (r, c) => ((r + c) % 2 ? 'scure' : 'chiare');
  // le due file di casa di un giocatore (il Revitalizzante riporta i pezzi lì): 0 = fondo, 1 = pedoni
  const homeLine = (seat, r, c) => { for (const back of [true, false]) { const [hr, hc] = HOME[seat](0, back); if (SEATS[seat].f[0] !== 0 ? r === hr : c === hc) return back ? 0 : 1; } return -1; };
  const own = (g, seat, id) => { const p = g.pieces[id]; return p && p.alive && p.color === seat ? p : null; };
  const isFoe = (seat, t) => t && t.alive && teamOf(t.color) !== teamOf(seat);

  // Applica l'effetto dello strumento (senza consumarlo e senza cambiare turno). Restituisce un errore o null.
  function applyItem(g, seat, a) {
    const team = SEATS[seat].name;
    switch (a.item) {
      case 'pozione': {
        const p = own(g, seat, a.id);
        if (!p || p.role === 're') return 'Scegli un tuo pezzo (il Re non ha HP)';
        if (p.hp >= p.maxHp) return 'Questo pezzo ha già tutti gli HP';
        const gain = Math.min(5, p.maxHp - p.hp);
        p.hp += gain;
        log(g, `${team} usa Pozione su ${pname(p)}: +${gain} HP.`);
        event(g, p.r, p.c, `+${gain}`, 'heal');
        return null;
      }
      case 'scudo': {
        const p = own(g, seat, a.id);
        if (!p) return 'Scegli un tuo pezzo';
        if (p.shield) return 'Ha già uno Scudo';
        p.shield = true; g.shieldLock = p.id; g.freeUsed = true; // azione gratuita: poi si muove un altro pezzo
        log(g, `${team} usa Scudo su ${pname(p)} (azione gratuita).`);
        event(g, p.r, p.c, 'Scudo', 'buff');
        return null;
      }
      case 'paralisi': {
        const t = g.pieces[a.id];
        if (!isFoe(seat, t) || t.role === 're') return 'Scegli un pezzo avversario (il Re non si può paralizzare)';
        if (t.frozen) return 'È già paralizzato';
        t.frozen = true; g.freeUsed = true;
        log(g, `${team} usa Paralisi su ${pname(t)} (azione gratuita): salta il prossimo turno.`);
        event(g, t.r, t.c, 'Paralisi', 'buff');
        return null;
      }
      case 'metamorfosi': {
        const p = own(g, seat, a.id);
        if (!p || p.role === 're') return 'Scegli un tuo pezzo (il Re è incolore)';
        if (!S.TYPES.includes(a.type)) return 'Scegli un tipo';
        if (p.type === a.type) return 'Ha già questo tipo';
        const old = p.type;
        p.type = a.type;
        log(g, `${team} usa Metamorfosi: ${cap(p.role)} passa da ${old ? cap(old) : 'nessun tipo'} a ${cap(a.type)}.`);
        event(g, p.r, p.c, cap(a.type), 'buff');
        return null;
      }
      case 'bomba': {
        const t = g.pieces[a.id];
        if (!isFoe(seat, t) || t.role === 're') return 'Scegli un pezzo avversario (il Re non si può colpire)';
        if (t.shield) {
          t.shield = false;
          log(g, `${team} lancia una Bomba su ${pname(t)}: lo Scudo la blocca!`);
          event(g, t.r, t.c, 'Bloccato', 'block');
        } else {
          t.hp = Math.max(0, t.hp - 3);
          if (t.hp === 0) { t.alive = false; g.graveyard[t.color].push(t.id); log(g, `${team} lancia una Bomba su ${pname(t)}: −3 HP, sconfitto!`); event(g, t.r, t.c, '−3', 'kill'); }
          else { log(g, `${team} lancia una Bomba su ${pname(t)}: −3 HP (restano ${t.hp}).`); event(g, t.r, t.c, '−3', 'hit'); }
        }
        return null;
      }
      case 'cristallo': {
        const p = own(g, seat, a.id);
        if (!p) return 'Scegli un tuo pezzo';
        if (p.boost) return 'Ha già un Cristallo';
        p.boost = true;
        log(g, `${team} usa Cristallo su ${pname(p)}: il prossimo attacco farà ×1,5.`);
        event(g, p.r, p.c, '×1,5', 'buff');
        return null;
      }
      case 'cambio': {
        const p1 = own(g, seat, a.a), p2 = own(g, seat, a.b);
        if (!p1 || !p2 || p1 === p2) return 'Scegli due tuoi pezzi diversi';
        const bad = (p, r, c) => p.role === 'pedone' && (homeLine(seat, r, c) === 0 || promoReached({ color: seat, r, c }));
        if (bad(p1, p2.r, p2.c) || bad(p2, p1.r, p1.c)) return 'Un pedone non può finire sulla tua fila di fondo né all\'ultima fila';
        if ((p1.role === 'alfiere' && !sameShade(p1.r, p1.c, p2.r, p2.c)) || (p2.role === 'alfiere' && !sameShade(p2.r, p2.c, p1.r, p1.c))) return 'Un alfiere non può cambiare colore di casella';
        p1.hasMoved = p2.hasMoved = true;
        [p1.r, p2.r] = [p2.r, p1.r];
        [p1.c, p2.c] = [p2.c, p1.c];
        log(g, `${team} usa Cambio: ${pname(p1)} e ${pname(p2)} si scambiano.`);
        event(g, p1.r, p1.c, 'Cambio', 'buff');
        return null;
      }
      case 'revitalizzante': {
        if (!g.graveyard[seat].includes(a.id)) return 'Scegli un tuo pezzo sconfitto';
        if (!inb(a.r, a.c)) return 'Casella non valida';
        const p = g.pieces[a.id];
        const line = homeLine(seat, a.r, a.c);
        if (p.role === 'pedone' ? line !== 1 : line < 0) return p.role === 'pedone' ? 'Un pedone torna sulla tua seconda fila' : 'Scegli una casella nelle tue prime due file';
        if (grid(g)[a.r][a.c]) return 'La casella è occupata';
        if (p.role === 'alfiere' && !sameShade(a.r, a.c, p.r, p.c)) return `Un alfiere può tornare solo sulle caselle ${shadeName(p.r, p.c)}`;
        p.alive = true; p.r = a.r; p.c = a.c; p.hasMoved = true;
        p.hp = Math.ceil(p.maxHp / 2);
        p.shield = false; p.boost = false; p.frozen = false;
        g.graveyard[seat] = g.graveyard[seat].filter((x) => x !== a.id);
        log(g, `${team} usa Revitalizzante: torna ${pname(p)} con ${p.hp} HP.`);
        event(g, p.r, p.c, 'Torna!', 'heal');
        return null;
      }
      default:
        return 'Questo strumento si usa da solo';
    }
  }

  // Esiste uno strumento che toglie il Re dallo scacco?
  function itemCanResolve(g, seat) {
    const kit = g.items[seat];
    if (!kit || !kit.length) return false;
    const works = (a) => {
      const sim = simClone(g);
      if (applyItem(sim, seat, a)) return false;
      if (inCheck(sim, seat)) return false;
      if (S.ITEMS[a.item] && S.ITEMS[a.item].free && Object.keys(legalMoves(sim, seat)).length === 0) return false; // le azioni gratuite non passano il turno
      return true;
    };
    if (kit.includes('cambio')) {
      const mine = Object.values(g.pieces).filter((p) => p.alive && p.color === seat);
      for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) if (works({ item: 'cambio', a: mine[i].id, b: mine[j].id })) return true;
    }
    if (kit.includes('revitalizzante')) {
      for (const id of g.graveyard[seat]) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (inb(r, c) && homeLine(seat, r, c) >= 0 && works({ item: 'revitalizzante', id, r, c })) return true;
    }
    for (const item of ['paralisi', 'bomba']) { // tolgono di mezzo chi dà scacco
      if (!kit.includes(item)) continue;
      for (const t of Object.values(g.pieces)) if (t.alive && teamOf(t.color) !== teamOf(seat) && t.role !== 're' && works({ item, id: t.id })) return true;
    }
    return false;
  }

  function useItem(g, seat, a) {
    if (g.phase !== 'play') return 'La partita non è in corso';
    if (g.turn !== seat) return 'Non è il tuo turno';
    if (g.pending) return 'Scegli prima la promozione';
    if (!a || typeof a.item !== 'string') return 'Strumento non valido';
    const idx = g.items[seat].indexOf(a.item);
    if (idx < 0) return 'Non hai questo strumento';
    const free = !!(S.ITEMS[a.item] && S.ITEMS[a.item].free);
    if (free && g.freeUsed) return 'Hai già usato un\'azione gratuita in questo turno';
    const sim = simClone(g);
    const err = applyItem(sim, seat, a);
    if (err) return err;
    if (free) {
      if (Object.keys(legalMoves(sim, seat)).length === 0) return 'Dopo non ti resterebbe nessuna mossa: scegli un altro strumento';
    } else if (inCheck(sim, seat)) {
      return inCheck(g, seat) ? 'Sei sotto scacco: questo strumento non lo risolve' : 'Il tuo Re finirebbe sotto scacco';
    }
    applyItem(g, seat, a);
    g.items[seat].splice(idx, 1);
    if (!free) endTurn(g);
    return null;
  }
  // prova un'azione senza eseguirla: ritorna l'errore o null (serve all'interfaccia per sapere dove si può usare uno strumento)
  function testItem(g, seat, a) {
    const c = JSON.parse(JSON.stringify(g));
    return useItem(c, seat, a);
  }

  function resign(g, seat) {
    if (g.phase !== 'play' || !g.alive[seat]) return 'Non puoi arrenderti ora';
    const team = teamOf(seat);
    g.phase = 'over'; g.winner = otherTeam(team); g.reason = `${SEATS[seat].name} si arrende: vince la squadra ${TEAM_NAME[g.winner]}`;
    log(g, g.reason);
    return null;
  }

  return { N, SEATS, TURN_ORDER, TEAM_NAME, PICKS, teamOf, otherTeam, inb, newGame, grid, movesFor, legalMoves, inCheck, checks, calcDamage, draftPick, draftTurn, typeCounts, setItems, itemsSeat, move, choosePromotion, useItem, testItem, itemCanResolve, resign, isStart, promoReached, homeLine };
});
