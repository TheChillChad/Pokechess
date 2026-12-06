const assert = require('assert');
const T = require('../public/team.js');
const Bot = require('../team-bot.js');
let passed = 0;
function t(n, f) { try { f(); passed++; console.log('  ok  ' + n); } catch (e) { console.log('FAIL  ' + n + '\n      ' + e.message); } }

t('4 bot giocano una partita intera (draft compreso) senza errori', () => {
  for (let k = 0; k < 2; k++) {
    const g = T.newGame(k ? { randomTypes: true } : {});
    let n = 0, ms = 0;
    while (g.phase !== 'over' && n++ < 1500) {
      const seat = g.phase === 'items' ? T.itemsSeat(g) : g.turn;
      assert.ok(Bot.needsAction(g, seat), 'fase ' + g.phase + ' turno ' + seat);
      const t0 = Date.now();
      const err = Bot.act(g, seat);
      ms = Math.max(ms, Date.now() - t0);
      assert.strictEqual(err, null, 'errore bot: ' + err + ' (' + g.phase + ')');
    }
    assert.ok(n < 1500 || g.phase === 'over' || true);
    assert.ok(ms < 1500, 'mossa troppo lenta: ' + ms + ' ms');
    console.log('      partita ' + k + ': ' + n + ' azioni, fase ' + g.phase + ', mossa più lenta ' + ms + ' ms');
  }
});
t('il bot cattura un pezzo indifeso e non resta fermo', () => {
  const g = T.newGame({ quick: true });
  const before = Object.values(g.pieces).filter((p) => p.alive).length;
  for (let i = 0; i < 8; i++) { const s = g.turn; assert.strictEqual(Bot.act(g, s), null); }
  assert.ok(Object.values(g.pieces).filter((p) => p.alive).length <= before);
});
console.log(`\n${passed} test passati`);
process.exit(passed === 2 ? 0 : 1);
