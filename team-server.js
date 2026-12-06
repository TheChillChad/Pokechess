// Stanze online del 2 contro 2 (4 posti). Il motore è public/team.js, lo stesso del client.
const T = require('./public/team.js');
const Bot = require('./team-bot.js');

const rooms = new Map();
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const SEAT_ORDER = ['S', 'E', 'W', 'N'];
const validToken = (t) => typeof t === 'string' && t.length >= 8 && t.length <= 80;
const validCode = (c) => typeof c === 'string' && /^[A-Z0-9]{5}$/.test(c);
const cleanName = (n) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim().slice(0, 14) : '');
const cleanText = (n) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) : '');
const isId = (x) => typeof x === 'string' && x.length <= 8;

function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 5; i++) c += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    if (!rooms.has(c)) return c;
  }
}

// vista di un posto: gli strumenti degli altri restano nascosti mentre si scelgono
function view(room, seat) {
  const seats = {};
  for (const s of SEAT_ORDER) { const p = room.seats[s]; seats[s] = p ? { name: p.bot ? 'Bot' : p.name || '', online: p.bot ? true : !!p.sid, bot: !!p.bot } : null; }
  let game = null;
  if (room.game) {
    game = JSON.parse(JSON.stringify(room.game));
    game.log = game.log.slice(-8);
    if (game.phase === 'items') for (const s of SEAT_ORDER) if (s !== seat) game.items[s] = [];
  }
  return { code: room.code, you: seat, host: room.seats[seat] && room.seats[seat].token === room.hostToken, mode: room.mode, seats, game };
}

// i bot giocano con un po' di ritardo; si fermano se non c'è nessun umano collegato
function botSeat(room) {
  const g = room.game;
  if (!g || g.phase === 'over') return null;
  const seat = g.phase === 'items' ? T.itemsSeat(g) : g.turn;
  const p = seat && room.seats[seat];
  return p && p.bot && Bot.needsAction(g, seat) ? seat : null;
}
function scheduleBots(io, room, broadcast) {
  if (room.botTimer || !botSeat(room)) return;
  if (!Object.values(room.seats).some((p) => p && !p.bot && p.sid)) return;
  const play = room.game.phase === 'play';
  room.botTimer = setTimeout(() => {
    room.botTimer = null;
    if (!rooms.has(room.code)) return;
    const seat = botSeat(room);
    if (seat) { try { const err = Bot.act(room.game, seat); if (err) console.error('Bot 2v2:', err); } catch (e) { console.error(e); } }
    broadcast(room);
  }, play ? 800 + Math.random() * 700 : 350 + Math.random() * 250);
}

