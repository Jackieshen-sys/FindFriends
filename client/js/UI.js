/**
 * UI.js - DOM 渲染引擎
 * 负责所有界面渲染和用户交互，无业务逻辑
 */
class UI {
  constructor() {
    this._cacheDOM();
    this._bindEvents();
    this._selectedIndices = new Set();
    this._onPlayCallback = null;
    this._onPassCallback = null;
    this._onSelectCallback = null;
  }

  _cacheDOM() {
    const $ = (id) => document.getElementById(id);
    this.els = {
      hand: $('human-hand'),
      playSlots: [0,1,2,3,4].map(i => $(`play-slot-${i}`)),
      msgArea: $('message-area'),
      modal: $('modal-overlay'),
      modalContent: $('modal-content'),
      btnPlay: $('btn-play'),
      btnPass: $('btn-pass'),
      btnHint: $('btn-hint'),
      scoreCatcher: $('score-catcher'),
      scoreDealer: $('score-dealer'),
      scoreTrump: $('score-trump'),
      scoreTrick: $('score-trick'),
      scoreMode: $('score-mode'),
    };
    this.playerInfo = [0,1,2,3,4].map(i => ({
      name: $(`name-${i}`),
      camp: $(`camp-${i}`),
      count: $(`count-${i}`),
      cards: $(`cards-${i}`),
      score: $(`score-${i}`),
    }));
  }

  _bindEvents() {
    this.els.btnPlay.addEventListener('click', () => {
      if (this._onPlayCallback) this._onPlayCallback();
    });
    this.els.btnPass.addEventListener('click', () => {
      if (this._onPassCallback) this._onPassCallback();
    });
  }

  // ======================== 牌渲染 ========================

  _cardHTML(card, extra = '') {
    const C = GameCore.constants;
    if (card.isJoker) {
      const big = card.rank === 'big_joker';
      const label = big ? '大' : '小';
      const jokerClass = big ? 'big-joker' : 'small-joker';
      return `<div class="card card-joker ${jokerClass} ${extra}">` +
        `<div class="rank-corner top"><span class="rank">${label}</span><span class="suit">Joker</span></div>` +
        `<div class="card-center-suit">${big ? '★' : '☆'}</div>` +
        `<div class="rank-corner bottom"><span class="rank">${label}</span><span class="suit">Joker</span></div></div>`;
    }
    const sd = C.SUIT_DISPLAY[card.suit];
    const rd = C.RANK_DISPLAY[card.rank];
    const color = (card.suit === 'hearts' || card.suit === 'diamonds') ? 'red' : 'black';
    return `<div class="card ${color} ${extra}">` +
      `<div class="rank-corner top"><span class="rank">${rd}</span><span class="suit">${sd}</span></div>` +
      `<div class="card-center-suit">${sd}</div>` +
      `<div class="rank-corner bottom"><span class="rank">${rd}</span><span class="suit">${sd}</span></div></div>`;
  }

  _cardBackHTML() {
    return '<div class="card card-back"></div>';
  }

  // ======================== 玩家渲染 ========================

  renderPlayerCards(playerIndex, player, points = 0) {
    const info = this.playerInfo[playerIndex];
    info.name.textContent = player.name;
    info.count.textContent = `${player.hand.length}张`;
    info.score.textContent = `${points}分`;

    // Camp label
    if (player.isDealer) {
      info.camp.textContent = '庄家';
      info.camp.className = 'player-camp camp-dealer';
    } else if (player.isFriend) {
      info.camp.textContent = '朋友';
      info.camp.className = 'player-camp camp-friend';
    } else {
      info.camp.textContent = '';
    }

    // Card backs
    if (!player.isHuman) {
      info.cards.innerHTML = '';
      for (let i = 0; i < Math.min(player.hand.length, 15); i++) {
        info.cards.innerHTML += this._cardBackHTML();
      }
    }
  }

  renderHumanHand(player, selectable = false) {
    const C = GameCore.constants;
    if (!player) return;

    this.els.hand.innerHTML = '';
    this._selectedIndices.clear();
    this.els.btnPlay.disabled = true;
    this.els.btnPass.disabled = true;

    if (player.hand.length === 0) return;

    const fragment = document.createDocumentFragment();
    player.hand.forEach((card, idx) => {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = this._cardHTML(card, '');
      const el = wrapper.firstElementChild;
      el.dataset.handIndex = idx;
      fragment.appendChild(el);
    });
    this.els.hand.appendChild(fragment);

    if (selectable) {
      this.els.btnPass.disabled = false;
      this.els.hand.addEventListener('click', this._onHandClick);
    }
  }

