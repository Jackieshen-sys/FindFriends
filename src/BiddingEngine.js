const { BID_TYPES, BID_STRENGTH, SUIT_ORDER, SUIT_NAMES, RANK_DISPLAY } = require('./constants');

/**
 * 叫主引擎 - 处理叫主逻辑
 *
 * 叫主规则：
 * - 亮出一张2即可叫主，该2的花色为主花色
 * - 多人叫主时，后叫压前叫
 * - 叫法强度：单张2 < 对2(方块<梅花<红桃<黑桃) < 小王对 < 大王对
 */
class BiddingEngine {

  /**
   * 计算叫主的强度值
   */
  static getBidStrength(bid) {
    if (!bid) return -1;

    let base = BID_STRENGTH[bid.type] || 0;

    // 对2类型：花色加成
    if (bid.type === BID_TYPES.PAIR || bid.type === BID_TYPES.SINGLE) {
      base += SUIT_ORDER[bid.suit] || 0;
    }

    return base;
  }

  /**
   * 判断玩家是否有资格进行某个叫主
   */
  static canMakeBid(player, bidType, suit) {
    if (bidType === BID_TYPES.SINGLE) {
      // 需要至少一张该花色的2
      return player.hand.some(c => c.rank === '2' && c.suit === suit);
    }

    if (bidType === BID_TYPES.PAIR) {
      // 需要两张同花色的2
      const twos = player.hand.filter(c => c.rank === '2' && c.suit === suit);
      return twos.length >= 2;
    }

    if (bidType === BID_TYPES.SMALL_JOKER_PAIR) {
      const jokers = player.hand.filter(c => c.rank === 'small_joker');
      return jokers.length >= 2;
    }

    if (bidType === BID_TYPES.BIG_JOKER_PAIR) {
      const jokers = player.hand.filter(c => c.rank === 'big_joker');
      return jokers.length >= 2;
    }

    return false;
  }

  /**
   * 检查一个叫主是否能压过当前最高叫主
   * 单张2对单张2：后叫压前叫
   * 对2对对2：花色大的赢（或同花色后叫赢）
   * 不同类型：基础强度高的赢
   */
  static canOverride(newBid, currentHighestBid) {
    if (!currentHighestBid) return true;

    // 单张2对单张2：后叫压前叫（同强度，但后叫者赢）
    if (newBid.type === BID_TYPES.SINGLE && currentHighestBid.type === BID_TYPES.SINGLE) {
      return true;
    }

    // 对2对对2：花色大的赢，同花色后叫赢
    if (newBid.type === BID_TYPES.PAIR && currentHighestBid.type === BID_TYPES.PAIR) {
      const newOrder = SUIT_ORDER[newBid.suit] || 0;
      const curOrder = SUIT_ORDER[currentHighestBid.suit] || 0;
      if (newOrder > curOrder) return true;
      if (newOrder === curOrder) return true; // 同花色，后叫压前叫
      return false;
    }

    // 不同类型：比基础强度
    return this.getBidStrength(newBid) > this.getBidStrength(currentHighestBid);
  }

  /**
   * 叫主显示文本
   */
  static bidDisplay(bid) {
    if (!bid) return 'Pass';

    switch (bid.type) {
      case BID_TYPES.SINGLE:
        return `叫单张${SUIT_NAMES[bid.suit]}2`;
      case BID_TYPES.PAIR:
        return `叫对${SUIT_NAMES[bid.suit]}2`;
      case BID_TYPES.SMALL_JOKER_PAIR:
        return '叫小王对';
      case BID_TYPES.BIG_JOKER_PAIR:
        return '叫大王对';
      default:
        return 'Unknown';
    }
  }

  /**
   * 获取玩家可用的叫主选项
   */
  static getAvailableBids(player) {
    const options = [];

    // 检查单张2（四种花色）
    for (const suit of ['spades', 'hearts', 'clubs', 'diamonds']) {
      if (player.hand.some(c => c.rank === '2' && c.suit === suit)) {
        options.push({ type: BID_TYPES.SINGLE, suit });
      }
    }

    // 检查对2
    for (const suit of ['spades', 'hearts', 'clubs', 'diamonds']) {
      const suitTwos = player.hand.filter(c => c.rank === '2' && c.suit === suit);
      if (suitTwos.length >= 2) {
        options.push({ type: BID_TYPES.PAIR, suit });
      }
    }

    // 检查小王对
    const smallJokers = player.hand.filter(c => c.rank === 'small_joker');
    if (smallJokers.length >= 2) {
      options.push({ type: BID_TYPES.SMALL_JOKER_PAIR });
    }

    // 检查大王对
    const bigJokers = player.hand.filter(c => c.rank === 'big_joker');
    if (bigJokers.length >= 2) {
      options.push({ type: BID_TYPES.BIG_JOKER_PAIR });
    }

    return options;
  }

  /**
   * 确定叫主最终结果
   * @param {Array} bids - 所有叫主记录 [{ playerIndex, bid }]
   * @returns { playerIndex: number, bid: object } 叫主成功的玩家和叫主信息
   */
  static resolveWinner(bids) {
    if (!bids || bids.length === 0) return null;

    let winner = bids[0];
    for (let i = 1; i < bids.length; i++) {
      if (this.getBidStrength(bids[i].bid) > this.getBidStrength(winner.bid)) {
        winner = bids[i];
      }
    }

    return winner;
  }
}

module.exports = BiddingEngine;
