const HandEvaluator = require('./HandEvaluator');
const Card = require('./Card');
const { RANK_ORDER, SUIT_NAMES } = require('./constants');

/**
 * 出牌引擎 - 处理跟牌、甩牌压制、牌型比较、一圈牌结果判定
 */
class PlayEngine {

  // ======================== 跟牌合法性检查 ========================

  /**
   * 验证出牌是否合法
   * @param {Player} player - 出牌玩家
   * @param {Card[]} cards - 要出的牌
   * @param {object} trickContext - 当前圈上下文 { leadPlayer, leadCards, leadSuit, trumpSuit, trickCards }
   * @param {boolean} isLeading - 是否为领出者
   * @returns {{ valid: boolean, reason: string, autoPlay: Card[]|null }}
   */
  static validatePlay(player, cards, trickContext, isLeading) {
    // 基本检查：牌必须在手牌中
    if (!player.hasCards(cards)) {
      return { valid: false, reason: '所选牌不在手牌中', autoPlay: null };
    }

    if (cards.length === 0) {
      return { valid: false, reason: '请选择要出的牌', autoPlay: null };
    }

    if (isLeading) {
      return this.validateLead(player, cards, trickContext);
    } else {
      return this.validateFollow(player, cards, trickContext);
    }
  }

  /**
   * 验证领出
   */
  static validateLead(player, cards, trickContext) {
    const { trumpSuit } = trickContext;

    // 单张总是合法
    if (cards.length === 1) {
      return { valid: true, reason: '', autoPlay: null };
    }

    // 检查是否同花色
    const suit = cards[0].suit;
    if (!cards.every(c => c.suit === suit)) {
      return { valid: false, reason: '领出牌必须全部同花色', autoPlay: null };
    }

    // 检查是否为甩牌（3张以上且不是纯拖拉机）
    if (cards.length > 2) {
      const evaluation = HandEvaluator.evaluate(cards);
      if (evaluation.type === 'throw') {
        // 标记为甩牌，稍后验证
        return {
          valid: true,
          reason: '',
          autoPlay: null,
          isThrow: true,
          throwPending: true
        };
      }
    }

    // 拖拉机和对牌直接合法
    return { valid: true, reason: '', autoPlay: null };
  }

  /**
   * 验证跟牌
   * 规则：
   * - 调主：领出2或王，跟牌方有主牌必须跟主牌（含所有2和王+主花色）
   * - 普通跟牌：有领出花色必须跟领出花色
   */
  static validateFollow(player, cards, trickContext) {
    const { leadCards, leadSuit, trumpSuit } = trickContext;
    const numCards = leadCards.length;

    // 张数必须一致
    if (cards.length !== numCards) {
      return { valid: false, reason: `跟牌必须出 ${numCards} 张牌`, autoPlay: null };
    }

    // 判断是否为调主（领出2或王，或领出主花色 = 调主）
    const isTrumpLead = leadCards[0].isTwo || leadCards[0].isJoker || leadSuit === trumpSuit;
    const isTrumpCard = (c) => c.isJoker || c.isTwo || c.suit === trumpSuit;

    if (isTrumpLead) {
      // 调主：有主牌必须跟主牌
      const hasTrump = player.hasTrump(trumpSuit);
      if (hasTrump && !cards.every(c => isTrumpCard(c))) {
        return { valid: false, reason: '调主！有主牌必须出主牌', autoPlay: null };
      }
    } else {
      // 普通跟牌：有领出花色必须跟领出花色
      // 注意：2为王牌，不计入领出花色
      const hasLeadSuit = player.hand.some(c => c.suit === leadSuit && !c.isTwo);
      if (hasLeadSuit) {
        if (!cards.every(c => c.suit === leadSuit)) {
          return { valid: false, reason: `有${SUIT_NAMES[leadSuit]}花色，必须出${SUIT_NAMES[leadSuit]}`, autoPlay: null };
        }
      }
      // 没有领出花色：可以出主牌（毙）或垫其他花色
    }

    return { valid: true, reason: '', autoPlay: null };
  }

  // ======================== 甩牌验证（全局） ========================

