/**
 * GameManager.js - 浏览器版游戏编排器
 * 异步游戏循环 + Promise模式的用户交互
 */
class GameManager {
  constructor(ui) {
    this.ui = ui;
    this._resolvePlay = null;
    this.reset();
  }

  reset() {
    const C = GameCore.constants;
    this.phase = C.PHASES.DEALING;
    this.players = [];
    this.deck = null;
    this.bottomCards = [];
    this.dealerIndex = -1;
    this.trumpSuit = null;
    this.friendCard = null;
    this.friendPlayerIndex = -1;
    this.isSolo = false;
    this.isHiddenSolo = false;
    this.mode = 'normal';
    this.currentPlayerIndex = 0;
    this.trickHistory = [];
    this.playerPoints = [0, 0, 0, 0, 0];
    this.settlement = null;
  }

  // ======================== 主循环 ========================

  async startGame() {
    this.ui.showMessage('游戏开始！');
    await this._delay(600);

    for (let attempts = 0; attempts < 10; attempts++) {
      this.reset();
      this._initNewGame();
      this._renderAll();

      // 逐张发牌动画
      await this._dealCards();

      await this._runBidding();
      if (this.dealerIndex !== -1) break;

      this.ui.showMessage('无人叫主，重新发牌...');
      await this._delay(1200);
    }

    if (this.dealerIndex === -1) {
      this.ui.showMessage('多次无人叫主，游戏结束');
      return;
    }

    await this._runDeclaration();
    await this._runPlayPhase();
    this._runSettlement();
  }

  // ======================== Phase 1: 发牌 ========================

  _initNewGame() {
    const C = GameCore.constants;
    const Player = GameCore.Player;
    const Deck = GameCore.Deck;

    for (let i = 0; i < C.NUM_PLAYERS; i++) {
      this.players.push(new Player(i, `P${i+1}`, i === 0));
    }

    this.deck = new Deck();
    this.deck.shuffle();
    this.players[0].name = 'P1(你)';
  }

  async _dealCards() {
    const C = GameCore.constants;

    // 随机从任意一个座位开始发牌
    const startPlayer = Math.floor(Math.random() * C.NUM_PLAYERS);

    this.ui.showMessage('发牌中...');

    // 逐张发牌，每人20张
    for (let round = 0; round < C.HAND_SIZE; round++) {
      for (let p = 0; p < C.NUM_PLAYERS; p++) {
        const playerIdx = (startPlayer + p) % C.NUM_PLAYERS;
        const card = this.deck.drawCard();
        this.players[playerIdx].addCards([card]);

        // 更新显示
        this.ui.renderPlayerCards(playerIdx, this.players[playerIdx], 0);
        if (playerIdx === 0) {
          this.players[0].sortHand(null);
          this.ui.renderHumanHand(this.players[0], false);
        }
      }
      await this._delay(150);
    }

    // 扣底牌
    this.bottomCards = [];
    for (let i = 0; i < C.BOTTOM_SIZE; i++) {
      this.bottomCards.push(this.deck.drawCard());
    }

    this.ui.showMessage('');
    for (const p of this.players) {
      p.sortHand(null);
    }
    this._renderAll();
    await this._delay(300);
  }

  _renderAll() {
    for (let i = 0; i < this.players.length; i++) {
      this.ui.renderPlayerCards(i, this.players[i], this.playerPoints[i]);
      if (i === 0) {
        this.ui.renderHumanHand(this.players[i], false);
      }
    }
    this.ui.renderPlayArea(null);
    this.ui.updateScoreBar(this);
  }

  // ======================== Phase 2: 叫主 ========================

