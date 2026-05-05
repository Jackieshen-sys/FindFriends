const Card = require('./Card');
const { SUITS, RANKS, NUM_PLAYERS, HAND_SIZE, BOTTOM_SIZE } = require('./constants');

class Deck {
  constructor() {
    this.cards = [];
    this.init();
  }

  init() {
    this.cards = [];
    for (let d = 0; d < 2; d++) {
      for (const suit of SUITS) {
        for (const rank of RANKS) {
          this.cards.push(new Card(suit, rank));
        }
      }
      this.cards.push(new Card('joker', 'small_joker'));
      this.cards.push(new Card('joker', 'big_joker'));
    }
  }

  shuffle() {
    for (let i = this.cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
  }

  deal() {
    this.shuffle();
    const hands = [];
    let cardIndex = 0;

    for (let i = 0; i < NUM_PLAYERS; i++) {
      const hand = [];
      for (let j = 0; j < HAND_SIZE; j++) {
        hand.push(this.cards[cardIndex++]);
      }
      hands.push(hand);
    }

    const bottom = this.cards.slice(cardIndex, cardIndex + BOTTOM_SIZE);
    return { hands, bottom };
  }

  drawCard() {
    return this.cards.shift();
  }
}

module.exports = Deck;
