const Deck = require('./Deck');
const Player = require('./Player');
const BiddingEngine = require('./BiddingEngine');
const PlayEngine = require('./PlayEngine');
const ScoringEngine = require('./ScoringEngine');
const AIPlayer = require('./AIPlayer');
const GameCLI = require('./GameCLI');
const { NUM_PLAYERS, HAND_SIZE, BOTTOM_SIZE, PHASES } = require('./constants');

/**
 * 游戏控制器 - 状态机和主循环
 */
class GameController {
  constructor() {
    this.reset();
  }

  reset() {
    this.phase = PHASES.DEALING;
    this.players = [];
    this.deck = null;
    this.bottomCards = [];
    this.dealerIndex = -1;
    this.trumpSuit = null;
    this.friendCard = null;
    this.friendPlayerIndex = -1;  // -1 = 未揭示
    this.isSolo = false;
    this.isHiddenSolo = false;
    this.mode = 'normal'; // 'normal' | 'solo' | 'hidden_solo'
    this.currentPlayerIndex = 0;
    this.trickHistory = [];
    this.playerPoints = [0, 0, 0, 0, 0];
    this.cli = new GameCLI();
  }

  // ======================== 主入口 ========================

  async play() {
    this.cli.printHeader();

    let attempts = 0;
    while (attempts < 10) {
      attempts++;
      this.reset();

      // Phase 1: 发牌
      this.startNewGame();
      this.cli.displayDealResult(this);

      // Phase 2: 叫主
      this.runBiddingPhase();
      this.cli.displayBiddingResult(this);

      if (this.dealerIndex === -1) {
        this.cli.printMessage('无人叫主，重新发牌...\n');
        continue;
      }

      // Phase 3: 声明
      this.runDeclaringPhase();
      this.cli.displayDeclaration(this);

      // Phase 4: 出牌
      this.runPlayPhase();

      // Phase 5: 结算
      this.runSettlementPhase();
      this.cli.displaySettlement(this);
      return;
    }

    this.cli.printMessage('多次无人叫主，游戏结束');
  }

  // ======================== Phase 1: 发牌 ========================

  startNewGame() {
    // 初始化玩家
    const names = ['玩家0', '玩家1', '玩家2', '玩家3', '玩家4'];
    for (let i = 0; i < NUM_PLAYERS; i++) {
      this.players.push(new Player(i, names[i], i === 0)); // 玩家0为人类（预留）
    }

    // 发牌
    this.deck = new Deck();
    const { hands, bottom } = this.deck.deal();

    for (let i = 0; i < NUM_PLAYERS; i++) {
      this.players[i].addCards(hands[i]);
      this.players[i].sortHand(null);
    }

    this.bottomCards = bottom;
    this.phase = PHASES.BIDDING;
  }

  // ======================== Phase 2: 叫主 ========================

  runBiddingPhase() {
    let highestBid = null;
    const allBids = [];

    // 每轮每位玩家叫主一次，共5轮（但实际只需要1圈）
    // 简化：每位玩家依次叫主一次，后叫可压前叫
    for (let round = 0; round < 1; round++) {
      for (let i = 0; i < NUM_PLAYERS; i++) {
        const player = this.players[i];
        const bid = AIPlayer.makeBid(player, highestBid, {
          trumpSuit: this.trumpSuit,
          players: this.players
        });

        if (bid) {
          if (BiddingEngine.canOverride(bid, highestBid)) {
            highestBid = bid;
            this.dealerIndex = i;
            allBids.push({ playerIndex: i, bid });
          } else {
            allBids.push({ playerIndex: i, bid: null });
          }
        } else {
          allBids.push({ playerIndex: i, bid: null });
        }
      }
    }

    // 如果无人叫主，发牌重来
    if (this.dealerIndex === -1) return;

    // 设置庄家和主花色
    const winner = BiddingEngine.resolveWinner(allBids.filter(b => b.bid !== null));
    if (winner) {
      this.dealerIndex = winner.playerIndex;
      this.players[this.dealerIndex].isDealer = true;
      this.players[this.dealerIndex].camp = 'dealer';

      // 设置主花色
      if (winner.bid.suit) {
        this.trumpSuit = winner.bid.suit;
      } else {
        // 王对叫主：庄家自由选择主花色（AI选第一个花色）
        const suits = ['spades', 'hearts', 'clubs', 'diamonds'];
        this.trumpSuit = suits[Math.floor(Math.random() * suits.length)];
      }
    }

    // 整理所有玩家手牌
    for (const p of this.players) {
      p.sortHand(this.trumpSuit);
    }

    this.phase = PHASES.DECLARING;
  }