  /**
   * 验证甩牌合法性（需要知道所有剩余牌）
   */
  static validateThrowGlobal(cards, allRemainingCards, trumpSuit) {
    return HandEvaluator.validateThrow(cards, allRemainingCards, trumpSuit);
  }

  // ======================== 压制规则检查（甩牌响应） ========================

  /**
   * 检查跟牌是否能压制甩牌领出（满足三个条件）
   *
   * 条件一：牌型结构完全一致（允许向下兼容）
   * 条件二：无一张牌小于甩牌者对应牌（逐一比对）
   * 条件三：最高子牌型压制成功
   */
  static canSuppress(leadCards, responseCards, trumpSuit) {
    // 条件一：结构兼容
    const leadStruct = HandEvaluator.getStructureDescription(leadCards);
    const respStruct = HandEvaluator.getStructureDescription(responseCards);

    if (!HandEvaluator.isStructureCompatible(leadStruct, respStruct)) {
      return { canSuppress: false, reason: '牌型结构不兼容', failCondition: 1 };
    }

    // 条件二：逐一比对
    // 双方牌从大到小排序，跟牌的每张必须 >= 领出的对应牌
    const leadPowers = HandEvaluator.getSortedPowers(leadCards, trumpSuit);
    const respPowers = HandEvaluator.getSortedPowers(responseCards, trumpSuit);

    for (let i = 0; i < leadPowers.length; i++) {
      if (respPowers[i] < leadPowers[i]) {
        return { canSuppress: false, reason: '有牌小于对应位置的牌', failCondition: 2 };
      }
    }

    // 条件三：最高子牌型压制成功
    // 比较双方的最高牌型
    const leadDecomp = HandEvaluator.decompose(leadCards);
    const respDecomp = HandEvaluator.decompose(responseCards);

    if (!this._highestSubtypeWins(leadDecomp, respDecomp, trumpSuit, leadCards[0].suit)) {
      return { canSuppress: false, reason: '最高子牌型未能压制', failCondition: 3 };
    }

    return { canSuppress: true, reason: '', failCondition: -1 };
  }

  /**
   * 比较最高子牌型
   * 比较顺序：拖拉机 > 对牌 > 单张
   */
  static _highestSubtypeWins(leadDecomp, respDecomp, trumpSuit, leadSuit) {
    // 先比拖拉机
    const leadTractors = leadDecomp.tractors;
    const respTractors = respDecomp.tractors;

    if (leadTractors.length > 0 || respTractors.length > 0) {
      // 都有拖拉机，比最高拖拉机
      if (leadTractors.length > 0 && respTractors.length > 0) {
        return this._compareTractor(leadTractors[0], respTractors[0], trumpSuit, leadSuit) <= 0;
      }
      // 一方有拖拉机一方没有：有拖拉机方胜（但前提是结构兼容）
      // 结构兼容检查已确保响应方不会比领出方多拖拉机
      return respTractors.length >= leadTractors.length;
    }

    // 比对牌
    const leadPairs = leadDecomp.pairs;
    const respPairs = respDecomp.pairs;

    if (leadPairs.length > 0 || respPairs.length > 0) {
      if (leadPairs.length > 0 && respPairs.length > 0) {
        return this._comparePair(leadPairs[0], respPairs[0], trumpSuit, leadSuit) <= 0;
      }
      return respPairs.length >= leadPairs.length;
    }

    // 比单张
    if (leadDecomp.singles.length > 0 && respDecomp.singles.length > 0) {
      const leadCard = leadDecomp.singles[0].card;
      const respCard = respDecomp.singles[0].card;
      return Card.compare(leadCard, respCard, trumpSuit) <= 0;
    }

    return true;
  }

  static _compareTractor(t1, t2, trumpSuit, leadSuit) {
    // 拖拉机比较长度和点数
    if (t1.pairs.length !== t2.pairs.length) {
      return t1.pairs.length - t2.pairs.length;
    }
    const r1 = RANK_ORDER[t1.pairs[t1.pairs.length - 1].rank];
    const r2 = RANK_ORDER[t2.pairs[t2.pairs.length - 1].rank];
    // 考虑主牌/副牌
    const t1Trump = t1.suit === trumpSuit ? 100 : t1.suit === leadSuit ? 50 : 0;
    const t2Trump = t2.suit === trumpSuit ? 100 : t2.suit === leadSuit ? 50 : 0;
    return (r1 + t1Trump) - (r2 + t2Trump);
  }

