// AI strategy: play lowest valid combo. Prefer using duplicates early.
import { RANKS, rankValue, groupByRank, isValidPlay } from './deck.js';

// Returns array of cards to play, or null to pass.
export function chooseMove(hand, current, requiredSize, firstPlay) {
  const groups = groupByRank(hand);
  // Sorted ranks ascending
  const ranks = Array.from(groups.keys()).sort((a, b) => rankValue(a) - rankValue(b));

  // If first play of game, must include 3♠. Build smallest valid set containing 3♠.
  if (firstPlay) {
    const threes = groups.get('3') || [];
    // Play all threes we have (prefer dumping duplicates) — but at minimum the 3♠
    const withSpade = threes.find(c => c.suit === '♠');
    if (!withSpade) return null;
    // Play as many 3s as we hold (good to dump low duplicates)
    return threes.slice();
  }

  const size = requiredSize || null;

  // If leading a new round (no current), prefer playing lowest set,
  // preferring to dump pairs/triples of low cards early.
  if (!current) {
    // Try sizes from largest down (dump duplicates), but start from low ranks.
    // Heuristic: find lowest rank with biggest group.
    let best = null;
    for (const r of ranks) {
      const cards = groups.get(r);
      // Don't lead with 2s if possible (save high)
      const candidate = cards.slice();
      if (!best || candidate.length > best.length ||
          (candidate.length === best.length && rankValue(r) < rankValue(best[0].rank))) {
        best = candidate;
      }
    }
    // Prefer leading low singles when we have many ranks: actually take lowest rank set as-is
    const lowest = groups.get(ranks[0]);
    // If lowest rank has duplicates, lead with all of them
    return lowest.length > 1 ? lowest.slice() : lowest.slice(0, 1);
  }

  // Following a play of given size: find smallest set with >= size cards and higher rank.
  const currentRankVal = rankValue(current[0].rank);
  let bestPlay = null;
  for (const r of ranks) {
    if (rankValue(r) <= currentRankVal) continue;
    const cards = groups.get(r);
    if (cards.length < size) continue;
    const play = cards.slice(0, size);
    if (isValidPlay(play, current, size, false)) {
      if (!bestPlay || rankValue(r) < rankValue(bestPlay[0].rank)) {
        bestPlay = play;
      }
    }
  }
  return bestPlay; // null = pass
}