  // ======================== Phase 3: 声明 ========================

  runDeclaringPhase() {
    const dealer = this.players[this.dealerIndex];

    // 庄家收底牌
    dealer.addCards(this.bottomCards);
    dealer.sortHand(this.trumpSuit);

    // 庄家扣底牌
    const discards = AIPlayer.selectBottomCards(dealer, this.trumpSuit);
    dealer.removeCards(discards);
    this.bottomCards = discards;

    // 庄家声明
    const declaration = AIPlayer.declare(dealer, {
      trumpSuit: this.trumpSuit,
      dealerIndex: this.dealerIndex
    });

    if (declaration.type === 'solo') {
      this.isSolo = true;
      this.mode = 'solo';
      this.cli.printMessage(`${dealer.name} 宣布：明独打！`);
    } else {
      this.friendCard = declaration.friendCard;
      this.mode = 'normal';

      // 检查是否为暗独打（朋友牌全在庄家手中+底牌中）
      if (this._isHiddenSolo()) {
        this.isHiddenSolo = true;
        this.mode = 'hidden_solo';
      }
    }

    // 设置阵营
    for (let i = 0; i < NUM_PLAYERS; i++) {
      if (i === this.dealerIndex) {
        this.players[i].camp = 'dealer';
      } else {
        this.players[i].camp = 'catcher';
      }
    }

    this.phase = PHASES.PLAYING;
  }

  /**
   * 检查是否为暗独打（朋友牌不可能被闲家打出）
   */
  _isHiddenSolo() {
    if (!this.friendCard || this.isSolo) return false;

    // 统计所有朋友牌的位置
    const allCards = [];

    // 庄家手牌
    for (const c of this.players[this.dealerIndex].hand) {
      allCards.push(c);
    }

    // 底牌
    for (const c of this.bottomCards) {
      allCards.push(c);
    }

    // 如果所有朋友牌都在庄家和底牌中
    const friendCards = allCards.filter(c =>
      c.suit === this.friendCard.suit && c.rank === this.friendCard.rank
    );

    // 两副牌共有2张同花色同点数的牌
    return friendCards.length >= 2;
  }

  // ======================== Phase 4: 出牌 ========================

  runPlayPhase() {
    // 庄家领出第一手
    this.currentPlayerIndex = this.dealerIndex;

    for (let trickNum = 0; trickNum < HAND_SIZE; trickNum++) {
      // 检查是否所有闲家的牌都已出完（理论上20轮后）
      if (this.players.every(p => p.hand.length === 0)) break;

      this.playOneTrick(trickNum + 1);
    }
  }