  static _comparePair(p1, p2, trumpSuit, leadSuit) {
    const r1 = RANK_ORDER[p1.rank];
    const r2 = RANK_ORDER[p2.rank];
    const p1Trump = p1.suit === trumpSuit ? 100 : p1.suit === leadSuit ? 50 : 0;
    const p2Trump = p2.suit === trumpSuit ? 100 : p2.suit === leadSuit ? 50 : 0;
    return (r1 + p1Trump) - (r2 + p2Trump);
  }

  // ======================== 一圈牌结果判定 ========================

  /**
   * 判定一圈牌的赢家
   * @param {Array} plays - [{ playerIndex, cards }]
   * @param {string} trumpSuit - 主花色
   * @param {string} leadSuit - 领出花色
   * @param {number} leadPlayerIndex - 领出者
   * @returns {number} 赢家玩家索引
   */
  static resolveTrick(plays, trumpSuit, leadSuit, leadPlayerIndex) {
    if (!plays || plays.length === 0) return -1;
    if (plays.length === 1) return plays[0].playerIndex;

    // 单张领出
    if (plays[0].cards.length === 1) {
      return this._resolveSingleTrick(plays, trumpSuit, leadSuit);
    }

    // 多张牌（对牌、拖拉机、甩牌）
    return this._resolveMultiCardTrick(plays, trumpSuit, leadSuit, leadPlayerIndex);
  }

  /**
   * 单张领出的一圈
   */
  static _resolveSingleTrick(plays, trumpSuit, leadSuit) {
    let winner = plays[0].playerIndex;
    let highestPower = plays[0].cards[0].getPlayPower(trumpSuit, leadSuit);

    for (let i = 1; i < plays.length; i++) {
      const power = plays[i].cards[0].getPlayPower(trumpSuit, leadSuit);
      if (power > highestPower) {
        highestPower = power;
        winner = plays[i].playerIndex;
      }
    }

    return winner;
  }

  /**
   * 多张牌的一圈
   * 比较策略：先看是否有同花色的牌型（对牌/拖拉机），最高者赢
   * 如果都没有有效牌型，领出者赢
   */
  static _resolveMultiCardTrick(plays, trumpSuit, leadSuit, leadPlayerIndex) {
    let bestPlay = null;
    let bestScore = -1;

    for (const play of plays) {
      const score = this._evaluateMultiPlay(play.cards, trumpSuit, leadSuit);
      if (score > bestScore) {
        bestScore = score;
        bestPlay = play;
      }
    }

    return bestPlay ? bestPlay.playerIndex : leadPlayerIndex;
  }

  /**
   * 评估多张牌的打分（用于多圈判定）
   * 简化版：检查是否形成有效的对牌/拖拉机，再比较强度
   */
  static _evaluateMultiPlay(cards, trumpSuit, leadSuit) {
    const evaluation = HandEvaluator.evaluate(cards);

    if (evaluation.type === 'single') {
      // 多张牌不可能评估为单张，这里不会发生
      return evaluation.cards[0].getPlayPower(trumpSuit, leadSuit);
    }

    if (evaluation.type === 'pair') {
      const suit = evaluation.suit;
      // 只有领出花色或主花色的对牌才能参与竞争
      if (suit !== leadSuit && suit !== trumpSuit) return 0;

      const rankPower = RANK_ORDER[evaluation.rank];
      if (suit === trumpSuit) return 10000 + rankPower;
      return 5000 + rankPower;
    }

    if (evaluation.type === 'tractor') {
      const suit = evaluation.suit;
      if (suit !== leadSuit && suit !== trumpSuit) return 0;

      const highestPair = evaluation.pairs[evaluation.pairs.length - 1];
      const rankPower = RANK_ORDER[highestPair.rank];
      const lengthBonus = evaluation.tractorLength * 100;

      if (suit === trumpSuit) return 20000 + lengthBonus + rankPower;
      return 15000 + lengthBonus + rankPower;
    }

    // 甩牌：使用最高牌的大小
    if (evaluation.type === 'throw') {
      let maxPower = 0;
      for (const c of cards) {
        const p = c.getPlayPower(trumpSuit, leadSuit);
        if (p > maxPower) maxPower = p;
      }
      // 如果最高牌是垫牌（小于3000），则不能赢
      return maxPower < 3000 ? 0 : maxPower;
    }

    return 0;
  }

