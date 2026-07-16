// Player model
export class Player {
  constructor(id, name, isHuman = false) {
    this.id = id;
    this.name = name;
    this.isHuman = isHuman;
    this.hand = [];
    this.passed = false;
    this.finished = false;
    this.rank = null; // assigned when out of cards: 0=president
  }
  removeCards(cards) {
    const ids = new Set(cards.map(c => c.id));
    this.hand = this.hand.filter(c => !ids.has(c.id));
  }
  hasCard(rank, suit) {
    return this.hand.some(c => c.rank === rank && c.suit === suit);
  }
}