  async _runBidding() {
    const C = GameCore.constants;
    const BE = GameCore.BiddingEngine;
    const AI = GameCore.AIPlayer;

    let highestBid = null;
    this.dealerIndex = -1;

    this.ui.showMessage('叫主阶段开始');
    this.ui.clearAllBids();
    await this._delay(600);

    for (let i = 0; i < C.NUM_PLAYERS; i++) {
      const player = this.players[i];
      this.ui.showMessage(`${player.name} 思考中...`);
      await this._delay(400);

      let bid;
      if (player.isHuman) {
        bid = await this._waitForHumanBid(player, highestBid);
      } else {
        bid = AI.makeBid(player, highestBid, {
          trumpSuit: this.trumpSuit,
          players: this.players
        });
      }

      if (bid && BE.canOverride(bid, highestBid)) {
        highestBid = bid;
        this.dealerIndex = i;
        const bidText = BE.bidDisplay(bid);
        this.ui.showPlayerBid(i, `叫: ${bidText}`);
        this.ui.showMessage(`${player.name} 叫主：${bidText}！`);
      } else {
        this.ui.showPlayerBid(i, 'Pass');
        this.ui.showMessage(`${player.name}：Pass`);
      }
      await this._delay(300);
    }

    if (this.dealerIndex === -1) return;

    // 庄家确定主花色
    if (highestBid && highestBid.suit) {
      this.trumpSuit = highestBid.suit;
    } else {
      // 王对叫主：默认黑桃
      this.trumpSuit = 'spades';
    }

    this.players[this.dealerIndex].isDealer = true;

    // 整理手牌
    for (const p of this.players) {
      p.sortHand(this.trumpSuit);
    }

    this.ui.showMessage(
      `庄家：${this.players[this.dealerIndex].name}  主花色：${C.SUIT_DISPLAY[this.trumpSuit]}`
    );
    this._renderAll();
    await this._delay(800);
  }

  _waitForHumanBid(player, currentBid) {
    return new Promise(resolve => {
      const options = GameCore.BiddingEngine.getAvailableBids(player);
      this.ui.showBiddingPanel(options, currentBid, bid => {
        resolve(bid);
      });
    });
  }

  // ======================== Phase 3: 声明 ========================

  async _runDeclaration() {
    const dealer = this.players[this.dealerIndex];

    // 庄家收底牌
    dealer.addCards(this.bottomCards);
    dealer.sortHand(this.trumpSuit);

    this.ui.showMessage(`${dealer.name} 正在扣底牌...`);
    await this._delay(500);

    // 扣底牌
    let discards;
    if (dealer.isHuman) {
      discards = await this._waitForHumanDiscard(dealer);
    } else {
      discards = GameCore.AIPlayer.selectBottomCards(dealer, this.trumpSuit);
      await this._delay(600);
    }

    dealer.removeCards(discards);
    this.bottomCards = discards;

    // 声明
    this.ui.showMessage(`${dealer.name} 正在声明...`);
    await this._delay(500);

    let declaration;
    if (dealer.isHuman) {
      declaration = await this._waitForHumanDeclare(dealer);
    } else {
      declaration = GameCore.AIPlayer.declare(dealer, {
        trumpSuit: this.trumpSuit,
        dealerIndex: this.dealerIndex
      });
    }

    if (declaration.type === 'solo') {
      this.isSolo = true;
      this.mode = 'solo';
      this.ui.showMessage(`${dealer.name} 宣布：明独打！（1对4）`);
    } else {
      this.friendCard = declaration.friendCard;
      this.mode = 'normal';

      if (this._isHiddenSolo()) {
        this.isHiddenSolo = true;
        this.mode = 'hidden_solo';
        this.ui.showMessage(`暗独打！${dealer.name} 的朋友牌全在自己手中！`);
      } else {
        this.ui.showMessage(
          `朋友牌：${this.friendCard.display}  ${dealer.name} 在找这张牌的朋友`
        );
      }
    }

    // 设置阵营
    for (let i = 0; i < GameCore.constants.NUM_PLAYERS; i++) {
      this.players[i].camp = (i === this.dealerIndex) ? 'dealer' : 'catcher';
    }

    this._renderAll();
    await this._delay(1000);
  }

