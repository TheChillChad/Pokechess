// EleMate 2v2: schermata per giocare in 4 sullo stesso dispositivo (si passa il telefono). Il motore è in team.js.
(function () {
  const T = window.Team, Sh = window.Shared;
  const root = document.getElementById('team');
  if (!T || !Sh || !root) return;
  const SAVE = 'sm_team';
  const SPR = (window.GAME_CONFIG && window.GAME_CONFIG.spriteSet) || 'classico';
  const sprite = (n) => `sprites/${SPR}/${n}.svg`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const SEAT_NAME = (s) => T.SEATS[s].name;

  let g = null, sel = null, insp = null, legal = {}, pop = null, zoom = false, popTimer = null, checkedNow = {};

  const lsGet = () => { try { return JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) { return null; } };
  const lsSet = (v) => { try { if (v) localStorage.setItem(SAVE, JSON.stringify(v)); else localStorage.removeItem(SAVE); } catch (e) { /* ignora */ } };
  const sfx = (n, d) => { try { if (window.Sfx) window.Sfx.play(n, d); } catch (e) { /* ignora */ } };
  const pieceAt = (r, c) => Object.values(g.pieces).find((p) => p.alive && p.r === r && p.c === c);
  const pieceName = (p) => Sh.ROLES[p.role].label + (p.type ? ' ' + Sh.TYPE_LABEL[p.type] : '');

  function open(resume) {
    const saved = lsGet();
    if (resume === undefined && saved && saved.g && saved.g.phase === 'play') {
      resume = window.confirm('C\'è una partita 2 contro 2 salvata. Vuoi continuarla? (Annulla = nuova partita)');
    }
    g = resume && saved && saved.g ? saved.g : T.newGame();
    sel = null; insp = null; pop = null; zoom = false;
    lsSet({ g });
    document.getElementById('home').hidden = true;
    root.hidden = false;
    window.scrollTo(0, 0);
    render();
  }
  function close() {
    root.hidden = true;
    document.getElementById('home').hidden = false;
  }

  function render() {
    legal = g.phase === 'play' ? T.legalMoves(g, g.turn) : {};
    checkedNow = T.checks(g);
    const turnSeat = g.turn;
    const teamOfTurn = T.teamOf(turnSeat);
    // barra in alto
    const top = `<header class="tm-top"><button class="btn" type="button" data-tm="exit">← Esci</button><h1>2 contro 2</h1><span class="spacer"></span><button class="btn" type="button" data-tm="zoom" aria-label="${zoom ? 'Riduci la scacchiera' : 'Ingrandisci la scacchiera'}" title="${zoom ? 'Riduci' : 'Ingrandisci'}">${zoom ? '🔍−' : '🔍+'}</button><button class="btn" type="button" data-tm="rules">?</button></header>`;
    // giocatori
    const chip = (s) => {
      const out = !g.alive[s];
      const n = Object.values(g.pieces).filter((p) => p.alive && p.color === s).length;
      return `<div class="tm-chip team-${s}${s === turnSeat && g.phase === 'play' ? ' now' : ''}${out ? ' out' : ''}"><i class="tm-dot"></i><b>${SEAT_NAME(s)}</b><small>${out ? 'eliminato' : checkedNow[s] ? '⚠ scacco' : n + (n === 1 ? ' pezzo' : ' pezzi')}</small></div>`;
    };
    const teams = ['A', 'B'].map((tm) => `<div class="tm-team${tm === teamOfTurn && g.phase === 'play' ? ' on' : ''}"><span>${T.TEAM_NAME[tm]}</span><div>${T.TURN_ORDER.filter((s) => T.teamOf(s) === tm).map(chip).join('')}</div></div>`).join('');
    let status;
    if (g.phase === 'play') status = `<div class="tm-status team-${turnSeat}"><b>Tocca a ${SEAT_NAME(turnSeat)}</b><span>${checkedNow[turnSeat] ? '⚠ Sei sotto scacco! ' : ''}squadra ${T.TEAM_NAME[teamOfTurn]}</span></div>`;
    else status = `<div class="tm-status"><b>Partita finita</b><span>${esc(g.reason || '')}</span></div>`;
    // scacchiera
    let cells = '';
    const lm = g.lastMove;
    const atk = {}, mov = {};
    if (sel && legal[sel]) for (const m of legal[sel]) (m.kind === 'attack' ? atk : mov)[m.r + ',' + m.c] = m;
    for (let r = 0; r < T.N; r++) {
      for (let c = 0; c < T.N; c++) {
        if (!T.inb(r, c)) { cells += '<div class="sq void"></div>'; continue; }
        const key = r + ',' + c;
        const p = pieceAt(r, c);
        const cls = ['sq', (r + c) % 2 ? 'dk' : ''];
        if (lm && ((lm.from[0] === r && lm.from[1] === c) || (lm.to[0] === r && lm.to[1] === c))) cls.push('last');
        if (p && p.role === 're' && checkedNow[p.color]) cls.push('chk');
        if (sel && p && p.id === sel) cls.push('sel');
        if (mov[key]) cls.push('mv', 'clickable');
        if (atk[key]) cls.push('at', 'clickable');
        if (p && g.phase === 'play') cls.push('clickable');
        let inner = '';
        if (p) {
          let hp = '';
          if (p.maxHp) {
            const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
            hp = `<div class="hp"><i class="${pct <= 30 ? 'low' : pct <= 60 ? 'mid' : ''}" style="width:${pct}%"></i></div><span class="hpn">${p.hp}</span>`;
          }
          inner += `<div class="pc team-${p.color}"><img src="${sprite(p.role === 're' ? 're' : p.role + '_' + (p.type || 'neutro'))}" alt="${esc(pieceName(p))} ${SEAT_NAME(p.color)}" draggable="false">${hp}</div>`;
        }
        const a = atk[key];
        if (a) {
          const label = a.ko ? 'KO' : '−' + a.dmg;
          const k = a.kill ? 'kill' : a.eff > 1 ? 'super' : a.eff < 1 ? 'weak' : '';
          inner += `<span class="dmg ${k}">${label}</span>`;
        }
        if (pop && pop.r === r && pop.c === c) inner += `<span class="tm-pop ${pop.kind || ''}">${esc(pop.text)}</span>`;
        cells += `<div class="${cls.join(' ')}" data-r="${r}" data-c="${c}">${inner}</div>`;
      }
    }
    // info sul pezzo toccato
    const ip = insp && g.pieces[insp] && g.pieces[insp].alive ? g.pieces[insp] : null;
    let info = '<p class="tm-hint">Tocca un tuo pezzo per vedere dove può andare, o un pezzo qualsiasi per leggerne i dati.</p>';
    if (ip) {
      const st = Sh.ROLES[ip.role];
      info = `<div class="tm-info team-${ip.color}"><i class="tm-dot"></i><div><b>${esc(pieceName(ip))}</b> · ${SEAT_NAME(ip.color)}<br>${ip.role === 're' ? 'Senza HP: elimina in un colpo qualsiasi pezzo e non si può colpire.' : `HP ${ip.hp}/${ip.maxHp} · attacco ${ip.atk}${ip.type ? ' · tipo ' + Sh.TYPE_LABEL[ip.type] : ''}`}</div></div>`;
    }
    const logHtml = g.log.slice(-4).map((l) => `<li>${esc(l)}</li>`).join('');
    const end = g.phase === 'over' ? endCard() : '';
    root.innerHTML = `${top}<div class="tm-main">${teams}${status}<div class="tm-wrap"><div id="tmBoard" class="${zoom ? 'zoom' : ''}" aria-label="Scacchiera a croce">${cells}</div></div>${info}<ul class="tm-log">${logHtml}</ul><div class="tm-actions"><button class="btn" type="button" data-tm="resign"${g.phase === 'play' ? '' : ' disabled'}>🏳️ ${g.phase === 'play' ? 'Arrenditi (' + SEAT_NAME(turnSeat) + ')' : 'Arrenditi'}</button></div></div>${end}`;
  }

  function endCard() {
    const win = g.winner;
    return `<div class="tm-end"><div class="tm-endbox ${win ? 'win' : ''}"><div class="end-ico">${win ? '🏆' : '🤝'}</div><h2>${win ? 'Vince la squadra ' + T.TEAM_NAME[win] : 'Patta'}</h2><p>${esc(g.reason || '')}</p><div class="end-actions"><button class="btn primary" type="button" data-tm="again">Nuova partita</button><button class="btn" type="button" data-tm="exit">Torna al menu</button></div></div></div>`;
  }

  function rulesHtml() {
    return `<h2>Come si gioca 2 contro 2</h2>
<p>Quattro giocatori, due squadre, una scacchiera a croce. Ognuno ha i suoi 16 pezzi: Rosso (in basso) e Blu (a sinistra) contro Giallo (in alto) e Verde (a destra).</p>
<ul><li>Si gioca a turno, alternando le squadre: Rosso, Verde, Blu, Giallo.</li>
<li>Le regole di EleMate restano: ogni pezzo ha HP e un tipo, catturare è attaccare, il Re non ha HP ed elimina in un colpo qualsiasi pezzo.</li>
<li>I pedoni avanzano verso il centro, catturano in diagonale e diventano Cavallo all'11ª fila.</li>
<li>Non puoi colpire i pezzi del compagno, ma ti bloccano la strada. Lo scacco può arrivare da entrambi i nemici.</li>
<li>Chi prende scacco matto (quando tocca a lui) è eliminato: i suoi pezzi spariscono. Vince la squadra che elimina tutti e due i nemici.</li>
<li>Chi non ha mosse ma non è sotto scacco (stallo) salta il turno.</li></ul>
<p class="mute">Versione in prova: si gioca in 4 passandosi il telefono, i tipi sono assegnati a caso e non ci sono ancora strumenti.</p>
<form method="dialog"><button class="btn primary">Ok</button></form>`;
  }

  function doMove(id, r, c) {
    const wasCheck = checkedNow;
    const p = g.pieces[id];
    const err = T.move(g, p.color, id, r, c);
    if (err) return;
    sel = null; insp = id;
    if (g.event && g.event.seq) { pop = g.event; clearTimeout(popTimer); popTimer = setTimeout(() => { pop = null; if (!root.hidden) render(); }, 1100); }
    lsSet(g.phase === 'play' ? { g } : null);
    render();
    if (g.phase === 'over') sfx('check');
    else if (T.checks(g)[g.turn]) { sfx('move'); sfx('check', 0.1); } else sfx('move');
    void wasCheck;
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tm]');
    if (b) {
      const a = b.dataset.tm;
      if (a === 'exit') { if (g && g.phase === 'play' && !window.confirm('Esci dalla partita? Resta salvata e potrai riprenderla.')) return; close(); }
      else if (a === 'again') { lsSet(null); open(false); }
      else if (a === 'zoom') { zoom = !zoom; render(); }
      else if (a === 'rules') { const d = document.getElementById('dlgRules'); d.innerHTML = rulesHtml(); if (!d.open) d.showModal(); }
      else if (a === 'resign') { if (window.confirm(SEAT_NAME(g.turn) + ' si arrende? Vince l\'altra squadra.')) { T.resign(g, g.turn); lsSet(null); render(); } }
      return;
    }
    const sq = e.target.closest('#tmBoard .sq');
    if (!sq || !g || sq.classList.contains('void')) return;
    const r = +sq.dataset.r, c = +sq.dataset.c;
    const p = pieceAt(r, c);
    if (g.phase !== 'play') { insp = p ? p.id : null; render(); return; }
    if (sel && legal[sel] && legal[sel].some((m) => m.r === r && m.c === c)) { doMove(sel, r, c); return; }
    if (p) { insp = p.id; sel = p.color === g.turn && legal[p.id] ? (sel === p.id ? null : p.id) : null; }
    else sel = null;
    render();
  });

  const btn = document.getElementById('btnTeam');
  if (btn) btn.addEventListener('click', () => open());
  window.EMTeamUI = { open, close };
})();