  // ======================== 获取合法出牌 ========================

  /**
   * 获取玩家所有合法的出牌选项（供AI使用）
   * 简化版：只返回单张和对牌选项
   */
  static getValidPlays(player, trickContext, isLeading) {
    if (isLeading) {
      return this._getLeadOptions(player, trickContext);
    } else {
      return this._getFollowOptions(player, trickContext);
    }
  }

  static _getLeadOptions(player, trickContext) {
    const options = [];
    // 各种单张
    for (const card of player.hand) {
      options.push([card]);
    }

    // 各种对牌
    const pairs = this._findPairs(player.hand);
    for (const pair of pairs) {
      options.push(pair);
    }

    return options;
  }

  static _getFollowOptions(player, trickContext) {
    const { leadCards, leadSuit, trumpSuit } = trickContext;
    const numCards = leadCards.length;
    const options = [];

    // 判断是否为调主（领出2或王，或领出主花色 = 调主）
    const isTrumpLead = leadCards[0].isTwo || leadCards[0].isJoker || leadSuit === trumpSuit;
    const isTrumpCard = (c) => c.isJoker || c.isTwo || c.suit === trumpSuit;

    if (isTrumpLead) {
      // 调主：有主牌只能出主牌
      const hasTrump = player.hasTrump(trumpSuit);
      if (hasTrump) {
        const trumpCards = player.hand.filter(c => isTrumpCard(c));
        if (numCards === 1) {
          for (const c of trumpCards) {
            options.push([c]);
          }
        } else if (numCards === 2) {
          const pairs = this._findPairs(trumpCards);
          for (const p of pairs) options.push(p);
          if (trumpCards.length >= 2) {
            options.push([trumpCards[trumpCards.length - 1], trumpCards[trumpCards.length - 2]]);
          }
        } else {
          options.push(trumpCards.slice(0, numCards));
        }
      } else {
        // 没主牌：可出任何牌
        for (const c of player.hand) {
          options.push([c]);
        }
        const pairs = this._findPairs(player.hand);
        for (const p of pairs) options.push(p);
      }
    } else {
      // 普通跟牌
      // 注意：2为王牌，不计入领出花色
      const hasLeadSuit = player.hand.some(c => c.suit === leadSuit && !c.isTwo);

      if (hasLeadSuit) {
        const suitCards = player.getCardsBySuit(leadSuit).filter(c => !c.isTwo);

        if (numCards === 1) {
          for (const c of suitCards) {
            options.push([c]);
          }
        } else {
          const pairs = this._findPairs(suitCards);
          const singles = suitCards;

          if (numCards === 2) {
            for (const p of pairs) options.push(p);
            if (singles.length >= 2) {
              options.push([singles[singles.length - 1], singles[singles.length - 2]]);
            }
          } else {
            options.push(suitCards.slice(0, numCards));
          }
        }
      } else {
        // 没有领出花色：可以出任意牌
        if (numCards === 1) {
          for (const c of player.hand) {
            options.push([c]);
          }
        } else if (numCards === 2) {
          const pairs = this._findPairs(player.hand);
          for (const p of pairs) options.push(p);
          if (player.hand.length >= 2) {
            options.push([player.hand[player.hand.length - 1], player.hand[player.hand.length - 2]]);
          }
        } else {
          options.push(player.hand.slice(0, numCards));
        }
      }
    }

    return options;
  }

  /**
   * 查找手牌中的所有对牌
   */
  static _findPairs(cards) {
    const grouped = {};
    for (const c of cards) {
      const key = `${c.suit}_${c.rank}`;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(c);
    }
    const pairs = [];
    for (const [, group] of Object.entries(grouped)) {
      if (group.length >= 2) {
        pairs.push(group.slice(0, 2));
      }
    }
    return pairs;
  }
}

module.exports = PlayEngine;
