const BiddingEngine = require('./BiddingEngine');
const PlayEngine = require('./PlayEngine');
const { BID_TYPES } = require('./constants');

/**
 * AI玩家 - 叫主、声明、出牌策略
 *
 * Phase 1 策略相对简单，重点在于遵守规则
 */
class AIPlayer {

  // ======================== 叫主策略 ========================

  /**
   * AI决定叫主
   * @param {Player} player
   * @param {object|null} currentHighestBid - 当前最高叫主
   * @param {object} gameContext - 游戏上下文
   * @returns {object|null} bid or null (pass)
   */
  static makeBid(player, currentHighestBid, gameContext) {
    const available = BiddingEngine.getAvailableBids(player);

    // 过滤出能压过当前最高叫主的选项
    const validBids = available.filter(bid =>
      BiddingEngine.canOverride(bid, currentHighestBid)
    );

    if (validBids.length === 0) return null; // Pass

    // 策略：如果有王对，优先叫
    const jokerBids = validBids.filter(
      b => b.type === BID_TYPES.BIG_JOKER_PAIR || b.type === BID_TYPES.SMALL_JOKER_PAIR
    );
    if (jokerBids.length > 0) return jokerBids[0];

    // 有对2：叫最强的对2
    const pairBids = validBids.filter(b => b.type === BID_TYPES.PAIR);
    if (pairBids.length > 0) {
      // 选花色最强的
      return pairBids.sort((a, b) => BiddingEngine.getBidStrength(b) - BiddingEngine.getBidStrength(a))[0];
    }

    // 有单张2：如果当前没人叫或者自己需要叫，就叫
    if (currentHighestBid === null || Math.random() < 0.7) {
      return validBids[0];
    }

    return null;
  }

  // ======================== 声明策略 ========================

  /**
   * AI决定声明类型
   * @param {Player} player - 庄家
   * @param {object} gameContext
   * @returns {object} { type: 'friend'|'solo', friendCard?: Card }
   */
  static declare(player, gameContext) {
    // 75%概率正常找朋友，25%概率明独打
    if (Math.random() < 0.25 && player.hand.length >= 18) {
      // 明独打：牌好才独打
      return { type: 'solo' };
    }

    // 正常找朋友：从手牌中选择一张非2的牌作为朋友牌
    const nonTwos = player.hand.filter(c => !c.isTwo);
    if (nonTwos.length > 0) {
      const friendCard = nonTwos[Math.floor(Math.random() * nonTwos.length)];
      return { type: 'friend', friendCard };
    }

    // 手牌全是2（几乎不可能），选第一张
    return { type: 'friend', friendCard: player.hand[0] };
  }

  // ======================== 出牌策略 ========================

  /**
   * AI选择要出的牌
   * @param {Player} player
   * @param {object} trickContext - 当前圈上下文
   * @param {boolean} isLeading - 是否领出
   * @returns {Card[]} 要出的牌
   */
  static chooseCards(player, trickContext, isLeading) {
    if (isLeading) {
      return this._chooseLead(player, trickContext);
    } else {
      return this._chooseFollow(player, trickContext);
    }
  }