  _onHandClick = (e) => {
    const el = e.target.closest('.card');
    if (!el) return;
    const idx = parseInt(el.dataset.handIndex);
    if (isNaN(idx)) return;

    if (this._selectedIndices.has(idx)) {
      this._selectedIndices.delete(idx);
      el.classList.remove('selected');
    } else {
      this._selectedIndices.add(idx);
      el.classList.add('selected');
    }
    this.els.btnPlay.disabled = this._selectedIndices.size === 0;
  };

  disableHandSelection() {
    this.els.hand.removeEventListener('click', this._onHandClick);
    this._selectedIndices.clear();
    this.els.btnPlay.disabled = true;
    this.els.btnPass.disabled = true;
  }

  getSelectedCards(player) {
    return [...this._selectedIndices].sort((a, b) => a - b).map(idx => player.hand[idx]);
  }

  // ======================== 出牌区 ========================

  renderPlayArea(trick) {
    // Clear all slots
    this.els.playSlots.forEach(slot => { slot.innerHTML = ''; });

    if (!trick) return;

    for (const play of trick.plays) {
      if (!play.cards || play.cards.length === 0) continue;
      const slot = this.els.playSlots[play.playerIndex];
      if (!slot) continue;

      // Player label
      const label = document.createElement('div');
      label.className = 'play-label';
      label.textContent = `P${play.playerIndex + 1}`;
      slot.appendChild(label);

      for (const card of play.cards) {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = this._cardHTML(card, '');
        const el = wrapper.firstElementChild;

        // Winner marker
        if (trick.winner !== undefined && play.playerIndex === trick.winner) {
          el.classList.add('winner');
        }

        slot.appendChild(el);
      }
    }
  }

  // ======================== 分数栏 ========================

  updateScoreBar(gm) {
    const C = GameCore.constants;
    const friendRevealed = gm.friendPlayerIndex !== -1 || gm.isSolo || gm.isHiddenSolo;

    let catcherScore = 0;
    let dealerScore = 0;

    if (friendRevealed) {
      // 朋友已揭示（或独打）：按真实阵营计算
      for (let i = 0; i < 5; i++) {
        const camp = gm.getPlayerCamp(i);
        if (camp === 'catcher') catcherScore += gm.playerPoints[i];
        else dealerScore += gm.playerPoints[i];
      }
    } else {
      // 朋友未揭示：庄家显示自己的分值
      // 闲家显示最低3名闲家之和（最高分的那名闲家可能是朋友）
      dealerScore = gm.playerPoints[gm.dealerIndex];
      const nonDealerScores = [];
      for (let i = 0; i < 5; i++) {
        if (i !== gm.dealerIndex) nonDealerScores.push(gm.playerPoints[i]);
      }
      nonDealerScores.sort((a, b) => a - b);
      catcherScore = nonDealerScores.slice(0, 3).reduce((s, v) => s + v, 0);
    }

    // 剩余牌面分
    const totalScored = gm.playerPoints.reduce((s, v) => s + v, 0);
    const remainingScore = Math.max(0, 200 - totalScored);

    this.els.scoreCatcher.textContent = `闲家: ${catcherScore}分`;
    this.els.scoreDealer.textContent = `庄家: ${dealerScore}分`;
    this.els.scoreTrump.textContent = `主: ${gm.trumpSuit ? C.SUIT_DISPLAY[gm.trumpSuit] : '—'}`;
    this.els.scoreTrick.textContent = `第 ${gm.trickHistory.length}/20 手 | 余: ${remainingScore}分`;
    this.els.scoreMode.textContent = gm.mode === 'solo' ? '明独打'
      : gm.mode === 'hidden_solo' ? '暗独打'
      : gm.friendCard ? `找朋友 ${gm.friendCard.display}` : '—';
  }

  // ======================== 消息 ========================

  showMessage(msg) {
    this.els.msgArea.textContent = msg;
  }

  // ======================== 叫牌显示 ========================

