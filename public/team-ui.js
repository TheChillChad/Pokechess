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

  let g = null, setup = false, sel = null, insp = null, legal = {}, pop = null, zoom = false, popTimer = null, checkedNow = {};
  let draftSel = null, kitSel = [], kitInfo = null, tg = null, toastTimer;
  const sock = window.EMSocket || null;
  const ROOMKEY = 'sm_troom';
  let net = null; // { code, you, seats, host, mode, chat } quando si gioca online
  const tok = () => { try { return localStorage.getItem('sm_token'); } catch (e) { return null; } };
  const myName = () => { try { return (localStorage.getItem('sm_name') || '').trim().slice(0, 14); } catch (e) { return ''; } };
  const rcGet = () => { try { return localStorage.getItem(ROOMKEY); } catch (e) { return null; } };
  const rcSet = (v) => { try { if (v) localStorage.setItem(ROOMKEY, v); else localStorage.removeItem(ROOMKEY); } catch (e) { /* ignora */ } };
  const actor = () => (g && g.phase === 'items' ? T.itemsSeat(g) : g && g.turn);
  const mineNow = () => !net || actor() === net.you;
  const rotMap = (dr, dc) => { const y = net ? net.you : 'S'; return y === 'N' ? [13 - dr, 13 - dc] : y === 'W' ? [dc, 13 - dr] : y === 'E' ? [13 - dc, dr] : [dr, dc]; };
  // esegue un'azione: online la manda al server (l'esito arriva con lo stato), in locale la applica subito
  function Do(kind, payload, local) {
    if (net) { sock.emit('tmDo', Object.assign({ kind }, payload)); return null; }
    return local();
  }
  const toast = (msg) => { const el = document.getElementById('toast'); if (!el) return; el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2800); };
  const TLABEL = (t) => Sh.TYPE_LABEL[t];
  const sprOf = (p) => sprite(p.role === 're' ? 're' : p.role + '_' + (p.type || 'neutro'));
  const save = () => { if (!net) lsSet(g && g.phase !== 'over' ? { g } : null); };

  const lsGet = () => { try { return JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) { return null; } };
  const lsSet = (v) => { try { if (v) localStorage.setItem(SAVE, JSON.stringify(v)); else localStorage.removeItem(SAVE); } catch (e) { /* ignora */ } };
  const sfx = (n, d) => { try { if (window.Sfx) window.Sfx.play(n, d); } catch (e) { /* ignora */ } };
  const pieceAt = (r, c) => Object.values(g.pieces).find((p) => p.alive && p.r === r && p.c === c);
  const pieceName = (p) => Sh.ROLES[p.role].label + (p.type ? ' ' + Sh.TYPE_LABEL[p.type] : '');

  function resetUi() { sel = null; insp = null; pop = null; zoom = false; draftSel = null; kitSel = []; kitInfo = null; tg = null; }
  function show() { document.getElementById('home').hidden = true; root.hidden = false; window.scrollTo(0, 0); render(); }
  function openLocal(resume) {
    const saved = lsGet();
    if (resume === undefined && saved && saved.g && saved.g.phase !== 'over') {
      resume = window.confirm('C\'è una partita 2 contro 2 salvata. Vuoi continuarla? (Annulla = nuova partita)');
    }
    if (resume && saved && saved.g) { g = saved.g; setup = false; } else { g = null; setup = 'main'; lsSet(null); }
    resetUi(); show();
  }
  function open(resume) {
    if (net) { show(); return; }
    const rc = rcGet();
    if (sock && rc && resume === undefined) { joinNet(rc, () => { rcSet(null); openLocal(resume); }); return; }
    openLocal(resume);
  }
  function close() {
    root.hidden = true;
    document.getElementById('home').hidden = false;
  }
  function netOpen(res) {
    net = { code: res.code, you: res.seat, seats: {}, host: false, mode: 'draft', chat: res.chat || [] };
    g = null; setup = false; resetUi(); rcSet(res.code);
    try { history.replaceState(null, '', '?squadre=' + res.code); } catch (e) { /* ignora */ }
    show();
  }
  function joinNet(code, fail) {
    if (!sock) { if (fail) fail(); return; }
    sock.emit('tmJoin', { code, token: tok(), name: myName() }, (res) => {
      if (res && res.ok) netOpen(res);
      else if (fail) fail(res && res.error);
      else { toast((res && res.error) || 'Impossibile entrare'); rcSet(null); try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignora */ } }
    });
  }
  function createNet() {
    if (!sock) { toast('Connessione non disponibile'); return; }
    sock.emit('tmCreate', { token: tok(), name: myName() }, (res) => { if (res && res.ok) netOpen(res); else toast((res && res.error) || 'Impossibile creare la stanza'); });
  }
  function leaveNet(keep) {
    if (sock) sock.emit('tmLeave');
    if (!keep) rcSet(null);
    net = null; g = null; setup = false;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignora */ }
    close();
  }
  function start(mode) {
    g = T.newGame(mode === 'random' ? { randomTypes: true } : {});
    setup = false; resetUi();
    save(); render();
  }
  const topBar = () => `<header class="tm-top"><button class="btn" type="button" data-tm="exit">← Esci</button><h1>2 contro 2</h1><span class="spacer"></span><button class="btn" type="button" data-tm="zoom" aria-label="${zoom ? 'Riduci la scacchiera' : 'Ingrandisci la scacchiera'}" title="${zoom ? 'Riduci' : 'Ingrandisci'}">${zoom ? '🔍−' : '🔍+'}</button><button class="btn" type="button" data-tm="rules">?</button></header>`;
  function setupScreen() {
    if (setup === 'local') {
      return `${topBar()}<div class="tm-main"><div class="tm-setup"><h2>Sullo stesso dispositivo</h2><p>Rosso e Blu contro Giallo e Verde. Come si assegnano i tipi?</p><button class="btn primary" type="button" data-tm="start" data-mode="draft">🎯 Draft a turno<small>Ognuno sceglie i tipi dei suoi 15 pezzi, a serpentina</small></button><button class="btn" type="button" data-tm="start" data-mode="random">🎲 Tipi a caso<small>Si passa subito agli strumenti</small></button><p class="tm-hint">Poi ognuno sceglie 3 strumenti. Si gioca in 4 passandosi il telefono.</p></div></div>`;
    }
    return `${topBar()}<div class="tm-main"><div class="tm-setup"><h2>Nuova partita 2 contro 2</h2><p>Rosso e Blu contro Giallo e Verde.</p><button class="btn primary" type="button" data-tm="online">🌐 Online con 3 amici<small>Crei una stanza e mandi il link; ognuno gioca dal suo telefono</small></button><button class="btn" type="button" data-tm="local">📱 Sullo stesso dispositivo<small>Si passa il telefono</small></button></div></div>`;
  }
  function nameOf(s) { const p = net && net.seats && net.seats[s]; return p && p.name ? p.name : ''; }
  function lobbyScreen() {
    const link = location.origin + location.pathname + '?squadre=' + net.code;
    const full = ['S', 'E', 'W', 'N'].every((x) => net.seats[x]);
    const seatCard = (x) => {
      const p = net.seats[x];
      const free = !p;
      return `<div class="tm-seat team-${x}${x === net.you ? ' me' : ''}"><i class="tm-dot"></i><b>${SEAT_NAME(x)}</b><span>${free ? 'libero' : p.bot ? '🤖 Computer' : esc(p.name || 'Giocatore')}${x === net.you ? ' (tu)' : ''}${!free && !p.online ? ' ⚪' : ''}</span>${free ? `<button class="btn" type="button" data-tm="sit" data-seat="${x}">Siediti qui</button>${net.host ? `<button class="btn" type="button" data-tm="bot" data-seat="${x}">🤖 Bot</button>` : ''}` : p.bot && net.host ? `<button class="btn" type="button" data-tm="unbot" data-seat="${x}">Togli</button>` : ''}</div>`;
    };
    const teams = ['A', 'B'].map((tm) => `<div class="tm-team"><span>${T.TEAM_NAME[tm]}</span><div class="tm-seats">${T.TURN_ORDER.filter((x) => T.teamOf(x) === tm).map(seatCard).join('')}</div></div>`).join('');
    const host = net.host
      ? `${full ? '' : '<div class="tm-row"><button class="btn" type="button" data-tm="bot" data-seat="all">🤖 Riempi con bot</button></div>'}<div class="tm-row"><button class="btn primary" type="button" data-tm="go" data-mode="draft"${full ? '' : ' disabled'}>🎯 Inizia con draft</button><button class="btn" type="button" data-tm="go" data-mode="random"${full ? '' : ' disabled'}>🎲 Tipi a caso</button></div>${full ? '' : '<p class="tm-hint">Servono 4 giocatori per iniziare.</p>'}`
      : '<p class="tm-hint">Aspetta che chi ha creato la stanza avvii la partita.</p>';
    return `${topBar()}<div class="tm-main"><div class="tm-setup"><h2>Stanza <span class="tm-code">${net.code}</span></h2><p>Manda questo link agli amici. Le squadre sono Rosso + Blu contro Giallo + Verde: puoi cambiare posto toccando «Siediti qui».</p><div class="tm-invite"><input readonly value="${esc(link)}" aria-label="Link"><button class="btn" type="button" data-tm="copy">Copia link</button>${navigator.share ? '<button class="btn" type="button" data-tm="share">Condividi</button>' : ''}</div>${teams}${host}</div>${chatHtml()}<div class="tm-actions"><button class="btn" type="button" data-tm="leave">Lascia la stanza</button></div></div>`;
  }
  function chatHtml() {
    if (!net) return '';
    const msgs = net.chat.slice(-30).map((m) => `<li class="team-${m.seat}"><i class="tm-dot"></i><b>${esc(m.name)}</b> ${esc(m.text)}</li>`).join('');
    return `<div class="tm-chat"><h3>💬 Chat di squadra</h3><ul id="tmChatList">${msgs || '<li class="tm-hint">Solo la tua squadra vede questi messaggi.</li>'}</ul><form id="tmChatForm"><input id="tmChatIn" maxlength="200" placeholder="Scrivi alla squadra…" autocomplete="off"><button class="btn" type="submit">Invia</button></form></div>`;
  }
  function roleIndex(p) {
    const same = Object.values(g.pieces).filter((x) => x.color === p.color && x.role === p.role);
    return same.length > 1 ? ' ' + (same.findIndex((x) => x.id === p.id) + 1) : '';
  }
  const waitPanel = (seat) => `<div class="tm-panel team-${seat}"><h3>Aspetta: ${SEAT_NAME(seat)} sta scegliendo</h3><p class="tm-hint">Quando tocca a te comparirà qui il pannello.</p></div>`;
  function draftPanel() {
    const seat = g.turn;
    if (net && seat !== net.you) return waitPanel(seat);
    const mine = Object.values(g.pieces).filter((p) => p.color === seat && p.role !== 're' && !p.type);
    const cnt = T.typeCounts(g, seat);
    const done = Object.values(g.pieces).filter((p) => p.color === seat && p.role !== 're' && p.type).length;
    let h = `<div class="tm-panel team-${seat}"><h3>${SEAT_NAME(seat)}: scegli il tipo di un pezzo <small>(${done}/15)</small></h3><div class="tm-chips">`;
    h += mine.map((p) => `<button class="tm-pc${draftSel === p.id ? ' on' : ''}" type="button" data-tm="dpiece" data-id="${p.id}"><img src="${sprOf(p)}" alt="">${Sh.ROLES[p.role].label}${roleIndex(p)}</button>`).join('');
    h += '</div>';
    if (draftSel && g.pieces[draftSel] && !g.pieces[draftSel].type && g.pieces[draftSel].color === seat) {
      h += `<p class="tm-hint">Tipo per ${Sh.ROLES[g.pieces[draftSel].role].label}${roleIndex(g.pieces[draftSel])} (ogni tipo al massimo 2 volte):</p><div class="tm-types">`;
      h += Sh.TYPES.map((t) => `<button class="tm-ty" type="button" data-tm="dtype" data-type="${t}"${cnt[t] >= Sh.MAX_PER_TYPE ? ' disabled' : ''}><img src="${sprite('tipo_' + t)}" alt="">${TLABEL(t)} <small>${cnt[t]}/${Sh.MAX_PER_TYPE}</small></button>`).join('');
      h += '</div>';
    } else h += '<p class="tm-hint">Tocca un pezzo qui sopra (o sulla scacchiera) e poi il suo tipo.</p>';
    return h + '</div>';
  }
  function itemsPanel() {
    const seat = T.itemsSeat(g);
    if (net && seat !== net.you) return waitPanel(seat);
    const cnt = {}; kitSel.forEach((i) => { cnt[i] = (cnt[i] || 0) + 1; });
    let h = `<div class="tm-panel team-${seat}"><h3>${SEAT_NAME(seat)}: scegli ${Sh.KIT_SIZE} strumenti <small>(${kitSel.length}/${Sh.KIT_SIZE}) — gli altri non guardino</small></h3><div class="tm-items">`;
    h += Sh.ITEM_IDS.map((id) => {
      const it = Sh.ITEMS[id], n = cnt[id] || 0, full = kitSel.length >= Sh.KIT_SIZE || n >= Sh.itemMax(id);
      return `<button class="tm-it${n ? ' on' : ''}" type="button" data-tm="kit" data-item="${id}"${full ? ' disabled' : ''}><i>${it.icon}</i><b>${it.label}</b>${n ? `<em>×${n}</em>` : ''}</button>`;
    }).join('');
    h += `</div><p class="tm-hint">${kitInfo ? `<b>${Sh.ITEMS[kitInfo].label}</b><br>${esc(Sh.ITEMS[kitInfo].desc)}` : 'Tocca uno strumento per aggiungerlo e leggerne l\'effetto. Limiti: Scudo, Paralisi e Revitalizzante 1, Cambio 2.'}</p>`;
    h += `<div class="tm-row"><button class="btn" type="button" data-tm="kitclear"${kitSel.length ? '' : ' disabled'}>↺ Svuota</button><button class="btn primary" type="button" data-tm="kitok"${kitSel.length === Sh.KIT_SIZE ? '' : ' disabled'}>Conferma</button></div></div>`;
    return h;
  }
  const mineLive = () => Object.values(g.pieces).filter((p) => p.alive && p.color === g.turn);
  function itemTargets() {
    const seat = g.turn, out = {};
    if (!tg) return out;
    const it = tg.item;
    for (const p of Object.values(g.pieces)) {
      if (!p.alive) continue;
      const own = p.color === seat;
      let ok = false;
      if (['pozione', 'scudo', 'cristallo'].includes(it)) ok = own && T.testItem(g, seat, { item: it, id: p.id }) === null;
      else if (['paralisi', 'bomba'].includes(it)) ok = !own && T.testItem(g, seat, { item: it, id: p.id }) === null;
      else if (it === 'metamorfosi') ok = own && p.role !== 're';
      else if (it === 'cambio') ok = own && p.id !== tg.a && (!tg.a || T.testItem(g, seat, { item: it, a: tg.a, b: p.id }) === null);
      if (ok) out[p.r + ',' + p.c] = p.id;
    }
    return out;
  }
  function revSquares() {
    const out = {};
    if (!tg || tg.item !== 'revitalizzante' || !tg.id) return out;
    for (let r = 0; r < T.N; r++) for (let c = 0; c < T.N; c++) if (T.inb(r, c) && T.homeLine(g.turn, r, c) >= 0 && !pieceAt(r, c) && T.testItem(g, g.turn, { item: 'revitalizzante', id: tg.id, r, c }) === null) out[r + ',' + c] = true;
    return out;
  }
  function playPanel() {
    const seat = g.turn;
    if (net && !g.alive[net.you]) return '<div class="tm-panel"><h3>Sei stato eliminato</h3><p class="tm-hint">Puoi guardare la partita e scrivere in chat ai compagni.</p></div>';
    const mt = mineNow(), vs = net ? net.you : seat;
    if (g.pending && !mt) return `<div class="tm-panel team-${seat}"><h3>Aspetta: ${SEAT_NAME(seat)} sta scegliendo la promozione</h3></div>`;
    if (g.pending) {
      return `<div class="tm-panel team-${seat}"><h3>${SEAT_NAME(seat)}: il pedone è arrivato in fondo!</h3><p class="tm-hint">Con la Pietra Evolutiva scegli in cosa trasformarlo:</p><div class="tm-types">${['regina', 'torre', 'alfiere', 'cavallo'].map((r) => `<button class="tm-ty" type="button" data-tm="promo" data-role="${r}"><img src="${sprite(r + '_neutro')}" alt="">${Sh.ROLES[r].label}</button>`).join('')}</div></div>`;
    }
    const kit = g.items[vs].filter((id) => Sh.ITEMS[id].active !== false);
    const stone = g.items[vs].includes('pietra');
    let h = `<div class="tm-panel team-${vs}"><h3>Strumenti di ${SEAT_NAME(vs)}</h3>`;
    if (mt && checkedNow[seat] && !Object.keys(legal).length) h += '<p class="tm-warn">⚠ Sei sotto scacco e nessuna mossa ti salva: usa uno strumento!</p>';
    if (!kit.length && !stone) h += '<p class="tm-hint">Nessuno strumento rimasto.</p>';
    else {
      h += '<div class="tm-items">' + kit.map((id, i) => { const it = Sh.ITEMS[id]; const on = tg && tg.item === id; return `<button class="tm-it${on ? ' on' : ''}${it.free ? ' free' : ''}" type="button" data-tm="item" data-item="${id}"${mt ? '' : ' disabled'}><i>${it.icon}</i><b>${it.label}</b>${it.free ? '<em>gratis</em>' : ''}</button>`; }).join('') + (stone ? '<span class="tm-it stone"><i>💎</i><b>Pietra</b><em>automatica</em></span>' : '') + '</div>';
    }
    if (tg) {
      const it = Sh.ITEMS[tg.item];
      let hint;
      if (tg.item === 'cambio') hint = tg.a ? 'Ora tocca il secondo pezzo da scambiare.' : 'Tocca il primo dei tuoi pezzi da scambiare.';
      else if (tg.item === 'metamorfosi') hint = tg.id ? 'Scegli il nuovo tipo.' : 'Tocca uno dei tuoi pezzi (non il Re).';
      else if (tg.item === 'revitalizzante') hint = tg.id ? 'Tocca una casella libera nelle tue prime due file.' : 'Scegli quale pezzo sconfitto riportare in campo.';
      else if (['paralisi', 'bomba'].includes(tg.item)) hint = 'Tocca un pezzo avversario evidenziato.';
      else hint = 'Tocca uno dei tuoi pezzi evidenziati.';
      h += `<p class="tm-hint"><b>${it.label}</b><br>${esc(it.desc)}<br>${hint}</p>`;
      if (tg.item === 'metamorfosi' && tg.id) h += '<div class="tm-types">' + Sh.TYPES.filter((t) => t !== g.pieces[tg.id].type).map((t) => `<button class="tm-ty" type="button" data-tm="mtype" data-type="${t}"><img src="${sprite('tipo_' + t)}" alt="">${TLABEL(t)}</button>`).join('') + '</div>';
      if (tg.item === 'revitalizzante' && !tg.id) {
        const gy = g.graveyard[seat];
        h += gy.length ? '<div class="tm-chips">' + gy.map((id) => `<button class="tm-pc" type="button" data-tm="rpiece" data-id="${id}"><img src="${sprOf(g.pieces[id])}" alt="">${pieceName(g.pieces[id])}</button>`).join('') + '</div>' : '<p class="tm-hint">Non hai pezzi sconfitti.</p>';
      }
      h += '<div class="tm-row"><button class="btn" type="button" data-tm="cancel">Annulla</button></div>';
    }
    return h + '</div>';
  }

  function render() {
    const keepChat = (() => { const ci = root.querySelector('#tmChatIn'); return ci ? { v: ci.value, f: document.activeElement === ci } : null; })();
    if (setup) { root.innerHTML = setupScreen(); return; }
    if (net && !g) { root.innerHTML = lobbyScreen(); restoreChat(keepChat); return; }
    const play = g.phase === 'play';
    legal = play && !g.pending ? T.legalMoves(g, g.turn) : {};
    checkedNow = play ? T.checks(g) : {};
    const turnSeat = g.phase === 'items' ? T.itemsSeat(g) : g.turn;
    const teamOfTurn = turnSeat ? T.teamOf(turnSeat) : null;
    const live = g.phase !== 'over';
    const top = topBar();
    // giocatori
    const chip = (s) => {
      const out = !g.alive[s];
      const mine = Object.values(g.pieces).filter((p) => p.alive && p.color === s);
      let sub;
      if (out) sub = 'eliminato';
      else if (g.phase === 'draft') sub = mine.filter((p) => p.type).length + '/15 tipi';
      else if (g.phase === 'items') sub = g.itemsReady[s] ? '✔ strumenti' : 'da scegliere';
      else if (checkedNow[s]) sub = '⚠ scacco';
      else sub = mine.length + (mine.length === 1 ? ' pezzo' : ' pezzi') + (g.items[s].length ? ' · 🎒' + g.items[s].length : '');
      return `<div class="tm-chip team-${s}${s === turnSeat && live ? ' now' : ''}${out ? ' out' : ''}"><i class="tm-dot"></i><b>${SEAT_NAME(s)}${net && net.you === s ? ' (tu)' : ''}</b><small>${sub}</small>${net && nameOf(s) ? `<small class="tm-pl">${esc(nameOf(s))}${net.seats[s] && !net.seats[s].online ? ' ⚪' : ''}</small>` : ''}</div>`;
    };
    const teams = ['A', 'B'].map((tm) => `<div class="tm-team${tm === teamOfTurn && live ? ' on' : ''}"><span>${T.TEAM_NAME[tm]}</span><div>${T.TURN_ORDER.filter((s) => T.teamOf(s) === tm).map(chip).join('')}</div></div>`).join('');
    const youTag = () => (net && live && turnSeat === net.you ? '<em class="tm-you">Tocca a te!</em>' : '');
    let status;
    if (g.phase === 'draft') status = `<div class="tm-status team-${turnSeat}"><b>Draft: tocca a ${SEAT_NAME(turnSeat)}</b><span>scelta ${g.picks + 1} di ${T.PICKS}</span>${youTag()}</div>`;
    else if (g.phase === 'items') status = `<div class="tm-status team-${turnSeat}"><b>Strumenti: tocca a ${SEAT_NAME(turnSeat)}</b><span>squadra ${T.TEAM_NAME[teamOfTurn]}</span>${youTag()}</div>`;
    else if (play) status = `<div class="tm-status team-${turnSeat}"><b>Tocca a ${SEAT_NAME(turnSeat)}</b><span>${checkedNow[turnSeat] ? '⚠ Sei sotto scacco! ' : ''}squadra ${T.TEAM_NAME[teamOfTurn]}</span>${youTag()}</div>`;
    else status = `<div class="tm-status"><b>Partita finita</b><span>${esc(g.reason || '')}</span></div>`;
    // scacchiera
    let cells = '';
    const lm = g.lastMove;
    const atk = {}, mov = {};
    if (play && !tg && sel && legal[sel]) for (const m of legal[sel]) (m.kind === 'attack' ? atk : mov)[m.r + ',' + m.c] = m;
    const tgt = play && tg ? itemTargets() : {};
    const rev = play && tg ? revSquares() : {};
    for (let dr = 0; dr < T.N; dr++) {
      for (let dc = 0; dc < T.N; dc++) {
        const [r, c] = rotMap(dr, dc);
        if (!T.inb(r, c)) { cells += '<div class="sq void"></div>'; continue; }
        const key = r + ',' + c;
        const p = pieceAt(r, c);
        const cls = ['sq', (r + c) % 2 ? 'dk' : ''];
        if (lm && ((lm.from[0] === r && lm.from[1] === c) || (lm.to[0] === r && lm.to[1] === c))) cls.push('last');
        if (p && p.role === 're' && checkedNow[p.color]) cls.push('chk');
        if (p && ((sel && p.id === sel) || (g.phase === 'draft' && p.id === draftSel) || (tg && (p.id === tg.a || p.id === tg.id)))) cls.push('sel');
        if (mov[key] || rev[key]) cls.push('mv', 'clickable');
        if (tgt[key]) cls.push('pick', 'clickable');
        if (atk[key]) cls.push('at', 'clickable');
        if (p && (play || g.phase === 'draft')) cls.push('clickable');
        let inner = '';
        if (p) {
          let hp = '';
          if (p.maxHp) {
            const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
            hp = `<div class="hp"><i class="${pct <= 30 ? 'low' : pct <= 60 ? 'mid' : ''}" style="width:${pct}%"></i></div><span class="hpn">${p.hp}</span>`;
          }
          const pcx = ['pc', 'team-' + p.color]; if (p.shield) pcx.push('shield'); if (p.boost) pcx.push('boost'); if (p.frozen) pcx.push('frozen');
          inner += `<div class="${pcx.join(' ')}"><img src="${sprOf(p)}" alt="${esc(pieceName(p))} ${SEAT_NAME(p.color)}" draggable="false">${hp}</div>`;
        }
        const a = atk[key];
        if (a) {
          const label = a.shield ? 'Scudo' : a.ko ? 'KO' : '−' + a.dmg;
          const k = a.shield ? 'sh' : a.kill ? 'kill' : a.eff > 1 ? 'super' : a.eff < 1 ? 'weak' : '';
          inner += `<span class="dmg ${k}">${label}</span>`;
        }
        if (pop && pop.r === r && pop.c === c) inner += `<span class="tm-pop ${pop.kind || ''}">${esc(pop.text)}</span>`;
        cells += `<div class="${cls.join(' ')}" data-r="${r}" data-c="${c}">${inner}</div>`;
      }
    }
    let panel = '';
    if (g.phase === 'draft') panel = draftPanel(); else if (g.phase === 'items') panel = itemsPanel(); else if (play) panel = playPanel();
    // info sul pezzo toccato
    const ip = insp && g.pieces[insp] && g.pieces[insp].alive ? g.pieces[insp] : null;
    let info = play ? '<p class="tm-hint">Tocca un tuo pezzo per vedere dove può andare, o un pezzo qualsiasi per leggerne i dati.</p>' : '';
    if (ip) {
      const st = Sh.ROLES[ip.role];
      info = `<div class="tm-info team-${ip.color}"><i class="tm-dot"></i><div><b>${esc(pieceName(ip))}</b> · ${SEAT_NAME(ip.color)}<br>${ip.role === 're' ? 'Senza HP: elimina in un colpo qualsiasi pezzo e non si può colpire.' : `HP ${ip.hp}/${ip.maxHp} · attacco ${ip.atk}${ip.type ? ' · tipo ' + Sh.TYPE_LABEL[ip.type] : ''}`}${[ip.shield ? '🛡️ Scudo' : '', ip.boost ? '🔮 Cristallo' : '', ip.frozen ? '⚡ paralizzato' : ''].filter(Boolean).length ? '<br>' + [ip.shield ? '🛡️ Scudo' : '', ip.boost ? '🔮 Cristallo' : '', ip.frozen ? '⚡ paralizzato' : ''].filter(Boolean).join(' · ') : ''}</div></div>`;
    }
    const logHtml = g.log.slice(-4).map((l) => `<li>${esc(l)}</li>`).join('');
    const end = g.phase === 'over' ? endCard() : '';
    root.innerHTML = `${top}<div class="tm-main">${teams}${status}<div class="tm-wrap"><div id="tmBoard" class="${zoom ? 'zoom' : ''}" aria-label="Scacchiera a croce">${cells}</div></div>${panel}${info}<ul class="tm-log">${logHtml}</ul>${chatHtml()}<div class="tm-actions"><button class="btn" type="button" data-tm="resign"${play && (!net || g.alive[net.you]) ? '' : ' disabled'}>🏳️ ${play ? 'Arrenditi (' + SEAT_NAME(net ? net.you : turnSeat) + ')' : 'Arrenditi'}</button></div></div>${end}`;
    restoreChat(keepChat);
  }
  function restoreChat(k) {
    const ci = root.querySelector('#tmChatIn');
    if (!ci || !k) return;
    ci.value = k.v;
    if (k.f) { try { ci.focus(); } catch (e) { /* ignora */ } }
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
<li>Prima del via ognuno assegna i tipi ai suoi 15 pezzi (draft a serpentina, massimo 2 per tipo) e sceglie 3 strumenti. Paralisi e Bomba colpiscono solo i nemici, gli altri strumenti i propri pezzi.</li>
<li>I pedoni avanzano verso il centro, catturano in diagonale e all'11ª fila diventano Cavallo (con la Pietra Evolutiva scegli il ruolo).</li>
<li>Non puoi colpire i pezzi del compagno, ma ti bloccano la strada. Lo scacco può arrivare da entrambi i nemici.</li>
<li>Chi prende scacco matto (quando tocca a lui, e nessuno strumento lo salva) è eliminato: i suoi pezzi spariscono. Vince la squadra che elimina tutti e due i nemici.</li>
<li>Chi non ha mosse ma non è sotto scacco (stallo) salta il turno.</li></ul>
<p class="mute">Versione in prova: si gioca in 4 passandosi il telefono.</p>
<form method="dialog"><button class="btn primary">Ok</button></form>`;
  }

  function afterAction() {
    if (g.event && g.event.seq) { pop = g.event; clearTimeout(popTimer); popTimer = setTimeout(() => { pop = null; if (!root.hidden && !setup) render(); }, 1100); }
    save(); render();
    if (g.phase === 'over') sfx('check');
    else if (g.phase === 'play' && T.checks(g)[g.turn]) { sfx('move'); sfx('check', 0.1); } else sfx('move');
  }
  function doMove(id, r, c) {
    const err = Do('move', { id, r, c }, () => T.move(g, g.pieces[id].color, id, r, c));
    if (err) { toast(err); return; }
    sel = null; insp = id; tg = null;
    if (net) { render(); return; }
    afterAction();
  }
  function doItem(a) {
    const err = Do('item', { a }, () => T.useItem(g, g.turn, a));
    if (err) { toast(err); return false; }
    sel = null; tg = null;
    if (net) { render(); return true; }
    afterAction();
    return true;
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tm]');
    if (b) {
      const a = b.dataset.tm;
      if (a === 'exit') {
        if (net) { if (g && g.phase !== 'over' && !window.confirm('Esci dalla partita? Il tuo posto resta riservato e puoi rientrare dal link.')) return; leaveNet(!!g && g.phase !== 'over'); return; }
        if (g && !setup && g.phase !== 'over' && !window.confirm('Esci dalla partita? Resta salvata e potrai riprenderla.')) return; close(); }
      else if (a === 'again') { if (net) { sock.emit('tmRematch'); } else { lsSet(null); openLocal(false); } }
      else if (a === 'online') createNet();
      else if (a === 'local') { setup = 'local'; render(); }
      else if (a === 'sit') sock.emit('tmSit', { seat: b.dataset.seat });
      else if (a === 'bot') sock.emit('tmBot', { seat: b.dataset.seat, on: true });
      else if (a === 'unbot') sock.emit('tmBot', { seat: b.dataset.seat, on: false });
      else if (a === 'go') sock.emit('tmStart', { mode: b.dataset.mode });
      else if (a === 'leave') leaveNet(false);
      else if (a === 'copy') { const link = location.origin + location.pathname + '?squadre=' + net.code; const done = () => toast('Link copiato'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, () => toast(link)); else toast(link); }
      else if (a === 'share') { try { navigator.share({ title: 'EleMate 2 contro 2', text: 'Vieni a giocare a EleMate in 4!', url: location.origin + location.pathname + '?squadre=' + net.code }); } catch (e) { /* ignora */ } }
      else if (a === 'start') start(b.dataset.mode);
      else if (a === 'dpiece') { draftSel = b.dataset.id; insp = draftSel; render(); }
      else if (a === 'dtype') { const err = Do('draft', { id: draftSel, type: b.dataset.type }, () => T.draftPick(g, g.turn, draftSel, b.dataset.type)); if (err) toast(err); else { draftSel = null; save(); sfx('pick'); render(); } }
      else if (a === 'kit') { const id = b.dataset.item; kitInfo = id; if (kitSel.length < Sh.KIT_SIZE && kitSel.filter((x) => x === id).length < Sh.itemMax(id)) kitSel.push(id); render(); }
      else if (a === 'kitclear') { kitSel = []; render(); }
      else if (a === 'kitok') { const err = Do('items', { list: kitSel.slice() }, () => T.setItems(g, T.itemsSeat(g), kitSel.slice())); if (err) toast(err); else { kitSel = []; kitInfo = null; save(); sfx('pick'); render(); } }
      else if (a === 'item') { tg = tg && tg.item === b.dataset.item ? null : { item: b.dataset.item }; sel = null; render(); }
      else if (a === 'cancel') { tg = null; render(); }
      else if (a === 'mtype') { if (tg && tg.id) doItem({ item: 'metamorfosi', id: tg.id, type: b.dataset.type }); }
      else if (a === 'rpiece') { if (tg) { tg.id = b.dataset.id; render(); } }
      else if (a === 'promo') { const err = Do('promo', { role: b.dataset.role }, () => T.choosePromotion(g, g.turn, b.dataset.role)); if (err) toast(err); else { sel = null; if (net) render(); else afterAction(); } }
      else if (a === 'zoom') { zoom = !zoom; render(); }
      else if (a === 'rules') { const d = document.getElementById('dlgRules'); d.innerHTML = rulesHtml(); if (!d.open) d.showModal(); }
      else if (a === 'resign') { const who = net ? net.you : g.turn; if (g.phase === 'play' && window.confirm(SEAT_NAME(who) + ' si arrende? Vince l\'altra squadra.')) { Do('resign', {}, () => { T.resign(g, who); lsSet(null); render(); return null; }); } }
      return;
    }
    const sq = e.target.closest('#tmBoard .sq');
    if (!sq || !g || sq.classList.contains('void')) return;
    const r = +sq.dataset.r, c = +sq.dataset.c;
    const p = pieceAt(r, c);
    if (g.phase === 'draft') { if (p) { insp = p.id; if (p.color === g.turn && (!net || p.color === net.you) && p.role !== 're' && !p.type) draftSel = p.id; } render(); return; }
    if (g.phase !== 'play' || g.pending || !mineNow()) { insp = p ? p.id : null; sel = null; render(); return; }
    if (tg) {
      const it = tg.item;
      if (it === 'revitalizzante') { if (tg.id) doItem({ item: it, id: tg.id, r, c }); return; }
      if (!p) return;
      if (it === 'metamorfosi') { if (p.color === g.turn && p.role !== 're') { tg.id = p.id; render(); } else toast('Scegli un tuo pezzo (il Re no)'); return; }
      if (it === 'cambio') {
        if (p.color !== g.turn) { toast('Scegli un tuo pezzo'); return; }
        if (!tg.a) { tg.a = p.id; render(); } else if (tg.a === p.id) { tg.a = null; render(); } else doItem({ item: it, a: tg.a, b: p.id });
        return;
      }
      doItem({ item: it, id: p.id });
      return;
    }
    if (sel && legal[sel] && legal[sel].some((m) => m.r === r && m.c === c)) { doMove(sel, r, c); return; }
    if (p) { insp = p.id; sel = p.color === g.turn && legal[p.id] ? (sel === p.id ? null : p.id) : null; }
    else sel = null;
    render();
  });

  root.addEventListener('submit', (e) => {
    if (e.target.id !== 'tmChatForm') return;
    e.preventDefault();
    const inp = root.querySelector('#tmChatIn');
    const text = inp ? inp.value.trim() : '';
    if (!text || !net) return;
    sock.emit('tmChat', { text });
    inp.value = '';
  });
  function chatAppend(m) {
    net.chat.push(m); if (net.chat.length > 60) net.chat.shift();
    const ul = root.querySelector('#tmChatList');
    if (!ul) return;
    ul.querySelectorAll('.tm-hint').forEach((x) => x.remove());
    const li = document.createElement('li'); li.className = 'team-' + m.seat;
    li.innerHTML = '<i class="tm-dot"></i><b></b> <span></span>';
    li.querySelector('b').textContent = m.name; li.querySelector('span').textContent = m.text;
    ul.appendChild(li); ul.scrollTop = ul.scrollHeight;
  }
  if (sock) {
    sock.on('tmState', (st) => {
      if (!net) return;
      const prev = g;
      net.you = st.you; net.seats = st.seats; net.host = st.host; net.mode = st.mode;
      g = st.game;
      if (!prev || !g || prev.phase !== g.phase) { sel = null; tg = null; draftSel = null; kitSel = []; kitInfo = null; }
      if (sel && (!g || !g.pieces[sel] || !g.pieces[sel].alive)) sel = null;
      if (g && g.event && g.event.seq && (!prev || !prev.event || prev.event.seq !== g.event.seq)) { pop = g.event; clearTimeout(popTimer); popTimer = setTimeout(() => { pop = null; if (!root.hidden && net) render(); }, 1100); }
      if (g && prev && (prev.turn !== g.turn || prev.phase !== g.phase)) { if (g.phase === 'over') sfx('check'); else sfx('move'); }
      if (!root.hidden) render();
    });
    sock.on('tmChat', (m) => { if (net) chatAppend(m); });
    sock.on('tmChatAll', (list) => { if (net) { net.chat = list || []; if (!root.hidden) render(); } });
    const onConnect = () => {
      if (net) { sock.emit('tmJoin', { code: net.code, token: tok(), name: myName() }, (res) => { if (!(res && res.ok)) { net = null; g = null; rcSet(null); close(); toast((res && res.error) || 'Stanza non trovata'); } }); return; }
      const fromUrl = (new URLSearchParams(location.search).get('squadre') || '').toUpperCase();
      if (/^[A-Z0-9]{5}$/.test(fromUrl) && !joined) { joined = true; joinNet(fromUrl, (err) => { toast(err || 'Stanza non trovata'); try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignora */ } }); }
    };
    let joined = false;
    sock.on('connect', onConnect);
    if (sock.connected) onConnect();
  }

  const btn = document.getElementById('btnTeam');
  if (btn) btn.addEventListener('click', () => open());
  window.EMTeamUI = { open, close };
})();
