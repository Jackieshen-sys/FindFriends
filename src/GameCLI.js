const {
  SUIT_DISPLAY, RANK_DISPLAY, SUIT_NAMES,
  NUM_PLAYERS, HAND_SIZE, BOTTOM_SIZE
} = require('./constants');
const BiddingEngine = require('./BiddingEngine');

/**
 * 命令行界面 - 终端显示
 */
class GameCLI {
  constructor() {
    this.trickCount = 0;
  }

  printHeader() {
    console.log('');
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║          找朋友 - 五人制扑克（永远打2）          ║');
    console.log('╚══════════════════════════════════════════════════╝');
    console.log('');
  }

  printMessage(msg) {
    console.log(`  ${msg}`);
  }

  separator() {
    console.log('  ─────────────────────────────────────────');
  }

  // ======================== 发牌展示 ========================

  displayDealResult(game) {
    console.log('【发牌】');
    for (let i = 0; i < NUM_PLAYERS; i++) {
      const p = game.players[i];
      const handStr = p.hand.map(c => c.display).join(' ');
      console.log(`  ${p.name}: ${p.hand.length}张`);
      if (p.isHuman) {
        console.log(`    ${handStr}`);
      }
    }
    console.log(`  底牌: ${BOTTOM_SIZE}张`);
    console.log('');
  }

  // ======================== 叫主展示 ========================

  displayBiddingResult(game) {
    console.log('【叫主阶段】');
    // 叫主过程中的消息由外部打印
    console.log(`  庄家: ${game.players[game.dealerIndex].name}`);
    console.log(`  主花色: ${SUIT_NAMES[game.trumpSuit]} (${SUIT_DISPLAY[game.trumpSuit]})`);
    console.log('');
  }

  // ======================== 声明展示 ========================

  displayDeclaration(game) {
    console.log('【声明阶段】');
    if (game.isSolo) {
      console.log(`  ${game.players[game.dealerIndex].name}: 明独打！`);
    } else if (game.friendCard) {
      console.log(`  ${game.players[game.dealerIndex].name}: 找朋友，朋友牌: ${game.friendCard.display}`);
      if (game.isHiddenSolo) {
        console.log('  (暗独打: 朋友牌在庄家手中/底牌中)');
      }
    }
    console.log('');
  }

  // ======================== 出牌展示 ========================

  displayTrick(game, trick) {
    this.trickCount++;
    console.log(`  ──── 第 ${trick.trickNumber} 手 ────`);

    // 显示每个玩家的出牌
    for (const play of trick.plays) {
      const playerName = game.players[play.playerIndex].name;
      const cardsStr = play.cards.map(c => c.display).join(' ');
      const isWinner = play.playerIndex === trick.winner;
      const marker = isWinner ? ' ← 赢' : '';
      const friendMark = game.friendPlayerIndex === play.playerIndex ? ' (朋友)' : '';

      // 检查是否用了主牌毙
      const hasTrump = play.cards.some(c =>
        c.suit === game.trumpSuit || c.isJoker || (c.isTwo && c.suit !== game.trumpSuit && c.suit === play.cards[0].suit)
      );
      const trumpMark = hasTrump && trick.leadSuit !== game.trumpSuit &&
        !play.cards.every(c => c.suit === trick.leadSuit) ? ' (毙!)' : '';

      console.log(`  ${playerName}${friendMark}: ${cardsStr}${trumpMark}${marker}`);
    }

    // 显示分数
    if (trick.points > 0) {
      console.log(`  本手得分: ${trick.points}分`);
    }

    // 显示闲家当前总分
    const catcherScore = this._calcCatcherScore(game);
    console.log(`  闲家总分: ${catcherScore}分`);
    console.log('');
  }

  _calcCatcherScore(game) {
    let score = 0;
    for (let i = 0; i < NUM_PLAYERS; i++) {
      if (game.getPlayerCamp(i) === 'catcher') {
        score += game.playerPoints[i];
      }
    }
    return score;
  }

  // ======================== 结算展示 ========================

  displaySettlement(game) {
    const s = game.settlement;
    console.log('');
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║                   游戏结束                       ║');
    console.log('╚══════════════════════════════════════════════════╝');
    console.log('');

    console.log('【最终比分】');
    console.log(`  庄家方得分: ${s.dealerScore} 分`);
    console.log(`  闲家方得分: ${s.catcherScore} 分`);
    if (s.isCatcherWinBottom) {
      console.log('  (底牌被闲家扣底，分值翻倍)');
    }
    console.log('');

    console.log(`【结果】${s.dealerWin ? '庄家方' : '闲家方'}获胜`);
    console.log(`  番数: ${s.multiplierLabel} (${s.multiplier}番)`);
    console.log('');

    // 显示模式
    let modeStr = '正常找朋友';
    if (s.mode === 'solo') modeStr = '明独打';
    else if (s.mode === 'hidden_solo') modeStr = '暗独打';

    console.log(`【支付结算 (${modeStr})】`);
    for (const p of s.payouts) {
      const player = game.players[p.playerIndex];
      const sign = p.amount >= 0 ? '+' : '';
      console.log(`  ${player.name} (${p.label}): ${sign}${p.amount}份`);
    }
    console.log('');

    // 显示最终手牌（验证用）
    console.log('【验证】');
    for (let i = 0; i < NUM_PLAYERS; i++) {
      const p = game.players[i];
      console.log(`  ${p.name}: 剩余 ${p.hand.length} 张牌`);
    }
    const totalCards = game.players.reduce((sum, p) => sum + p.hand.length, 0) + game.bottomCards.length;
    console.log(`  总共 ${totalCards} 张（应为108）`);
    console.log('');
  }
}

module.exports = GameCLI;