function attach(io, socket) {
  const roomOf = () => rooms.get(socket.data.tcode);
  const seatOf = () => socket.data.tseat;

  function broadcast(room) {
    room.touched = Date.now();
    for (const s of SEAT_ORDER) {
      const p = room.seats[s];
      if (p && p.sid) io.to(p.sid).emit('tmState', view(room, s));
    }
    scheduleBots(io, room, broadcast);
  }
  function sit(room, seat, token, name) {
    const old = room.seats[seat];
    room.seats[seat] = { token, sid: socket.id, name: name || (old && old.name) || '' };
    socket.data.tcode = room.code; socket.data.tseat = seat;
  }
  const chatOf = (room, seat) => room.chat[T.teamOf(seat)];

  socket.on('tmCreate', (data, cb) => {
    cb = typeof cb === 'function' ? cb : () => {};
    if (!data || !validToken(data.token)) return cb({ error: 'Richiesta non valida' });
    const room = { code: newCode(), seats: { S: null, E: null, W: null, N: null }, game: null, mode: 'draft', hostToken: data.token, chat: { A: [], B: [] }, touched: Date.now() };
    rooms.set(room.code, room);
    sit(room, 'S', data.token, cleanName(data.name));
    cb({ ok: true, code: room.code, seat: 'S', chat: [] });
    broadcast(room);
  });

  socket.on('tmJoin', (data, cb) => {
    cb = typeof cb === 'function' ? cb : () => {};
    if (!data || !validToken(data.token) || !validCode(data.code)) return cb({ error: 'Codice non valido' });
    const room = rooms.get(data.code);
    if (!room) return cb({ error: 'Stanza non trovata' });
    let seat = SEAT_ORDER.find((s) => room.seats[s] && room.seats[s].token === data.token);
    if (seat) {
      const old = room.seats[seat].sid;
      if (old && old !== socket.id) { const o = io.sockets.sockets.get(old); if (o) { o.data.tcode = null; o.data.tseat = null; } }
    } else {
      if (room.game) return cb({ error: 'La partita è già iniziata' });
      seat = SEAT_ORDER.find((s) => !room.seats[s]);
      if (!seat) return cb({ error: 'La stanza è piena' });
    }
    sit(room, seat, data.token, cleanName(data.name));
    cb({ ok: true, code: room.code, seat, chat: chatOf(room, seat) });
    broadcast(room);
  });

  // in sala d'attesa ci si può spostare su un posto libero (le squadre sono Rosso+Blu e Giallo+Verde)
  socket.on('tmSit', (d) => {
    const room = roomOf(), seat = seatOf();
    if (!room || !seat || room.game || !d || !SEAT_ORDER.includes(d.seat) || room.seats[d.seat]) return;
    const me = room.seats[seat];
    room.seats[seat] = null;
    room.seats[d.seat] = me;
    socket.data.tseat = d.seat;
    socket.emit('tmChatAll', chatOf(room, d.seat));
    broadcast(room);
  });

  // l'host riempie i posti liberi con il computer (o li libera)
  socket.on('tmBot', (d) => {
    const room = roomOf(), seat = seatOf();
    if (!room || !seat || room.game || !d) return;
    const me = room.seats[seat];
    if (!me || me.token !== room.hostToken) return socket.emit('errore', 'Solo chi ha creato la stanza può gestire i bot');
    const targets = d.seat === 'all' ? SEAT_ORDER : SEAT_ORDER.includes(d.seat) ? [d.seat] : [];
    for (const s of targets) {
      if (d.on === false) { if (room.seats[s] && room.seats[s].bot) room.seats[s] = null; }
      else if (!room.seats[s]) room.seats[s] = { token: null, sid: null, name: 'Bot', bot: true };
    }
    broadcast(room);
  });

  socket.on('tmStart', (d) => {
    const room = roomOf(), seat = seatOf();
    if (!room || !seat) return;
    const me = room.seats[seat];
    if (!me || me.token !== room.hostToken) return socket.emit('errore', 'Solo chi ha creato la stanza può iniziare');
    if (room.game) return;
    if (!SEAT_ORDER.every((s) => room.seats[s])) return socket.emit('errore', 'Servono 4 giocatori');
    room.mode = d && d.mode === 'random' ? 'random' : 'draft';
    room.game = T.newGame(room.mode === 'random' ? { randomTypes: true } : {});
    broadcast(room);
  });

  socket.on('tmDo', (d) => {
    const room = roomOf(), seat = seatOf();
    if (!room || !seat || !room.game || !d) return socket.emit('errore', 'Non sei in una partita');
    const g = room.game;
    let err = 'Azione non valida';
    try {
      switch (d.kind) {
        case 'draft': if (isId(d.id) && typeof d.type === 'string') err = T.draftPick(g, seat, d.id, d.type); break;
        case 'items': if (Array.isArray(d.list) && d.list.length <= 6 && d.list.every((x) => typeof x === 'string')) err = T.setItems(g, seat, d.list); break;
        case 'move': if (isId(d.id) && Number.isInteger(d.r) && Number.isInteger(d.c)) err = T.move(g, seat, d.id, d.r, d.c); break;
        case 'item': {
          const a = d.a || {};
          const clean = { item: String(a.item || '') };
          if (isId(a.id)) clean.id = a.id;
          if (isId(a.a)) clean.a = a.a;
          if (isId(a.b)) clean.b = a.b;
          if (typeof a.type === 'string') clean.type = a.type;
          if (Number.isInteger(a.r)) clean.r = a.r;
          if (Number.isInteger(a.c)) clean.c = a.c;
          err = T.useItem(g, seat, clean); break;
        }
        case 'promo': if (typeof d.role === 'string') err = T.choosePromotion(g, seat, d.role); break;
        case 'resign': err = T.resign(g, seat); break;
        default: break;
      }
    } catch (e) { console.error(e); err = 'Errore interno'; }
    if (err) socket.emit('errore', err);
    broadcast(room);
  });

  socket.on('tmChat', (d) => {
    const room = roomOf(), seat = seatOf();
    if (!room || !seat || !d) return;
    const text = cleanText(d.text);
    if (!text) return;
    const now = Date.now();
    const me = room.seats[seat];
    if (me.lastChat && now - me.lastChat < 400) return;
    me.lastChat = now;
    const team = T.teamOf(seat);
    const msg = { seat, name: me.name || T.SEATS[seat].name, text, t: now };
    room.chat[team].push(msg);
    if (room.chat[team].length > 60) room.chat[team].shift();
    room.touched = now;
    for (const s of SEAT_ORDER) { const p = room.seats[s]; if (p && p.sid && T.teamOf(s) === team) io.to(p.sid).emit('tmChat', msg); }
  });

  socket.on('tmRematch', () => {
    const room = roomOf();
    if (!room || !room.game || room.game.phase !== 'over') return;
    room.game = T.newGame(room.mode === 'random' ? { randomTypes: true } : {});
    broadcast(room);
  });

  function leave() {
    const room = roomOf(), seat = seatOf();
    socket.data.tcode = null; socket.data.tseat = null;
    if (!room || !seat) return;
    if (!room.game) {
      const wasHost = room.seats[seat] && room.seats[seat].token === room.hostToken;
      room.seats[seat] = null;
      const rest = SEAT_ORDER.filter((s) => room.seats[s] && !room.seats[s].bot);
      if (!rest.length) { clearTimeout(room.botTimer); rooms.delete(room.code); return; }
      if (wasHost) room.hostToken = room.seats[rest[0]].token;
      broadcast(room);
    } else {
      // a partita iniziata il posto resta riservato: si può rientrare dal link
      if (room.seats[seat]) room.seats[seat].sid = null;
      broadcast(room);
    }
  }
  socket.on('tmLeave', leave);
  socket.on('disconnect', () => {
    const room = roomOf(), seat = seatOf();
    if (!room || !seat) return;
    const p = room.seats[seat];
    if (p && p.sid === socket.id) { p.sid = null; broadcast(room); }
  });
}

function sweep() {
  const limit = Date.now() - 6 * 3600 * 1000;
  for (const [code, room] of rooms) if (room.touched < limit) { clearTimeout(room.botTimer); rooms.delete(code); }
}

module.exports = { attach, sweep, rooms };