  _isHiddenSolo() {
    if (!this.friendCard || this.isSolo) return false;

    const allCards = [];
    for (const c of this.players[this.dealerIndex].hand) {
      allCards.push(c);
    }
    for (const c of this.bottomCards) {
      allCards.push(c);
    }

    const friendCards = allCards.filter(c =>
      c.suit === this.friendCard.suit && c.rank === this.friendCard.rank
    );

    return friendCards.length >= 2;
  }

  _waitForHumanDiscard(player) {
    return new Promise(resolve => {
      this.ui.showDiscardDialog(player, cards => {
        resolve(cards);
      });
    });
  }

  _waitForHumanDeclare(player) {
    return new Promise(resolve => {
      this.ui.showDeclareDialog(player, declaration => {
        resolve(declaration);
      });
    });
  }

  // ======================== Phase 4: 出牌 ========================

  async _runPlayPhase() {
    const C = GameCore.constants;

    this.currentPlayerIndex = this.dealerIndex;

    this._renderAll();
    this.ui.showMessage(`出牌阶段开始，${this.players[this.dealerIndex].name} 领出`);
    await this._delay(600);

    for (let trickNum = 0; trickNum < C.HAND_SIZE; trickNum++) {
      if (this.players.every(p => p.hand.length === 0)) break;

      await this._playOneTrick(trickNum + 1);
    }

    this.ui.showMessage('出牌阶段结束');
    await this._delay(500);
  }

  async _playOneTrick(trickNumber) {
    const C = GameCore.constants;
    const PE = GameCore.PlayEngine;

    const leadPlayer = this.currentPlayerIndex;
    const trickContext = {
      leadCards: null,
      leadSuit: null,
      trumpSuit: this.trumpSuit,
      trickCards: []
    };

    // 清空出牌区
    this.ui.renderPlayArea(null);

    // --- 领出 ---
    let leadCards = await this._getPlayerPlay(leadPlayer, true, trickContext);
    let isThrow = false;

    // 甩牌验证（3张以上且非拖拉机）
    if (leadCards.length > 2) {
      const eval_ = GameCore.HandEvaluator.evaluate(leadCards);
      if (eval_.type === 'throw') {
        const remaining = this._getAllRemainingCards(leadPlayer, leadCards);
        const validation = PE.validateThrowGlobal(leadCards, remaining, this.trumpSuit);
        if (!validation.valid) {
          this.ui.showMessage(`${this.players[leadPlayer].name} 甩牌失败！${validation.reason}`);
          await this._delay(800);
          leadCards.sort((a, b) => a.getPower(this.trumpSuit) - b.getPower(this.trumpSuit));
          const autoPlay = [leadCards[0]];
          this.players[leadPlayer].addCards(leadCards.slice(1));
          leadCards = autoPlay;
        } else {
          isThrow = true;
        }
      }
    }

    const leadCard = leadCards[0];
    const rawLeadSuit = leadCard.suit;

    // 调主：领出2或王时，跟牌须跟主牌而非该2的花色
    const isTrumpLead = leadCard.isTwo || leadCard.isJoker;
    const leadSuit = isTrumpLead ? this.trumpSuit : rawLeadSuit;

    trickContext.leadCards = leadCards;
    trickContext.leadSuit = leadSuit;

    const plays = [{ playerIndex: leadPlayer, cards: leadCards }];

    // 显示领出
    this.ui.renderPlayArea({ plays, leadPlayer, leadCards, leadSuit });
    if (!this.players[leadPlayer].isHuman) {
      this.ui.renderPlayerCards(leadPlayer, this.players[leadPlayer], this.playerPoints[leadPlayer]);
    } else {
      this.ui.renderHumanHand(this.players[leadPlayer], false);
    }
    await this._delay(500);

    // --- 跟牌（逆时针顺序） ---
    for (let i = 1; i < C.NUM_PLAYERS; i++) {
      const idx = (leadPlayer + i) % C.NUM_PLAYERS;
      const cards = await this._getPlayerPlay(idx, false, trickContext);
      plays.push({ playerIndex: idx, cards });

      // 计算当前赢家并实时标记
      const currentWinner = PE.resolveTrick(plays, this.trumpSuit, leadSuit, leadPlayer);
      this.ui.renderPlayArea({ plays, leadPlayer, leadCards, leadSuit, winner: currentWinner });
      if (!this.players[idx].isHuman) {
        this.ui.renderPlayerCards(idx, this.players[idx], this.playerPoints[idx]);
      } else {
        this.ui.renderHumanHand(this.players[idx], false);
      }
      await this._delay(500);
    }

    // 更新人类手牌
    this.ui.renderHumanHand(this.players[0], false);

    // --- 判定 ---
    const winner = PE.resolveTrick(plays, this.trumpSuit, leadSuit, leadPlayer);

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

    // --- 更新UI ---
    this.ui.renderPlayArea({ plays, leadPlayer, leadCards, leadSuit, winner });
    for (let i = 0; i < C.NUM_PLAYERS; i++) {
      this.ui.renderPlayerCards(i, this.players[i], this.playerPoints[i]);
    }
    this.ui.updateScoreBar(this);

    const winnerName = this.players[winner].name;
    this.ui.showMessage(
      `第 ${trickNumber} 手完成，${winnerName} 赢得${trickPoints}分`
    );

    // 显示朋友揭示后更新阵营
    if (this.friendPlayerIndex !== -1) {
      this.ui.renderPlayerCards(this.friendPlayerIndex, this.players[this.friendPlayerIndex], this.playerPoints[this.friendPlayerIndex]);
    }

    await this._delay(1200);

    // --- 切换领出者 ---
    this.currentPlayerIndex = winner;
  }

