// Traduzioni inglesi: modalità 2 contro 2 (schermata a 4 giocatori e cronaca del motore).
(function () {
  if (!window.EMI18N) return;
  const SEAT = { Rosso: 'Red', Blu: 'Blue', Giallo: 'Yellow', Verde: 'Green' };
  const TEAM = { 'Rosso e Blu': 'Red and Blue', 'Giallo e Verde': 'Yellow and Green' };
  const R = { Pedone: 'Pawn', Cavallo: 'Knight', Alfiere: 'Bishop', Torre: 'Rook', Regina: 'Queen', Re: 'King' };
  const TY = { Fuoco: 'Fire', Acqua: 'Water', Erba: 'Grass', Elettro: 'Electric', Ghiaccio: 'Ice', Psico: 'Psychic', Buio: 'Dark', Folletto: 'Fairy' };
  const s = (x) => SEAT[x] || x;
  const tm = (x) => TEAM[x] || x;
  // "Pedone Psico (Rosso)" -> "Psychic Pawn (Red)"
  const pn = (x) => { const m = x.match(/^(\S+)(?: (\S+))? \((Rosso|Blu|Giallo|Verde)\)$/); return m ? (m[2] ? (TY[m[2]] || m[2]) + ' ' : '') + (R[m[1]] || m[1]) + ' (' + SEAT[m[3]] + ')' : x; };
  const NM = '([A-Za-zà]+(?: [A-Za-zà]+)? \\((?:Rosso|Blu|Giallo|Verde)\\))';
  const SE = '(Rosso|Blu|Giallo|Verde)';
  const TMS = '(Rosso e Blu|Giallo e Verde)';
  EMI18N.add('en', {
    '2 contro 2 sullo stesso dispositivo (in prova)': '2 vs 2 on the same device (beta)',
    '2 contro 2': '2 vs 2',
    '← Esci': '← Exit',
    'Esci dalla partita? Resta salvata e potrai riprenderla.': 'Leave the game? It stays saved and you can resume it.',
    'Nuova partita': 'New game',
    'Torna al menu': 'Back to menu',
    'Patta': 'Draw',
    'Partita finita': 'Game over',
    'eliminato': 'eliminated',
    '⚠ scacco': '⚠ check',
    'Tocca un tuo pezzo per vedere dove può andare, o un pezzo qualsiasi per leggerne i dati.': 'Tap one of your pieces to see where it can go, or any piece to read its stats.',
    'Senza HP: elimina in un colpo qualsiasi pezzo e non si può colpire.': 'No HP: takes out any piece in one hit and cannot be hit.',
    'Come si gioca 2 contro 2': 'How to play 2 vs 2',
    'Quattro giocatori, due squadre, una scacchiera a croce. Ognuno ha i suoi 16 pezzi: Rosso (in basso) e Blu (a sinistra) contro Giallo (in alto) e Verde (a destra).': 'Four players, two teams, one cross-shaped board. Everyone has their own 16 pieces: Red (bottom) and Blue (left) against Yellow (top) and Green (right).',
    'Si gioca a turno, alternando le squadre: Rosso, Verde, Blu, Giallo.': 'Players move in turn, alternating teams: Red, Green, Blue, Yellow.',
    'Le regole di EleMate restano: ogni pezzo ha HP e un tipo, catturare è attaccare, il Re non ha HP ed elimina in un colpo qualsiasi pezzo.': 'The EleMate rules still apply: every piece has HP and a type, capturing is attacking, the King has no HP and takes out any piece in one hit.',
    'I pedoni avanzano verso il centro, catturano in diagonale e diventano Cavallo all\'11ª fila.': 'Pawns advance towards the centre, capture diagonally and become a Knight on the 11th rank.',
    'Non puoi colpire i pezzi del compagno, ma ti bloccano la strada. Lo scacco può arrivare da entrambi i nemici.': 'You cannot hit your partner\'s pieces, but they block your way. Check can come from both enemies.',
    'Chi prende scacco matto (quando tocca a lui) è eliminato: i suoi pezzi spariscono. Vince la squadra che elimina tutti e due i nemici.': 'A player who is checkmated (when it is their turn) is eliminated: their pieces disappear. The team that eliminates both enemies wins.',
    'Chi non ha mosse ma non è sotto scacco (stallo) salta il turno.': 'A player with no moves who is not in check (stalemate) skips the turn.',
    'Versione in prova: si gioca in 4 passandosi il telefono, i tipi sono assegnati a caso e non ci sono ancora strumenti.': 'Beta version: four players pass the phone around, types are assigned at random and there are no items yet.',
    'Ok': 'OK',
    'Si parte! Muove il Rosso.': 'Here we go! Red moves.',
    'Patta: nessuno può muovere': 'Draw: nobody can move',
    'C\'è una partita 2 contro 2 salvata. Vuoi continuarla? (Annulla = nuova partita)': 'There is a saved 2 vs 2 game. Do you want to continue it? (Cancel = new game)',
    'Rosso e Blu': 'Red and Blue', 'Giallo e Verde': 'Yellow and Green',
    'Rosso': 'Red', 'Blu': 'Blue', 'Giallo': 'Yellow', 'Verde': 'Green',
  }, [
    [/^Tocca a (Rosso|Blu|Giallo|Verde)$/, (x) => (SEAT[x]) + '\'s turn'],
    [/^squadra (Rosso e Blu|Giallo e Verde)$/, (x) => 'team ' + TEAM[x]],
    [/^⚠ Sei sotto scacco! squadra (Rosso e Blu|Giallo e Verde)$/, (x) => '⚠ You are in check! team ' + TEAM[x]],
    [/^(\d+) (pezzo|pezzi)$/, (n) => n + (+n === 1 ? ' piece' : ' pieces')],
    [/^Vince la squadra (Rosso e Blu|Giallo e Verde)$/, (x) => 'Team ' + TEAM[x] + ' wins'],
    [/^Scacco matto: vince la squadra (Rosso e Blu|Giallo e Verde)$/, (x) => 'Checkmate: team ' + TEAM[x] + ' wins'],
    [/^(Rosso|Blu|Giallo|Verde) si arrende: vince la squadra (Rosso e Blu|Giallo e Verde)$/, (a, x) => SEAT[a] + ' resigns: team ' + TEAM[x] + ' wins'],
    [/^🏳️ Arrenditi \((Rosso|Blu|Giallo|Verde)\)$/, (x) => '🏳️ Resign (' + SEAT[x] + ')'],
    [/^🏳️ Arrenditi$/, () => '🏳️ Resign'],
    [/^(Rosso|Blu|Giallo|Verde) si arrende\? Vince l'altra squadra\.$/, (x) => SEAT[x] + ' resigns? The other team wins.'],
    [/^(.+?) · (Rosso|Blu|Giallo|Verde)$/, (n, x) => pn(n + ' (' + x + ')').replace(/ \(.*\)$/, '') + ' · ' + SEAT[x]],
    [/^HP (\d+)\/(\d+) · attacco (\d+)(?: · tipo (\S+))?$/, (a, b, c, ty) => 'HP ' + a + '/' + b + ' · attack ' + c + (ty ? ' · type ' + (TY[ty] || ty) : '')],
    [/^Muove (Rosso|Blu|Giallo|Verde)\.$/, (x) => SEAT[x] + ' moves.'],
    [new RegExp('^' + NM + ' si sposta\\.$'), (n) => pn(n) + ' moves.'],
    [new RegExp('^' + NM + ' attacca ' + NM + ':( il Re non perdona!| super efficace!| poco efficace…)? −(\\d+) HP, sconfitto!$'), (a, d, tx, n) => pn(a) + ' attacks ' + pn(d) + ':' + (tx ? (tx.includes('Re') ? ' the King shows no mercy!' : tx.includes('super') ? ' super effective!' : ' not very effective…') : '') + ' −' + n + ' HP, defeated!'],
    [new RegExp('^' + NM + ' attacca ' + NM + ':( super efficace!| poco efficace…)? −(\\d+) HP \\(restano (\\d+)\\)\\.$'), (a, d, tx, n, left) => pn(a) + ' attacks ' + pn(d) + ':' + (tx ? (tx.includes('super') ? ' super effective!' : ' not very effective…') : '') + ' −' + n + ' HP (' + left + ' left).'],
    [/^Scacco matto! (Rosso|Blu|Giallo|Verde) è eliminato: i suoi pezzi spariscono\.$/, (x) => 'Checkmate! ' + SEAT[x] + ' is eliminated: their pieces disappear.'],
    [/^(Rosso|Blu|Giallo|Verde) è in stallo: salta il turno\.$/, (x) => SEAT[x] + ' is in stalemate: skips the turn.'],
    [/^(Rosso|Blu|Giallo|Verde): il pedone diventa Cavallo!$/, (x) => SEAT[x] + ': the pawn becomes a Knight!'],
    [/^Arrenditi \((Rosso|Blu|Giallo|Verde)\)$/, (x) => 'Resign (' + SEAT[x] + ')'],
  ]);
})();
