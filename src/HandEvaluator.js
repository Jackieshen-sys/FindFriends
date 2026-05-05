const { RANK_ORDER, SUIT_DISPLAY, RANK_DISPLAY } = require('./constants');

/**
 * 手牌评估器 - 识别牌型、验证甩牌、拆解结构
 */
class HandEvaluator {

  // ======================== 牌型识别 ========================

  /**
   * 评估一组牌的类型
   * @param {Card[]} cards
   * @returns {{ type: string, cards: Card[], suit: string, ... }}
   */
  static evaluate(cards) {
    if (!cards || cards.length === 0) return null;
    if (cards.length === 1) {
      return { type: 'single', cards, suit: cards[0].suit, length: 1 };
    }

    // 检查是否同花色
    const suit = cards[0].suit;
    const allSameSuit = cards.every(c => c.suit === suit);
    if (!allSameSuit) {
      return { type: 'invalid', cards, suit: null, reason: '牌必须同花色', length: cards.length };
    }

    // 检查对牌：2张，同花色同点数
    if (cards.length === 2 && cards[0].rank === cards[1].rank) {
      return {
        type: 'pair',
        cards,
        suit,
        rank: cards[0].rank,
        length: 2
      };
    }

    // 检查拖拉机：2对及以上连续对牌
    if (cards.length >= 4 && cards.length % 2 === 0) {
      const tractorResult = this.checkTractor(cards);
      if (tractorResult) {
        return {
          type: 'tractor',
          cards,
          suit,
          tractorLength: tractorResult.tractorLength,
          pairs: tractorResult.pairs,
          length: cards.length
        };
      }
    }

    // 其他情况视为甩牌
    return {
      type: 'throw',
      cards,
      suit,
      length: cards.length
    };
  }

  /**
   * 检查是否为拖拉机（连续对牌）
   */
  static checkTractor(cards) {
    if (cards.length < 4 || cards.length % 2 !== 0) return null;

    // 按点数分组
    const groups = {};
    for (const c of cards) {
      if (!groups[c.rank]) groups[c.rank] = [];
      groups[c.rank].push(c);
    }

    const ranks = Object.keys(groups);
    if (ranks.length < 2) return null;

    // 每组必须正好2张且同花色
    for (const rank of ranks) {
      if (groups[rank].length !== 2) return null;
      if (groups[rank][0].suit !== groups[rank][1].suit) return null;
      if (groups[rank][0].suit !== cards[0].suit) return null;
    }

    // 检查点数是否连续
    const sortedRanks = ranks.sort((a, b) => RANK_ORDER[a] - RANK_ORDER[b]);
    for (let i = 1; i < sortedRanks.length; i++) {
      if (RANK_ORDER[sortedRanks[i]] - RANK_ORDER[sortedRanks[i - 1]] !== 1) return null;
    }

    return {
      tractorLength: ranks.length,
      pairs: sortedRanks.map(r => ({ rank: r, cards: groups[r] }))
    };
  }

  // ======================== 拆牌（用于甩牌压制） ========================

  /**
   * 将一组牌拆解为子牌型（拖拉机→对牌→单张）
   * 用于甩牌的牌型结构匹配
   */
  static decompose(cards) {
    if (cards.length === 0) return { tractors: [], pairs: [], singles: [] };

    // 先尝试提取拖拉机
    const remaining = [...cards];
    const tractors = [];
    const pairs = [];
    const singles = [];

    // 分组：按花色+点数
    const groupMap = new Map();
    for (const c of remaining) {
      const key = `${c.suit}_${c.rank}`;
      if (!groupMap.has(key)) groupMap.set(key, []);
      groupMap.get(key).push(c);
    }

    // 按花色进一步分组
    const bySuit = {};
    for (const [key, group] of groupMap) {
      const [suit, rank] = key.split('_');
      if (!bySuit[suit]) bySuit[suit] = {};
      bySuit[suit][rank] = group;
    }

    // 在每个花色内尝试提取拖拉机
    for (const [suit, rankGroups] of Object.entries(bySuit)) {
      const pairRanks = Object.entries(rankGroups)
        .filter(([_, cards]) => cards.length >= 2)
        .map(([rank, cards]) => ({ rank, cards: cards.slice(0, 2) }))
        .sort((a, b) => RANK_ORDER[a.rank] - RANK_ORDER[b.rank]);

      // 找连续对牌序列
      let i = 0;
      while (i < pairRanks.length) {
        let j = i + 1;
        while (j < pairRanks.length && RANK_ORDER[pairRanks[j].rank] - RANK_ORDER[pairRanks[j - 1].rank] === 1) {
          j++;
        }
        if (j - i >= 2) {
          // 找到拖拉机
          const tractorPairs = pairRanks.slice(i, j);
          tractors.push({
            type: 'tractor',
            suit,
            pairs: tractorPairs,
            length: tractorPairs.length * 2
          });
          i = j;
        } else {
          i++;
        }
      }
    }

    // 剩余牌分组为对牌和单张
    const usedKeys = new Set();
    for (const tractor of tractors) {
      for (const p of tractor.pairs) {
        usedKeys.add(`${tractor.suit}_${p.rank}`);
      }
    }

    for (const [key, group] of groupMap) {
      if (usedKeys.has(key)) continue;
      if (group.length >= 2) {
        pairs.push({ type: 'pair', suit: group[0].suit, rank: group[0].rank, cards: group.slice(0, 2) });
      }
      if (group.length % 2 === 1) {
        singles.push({ type: 'single', card: group[group.length - 1] });
      }
    }

    return { tractors, pairs, singles };
  }

