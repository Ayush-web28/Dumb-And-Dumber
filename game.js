// Main game controller
import { makeDeck, shuffle, deal, RANKS, rankValue, isRed, setRank, isValidPlay, sortHand, groupByRank } from './deck.js';
import { Player } from './player.js';
import { chooseMove } from './ai.js';

const $ = (sel) => document.querySelector(sel);

const state = {
  numPlayers: 4,
  players: [],
  turn: 0,
  leader: 0,
  pile: null, // current top play
  requiredSize: null,
  firstPlay: true,
  selected: new Set(),
  finishedOrder: [], // player ids in finish order
  prevRankings: null, // for card exchange across games
};

// ===== Home screen =====
$('#incPlayers').onclick = () => updatePlayerCount(1);
$('#decPlayers').onclick = () => updatePlayerCount(-1);
$('#startBtn').onclick = startGame;
$('#homeBtn').onclick = () => showScreen('home');
$('#playAgainBtn').onclick = startGame;
$('#backHomeBtn').onclick = () => showScreen('home');
$('#playBtn').onclick = onPlayClick;
$('#passBtn').onclick = onPassClick;

function updatePlayerCount(delta) {
  state.numPlayers = Math.max(4, Math.min(13, state.numPlayers + delta));
  $('#playerCount').textContent = state.numPlayers;
}

function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $('#' + name).classList.add('active');
}

function startGame() {
  // create players
  state.players = [];
  state.players.push(new Player(0, 'You', true));
  for (let i = 1; i < state.numPlayers; i++) {
    state.players.push(new Player(i, `AI ${i}`, false));
  }
  // deal
  const deck = shuffle(makeDeck());
  const hands = deal(deck, state.numPlayers);
  state.players.forEach((p, i) => { p.hand = hands[i]; p.passed = false; p.finished = false; p.rank = null; });

  // Card exchange if we have prev rankings
  if (state.prevRankings) applyCardExchange(state.prevRankings);

  // find player with 3♠
  const starter = state.players.findIndex(p => p.hasCard('3', '♠'));
  state.turn = starter >= 0 ? starter : 0;
  state.leader = state.turn;
  state.pile = null;
  state.requiredSize = null;
  state.firstPlay = true;
  state.selected.clear();
  state.finishedOrder = [];

  showScreen('game');
  renderAll();
  // If AI starts
  scheduleAITurn();
}

function applyCardExchange(prev) {
  // prev: array of player ids in finish order (0=president ... last=dumber)
  // Map ids -> current player objects (ids preserved across games)
  const get = (id) => state.players.find(p => p.id === id);
  const n = prev.length;
  if (n < 4) return;
  const president = get(prev[0]);
  const vp = get(prev[1]);
  const dumb = get(prev[n - 2]);
  const dumber = get(prev[n - 1]);

  // President <-> Dumber: 2 cards
  exchange(president, dumber, 2);
  // VP <-> Dumb: 1 card
  exchange(vp, dumb, 1);
}

function exchange(high, low, count) {
  // low gives 'count' best cards to high; high gives 'count' worst to low
  const lowSorted = sortHand(low.hand);
  const best = lowSorted.slice(-count);
  const highSorted = sortHand(high.hand);
  const worst = highSorted.slice(0, count);
  low.removeCards(best);
  high.removeCards(worst);
  high.hand = sortHand(high.hand.concat(best));
  low.hand = sortHand(low.hand.concat(worst));
}

// ===== Rendering =====
function renderAll() {
  renderPlayers();
  renderHand();
  renderPile();
  renderInfo();
  renderRanks();
}

function renderPlayers() {
  const container = $('#players');
  container.innerHTML = '';
  const n = state.players.length;
  // Arrange AI players around top arc; human is at bottom (their hand area)
  const aiPlayers = state.players.filter(p => !p.isHuman);
  aiPlayers.forEach((p, idx) => {
    const div = document.createElement('div');
    div.className = 'player';
    if (state.turn === p.id && !p.finished) div.classList.add('active');
    if (p.passed) div.classList.add('passed');
    if (p.finished) {
      div.classList.add('finished');
      if (p.rank === 0) div.classList.add('first');
    }
    // position
    const t = aiPlayers.length === 1 ? 0.5 : idx / (aiPlayers.length - 1);
    const left = 5 + t * 90;
    div.style.left = `${left}%`;
    div.style.top = `${10 + Math.sin(t * Math.PI) * -15 * 0 + (idx % 2 === 0 ? 0 : 20)}px`;
    div.style.transform = `translateX(-50%)`;

    const badge = p.finished ? `<div class="badge">${rankLabel(p.rank)}</div>` : '';
    const backs = Math.min(p.hand.length, 6);
    const backsHtml = Array(backs).fill('<i></i>').join('');
    div.innerHTML = `${badge}<div class="pname">${p.name}</div><div class="pback">${backsHtml}</div><div class="pcount">${p.hand.length} cards</div>`;
    container.appendChild(div);
  });

  // Also render human label area? We show human in active highlight on hand area via info bar.
}

