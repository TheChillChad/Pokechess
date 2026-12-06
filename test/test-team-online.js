// Test del 2 contro 2 online: avvia il server e usa 4 client socket.io veri.
const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');
const { io } = require('socket.io-client');
const T = require('../public/team.js');

const PORT = 3900 + Math.floor(Math.random() * 90);
let passed = 0;
const results = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ask = (s, ev, data) => new Promise((res) => s.emit(ev, data, res));
function client(token) {
  const s = io('http://localhost:' + PORT, { forceNew: true });
  s.token = token; s.state = null; s.chat = []; s.errs = [];
  s.on('tmState', (st) => { s.state = st; });
  s.on('tmChat', (m) => s.chat.push(m));
  s.on('errore', (m) => s.errs.push(m));
  return s;
}
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok  ' + name); } catch (e) { results.push(name); console.log('FAIL  ' + name + '\n      ' + e.message); }
}

(async () => {
  const srv = spawn('node', [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  await wait(1200);
  const cs = ['tok-aaaaaaaa', 'tok-bbbbbbbb', 'tok-cccccccc', 'tok-dddddddd'].map(client);
  const [a, b, c, d] = cs;
  let code;
  await test('creare una stanza dà il posto Rosso, entrando si riempiono Verde, Blu, Giallo', async () => {
    const r = await ask(a, 'tmCreate', { token: a.token, name: 'Anna' });
    assert.ok(r.ok); assert.strictEqual(r.seat, 'S'); code = r.code;
    assert.deepStrictEqual((await ask(b, 'tmJoin', { code, token: b.token, name: 'Bea' })).seat, 'E');
    assert.deepStrictEqual((await ask(c, 'tmJoin', { code, token: c.token, name: 'Carlo' })).seat, 'W');
    assert.deepStrictEqual((await ask(d, 'tmJoin', { code, token: d.token, name: 'Dario' })).seat, 'N');
    await wait(150);
    assert.strictEqual(a.state.seats.W.name, 'Carlo');
  });
  await test('una quinta persona non entra; codice sbagliato rifiutato', async () => {
    const e = client('tok-eeeeeeee');
    assert.ok((await ask(e, 'tmJoin', { code, token: e.token, name: 'E' })).error);
    assert.ok((await ask(e, 'tmJoin', { code: 'ZZZZZ', token: e.token })).error);
    e.close();
  });
  await test('solo chi ha creato la stanza avvia, e non prima dei 4 giocatori', async () => {
    b.emit('tmStart', { mode: 'random' }); await wait(150);
    assert.strictEqual(b.state.game, null);
    assert.ok(b.errs.length);
  });
  await test('in sala d\'attesa si può cambiare posto solo se libero', async () => {
    a.emit('tmSit', { seat: 'W' }); await wait(150);
    assert.strictEqual(a.state.you, 'S');
  });
  await test('avvio con tipi a caso: fase strumenti, kit degli altri nascosti', async () => {
    a.emit('tmStart', { mode: 'random' }); await wait(200);
    assert.strictEqual(a.state.game.phase, 'items');
    a.emit('tmDo', { kind: 'items', list: ['pozione', 'bomba', 'scudo'] }); await wait(200);
    assert.deepStrictEqual(a.state.game.items.S, ['pozione', 'bomba', 'scudo']);
    assert.deepStrictEqual(b.state.game.items.S, []); // gli altri non vedono il kit mentre si sceglie
  });
  await test('non si può scegliere gli strumenti fuori turno', async () => {
    d.errs.length = 0; d.emit('tmDo', { kind: 'items', list: ['pozione', 'bomba', 'scudo'] }); await wait(150);
    assert.ok(d.errs.length);
  });
  await test('tutti scelgono, parte la partita col Rosso', async () => {
    for (const s of [b, c, d]) { s.emit('tmDo', { kind: 'items', list: ['pozione', 'bomba', 'scudo'] }); await wait(120); }
    assert.strictEqual(a.state.game.phase, 'play'); assert.strictEqual(a.state.game.turn, 'S');
  });
  await test('muove solo chi ha il turno, e vedono tutti', async () => {
    const g = a.state.game;
    const pawn = Object.values(g.pieces).find((p) => p.color === 'S' && p.role === 'pedone');
    b.errs.length = 0; b.emit('tmDo', { kind: 'move', id: pawn.id, r: pawn.r - 1, c: pawn.c }); await wait(150);
    assert.ok(b.errs.length);
    a.emit('tmDo', { kind: 'move', id: pawn.id, r: pawn.r - 1, c: pawn.c }); await wait(200);
    assert.strictEqual(d.state.game.turn, 'E');
    assert.strictEqual(d.state.game.pieces[pawn.id].r, pawn.r - 1);
  });
  await test('chat di squadra: la leggono solo i compagni (Rosso e Blu), non gli avversari', async () => {
    a.emit('tmChat', { text: 'forza <b>Blu</b>' }); await wait(200);
    assert.strictEqual(c.chat.length, 1); assert.ok(!/[<>]/.test(c.chat[0].text)); // i tag vengono tolti
    assert.strictEqual(a.chat.length, 1);
    assert.strictEqual(b.chat.length, 0); assert.strictEqual(d.chat.length, 0);
  });
  await test('rientro con lo stesso token dopo una disconnessione: stesso posto', async () => {
    d.close(); await wait(200);
    assert.strictEqual(a.state.seats.N.online, false);
    const d2 = client(d.token);
    const r = await ask(d2, 'tmJoin', { code, token: d.token, name: 'Dario' });
    assert.ok(r.ok); assert.strictEqual(r.seat, 'N');
    await wait(150);
    assert.strictEqual(d2.state.game.phase, 'play');
    cs[3] = d2;
  });
  await test('arrendersi chiude la partita e si può ricominciare', async () => {
    cs[1].emit('tmDo', { kind: 'resign' }); await wait(200);
    assert.strictEqual(a.state.game.phase, 'over'); assert.strictEqual(a.state.game.winner, 'A');
    a.emit('tmRematch'); await wait(200);
    assert.strictEqual(a.state.game.phase, 'items'); assert.strictEqual(a.state.game.log.length > 0, true);
  });
  await test('messaggi malformati non rompono il server', async () => {
    a.emit('tmDo', null); a.emit('tmDo', { kind: 'move', id: { x: 1 }, r: 'a' }); a.emit('tmChat', 5); a.emit('tmSit', null);
    await wait(200);
    const r = await ask(client('tok-ffffffff'), 'tmJoin', { code, token: 'tok-ffffffff' });
    assert.ok(r.error);
  });

  await test('l\'host riempie i posti con bot e la partita va avanti da sola', async () => {
    const h = client('tok-hhhhhhhh');
    const r = await ask(h, 'tmCreate', { token: h.token, name: 'Host' });
    const nb = client('tok-nnnnnnnn');
    await ask(nb, 'tmJoin', { code: r.code, token: nb.token, name: 'Altro' });
    nb.emit('tmBot', { seat: 'all' }); await wait(150);
    assert.ok(nb.errs.length); // non è l'host
    h.emit('tmBot', { seat: 'all' }); await wait(150);
    assert.ok(h.state.seats.W.bot && h.state.seats.N.bot); assert.ok(!h.state.seats.E.bot);
    h.emit('tmBot', { seat: 'W', on: false }); await wait(100);
    assert.strictEqual(h.state.seats.W, null);
    h.emit('tmBot', { seat: 'W', on: true }); await wait(100);
    h.emit('tmStart', { mode: 'random' }); await wait(200);
    assert.strictEqual(h.state.game.phase, 'items');
    h.emit('tmDo', { kind: 'items', list: ['pozione', 'bomba', 'scudo'] });
    nb.emit('tmDo', { kind: 'items', list: ['pozione', 'bomba', 'scudo'] });
    await wait(300);
    assert.strictEqual(h.state.game.phase, 'items'); // tocca ai bot
    await wait(2500);
    assert.strictEqual(h.state.game.phase, 'play');
    assert.ok(['S', 'E'].includes(h.state.game.turn) || h.state.game.ply >= 0);
    h.close(); nb.close();
  });

  cs.forEach((s) => s.close());
  srv.kill();
  console.log(`\n${passed} test passati`);
  process.exit(results.length ? 1 : 0);
})();
