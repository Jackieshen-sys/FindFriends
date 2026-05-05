const { RANK_ORDER } = require('./constants');

class Player {
  constructor(id, name, isHuman = false) {
    this.id = id;
    this.name = name;
    this.isHuman = isHuman;
    this.hand = [];
    this.isDealer = false;
    this.isFriend = false;
    this.camp = null; // 'dealer' | 'catcher'
  }

  addCards(cards) {
    this.hand.push(...cards);
  }

  removeCards(cards) {
    // 处理重复牌：逐张移除
    for (const card of cards) {
      const idx = this.hand.findIndex(c => c.suit === card.suit && c.rank === card.rank);
      if (idx !== -1) {
        this.hand.splice(idx, 1);
      }
    }
  }

  sortHand(trumpSuit) {
    const suitGroup = { spades: 0, hearts: 1, clubs: 2, diamonds: 3, joker: 99 };

    this.hand.sort((a, b) => {
      if (trumpSuit) {
        const aTrump = a.isJoker || a.isTwo || a.suit === trumpSuit;
        const bTrump = b.isJoker || b.isTwo || b.suit === trumpSuit;
        if (aTrump && !bTrump) return -1;
        if (!aTrump && bTrump) return 1;
        if (aTrump && bTrump) return b.getPower(trumpSuit) - a.getPower(trumpSuit);
      }

      // Non-trump (or no trump suit): by suit group, then by rank descending
      const sa = suitGroup[a.suit] ?? 99;
      const sb = suitGroup[b.suit] ?? 99;
      if (sa !== sb) return sa - sb;
      return (RANK_ORDER[b.rank] || 0) - (RANK_ORDER[a.rank] || 0);
    });
  }

  hasSuit(suit) {
    return this.hand.some(c => c.suit === suit);
  }

  /**
   * 是否有主牌（含所有2和王）
   */
  hasTrump(trumpSuit) {
    return this.hand.some(c => c.isJoker || c.isTwo || c.suit === trumpSuit);
  }

  /**
   * 获取所有主牌（含所有2和王）
   */
  getTrumpCards(trumpSuit) {
    return this.hand.filter(c => c.isJoker || c.isTwo || c.suit === trumpSuit);
  }

  getCardsBySuit(suit) {
    return this.hand.filter(c => c.suit === suit).sort((a, b) => b.getPower(null) - a.getPower(null));
  }

  hasCards(cards) {
    const handCopy = [...this.hand];
    for (const card of cards) {
      const idx = handCopy.findIndex(c => c.suit === card.suit && c.rank === card.rank);
      if (idx === -1) return false;
      handCopy.splice(idx, 1);
    }
    return true;
  }

  get handSize() {
    return this.hand.length;
  }

  reset() {
    this.hand = [];
    this.isDealer = false;
    this.isFriend = false;
    this.camp = null;
  }
}

module.exports = Player;
