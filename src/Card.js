const { RANK_ORDER, SCORE_VALUES, SUIT_DISPLAY, RANK_DISPLAY } = require('./constants');

class Card {
  constructor(suit, rank) {
    this.suit = suit;   // 'spades'|'hearts'|'clubs'|'diamonds'|'joker'
    this.rank = rank;   // '3'~'2'|'small_joker'|'big_joker'
  }

  get id() {
    return `${this.suit}_${this.rank}`;
  }

  get isScore() {
    return this.rank in SCORE_VALUES;
  }

  get scoreValue() {
    return SCORE_VALUES[this.rank] || 0;
  }

  get display() {
    return `${SUIT_DISPLAY[this.suit] || ''}${RANK_DISPLAY[this.rank]}`;
  }

  get isJoker() {
    return this.suit === 'joker';
  }

  get isTwo() {
    return this.rank === '2';
  }

  isMainSuitTwo(trumpSuit) {
    return this.rank === '2' && this.suit === trumpSuit;
  }

  // 绝对大小（用于排序）
  getPower(trumpSuit) {
    if (this.rank === 'big_joker') return 1000;
    if (this.rank === 'small_joker') return 900;
    if (this.rank === '2' && this.suit === trumpSuit) return 800;
    if (this.rank === '2') return 700;
    if (this.suit === trumpSuit) return 500 + RANK_ORDER[this.rank];
    return 200 + RANK_ORDER[this.rank];
  }

  // 出牌时大小（考虑领出花色，垫牌永远小于领出花色和主牌）
  getPlayPower(trumpSuit, leadSuit) {
    if (this.rank === 'big_joker') return 10000;
    if (this.rank === 'small_joker') return 9000;
    if (this.rank === '2' && this.suit === trumpSuit) return 8000;
    if (this.rank === '2') return 7000;
    if (this.suit === trumpSuit) return 5000 + RANK_ORDER[this.rank];
    if (this.suit === leadSuit) return 3000 + RANK_ORDER[this.rank];
    return RANK_ORDER[this.rank]; // 垫牌，不能赢
  }

  equals(other) {
    return this.suit === other.suit && this.rank === other.rank;
  }

  static compare(a, b, trumpSuit) {
    const pa = a.getPower(trumpSuit);
    const pb = b.getPower(trumpSuit);
    return pa > pb ? 1 : pa < pb ? -1 : 0;
  }
}

module.exports = Card;