function rankLabel(r) {
  if (r === 0) return 'President';
  if (r === 1) return 'VP';
  const last = state.players.length - 1;
  if (r === last) return 'Dumber';
  if (r === last - 1) return 'Dumb';
  return `#${r + 1}`;
}

function renderHand() {
  const handDiv = $('#hand');
  handDiv.innerHTML = '';
  const human = state.players.find(p => p.isHuman);
  if (!human || human.finished) {
    handDiv.innerHTML = `<div style="color:var(--muted)">${human?.finished ? 'You finished!' : ''}</div>`;
    updateActions();
    return;
  }
  const sorted = sortHand(human.hand);
  sorted.forEach(card => {
    const el = renderCard(card);
    if (state.selected.has(card.id)) el.classList.add('selected');
    el.onclick = () => toggleSelect(card);
    handDiv.appendChild(el);
  });
  updateActions();
}

function renderCard(card) {
  const el = document.createElement('div');
  el.className = 'card' + (isRed(card.suit) ? ' red' : '');
  el.innerHTML = `
    <div class="top"><div class="rank">${card.rank}</div><div class="suit">${card.suit}</div></div>
    <div class="center-suit">${card.suit}</div>
    <div class="bot"><div class="rank">${card.rank}</div><div class="suit">${card.suit}</div></div>
  `;
  return el;
}

function renderPile() {
  const pile = $('#pile');
  pile.innerHTML = '';
  if (!state.pile) {
    $('#pileLabel').textContent = state.firstPlay ? 'First play must include 3♠' : 'New round — leader plays anything';
    return;
  }
  state.pile.forEach(c => pile.appendChild(renderCard(c)));
  const leader = state.players[state.leader];
  $('#pileLabel').textContent = `${leader.name} leads — ${state.pile.length} × ${state.pile[0].rank}`;
}

function renderInfo() {
  $('#leaderName').textContent = state.players[state.leader]?.name || '—';
  $('#turnName').textContent = state.players[state.turn]?.name || '—';
  $('#roundSize').textContent = state.requiredSize ? `${state.requiredSize} card${state.requiredSize > 1 ? 's' : ''}` : '—';
}

function renderRanks() {
  const list = $('#rankList');
  list.innerHTML = '';
  if (state.finishedOrder.length === 0) {
    list.innerHTML = '<li style="color:var(--muted);list-style:none;margin-left:-18px">No finishers yet</li>';
    return;
  }
  state.finishedOrder.forEach((pid, i) => {
    const p = state.players.find(x => x.id === pid);
    const li = document.createElement('li');
    li.innerHTML = `<strong>${p.name}</strong> <span style="color:var(--muted);font-size:11px">${rankLabel(i)}</span>`;
    list.appendChild(li);
  });
}

// ===== Selection / Actions =====
function toggleSelect(card) {
  if (state.players[state.turn].id !== 0) return; // not your turn
  if (state.selected.has(card.id)) state.selected.delete(card.id);
  else state.selected.add(card.id);
  renderHand();
}

function getSelectedCards() {
  const human = state.players.find(p => p.isHuman);
  return human.hand.filter(c => state.selected.has(c.id));
}

function updateActions() {
  const human = state.players.find(p => p.isHuman);
  const yourTurn = state.players[state.turn]?.id === 0 && !human.finished;
  const sel = getSelectedCards();
  const canPlay = yourTurn && isValidPlay(
    sel, state.pile,
    state.requiredSize ?? (state.firstPlay ? null : null),
    state.firstPlay
  );
  // For leading new round, no requiredSize yet; size is set by their play.
  $('#playBtn').disabled = !canPlay;
  $('#passBtn').disabled = !yourTurn || !state.pile; // can't pass when leading
}