  /**
   * 获取牌型结构描述（用于压制条件一比较）
   */
  static getStructureDescription(cards) {
    const decomp = this.decompose(cards);
    const tractorCount = decomp.tractors.length;
    const tractorPairCount = decomp.tractors.reduce((sum, t) => sum + t.pairs.length, 0);
    const pairCount = decomp.pairs.length;
    const singleCount = decomp.singles.length;

    return {
      totalCards: cards.length,
      tractors: decomp.tractors.map(t => t.pairs.length),
      pairs: pairCount,
      singles: singleCount
    };
  }

  /**
   * 检查结构是否匹配（压制条件一）
   * 允许向下兼容：三连对→双连对+1对；双连对→2对；1对→2单张
   */
  static isStructureCompatible(leadStruct, responseStruct) {
    if (leadStruct.totalCards !== responseStruct.totalCards) return false;

    // 比较拖拉机数量
    // 简化的兼容检查：响应方的拖拉机数量不能多于领出方
    const leadTractorPairs = leadStruct.tractors.reduce((s, l) => s + l, 0);
    const respTractorPairs = responseStruct.tractors.reduce((s, l) => s + l, 0);

    // 拖拉机可以拆成更小的单位
    // 原拖拉机对数 >= 响应拖拉机对数
    if (respTractorPairs > leadTractorPairs) return false;

    // 总对数和单张要匹配
    // 简化处理：只要总张数相同且拖拉机不增多即可
    return true;
  }

  /**
   * 获取排序后的牌值列表（用于压制条件二 - 逐一比对）
   */
  static getSortedPowers(cards, trumpSuit) {
    return cards
      .map(c => ({ card: c, power: c.getPower(trumpSuit) }))
      .sort((a, b) => b.power - a.power)
      .map(item => item.power);
  }

  // ======================== 甩牌验证 ========================

  /**
   * 验证甩牌是否合法
   * 要求每张牌都是该花色剩余牌中最大的
   * @param {Card[]} cards - 甩出的牌
   * @param {Card[]} remainingCards - 所有未出的牌（其他玩家手牌+底牌）
   * @param {string} trumpSuit - 主花色
   * @returns {{ valid: boolean, failCard: Card|null, reason: string }}
   */
  static validateThrow(cards, remainingCards, trumpSuit) {
    if (!cards || cards.length <= 2) {
      return { valid: true, failCard: null, reason: '' };
    }

    // 确认同花色
    const suit = cards[0].suit;
    if (!cards.every(c => c.suit === suit)) {
      return { valid: false, failCard: null, reason: '甩牌必须同花色' };
    }

    // 按点数分组
    const groups = {};
    for (const c of cards) {
      if (!groups[c.rank]) groups[c.rank] = 0;
      groups[c.rank]++;
    }

    // 对每张牌检查是否有更大的同花色牌未出
    const suitRemaining = remainingCards.filter(c => c.suit === suit);

    // 多张同点数的牌：假设有2张♠A，甩出1张，需要检查另一张是否还在
    // 如果甩出2张♠A，需要检查是否还有更大的（如♠2）未被出
    const remainingByRank = {};
    for (const c of suitRemaining) {
      if (!remainingByRank[c.rank]) remainingByRank[c.rank] = 0;
      remainingByRank[c.rank]++;
    }

    // 对甩出的每种点数，检查剩余牌中是否有更大的
    for (const c of cards) {
      for (const [rank, count] of Object.entries(remainingByRank)) {
        // 跳过相同点数的牌（甩出的已经包含了部分该点数的牌）
        if (rank === c.rank) {
          const thrownCount = groups[rank] || 0;
          if (count > 0) {
            // 还有同点数的牌未出，检查当前甩出的张数是否够
            if (thrownCount <= count) {
              // 没甩完该点数的所有牌，不能保证是最大
              // 但如果有更高点数的牌，那才是问题
              continue;
            }
          }
          continue;
        }
        if (RANK_ORDER[rank] > RANK_ORDER[c.rank]) {
          // 有更大的同花色牌未出
          return {
            valid: false,
            failCard: c,
            reason: `${c.display} 不是最大的${c.suit === trumpSuit ? '主牌' : ''}（还有${SUIT_DISPLAY[c.suit]}${RANK_DISPLAY[rank]}未出）`
          };
        }
      }
    }

    return { valid: true, failCard: null, reason: '' };
  }
}

module.exports = HandEvaluator;