  async _getPlayerPlay(playerIndex, isLeading, trickContext) {
    const player = this.players[playerIndex];
    if (player.hand.length === 0) return [];

    if (player.isHuman) {
      return await this._waitForHumanPlay(player, isLeading, trickContext);
    } else {
      await this._delay(500 + Math.random() * 400);
      return this._autoPlay(player, isLeading, trickContext);
    }
  }

  async _waitForHumanPlay(player, isLeading, trickContext) {
    this.ui.showMessage('请出牌（点击选牌，再按"出牌"）');
    this.ui.renderHumanHand(player, true);

    return new Promise(resolve => {
      this._resolvePlay = resolve;

      this.ui._onPlayCallback = () => {
        const cards = this.ui.getSelectedCards(player);
        if (cards.length === 0) return;

        // 合法性验证
        const validation = GameCore.PlayEngine.validatePlay(player, cards, {
          leadCards: trickContext.leadCards || cards,
          leadSuit: trickContext.leadSuit || cards[0].suit,
          trumpSuit: this.trumpSuit,
          trickCards: trickContext.trickCards || []
        }, isLeading);

        if (!validation.valid) {
          this.ui.showMessage(`无效出牌：${validation.reason}`);
          return;
        }

        this.ui.disableHandSelection();
        this.ui._onPlayCallback = null;
        this.ui._onPassCallback = null;

        player.removeCards(cards);
        this._resolvePlay = null;
        resolve(cards);
      };

      this.ui._onPassCallback = () => {
        const smallest = this.ui.autoPlaySmallest(player, {
          leadCards: trickContext.leadCards,
          leadSuit: trickContext.leadSuit,
          trumpSuit: this.trumpSuit,
          trickCards: trickContext.trickCards || []
        }, isLeading);

        this.ui.disableHandSelection();
        this.ui._onPlayCallback = null;
        this.ui._onPassCallback = null;
        player.removeCards(smallest);
        this._resolvePlay = null;
        resolve(smallest);
      };
    });
  }

  _autoPlay(player, isLeading, trickContext) {
    const cards = GameCore.AIPlayer.chooseCards(player, trickContext, isLeading);

    const validation = GameCore.PlayEngine.validatePlay(player, cards, {
      leadCards: trickContext.leadCards || cards,
      leadSuit: trickContext.leadSuit || cards[0].suit,
      trumpSuit: this.trumpSuit,
      trickCards: trickContext.trickCards || []
    }, isLeading);

    if (!validation.valid) {
      this.ui.showMessage(`${player.name} AI出错，自动出牌`);
      const fallback = [player.hand[0]];
      player.removeCards(fallback);
      return fallback;
    }

    player.removeCards(cards);
    return cards;
  }

