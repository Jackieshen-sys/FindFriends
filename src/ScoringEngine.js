const {
  SCORING_DEALER_WIN, SCORING_CATCHER_WIN,
  WINNING_SCORE
} = require('./constants');

/**
 * 计分引擎 - 处理番数计算和阵营支付
 */
class ScoringEngine {

  /**
   * 计算闲家总分（从每手牌的点数累加）
   */
  static calculateCatcherScore(trickHistory, bottomCards, lastTrickWinnerIsCatcher) {
    let catcherScore = 0;

    // 累加每手牌中闲家赢得的分数
    for (const trick of trickHistory) {
      catcherScore += trick.catcherPoints || 0;
    }

    // 底牌被闲家扣底，分值翻倍
    if (lastTrickWinnerIsCatcher) {
      const bottomPoints = bottomCards.reduce((sum, c) => sum + c.scoreValue, 0);
      catcherScore += bottomPoints * 2;
    }

    return catcherScore;
  }

  /**
   * 根据闲家分数计算番数
   * @param {number} catcherScore - 闲家总得分
   * @param {boolean} dealerWin - 庄家方是否赢
   * @returns {{ multiplier: number, label: string }}
   */
  static getMultiplier(catcherScore, dealerWin) {
    if (dealerWin) {
      for (const row of SCORING_DEALER_WIN) {
        if (catcherScore <= row.maxScore) {
          return { multiplier: row.multiplier, label: row.label };
        }
      }
      // 如果闲家超过75分但庄家仍赢（理论上不会发生），返回1番
      return { multiplier: 1, label: '1番' };
    } else {
      for (const row of SCORING_CATCHER_WIN) {
        if (catcherScore >= row.minScore) {
          if (!row.maxScore || catcherScore <= row.maxScore) {
            return { multiplier: row.multiplier, label: row.label };
          }
        }
      }
      // 超过150分，按20番
      return { multiplier: 20, label: '20番' };
    }
  }

  /**
   * 判断庄家是否赢
   * 闲家抓分 >= 80 则闲家赢，否则庄家赢
   */
  static isDealerWin(catcherScore) {
    return catcherScore < WINNING_SCORE;
  }

  /**
   * 计算支付
   * @param {number} multiplier - 番数
   * @param {string} mode - 游戏模式: 'normal' | 'solo' | 'hidden_solo'
   * @param {boolean} dealerWin - 庄家方是否赢
   * @returns {Array} payouts - [{ playerIndex, amount, label }]
   */
  static calculatePayouts(playerCount, dealerIndex, friendIndex, multiplier, mode, dealerWin) {
    const payouts = [];

    if (mode === 'solo') {
      // 明独打：1v4
      // 庄家赢：庄家+8份，每位闲家-2份
      // 庄家输：庄家-8份，每位闲家+2份
      const base = multiplier;
      for (let i = 0; i < playerCount; i++) {
        if (i === dealerIndex) {
          const amount = dealerWin ? 8 * base : -8 * base;
          payouts.push({ playerIndex: i, amount, label: '庄家' });
        } else {
          const amount = dealerWin ? -2 * base : 2 * base;
          payouts.push({ playerIndex: i, amount, label: '闲家' });
        }
      }
    } else if (mode === 'hidden_solo') {
      // 暗独打：1v4
      // 庄家赢：庄家+4份，每位闲家-1份
      // 庄家输：庄家-4份，每位闲家+1份
      const base = multiplier;
      for (let i = 0; i < playerCount; i++) {
        if (i === dealerIndex) {
          const amount = dealerWin ? 4 * base : -4 * base;
          payouts.push({ playerIndex: i, amount, label: '庄家(暗独打)' });
        } else {
          const amount = dealerWin ? -1 * base : 1 * base;
          payouts.push({ playerIndex: i, amount, label: '闲家' });
        }
      }
    } else {
      // 正常找朋友：2v3
      // 庄家赢：庄家+2份，朋友+1份，3位闲家各-1份
      // 庄家输：庄家-2份，朋友-1份，3位闲家各+1份
      const base = multiplier;
      for (let i = 0; i < playerCount; i++) {
        if (i === dealerIndex) {
          const amount = dealerWin ? 2 * base : -2 * base;
          payouts.push({ playerIndex: i, amount, label: '庄家' });
        } else if (i === friendIndex) {
          const amount = dealerWin ? 1 * base : -1 * base;
          payouts.push({ playerIndex: i, amount, label: '朋友' });
        } else {
          const amount = dealerWin ? -1 * base : 1 * base;
          payouts.push({ playerIndex: i, amount, label: '闲家' });
        }
      }
    }

    return payouts;
  }

  /**
   * 便捷结算
   */
  static settle(trickHistory, bottomCards, lastTrickWinnerIsCatcher,
    playerCount, dealerIndex, friendIndex, mode) {

    const catcherScore = this.calculateCatcherScore(
      trickHistory, bottomCards, lastTrickWinnerIsCatcher
    );
    const dealerWin = this.isDealerWin(catcherScore);
    const { multiplier, label } = this.getMultiplier(catcherScore, dealerWin);
    const payouts = this.calculatePayouts(
      playerCount, dealerIndex, friendIndex, multiplier, mode, dealerWin
    );

    return {
      catcherScore,
      dealerWin,
      multiplier,
      multiplierLabel: label,
      payouts
    };
  }
}

module.exports = ScoringEngine;