  playOneTrick(trickNumber) {
    const leadPlayer = this.currentPlayerIndex;
    const trickContext = {
      leadCards: null,
      leadSuit: null,
      trumpSuit: this.trumpSuit,
      trickCards: []
    };

    // --- 领出 ---
    let leadCards = this.getPlayerPlay(leadPlayer, true, trickContext);
    let isThrow = false;

    // 甩牌验证
    if (leadCards.length > 2) {
      const eval_ = require('./HandEvaluator').evaluate(leadCards);
      if (eval_.type === 'throw') {
        const remaining = this.getAllRemainingCards(leadPlayer, leadCards);
        const validation = PlayEngine.validateThrowGlobal(leadCards, remaining, this.trumpSuit);
        if (!validation.valid) {
          // 甩牌失败：自动出最小单张
          this.cli.printMessage(`${this.players[leadPlayer].name} 甩牌失败！${validation.reason}`);
          leadCards.sort((a, b) => a.getPower(this.trumpSuit) - b.getPower(this.trumpSuit));
          const autoPlay = [leadCards[0]];
          this.players[leadPlayer].addCards(leadCards.slice(1));
          leadCards = autoPlay;
        } else {
          isThrow = true;
        }
      }
    }

    const leadSuit = leadCards[0].suit;
    trickContext.leadCards = leadCards;
    trickContext.leadSuit = leadSuit;

    const plays = [{ playerIndex: leadPlayer, cards: leadCards }];

    // --- 跟牌 ---
    let throwSuppression = false;
    if (isThrow) {
      // 甩牌：其他玩家可以选择压制
      throwSuppression = true;
    }

    for (let i = 1; i < NUM_PLAYERS; i++) {
      const idx = (leadPlayer + i) % NUM_PLAYERS;
      const cards = this.getPlayerPlay(idx, false, trickContext);
      plays.push({ playerIndex: idx, cards });
    }

    // --- 判定 ---
    const winner = PlayEngine.resolveTrick(plays, this.trumpSuit, leadSuit, leadPlayer);

    // --- 计分 ---
    let trickPoints = 0;
    for (const play of plays) {
      for (const card of play.cards) {
        trickPoints += card.scoreValue || 0;
      }
    }
    this.playerPoints[winner] += trickPoints;

    // --- 找朋友揭示 ---
    this._checkFriendReveal(plays);

    // --- 记录 ---
    this.trickHistory.push({
      trickNumber,
      leadPlayer,
      leadCards,
      leadSuit,
      plays,
      winner,
      points: trickPoints
    });

    this.cli.displayTrick(this, this.trickHistory[this.trickHistory.length - 1]);

    // --- 切换领出者 ---
    this.currentPlayerIndex = winner;
  }

  /**
   * 获取玩家出牌（调用AI策略）
   */
  getPlayerPlay(playerIndex, isLeading, trickContext) {
    const player = this.players[playerIndex];

    if (player.hand.length === 0) {
      // 手牌空了，不可能发生（每人20张出20轮）
      return [];
    }

    trickContext.trumpSuit = this.trumpSuit;

    const cards = AIPlayer.chooseCards(player, trickContext, isLeading);

    // 合法性检查
    const validation = PlayEngine.validatePlay(player, cards, {
      leadCards: trickContext.leadCards || cards,
      leadSuit: trickContext.leadSuit || cards[0].suit,
      trumpSuit: this.trumpSuit,
      trickCards: trickContext.trickCards || []
    }, isLeading);

    if (!validation.valid) {
      // AI出错，自动出第一张牌
      this.cli.printMessage(`${player.name} AI出错: ${validation.reason}，自动出牌`);
      const autoPlay = [player.hand[0]];
      player.removeCards(autoPlay);
      return autoPlay;
    }

    // 从手牌中移除出的牌
    player.removeCards(cards);
    return cards;
  }

  /**
   * 检查朋友是否揭示
   */
  _checkFriendReveal(plays) {
    if (!this.friendCard || this.friendPlayerIndex !== -1 || this.isSolo || this.isHiddenSolo) {
      return;
    }

    for (const play of plays) {
      if (play.playerIndex === this.dealerIndex) continue;

      for (const card of play.cards) {
        if (card.suit === this.friendCard.suit && card.rank === this.friendCard.rank) {
          // 朋友揭示！
          this.friendPlayerIndex = play.playerIndex;
          this.players[play.playerIndex].isFriend = true;
          this.players[play.playerIndex].camp = 'dealer';
          this.friendCard = card; // 记录具体牌
          this.cli.printMessage(
            `\n⭐ ${this.players[play.playerIndex].name} 打出朋友牌 ${card.display}，成为朋友！`
          );
          return;
        }
      }
    }
  }

