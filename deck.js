// Card deck utilities
export const SUITS = ['♠', '♥', '♦', '♣'];
export const SUIT_NAMES = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' };
// Rank ordering: 3 lowest ... 2 highest
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

export function rankValue(rank) {
  return RANKS.indexOf(rank);
}

export function isRed(suit) {
  return suit === '♥' || suit === '♦';
}

export function makeDeck() {
  const deck = [];
  for (const r of RANKS) {
    for (const s of SUITS) {
      deck.push({ rank: r, suit: s, id: `${r}${s}` });
    }
  }
  return deck;
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function deal(deck, numPlayers) {
  const hands = Array.from({ length: numPlayers }, () => []);
  deck.forEach((card, i) => hands[i % numPlayers].push(card));
  hands.forEach(h => h.sort((a, b) => rankValue(a.rank) - rankValue(b.rank)));
  return hands;
}

// Sort hand ascending (low first)
export function sortHand(hand) {
  return hand.slice().sort((a, b) => rankValue(a.rank) - rankValue(b.rank) || a.suit.localeCompare(b.suit));
}

// Group cards by rank: returns Map<rank, card[]>
export function groupByRank(hand) {
  const map = new Map();
  for (const c of hand) {
    if (!map.has(c.rank)) map.set(c.rank, []);
    map.get(c.rank).push(c);
  }
  return map;
}

// Validate a played set: all same rank, returns rank string or null
export function setRank(cards) {
  if (!cards || cards.length === 0) return null;
  const r = cards[0].rank;
  return cards.every(c => c.rank === r) ? r : null;
}

// Can `play` beat `current` (the active pile top)?
// requiredSize: number of cards each play must have (set by round leader)
// firstPlay: if true, must include 3♠
export function isValidPlay(play, current, requiredSize, firstPlay) {
  if (!play || play.length === 0) return false;
  const r = setRank(play);
  if (!r) return false;
  if (requiredSize && play.length !== requiredSize) return false;
  if (firstPlay) {
    if (!play.some(c => c.rank === '3' && c.suit === '♠')) return false;
  }
  if (!current) return true; // leading a new round
  return rankValue(r) > rankValue(setRank(current));
}