  // ======================== 朋友揭示 ========================

  _checkFriendReveal(plays) {
    if (!this.friendCard || this.friendPlayerIndex !== -1 || this.isSolo || this.isHiddenSolo) {
      return;
    }

    for (const play of plays) {
      if (play.playerIndex === this.dealerIndex) continue;

      for (const card of play.cards) {
        if (card.suit === this.friendCard.suit && card.rank === this.friendCard.rank) {
          this.friendPlayerIndex = play.playerIndex;
          this.players[play.playerIndex].isFriend = true;
          this.players[play.playerIndex].camp = 'dealer';

          this.ui.showMessage(
            `⭐ ${this.players[play.playerIndex].name} 打出朋友牌 ${card.display}，成为朋友！`
          );
          this.ui.renderPlayerCards(play.playerIndex, this.players[play.playerIndex], this.playerPoints[play.playerIndex]);
          this.ui.updateScoreBar(this);
          return;
        }
      }
    }
  }

  // ======================== Phase 5: 结算 ========================

  _runSettlement() {
    const SE = GameCore.ScoringEngine;
    const C = GameCore.constants;

    // 如果朋友牌从未被闲家打出，视为暗独打
    if (this.mode === 'normal' && this.friendPlayerIndex === -1) {
      this.isHiddenSolo = true;
      this.mode = 'hidden_solo';
    }

    // 按最终阵营重新计算分数
    let catcherScore = 0;
    let dealerScore = 0;

    for (const trick of this.trickHistory) {
      const winnerCamp = this.getPlayerCamp(trick.winner);
      if (winnerCamp === 'catcher') {
        catcherScore += trick.points;
      } else {
        dealerScore += trick.points;
      }
    }

    // 底牌处理
    const lastTrick = this.trickHistory[this.trickHistory.length - 1];
    const lastWinnerCamp = this.getPlayerCamp(lastTrick.winner);
    const isCatcherWinBottom = lastWinnerCamp === 'catcher';

    if (isCatcherWinBottom) {
      const bottomPoints = this.bottomCards.reduce((sum, c) => sum + c.scoreValue, 0);
      catcherScore += bottomPoints * 2;
    } else {
      dealerScore += this.bottomCards.reduce((sum, c) => sum + c.scoreValue, 0);
    }

    const dealerWin = SE.isDealerWin(catcherScore);
    const { multiplier, label: multiplierLabel } = SE.getMultiplier(catcherScore, dealerWin);

    const payouts = SE.calculatePayouts(
      C.NUM_PLAYERS,
      this.dealerIndex,
      this.friendPlayerIndex,
      multiplier,
      this.mode,
      dealerWin
    );

    this.settlement = {
      catcherScore,
      dealerScore,
      dealerWin,
      multiplier,
      multiplierLabel,
      payouts,
      mode: this.mode,
      isCatcherWinBottom,
      totalPoints: 200
    };

    this.ui.showSettlement(this, () => {
      this.startGame();
    });
  }

  // ======================== 阵营查询 ========================

  getPlayerCamp(playerIndex) {
    if (playerIndex === this.dealerIndex) return 'dealer';
    if (this.friendPlayerIndex !== -1 && playerIndex === this.friendPlayerIndex) return 'dealer';
    if (this.isSolo || this.isHiddenSolo) return 'catcher';
    return 'catcher';
  }

  // ======================== 工具方法 ========================

  _getAllRemainingCards(currentPlayerIndex, currentPlay) {
    const C = GameCore.constants;
    const remaining = [];
    for (let i = 0; i < C.NUM_PLAYERS; i++) {
      if (i === currentPlayerIndex) {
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

  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