  showPlayerBid(playerIndex, bidText) {
    const bidEl = document.getElementById(`bid-${playerIndex}`);
    if (bidEl) bidEl.textContent = bidText;
  }

  clearAllBids() {
    for (let i = 0; i < 5; i++) {
      const bidEl = document.getElementById(`bid-${i}`);
      if (bidEl) bidEl.textContent = '';
    }
  }

  // ======================== 叫牌面板 ========================

  /**
   * 显示叫牌面板（替换弹窗，内嵌在手牌区上方）
   */
  showBiddingPanel(options, currentBid, onSelect) {
    const panel = document.getElementById('bidding-panel');
    const currentDiv = document.getElementById('bidding-current');
    const optionsDiv = document.getElementById('bidding-options');
    if (!panel) return;

    panel.classList.remove('hidden');

    // 显示当前最高叫主
    if (currentBid) {
      currentDiv.textContent = `当前叫主：${GameCore.BiddingEngine.bidDisplay(currentBid)}`;
    } else {
      currentDiv.textContent = '当前叫主：—';
    }

    // 渲染叫牌选项
    optionsDiv.innerHTML = '';
    for (const bid of options) {
      const canOverride = GameCore.BiddingEngine.canOverride(bid, currentBid);
      const label = GameCore.BiddingEngine.bidDisplay(bid);
      const btn = document.createElement('button');
      btn.className = 'bid-btn';
      btn.disabled = !canOverride;
      btn.textContent = label;
      btn.addEventListener('click', () => {
        panel.classList.add('hidden');
        onSelect(bid);
      });
      optionsDiv.appendChild(btn);
    }

    // Pass按钮
    const passBtn = document.createElement('button');
    passBtn.className = 'bid-btn pass';
    passBtn.textContent = 'Pass';
    passBtn.addEventListener('click', () => {
      panel.classList.add('hidden');
      onSelect(null);
    });
    optionsDiv.appendChild(passBtn);
  }

  hideBiddingPanel() {
    const panel = document.getElementById('bidding-panel');
    if (panel) panel.classList.add('hidden');
  }

  // ======================== 弹窗管理 ========================

  showModal(html) {
    this.els.modalContent.innerHTML = html;
    this.els.modal.classList.remove('hidden');
  }

  hideModal() {
    this.els.modal.classList.add('hidden');
  }