  /**
   * 获取所有剩余牌（用于甩牌验证）
   */
  getAllRemainingCards(currentPlayerIndex, currentPlay) {
    const remaining = [];
    for (let i = 0; i < NUM_PLAYERS; i++) {
      if (i === currentPlayerIndex) {
        // 当前玩家：排除要打出的牌
        const handCopy = [...this.players[i].hand];
        for (const c of currentPlay) {
          const idx = handCopy.findIndex(h => h.suit === c.suit && h.rank === c.rank);
          if (idx !== -1) handCopy.splice(idx, 1);
        }
        remaining.push(...handCopy);
      } else {
        remaining.push(...this.players[i].hand);
      }
    }
    remaining.push(...this.bottomCards);
    return remaining;
  }

  /**
   * 获取当前闲家得分
   */
  getCurrentCatcherScore() {
    let score = 0;
    for (let i = 0; i < NUM_PLAYERS; i++) {
      if (this.getPlayerCamp(i) === 'catcher') {
        score += this.playerPoints[i];
      }
    }
    return score;
  }

  /**
   * 获取玩家的最终阵营
   */
  getPlayerCamp(playerIndex) {
    if (playerIndex === this.dealerIndex) return 'dealer';
    if (this.friendPlayerIndex !== -1 && playerIndex === this.friendPlayerIndex) return 'dealer';

    if (this.isSolo || this.isHiddenSolo) {
      // 独打模式：除庄家外的所有人都是闲家
      return 'catcher';
    }

    // 正常模式：未揭示朋友之前，非庄家都是闲家
    return 'catcher';
  }

  // ======================== Phase 5: 结算 ========================

  runSettlementPhase() {
    // 最后一手赢家确定底牌归属
    const lastTrick = this.trickHistory[this.trickHistory.length - 1];
    const lastWinnerCamp = this.getPlayerCamp(lastTrick.winner);
    const isCatcherWinBottom = lastWinnerCamp === 'catcher';

    // 计算最终闲家分数
    // 注意：需要重新计算，因为朋友可能中途转换阵营
    let catcherScore = 0;
    let dealerScore = 0;

    // 按最终阵营分配每手牌得分
    for (const trick of this.trickHistory) {
      const winnerCamp = this.getPlayerCamp(trick.winner);
      if (winnerCamp === 'catcher') {
        catcherScore += trick.points;
      } else {
        dealerScore += trick.points;
      }
    }

    // 底牌处理
    if (isCatcherWinBottom) {
      const bottomPoints = this.bottomCards.reduce((sum, c) => sum + c.scoreValue, 0);
      catcherScore += bottomPoints * 2;
    } else {
      // 庄家方赢得底牌，不加到闲家分
      dealerScore += this.bottomCards.reduce((sum, c) => sum + c.scoreValue, 0);
    }

    // 判断是否暗独打（朋友牌从未被闲家打出）
    if (this.mode === 'normal' && this.friendPlayerIndex === -1) {
      this.isHiddenSolo = true;
      this.mode = 'hidden_solo';
    }

    // 计算番数
    const dealerWin = ScoringEngine.isDealerWin(catcherScore);
    const { multiplier, label: multiplierLabel } = ScoringEngine.getMultiplier(catcherScore, dealerWin);

    // 计算支付
    const payouts = ScoringEngine.calculatePayouts(
      NUM_PLAYERS,
      this.dealerIndex,
      this.friendPlayerIndex,
      multiplier,
      this.mode,
      dealerWin
    );

    // 保存结算结果
    this.settlement = {
      catcherScore,
      dealerScore,
      catcherScoreRaw: catcherScore, // 同步
      dealerWin,
      multiplier,
      multiplierLabel,
      payouts,
      mode: this.mode,
      isCatcherWinBottom,
      totalPoints: 200
    };
  }
}

module.exports = GameController;