function onPlayClick() {
  const sel = getSelectedCards();
  const human = state.players.find(p => p.isHuman);
  playCards(human, sel);
}

function onPassClick() {
  const human = state.players.find(p => p.isHuman);
  passTurn(human);
}

// ===== Game logic =====
function playCards(player, cards) {
  if (!cards || cards.length === 0) return;
  const isLeading = !state.pile;
  if (!isValidPlay(cards, state.pile, state.requiredSize, state.firstPlay)) return;

  player.removeCards(cards);
  state.pile = cards;
  if (isLeading) {
    state.requiredSize = cards.length;
    state.leader = player.id;
  }
  state.firstPlay = false;
  // reset passes (others get to respond)
  state.players.forEach(p => { if (p.id !== player.id && !p.finished) p.passed = false; });
  state.selected.clear();

  // Check if player finished
  if (player.hand.length === 0 && !player.finished) {
    player.finished = true;
    player.rank = state.finishedOrder.length;
    state.finishedOrder.push(player.id);
  }

  renderAll();
  advanceTurn();
}

function passTurn(player) {
  if (!state.pile) return; // can't pass when leading
  player.passed = true;
  renderAll();
  advanceTurn();
}

function advanceTurn() {
  // Check end of round: if all non-finished players except leader have passed (or finished)
  const active = state.players.filter(p => !p.finished);
  // If only one player remains unfinished, end game
  if (active.length <= 1) {
    if (active.length === 1) {
      const last = active[0];
      last.finished = true;
      last.rank = state.finishedOrder.length;
      state.finishedOrder.push(last.id);
    }
    setTimeout(endGame, 800);
    return;
  }

  const others = active.filter(p => p.id !== state.leader);
  const allOthersPassed = others.every(p => p.passed);
  // Also if leader just finished, round ends and next active player becomes leader
  const leaderObj = state.players.find(p => p.id === state.leader);

  if (allOthersPassed || leaderObj.finished) {
    // Round ends. Leader (or next active) starts new round.
    state.pile = null;
    state.requiredSize = null;
    state.players.forEach(p => p.passed = false);
    // Set turn to leader if active, else next active
    let next = leaderObj.finished ? nextActiveFrom(state.leader) : state.leader;
    state.turn = next;
    state.leader = next;
    renderAll();
    scheduleAITurn();
    return;
  }

  // Next turn: skip finished and passed
  state.turn = nextTurnFrom(state.turn);
  renderAll();
  scheduleAITurn();
}

function nextTurnFrom(idx) {
  const n = state.players.length;
  for (let step = 1; step <= n; step++) {
    const i = (idx + step) % n;
    const p = state.players[i];
    if (!p.finished && !p.passed) return i;
  }
  return idx;
}
function nextActiveFrom(idx) {
  const n = state.players.length;
  for (let step = 0; step < n; step++) {
    const i = (idx + step) % n;
    const p = state.players[i];
    if (!p.finished) return i;
  }
  return idx;
}

function scheduleAITurn() {
  const p = state.players[state.turn];
  if (!p || p.isHuman || p.finished) return;
  setTimeout(() => doAITurn(p), 800 + Math.random() * 500);
}

function doAITurn(player) {
  if (state.players[state.turn]?.id !== player.id) return; // turn changed
  const move = chooseMove(player.hand, state.pile, state.requiredSize, state.firstPlay && player.hasCard('3', '♠'));
  if (move) {
    playCards(player, move);
  } else {
    passTurn(player);
  }
}

// ===== End game =====
function endGame() {
  const list = $('#finalStandings');
  list.innerHTML = '';
  const n = state.finishedOrder.length;
  state.finishedOrder.forEach((pid, i) => {
    const p = state.players.find(x => x.id === pid);
    const li = document.createElement('li');
    let cls = '';
    let tag = `#${i + 1}`;
    if (i === 0) { cls = 'president'; tag = '👑 President'; }
    else if (i === 1) { cls = 'vp'; tag = '🎖 Vice President'; }
    else if (i === n - 2) { cls = 'dumb'; tag = 'Dumb'; }
    else if (i === n - 1) { cls = 'dumber'; tag = '🤡 Dumber'; }
    li.className = cls;
    li.innerHTML = `<span><strong>${p.name}</strong></span><span class="tag">${tag}</span>`;
    list.appendChild(li);
  });
  state.prevRankings = state.finishedOrder.slice();
  showScreen('end');
}