  /**
   * 叫主弹窗
   * @param {Player} player - 当前玩家
   * @param {Array} options - 可用叫主选项 [{ type, suit }]
   * @param {Function} onSelect - 回调 (bid|null)
   */
  showBiddingDialog(player, options, currentBid, onSelect) {
    let html = '<h2>叫主</h2><p class="modal-desc">请选择叫主方式</p><div class="modal-body">';

    const hasValidOptions = options.some(bid =>
      GameCore.BiddingEngine.canOverride(bid, currentBid)
    );

    for (const bid of options) {
      if (!GameCore.BiddingEngine.canOverride(bid, currentBid)) continue;
      const label = GameCore.BiddingEngine.bidDisplay(bid);
      html += `<button class="modal-btn" data-bid='${JSON.stringify(bid).replace(/'/g, "&#39;")}'>${label}</button>`;
    }

    html += `<button class="modal-btn" data-pass="1">Pass</button>`;
    html += '</div>';
    this.showModal(html);

    // Bind click events
    this.els.modalContent.querySelectorAll('.modal-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.pass) {
          this.hideModal();
          onSelect(null);
        } else if (btn.dataset.bid) {
          this.hideModal();
          onSelect(JSON.parse(btn.dataset.bid));
        }
      });
    });
  }

  /**
   * 声明弹窗 - 选择朋友牌或明独打
   */
  showDeclareDialog(player, onSelect) {
    let html = '<h2>声明阶段</h2><p class="modal-desc">你是庄家！请选择声明方式</p>';
    html += '<div class="modal-body">';

    // Friend cards - show non-2 cards
    const friendOptions = player.hand.filter(c => !c.isTwo);
    if (friendOptions.length > 0) {
      html += '<p class="modal-desc">选择一张朋友牌（找朋友）</p>';
      html += '<div class="card-grid" id="friend-card-grid">';
      friendOptions.forEach((card, idx) => {
        html += this._cardHTML(card, `friend-opt" data-friend-idx="${idx}`);
      });
      html += '</div>';
    }

    html += '<button class="modal-btn danger" id="btn-solo">明独打（1打4）</button>';
    html += '</div>';
    this.showModal(html);

    // Bind friend card clicks
    const grid = document.getElementById('friend-card-grid');
    if (grid) {
      grid.addEventListener('click', (e) => {
        const el = e.target.closest('.card');
        if (!el) return;
        grid.querySelectorAll('.card').forEach(c => c.classList.remove('selected'));
        el.classList.add('selected');
        const idx = parseInt(el.dataset.friendIdx);
        if (!isNaN(idx)) {
          this.hideModal();
          onSelect({ type: 'friend', friendCard: friendOptions[idx] });
        }
      });
    }

    document.getElementById('btn-solo')?.addEventListener('click', () => {
      this.hideModal();
      onSelect({ type: 'solo' });
    });
  }

  /**
   * 扣底牌弹窗 - 选8张牌扣底
   */
  showDiscardDialog(player, onSelect) {
    let html = '<h2>扣底牌</h2><p class="modal-desc">选择8张牌扣底（点击选牌，选够8张后点击确认）</p>';
    html += '<div class="modal-body">';
    html += '<div class="card-grid" id="discard-grid">';
    player.hand.forEach((card, idx) => {
      html += this._cardHTML(card, `discard-opt" data-discard-idx="${idx}`);
    });
    html += '</div>';
    html += '<p id="discard-count" class="modal-desc">已选: 0/8</p>';
    html += '<button class="modal-btn primary" id="btn-discard-confirm" disabled>确认扣底</button>';
    html += '</div>';
    this.showModal(html);

    const selected = new Set();
    const grid = document.getElementById('discard-grid');
    const countEl = document.getElementById('discard-count');
    const confirmBtn = document.getElementById('btn-discard-confirm');

    grid.addEventListener('click', (e) => {
      const el = e.target.closest('.card');
      if (!el) return;
      const idx = parseInt(el.dataset.discardIdx);
      if (isNaN(idx)) return;

      if (selected.has(idx)) {
        selected.delete(idx);
        el.classList.remove('selected');
      } else {
        if (selected.size >= 8) return;
        selected.add(idx);
        el.classList.add('selected');
      }
      countEl.textContent = `已选: ${selected.size}/8`;
      confirmBtn.disabled = selected.size !== 8;
    });

    confirmBtn.addEventListener('click', () => {
      const indices = [...selected].sort((a, b) => a - b);
      const cards = indices.map(idx => player.hand[idx]);
      this.hideModal();
      onSelect(cards);
    });
  }

  /**
   * 结算弹窗
   */
  showSettlement(gm, onRestart) {
    const s = gm.settlement;
    if (!s) return;

    const winnerText = s.dealerWin ? '庄家方' : '闲家方';
    let modeText = '正常找朋友';
    if (s.mode === 'solo') modeText = '明独打';
    else if (s.mode === 'hidden_solo') modeText = '暗独打';

    let html = `<h2>游戏结束</h2>`;
    html += `<p class="modal-desc">${winnerText}获胜！${s.multiplier}番 (${modeText})</p>`;
    html += '<div class="modal-body">';
    html += '<div class="settlement-players">';

    for (const payout of s.payouts) {
      const player = gm.players[payout.playerIndex];
      const sign = payout.amount >= 0 ? '+' : '';
      const cls = payout.amount >= 0 ? 'positive' : 'negative';
      html += `<div class="settlement-player">
        <div><span class="sp-name">${player.name}</span>
        <span class="sp-label">${payout.label}</span></div>
        <span class="sp-amount ${cls}">${sign}${payout.amount}份</span>
      </div>`;
    }

    html += '</div>';
    html += `<button class="modal-btn primary" id="btn-restart">再来一局</button>`;
    html += '</div>';
    this.showModal(html);

    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.hideModal();
      if (onRestart) onRestart();
    });
  }

  /**
   * "不出"时自动出最小合法牌，返回要出的牌
   */
  autoPlaySmallest(player, trickContext, isLeading) {
    const options = GameCore.PlayEngine.getValidPlays(player, trickContext, isLeading);
    if (options.length === 0) return [player.hand[0]];

    // Return the smallest option (first option is usually the smallest)
    return options[0];
  }
}