  /**
   * AI领出策略：出最小的单张
   */
  static _chooseLead(player, trickContext) {
    const { trumpSuit } = trickContext;

    // 找非主牌的最小牌（主牌包括所有2和王+主花色）
    const nonTrumpCards = player.hand.filter(c =>
      !c.isJoker && !c.isTwo && c.suit !== trumpSuit
    ).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));

    if (nonTrumpCards.length > 0) {
      return [nonTrumpCards[0]]; // 最小的一张非主牌
    }

    // 全是主牌，出最小的
    const sorted = [...player.hand].sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
    return [sorted[0]];
  }

  /**
   * AI跟牌策略
   */
  static _chooseFollow(player, trickContext) {
    const { leadCards, leadSuit, trumpSuit } = trickContext;
    const numCards = leadCards.length;

    // 判断是否为调主（领出2或王，或领出主花色 = 调主）
    const isTrumpLead = leadCards[0].isTwo || leadCards[0].isJoker || leadSuit === trumpSuit;
    const isTrumpCard = (c) => c.isJoker || c.isTwo || c.suit === trumpSuit;

    if (isTrumpLead) {
      // 调主：必须跟主牌（有主牌的情况下）
      const hasTrump = player.hasTrump(trumpSuit);
      if (numCards === 1) {
        return this._chooseFollowTrumpSingle(player, trumpSuit, hasTrump);
      } else {
        return this._chooseFollowMultiGeneric(player, isTrumpCard, trumpSuit, hasTrump, numCards);
      }
    } else {
      // 普通跟牌（非调主，2不计入领出花色）
      const hasLeadSuit = player.hand.some(c => c.suit === leadSuit && !c.isTwo);
      if (numCards === 1) {
        return this._chooseFollowSingle(player, leadSuit, trumpSuit, hasLeadSuit);
      } else {
        return this._chooseFollowMulti(player, leadCards, leadSuit, trumpSuit, hasLeadSuit, numCards);
      }
    }
  }

  /**
   * AI跟单张（普通）
   */
  static _chooseFollowSingle(player, leadSuit, trumpSuit, hasLeadSuit) {
    if (hasLeadSuit) {
      // 有跟牌花色：出该花色最小牌（不要赢）
      const suitCards = player.getCardsBySuit(leadSuit)
        .filter(c => !c.isTwo)
        .sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
      return [suitCards[0]];
    }

    // 没有跟牌花色：50%概率毙（出最小主牌），50%垫牌
    const trumpCards = player.hand.filter(c =>
      c.isJoker || c.isTwo || c.suit === trumpSuit
    ).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));

    if (trumpCards.length > 0 && Math.random() < 0.5) {
      return [trumpCards[0]];
    }

    // 垫最小的非主牌
    const nonTrump = player.hand.filter(c => {
      if (c.isJoker) return false;
      if (c.suit === trumpSuit) return false;
      if (c.isTwo) return false;
      return true;
    }).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));

    return nonTrump.length > 0 ? [nonTrump[0]] : [player.hand[player.hand.length - 1]];
  }

  /**
   * AI跟单张（调主）
   */
  static _chooseFollowTrumpSingle(player, trumpSuit, hasTrump) {
    if (hasTrump) {
      // 有主牌：出最小主牌
      const trumpCards = player.hand.filter(c =>
        c.isJoker || c.isTwo || c.suit === trumpSuit
      ).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
      return [trumpCards[0]];
    }

    // 没主牌：垫最小的牌
    const sorted = [...player.hand].sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
    return [sorted[0]];
  }

  /**
   * AI跟多张（对牌/拖拉机）- 普通
   */
  static _chooseFollowMulti(player, leadCards, leadSuit, trumpSuit, hasLeadSuit, numCards) {
    if (hasLeadSuit) {
      const suitCards = player.getCardsBySuit(leadSuit)
        .filter(c => !c.isTwo)
        .sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));

      const pairs = PlayEngine._findPairs(suitCards);
      if (pairs.length > 0 && numCards === 2) {
        return pairs.sort((a, b) => a[0].getPower(trumpSuit) - b[0].getPower(trumpSuit))[0];
      }

      return suitCards.slice(0, numCards);
    }

    const sorted = [...player.hand].sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
    return sorted.slice(0, numCards);
  }

  /**
   * AI跟多张（通用）- 按条件过滤可选牌
   */
  static _chooseFollowMultiGeneric(player, filterFn, trumpSuit, hasCards, numCards) {
    if (hasCards) {
      const validCards = player.hand.filter(c => filterFn(c))
        .sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));

      const pairs = PlayEngine._findPairs(validCards);
      if (pairs.length > 0 && numCards === 2) {
        return pairs.sort((a, b) => a[0].getPower(trumpSuit) - b[0].getPower(trumpSuit))[0];
      }

      return validCards.slice(0, numCards);
    }

    const sorted = [...player.hand].sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
    return sorted.slice(0, numCards);
  }

  // ======================== 底牌选择 ========================

  /**
   * AI选择扣底牌
   * @param {Player} player - 庄家（已有28张牌）
   * @param {string} trumpSuit - 主花色
   * @returns {Card[]} 要扣的8张底牌
   */
  static selectBottomCards(player, trumpSuit) {
    // 按大小排序（升序），选最小的8张
    const sorted = [...player.hand].sort((a, b) =>
      a.getPower(trumpSuit) - b.getPower(trumpSuit)
    );

    // 策略：优先保留主牌和有分值的牌
    const keepTrump = [];
    const keepScore = [];
    const discard = [];

    for (const card of sorted) {
      const isTrumpCard = card.isJoker || card.suit === trumpSuit ||
        (card.isTwo && card.suit === trumpSuit);
      const isScore = card.isScore;

      if (discard.length < 8) {
        if (!isTrumpCard && !isScore) {
          discard.push(card);
        } else if (isScore && !isTrumpCard) {
          // 分牌也尽量扣掉？不，分牌留在手上打出去会被闲家抓
          // 策略相反：分牌扣底更安全（除非底牌被扣底会翻倍）
          // 简单策略：低分牌可扣，高分牌保留
          if (card.scoreValue <= 5) {
            discard.push(card);
          } else {
            keepScore.push(card);
          }
        } else {
          keepTrump.push(card);
        }
      } else {
        break;
      }
    }

    // 如果还没凑够8张，从keepScore中取
    while (discard.length < 8 && keepScore.length > 0) {
      discard.push(keepScore.shift());
    }

    // 如果还不够，从keepTrump中取
    while (discard.length < 8 && keepTrump.length > 0) {
      discard.push(keepTrump.shift());
    }

    // 如果还不够（不太可能），从sorted中取最小的
    while (discard.length < 8) {
      const card = sorted.find(c => !discard.includes(c));
      if (card) discard.push(card);
      else break;
    }

    return discard.slice(0, 8);
  }
}

module.exports = AIPlayer;
