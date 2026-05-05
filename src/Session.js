const GameController = require('./GameController');
const GameCLI = require('./GameCLI');

/**
 * 多局对站会话 - 管理玩家点数、结算日志和排名
 *
 * 玩法：
 * 1. 每名玩家开局获得初始点数（可配置，默认10万）
 * 2. 每局游戏结算时，按"份×每份点数"转移点数
 * 3. 所有结算记录日志
 * 4. 最终根据剩余点数排名
 */
class Session {
  constructor({
    playerNames = ['玩家0', '玩家1', '玩家2', '玩家3', '玩家4'],
    initialPoints = 100000,
    pointsPerShare = 100, // 每份=100点
    numGames = 5
  } = {}) {
    this.initialPoints = initialPoints;
    this.pointsPerShare = pointsPerShare;
    this.numGames = numGames;
    this.players = playerNames.map((name, i) => ({
      id: i,
      name,
      points: initialPoints
    }));
    this.gameLogs = [];
    this.gameResults = []; // 每局详细结果
  }

  async run() {
    this._printHeader();

    for (let g = 1; g <= this.numGames; g++) {
      console.log(`\n══════════════════ 第 ${g}/${this.numGames} 局 ══════════════════\n`);

      // 打印当前点数
      this._printPoints('当前点数');

      // 创建并运行一局游戏
      const game = new GameController();
      await game.play();

      // 应用结算
      const pointChanges = this._applySettlement(game.settlement);

      // 记录日志
      const log = this._createLog(game, g, pointChanges);
      this.gameLogs.push(log);

      // 打印本局结算
      this._printGameSettlement(log);
    }

    // 最终排名
    this._printFinalRankings();
    this._printGameLogs();
    this._printChangeSummary();
  }

  /**
   * 将游戏结算的"份"转换为点数并更新玩家余额
   */
  _applySettlement(settlement) {
    const changes = [];
    for (const payout of settlement.payouts) {
      const pointAmount = payout.amount * this.pointsPerShare;
      this.players[payout.playerIndex].points += pointAmount;
      changes.push({
        playerIndex: payout.playerIndex,
        shares: payout.amount,
        points: pointAmount,
        label: payout.label
      });
    }
    return changes;
  }

  _createLog(game, gameNumber, pointChanges) {
    return {
      gameNumber,
      dealerIndex: game.dealerIndex,
      dealerName: game.players[game.dealerIndex]?.name || `玩家${game.dealerIndex}`,
      friendPlayerIndex: game.friendPlayerIndex,
      mode: game.settlement.mode,
      winner: game.settlement.dealerWin ? '庄家方' : '闲家方',
      multiplier: game.settlement.multiplier,
      catcherScore: game.settlement.catcherScore,
      dealerScore: game.settlement.dealerScore,
      pointChanges,
      standings: this.players.map(p => ({ ...p }))
    };
  }

  getRankings() {
    return [...this.players]
      .sort((a, b) => b.points - a.points)
      .map((p, i) => ({ rank: i + 1, ...p }));
  }

  // ======================== 显示 ========================

  _printHeader() {
    console.log('');
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║        找朋友 - 多人对站模式                      ║');
    console.log(`║  初始点数: ${this.initialPoints.toLocaleString()} / 局   `);
    console.log(`║  每份: ${this.pointsPerShare}点 / 共 ${this.numGames}局           ║`);
    console.log('╚══════════════════════════════════════════════════╝');
    console.log('');
  }

  _printPoints(title) {
    console.log(`【${title}】`);
    for (const p of this.players) {
      console.log(`  ${p.name}: ${p.points.toLocaleString()}点`);
    }
    console.log('');
  }

  _printGameSettlement(log) {
    console.log('【本局结算】');
    console.log(`  模式: ${log.mode === 'solo' ? '明独打' : log.mode === 'hidden_solo' ? '暗独打' : '正常找朋友'}`);
    console.log(`  结果: ${log.winner}  ${log.multiplier}番`);
    console.log(`  庄家方 ${log.dealerScore}分 / 闲家方 ${log.catcherScore}分`);

    for (const ch of log.pointChanges) {
      const sign = ch.points >= 0 ? '+' : '';
      const player = this.players[ch.playerIndex];
      console.log(`  ${ch.label} ${player.name}: ${ch.shares}份 (${sign}${ch.points}点) → ${player.points.toLocaleString()}点`);
    }
    console.log('');
  }

  _printFinalRankings() {
    console.log('');
    console.log('╔══════════════════════════════════════════════════╗');
    console.log('║                   最终排名                       ║');
    console.log('╚══════════════════════════════════════════════════╝');
    console.log('');

    const rankings = this.getRankings();
    const medals = ['🥇', '🥈', '🥉', '4', '5'];

    for (let i = 0; i < rankings.length; i++) {
      const p = rankings[i];
      const diff = p.points - this.initialPoints;
      const sign = diff >= 0 ? '+' : '';
      const medal = i < 3 ? medals[i] : `${medals[i]}.`;
      console.log(`  ${medal}  ${p.name}: ${p.points.toLocaleString()}点 (${sign}${diff.toLocaleString()}点)`);
    }
    console.log('');
  }

  _printGameLogs() {
    console.log('【每局结算日志】');
    for (const log of this.gameLogs) {
      const modeStr = log.mode === 'solo' ? '明独打' : log.mode === 'hidden_solo' ? '暗独打' : '找朋友';
      console.log(`  第${log.gameNumber}局 | ${log.dealerName} ${modeStr} | ${log.winner} ${log.multiplier}番 | ${log.dealerScore}:${log.catcherScore}`);

      // 单行显示点数变化
      const changes = log.pointChanges
        .map(ch => {
          const player = this.players[ch.playerIndex];
          const sign = ch.points >= 0 ? '+' : '';
          return `${player.name}:${sign}${ch.points}`;
        })
        .join(' ');
      console.log(`    ${changes}`);
    }
    console.log('');
  }

  _printChangeSummary() {
    console.log('【净变化汇总】');
    for (const p of this.getRankings()) {
      const diff = p.points - this.initialPoints;
      const sign = diff >= 0 ? '+' : '';
      console.log(`  ${p.name}: ${sign}${diff.toLocaleString()}点`);
    }
    console.log('');
  }
}

module.exports = Session;
