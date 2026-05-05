(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // src/constants.js
  var require_constants = __commonJS({
    "src/constants.js"(exports, module) {
      var SUITS = ["spades", "hearts", "clubs", "diamonds"];
      var RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
      var RANK_ORDER = Object.fromEntries(RANKS.map((r, i) => [r, i + 3]));
      var SCORE_VALUES = { "5": 5, "10": 10, "K": 10 };
      var SUIT_DISPLAY = {
        spades: "\u2660",
        hearts: "\u2665",
        clubs: "\u2663",
        diamonds: "\u2666",
        joker: "\u{1F0CF}"
      };
      var RANK_DISPLAY = {
        "3": "3",
        "4": "4",
        "5": "5",
        "6": "6",
        "7": "7",
        "8": "8",
        "9": "9",
        "10": "10",
        "J": "J",
        "Q": "Q",
        "K": "K",
        "A": "A",
        "2": "2",
        "small_joker": "\u5C0F\u738B",
        "big_joker": "\u5927\u738B"
      };
      var SUIT_NAMES = {
        spades: "\u9ED1\u6843",
        hearts: "\u7EA2\u6843",
        clubs: "\u6885\u82B1",
        diamonds: "\u65B9\u5757"
      };
      var BID_TYPES = {
        SINGLE: "single",
        PAIR: "pair",
        SMALL_JOKER_PAIR: "small_joker_pair",
        BIG_JOKER_PAIR: "big_joker_pair"
      };
      var BID_STRENGTH = {
        single: 1,
        pair: 10,
        small_joker_pair: 20,
        big_joker_pair: 30
      };
      var SUIT_ORDER = { diamonds: 0, clubs: 1, hearts: 2, spades: 3 };
      var PHASES = {
        DEALING: "dealing",
        BIDDING: "bidding",
        DECLARING: "declaring",
        PLAYING: "playing",
        SETTLEMENT: "settlement"
      };
      var SCORING_DEALER_WIN = [
        { maxScore: 0, multiplier: 10, label: "\u5149\u5934" },
        { maxScore: 20, multiplier: 4, label: "4\u756A" },
        { maxScore: 40, multiplier: 3, label: "3\u756A" },
        { maxScore: 60, multiplier: 2, label: "2\u756A" },
        { maxScore: 75, multiplier: 1, label: "1\u756A" }
      ];
      var SCORING_CATCHER_WIN = [
        { minScore: 80, maxScore: 95, multiplier: 1, label: "1\u756A" },
        { minScore: 100, maxScore: 115, multiplier: 2, label: "2\u756A" },
        { minScore: 120, maxScore: 135, multiplier: 3, label: "3\u756A" },
        { minScore: 140, maxScore: 145, multiplier: 4, label: "4\u756A" },
        { minScore: 150, multiplier: 20, label: "20\u756A" }
      ];
      var NUM_PLAYERS = 5;
      var HAND_SIZE = 20;
      var BOTTOM_SIZE = 8;
      var TOTAL_CARDS = 108;
      var WINNING_SCORE = 80;
      module.exports = {
        SUITS,
        RANKS,
        RANK_ORDER,
        SCORE_VALUES,
        SUIT_DISPLAY,
        RANK_DISPLAY,
        SUIT_NAMES,
        BID_TYPES,
        BID_STRENGTH,
        SUIT_ORDER,
        PHASES,
        SCORING_DEALER_WIN,
        SCORING_CATCHER_WIN,
        NUM_PLAYERS,
        HAND_SIZE,
        BOTTOM_SIZE,
        TOTAL_CARDS,
        WINNING_SCORE
      };
    }
  });

  // src/Card.js
  var require_Card = __commonJS({
    "src/Card.js"(exports, module) {
      var { RANK_ORDER, SCORE_VALUES, SUIT_DISPLAY, RANK_DISPLAY } = require_constants();
      var Card = class {
        constructor(suit, rank) {
          this.suit = suit;
          this.rank = rank;
        }
        get id() {
          return `${this.suit}_${this.rank}`;
        }
        get isScore() {
          return this.rank in SCORE_VALUES;
        }
        get scoreValue() {
          return SCORE_VALUES[this.rank] || 0;
        }
        get display() {
          return `${SUIT_DISPLAY[this.suit] || ""}${RANK_DISPLAY[this.rank]}`;
        }
        get isJoker() {
          return this.suit === "joker";
        }
        get isTwo() {
          return this.rank === "2";
        }
        isMainSuitTwo(trumpSuit) {
          return this.rank === "2" && this.suit === trumpSuit;
        }
        // 绝对大小（用于排序）
        getPower(trumpSuit) {
          if (this.rank === "big_joker") return 1e3;
          if (this.rank === "small_joker") return 900;
          if (this.rank === "2" && this.suit === trumpSuit) return 800;
          if (this.rank === "2") return 700;
          if (this.suit === trumpSuit) return 500 + RANK_ORDER[this.rank];
          return 200 + RANK_ORDER[this.rank];
        }
        // 出牌时大小（考虑领出花色，垫牌永远小于领出花色和主牌）
        getPlayPower(trumpSuit, leadSuit) {
          if (this.rank === "big_joker") return 1e4;
          if (this.rank === "small_joker") return 9e3;
          if (this.rank === "2" && this.suit === trumpSuit) return 8e3;
          if (this.rank === "2") return 7e3;
          if (this.suit === trumpSuit) return 5e3 + RANK_ORDER[this.rank];
          if (this.suit === leadSuit) return 3e3 + RANK_ORDER[this.rank];
          return RANK_ORDER[this.rank];
        }
        equals(other) {
          return this.suit === other.suit && this.rank === other.rank;
        }
        static compare(a, b, trumpSuit) {
          const pa = a.getPower(trumpSuit);
          const pb = b.getPower(trumpSuit);
          return pa > pb ? 1 : pa < pb ? -1 : 0;
        }
      };
      module.exports = Card;
    }
  });

  // src/Deck.js
  var require_Deck = __commonJS({
    "src/Deck.js"(exports, module) {
      var Card = require_Card();
      var { SUITS, RANKS, NUM_PLAYERS, HAND_SIZE, BOTTOM_SIZE } = require_constants();
      var Deck = class {
        constructor() {
          this.cards = [];
          this.init();
        }
        init() {
          this.cards = [];
          for (let d = 0; d < 2; d++) {
            for (const suit of SUITS) {
              for (const rank of RANKS) {
                this.cards.push(new Card(suit, rank));
              }
            }
            this.cards.push(new Card("joker", "small_joker"));
            this.cards.push(new Card("joker", "big_joker"));
          }
        }
        shuffle() {
          for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
          }
        }
        deal() {
          this.shuffle();
          const hands = [];
          let cardIndex = 0;
          for (let i = 0; i < NUM_PLAYERS; i++) {
            const hand = [];
            for (let j = 0; j < HAND_SIZE; j++) {
              hand.push(this.cards[cardIndex++]);
            }
            hands.push(hand);
          }
          const bottom = this.cards.slice(cardIndex, cardIndex + BOTTOM_SIZE);
          return { hands, bottom };
        }
        drawCard() {
          return this.cards.shift();
        }
      };
      module.exports = Deck;
    }
  });

  // src/Player.js
  var require_Player = __commonJS({
    "src/Player.js"(exports, module) {
      var { RANK_ORDER } = require_constants();
      var Player = class {
        constructor(id, name, isHuman = false) {
          this.id = id;
          this.name = name;
          this.isHuman = isHuman;
          this.hand = [];
          this.isDealer = false;
          this.isFriend = false;
          this.camp = null;
        }
        addCards(cards) {
          this.hand.push(...cards);
        }
        removeCards(cards) {
          for (const card of cards) {
            const idx = this.hand.findIndex((c) => c.suit === card.suit && c.rank === card.rank);
            if (idx !== -1) {
              this.hand.splice(idx, 1);
            }
          }
        }
        sortHand(trumpSuit) {
          const suitGroup = { spades: 0, hearts: 1, clubs: 2, diamonds: 3, joker: 99 };
          this.hand.sort((a, b) => {
            if (trumpSuit) {
              const aTrump = a.isJoker || a.isTwo || a.suit === trumpSuit;
              const bTrump = b.isJoker || b.isTwo || b.suit === trumpSuit;
              if (aTrump && !bTrump) return -1;
              if (!aTrump && bTrump) return 1;
              if (aTrump && bTrump) return b.getPower(trumpSuit) - a.getPower(trumpSuit);
            }
            const sa = suitGroup[a.suit] ?? 99;
            const sb = suitGroup[b.suit] ?? 99;
            if (sa !== sb) return sa - sb;
            return (RANK_ORDER[b.rank] || 0) - (RANK_ORDER[a.rank] || 0);
          });
        }
        hasSuit(suit) {
          return this.hand.some((c) => c.suit === suit);
        }
        /**
         * 是否有主牌（含所有2和王）
         */
        hasTrump(trumpSuit) {
          return this.hand.some((c) => c.isJoker || c.isTwo || c.suit === trumpSuit);
        }
        /**
         * 获取所有主牌（含所有2和王）
         */
        getTrumpCards(trumpSuit) {
          return this.hand.filter((c) => c.isJoker || c.isTwo || c.suit === trumpSuit);
        }
        getCardsBySuit(suit) {
          return this.hand.filter((c) => c.suit === suit).sort((a, b) => b.getPower(null) - a.getPower(null));
        }
        hasCards(cards) {
          const handCopy = [...this.hand];
          for (const card of cards) {
            const idx = handCopy.findIndex((c) => c.suit === card.suit && c.rank === card.rank);
            if (idx === -1) return false;
            handCopy.splice(idx, 1);
          }
          return true;
        }
        get handSize() {
          return this.hand.length;
        }
        reset() {
          this.hand = [];
          this.isDealer = false;
          this.isFriend = false;
          this.camp = null;
        }
      };
      module.exports = Player;
    }
  });

  // src/HandEvaluator.js
  var require_HandEvaluator = __commonJS({
    "src/HandEvaluator.js"(exports, module) {
      var { RANK_ORDER, SUIT_DISPLAY, RANK_DISPLAY } = require_constants();
      var HandEvaluator = class {
        // ======================== 牌型识别 ========================
        /**
         * 评估一组牌的类型
         * @param {Card[]} cards
         * @returns {{ type: string, cards: Card[], suit: string, ... }}
         */
        static evaluate(cards) {
          if (!cards || cards.length === 0) return null;
          if (cards.length === 1) {
            return { type: "single", cards, suit: cards[0].suit, length: 1 };
          }
          const suit = cards[0].suit;
          const allSameSuit = cards.every((c) => c.suit === suit);
          if (!allSameSuit) {
            return { type: "invalid", cards, suit: null, reason: "\u724C\u5FC5\u987B\u540C\u82B1\u8272", length: cards.length };
          }
          if (cards.length === 2 && cards[0].rank === cards[1].rank) {
            return {
              type: "pair",
              cards,
              suit,
              rank: cards[0].rank,
              length: 2
            };
          }
          if (cards.length >= 4 && cards.length % 2 === 0) {
            const tractorResult = this.checkTractor(cards);
            if (tractorResult) {
              return {
                type: "tractor",
                cards,
                suit,
                tractorLength: tractorResult.tractorLength,
                pairs: tractorResult.pairs,
                length: cards.length
              };
            }
          }
          return {
            type: "throw",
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
          const groups = {};
          for (const c of cards) {
            if (!groups[c.rank]) groups[c.rank] = [];
            groups[c.rank].push(c);
          }
          const ranks = Object.keys(groups);
          if (ranks.length < 2) return null;
          for (const rank of ranks) {
            if (groups[rank].length !== 2) return null;
            if (groups[rank][0].suit !== groups[rank][1].suit) return null;
            if (groups[rank][0].suit !== cards[0].suit) return null;
          }
          const sortedRanks = ranks.sort((a, b) => RANK_ORDER[a] - RANK_ORDER[b]);
          for (let i = 1; i < sortedRanks.length; i++) {
            if (RANK_ORDER[sortedRanks[i]] - RANK_ORDER[sortedRanks[i - 1]] !== 1) return null;
          }
          return {
            tractorLength: ranks.length,
            pairs: sortedRanks.map((r) => ({ rank: r, cards: groups[r] }))
          };
        }
        // ======================== 拆牌（用于甩牌压制） ========================
        /**
         * 将一组牌拆解为子牌型（拖拉机→对牌→单张）
         * 用于甩牌的牌型结构匹配
         */
        static decompose(cards) {
          if (cards.length === 0) return { tractors: [], pairs: [], singles: [] };
          const remaining = [...cards];
          const tractors = [];
          const pairs = [];
          const singles = [];
          const groupMap = /* @__PURE__ */ new Map();
          for (const c of remaining) {
            const key = `${c.suit}_${c.rank}`;
            if (!groupMap.has(key)) groupMap.set(key, []);
            groupMap.get(key).push(c);
          }
          const bySuit = {};
          for (const [key, group] of groupMap) {
            const [suit, rank] = key.split("_");
            if (!bySuit[suit]) bySuit[suit] = {};
            bySuit[suit][rank] = group;
          }
          for (const [suit, rankGroups] of Object.entries(bySuit)) {
            const pairRanks = Object.entries(rankGroups).filter(([_, cards2]) => cards2.length >= 2).map(([rank, cards2]) => ({ rank, cards: cards2.slice(0, 2) })).sort((a, b) => RANK_ORDER[a.rank] - RANK_ORDER[b.rank]);
            let i = 0;
            while (i < pairRanks.length) {
              let j = i + 1;
              while (j < pairRanks.length && RANK_ORDER[pairRanks[j].rank] - RANK_ORDER[pairRanks[j - 1].rank] === 1) {
                j++;
              }
              if (j - i >= 2) {
                const tractorPairs = pairRanks.slice(i, j);
                tractors.push({
                  type: "tractor",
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
          const usedKeys = /* @__PURE__ */ new Set();
          for (const tractor of tractors) {
            for (const p of tractor.pairs) {
              usedKeys.add(`${tractor.suit}_${p.rank}`);
            }
          }
          for (const [key, group] of groupMap) {
            if (usedKeys.has(key)) continue;
            if (group.length >= 2) {
              pairs.push({ type: "pair", suit: group[0].suit, rank: group[0].rank, cards: group.slice(0, 2) });
            }
            if (group.length % 2 === 1) {
              singles.push({ type: "single", card: group[group.length - 1] });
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
            tractors: decomp.tractors.map((t) => t.pairs.length),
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
          const leadTractorPairs = leadStruct.tractors.reduce((s, l) => s + l, 0);
          const respTractorPairs = responseStruct.tractors.reduce((s, l) => s + l, 0);
          if (respTractorPairs > leadTractorPairs) return false;
          return true;
        }
        /**
         * 获取排序后的牌值列表（用于压制条件二 - 逐一比对）
         */
        static getSortedPowers(cards, trumpSuit) {
          return cards.map((c) => ({ card: c, power: c.getPower(trumpSuit) })).sort((a, b) => b.power - a.power).map((item) => item.power);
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
            return { valid: true, failCard: null, reason: "" };
          }
          const suit = cards[0].suit;
          if (!cards.every((c) => c.suit === suit)) {
            return { valid: false, failCard: null, reason: "\u7529\u724C\u5FC5\u987B\u540C\u82B1\u8272" };
          }
          const groups = {};
          for (const c of cards) {
            if (!groups[c.rank]) groups[c.rank] = 0;
            groups[c.rank]++;
          }
          const suitRemaining = remainingCards.filter((c) => c.suit === suit);
          const remainingByRank = {};
          for (const c of suitRemaining) {
            if (!remainingByRank[c.rank]) remainingByRank[c.rank] = 0;
            remainingByRank[c.rank]++;
          }
          for (const c of cards) {
            for (const [rank, count] of Object.entries(remainingByRank)) {
              if (rank === c.rank) {
                const thrownCount = groups[rank] || 0;
                if (count > 0) {
                  if (thrownCount <= count) {
                    continue;
                  }
                }
                continue;
              }
              if (RANK_ORDER[rank] > RANK_ORDER[c.rank]) {
                return {
                  valid: false,
                  failCard: c,
                  reason: `${c.display} \u4E0D\u662F\u6700\u5927\u7684${c.suit === trumpSuit ? "\u4E3B\u724C" : ""}\uFF08\u8FD8\u6709${SUIT_DISPLAY[c.suit]}${RANK_DISPLAY[rank]}\u672A\u51FA\uFF09`
                };
              }
            }
          }
          return { valid: true, failCard: null, reason: "" };
        }
      };
      module.exports = HandEvaluator;
    }
  });

  // src/BiddingEngine.js
  var require_BiddingEngine = __commonJS({
    "src/BiddingEngine.js"(exports, module) {
      var { BID_TYPES, BID_STRENGTH, SUIT_ORDER, SUIT_NAMES, RANK_DISPLAY } = require_constants();
      var BiddingEngine = class {
        /**
         * 计算叫主的强度值
         */
        static getBidStrength(bid) {
          if (!bid) return -1;
          let base = BID_STRENGTH[bid.type] || 0;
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
            return player.hand.some((c) => c.rank === "2" && c.suit === suit);
          }
          if (bidType === BID_TYPES.PAIR) {
            const twos = player.hand.filter((c) => c.rank === "2" && c.suit === suit);
            return twos.length >= 2;
          }
          if (bidType === BID_TYPES.SMALL_JOKER_PAIR) {
            const jokers = player.hand.filter((c) => c.rank === "small_joker");
            return jokers.length >= 2;
          }
          if (bidType === BID_TYPES.BIG_JOKER_PAIR) {
            const jokers = player.hand.filter((c) => c.rank === "big_joker");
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
          if (newBid.type === BID_TYPES.SINGLE && currentHighestBid.type === BID_TYPES.SINGLE) {
            return true;
          }
          if (newBid.type === BID_TYPES.PAIR && currentHighestBid.type === BID_TYPES.PAIR) {
            const newOrder = SUIT_ORDER[newBid.suit] || 0;
            const curOrder = SUIT_ORDER[currentHighestBid.suit] || 0;
            if (newOrder > curOrder) return true;
            if (newOrder === curOrder) return true;
            return false;
          }
          return this.getBidStrength(newBid) > this.getBidStrength(currentHighestBid);
        }
        /**
         * 叫主显示文本
         */
        static bidDisplay(bid) {
          if (!bid) return "Pass";
          switch (bid.type) {
            case BID_TYPES.SINGLE:
              return `\u53EB\u5355\u5F20${SUIT_NAMES[bid.suit]}2`;
            case BID_TYPES.PAIR:
              return `\u53EB\u5BF9${SUIT_NAMES[bid.suit]}2`;
            case BID_TYPES.SMALL_JOKER_PAIR:
              return "\u53EB\u5C0F\u738B\u5BF9";
            case BID_TYPES.BIG_JOKER_PAIR:
              return "\u53EB\u5927\u738B\u5BF9";
            default:
              return "Unknown";
          }
        }
        /**
         * 获取玩家可用的叫主选项
         */
        static getAvailableBids(player) {
          const options = [];
          for (const suit of ["spades", "hearts", "clubs", "diamonds"]) {
            if (player.hand.some((c) => c.rank === "2" && c.suit === suit)) {
              options.push({ type: BID_TYPES.SINGLE, suit });
            }
          }
          for (const suit of ["spades", "hearts", "clubs", "diamonds"]) {
            const suitTwos = player.hand.filter((c) => c.rank === "2" && c.suit === suit);
            if (suitTwos.length >= 2) {
              options.push({ type: BID_TYPES.PAIR, suit });
            }
          }
          const smallJokers = player.hand.filter((c) => c.rank === "small_joker");
          if (smallJokers.length >= 2) {
            options.push({ type: BID_TYPES.SMALL_JOKER_PAIR });
          }
          const bigJokers = player.hand.filter((c) => c.rank === "big_joker");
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
      };
      module.exports = BiddingEngine;
    }
  });

  // src/PlayEngine.js
  var require_PlayEngine = __commonJS({
    "src/PlayEngine.js"(exports, module) {
      var HandEvaluator = require_HandEvaluator();
      var Card = require_Card();
      var { RANK_ORDER, SUIT_NAMES } = require_constants();
      var PlayEngine = class {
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
          if (!player.hasCards(cards)) {
            return { valid: false, reason: "\u6240\u9009\u724C\u4E0D\u5728\u624B\u724C\u4E2D", autoPlay: null };
          }
          if (cards.length === 0) {
            return { valid: false, reason: "\u8BF7\u9009\u62E9\u8981\u51FA\u7684\u724C", autoPlay: null };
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
          if (cards.length === 1) {
            return { valid: true, reason: "", autoPlay: null };
          }
          const suit = cards[0].suit;
          if (!cards.every((c) => c.suit === suit)) {
            return { valid: false, reason: "\u9886\u51FA\u724C\u5FC5\u987B\u5168\u90E8\u540C\u82B1\u8272", autoPlay: null };
          }
          if (cards.length > 2) {
            const evaluation = HandEvaluator.evaluate(cards);
            if (evaluation.type === "throw") {
              return {
                valid: true,
                reason: "",
                autoPlay: null,
                isThrow: true,
                throwPending: true
              };
            }
          }
          return { valid: true, reason: "", autoPlay: null };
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
          if (cards.length !== numCards) {
            return { valid: false, reason: `\u8DDF\u724C\u5FC5\u987B\u51FA ${numCards} \u5F20\u724C`, autoPlay: null };
          }
          const isTrumpLead = leadCards[0].isTwo || leadCards[0].isJoker || leadSuit === trumpSuit;
          const isTrumpCard = (c) => c.isJoker || c.isTwo || c.suit === trumpSuit;
          if (isTrumpLead) {
            const hasTrump = player.hasTrump(trumpSuit);
            if (hasTrump && !cards.every((c) => isTrumpCard(c))) {
              return { valid: false, reason: "\u8C03\u4E3B\uFF01\u6709\u4E3B\u724C\u5FC5\u987B\u51FA\u4E3B\u724C", autoPlay: null };
            }
          } else {
            const hasLeadSuit = player.hand.some((c) => c.suit === leadSuit && !c.isTwo);
            if (hasLeadSuit) {
              if (!cards.every((c) => c.suit === leadSuit)) {
                return { valid: false, reason: `\u6709${SUIT_NAMES[leadSuit]}\u82B1\u8272\uFF0C\u5FC5\u987B\u51FA${SUIT_NAMES[leadSuit]}`, autoPlay: null };
              }
            }
          }
          return { valid: true, reason: "", autoPlay: null };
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
          const leadStruct = HandEvaluator.getStructureDescription(leadCards);
          const respStruct = HandEvaluator.getStructureDescription(responseCards);
          if (!HandEvaluator.isStructureCompatible(leadStruct, respStruct)) {
            return { canSuppress: false, reason: "\u724C\u578B\u7ED3\u6784\u4E0D\u517C\u5BB9", failCondition: 1 };
          }
          const leadPowers = HandEvaluator.getSortedPowers(leadCards, trumpSuit);
          const respPowers = HandEvaluator.getSortedPowers(responseCards, trumpSuit);
          for (let i = 0; i < leadPowers.length; i++) {
            if (respPowers[i] < leadPowers[i]) {
              return { canSuppress: false, reason: "\u6709\u724C\u5C0F\u4E8E\u5BF9\u5E94\u4F4D\u7F6E\u7684\u724C", failCondition: 2 };
            }
          }
          const leadDecomp = HandEvaluator.decompose(leadCards);
          const respDecomp = HandEvaluator.decompose(responseCards);
          if (!this._highestSubtypeWins(leadDecomp, respDecomp, trumpSuit, leadCards[0].suit)) {
            return { canSuppress: false, reason: "\u6700\u9AD8\u5B50\u724C\u578B\u672A\u80FD\u538B\u5236", failCondition: 3 };
          }
          return { canSuppress: true, reason: "", failCondition: -1 };
        }
        /**
         * 比较最高子牌型
         * 比较顺序：拖拉机 > 对牌 > 单张
         */
        static _highestSubtypeWins(leadDecomp, respDecomp, trumpSuit, leadSuit) {
          const leadTractors = leadDecomp.tractors;
          const respTractors = respDecomp.tractors;
          if (leadTractors.length > 0 || respTractors.length > 0) {
            if (leadTractors.length > 0 && respTractors.length > 0) {
              return this._compareTractor(leadTractors[0], respTractors[0], trumpSuit, leadSuit) <= 0;
            }
            return respTractors.length >= leadTractors.length;
          }
          const leadPairs = leadDecomp.pairs;
          const respPairs = respDecomp.pairs;
          if (leadPairs.length > 0 || respPairs.length > 0) {
            if (leadPairs.length > 0 && respPairs.length > 0) {
              return this._comparePair(leadPairs[0], respPairs[0], trumpSuit, leadSuit) <= 0;
            }
            return respPairs.length >= leadPairs.length;
          }
          if (leadDecomp.singles.length > 0 && respDecomp.singles.length > 0) {
            const leadCard = leadDecomp.singles[0].card;
            const respCard = respDecomp.singles[0].card;
            return Card.compare(leadCard, respCard, trumpSuit) <= 0;
          }
          return true;
        }
        static _compareTractor(t1, t2, trumpSuit, leadSuit) {
          if (t1.pairs.length !== t2.pairs.length) {
            return t1.pairs.length - t2.pairs.length;
          }
          const r1 = RANK_ORDER[t1.pairs[t1.pairs.length - 1].rank];
          const r2 = RANK_ORDER[t2.pairs[t2.pairs.length - 1].rank];
          const t1Trump = t1.suit === trumpSuit ? 100 : t1.suit === leadSuit ? 50 : 0;
          const t2Trump = t2.suit === trumpSuit ? 100 : t2.suit === leadSuit ? 50 : 0;
          return r1 + t1Trump - (r2 + t2Trump);
        }
        static _comparePair(p1, p2, trumpSuit, leadSuit) {
          const r1 = RANK_ORDER[p1.rank];
          const r2 = RANK_ORDER[p2.rank];
          const p1Trump = p1.suit === trumpSuit ? 100 : p1.suit === leadSuit ? 50 : 0;
          const p2Trump = p2.suit === trumpSuit ? 100 : p2.suit === leadSuit ? 50 : 0;
          return r1 + p1Trump - (r2 + p2Trump);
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
          if (plays[0].cards.length === 1) {
            return this._resolveSingleTrick(plays, trumpSuit, leadSuit);
          }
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
          if (evaluation.type === "single") {
            return evaluation.cards[0].getPlayPower(trumpSuit, leadSuit);
          }
          if (evaluation.type === "pair") {
            const suit = evaluation.suit;
            if (suit !== leadSuit && suit !== trumpSuit) return 0;
            const rankPower = RANK_ORDER[evaluation.rank];
            if (suit === trumpSuit) return 1e4 + rankPower;
            return 5e3 + rankPower;
          }
          if (evaluation.type === "tractor") {
            const suit = evaluation.suit;
            if (suit !== leadSuit && suit !== trumpSuit) return 0;
            const highestPair = evaluation.pairs[evaluation.pairs.length - 1];
            const rankPower = RANK_ORDER[highestPair.rank];
            const lengthBonus = evaluation.tractorLength * 100;
            if (suit === trumpSuit) return 2e4 + lengthBonus + rankPower;
            return 15e3 + lengthBonus + rankPower;
          }
          if (evaluation.type === "throw") {
            let maxPower = 0;
            for (const c of cards) {
              const p = c.getPlayPower(trumpSuit, leadSuit);
              if (p > maxPower) maxPower = p;
            }
            return maxPower < 3e3 ? 0 : maxPower;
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
          for (const card of player.hand) {
            options.push([card]);
          }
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
          const isTrumpLead = leadCards[0].isTwo || leadCards[0].isJoker || leadSuit === trumpSuit;
          const isTrumpCard = (c) => c.isJoker || c.isTwo || c.suit === trumpSuit;
          if (isTrumpLead) {
            const hasTrump = player.hasTrump(trumpSuit);
            if (hasTrump) {
              const trumpCards = player.hand.filter((c) => isTrumpCard(c));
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
              for (const c of player.hand) {
                options.push([c]);
              }
              const pairs = this._findPairs(player.hand);
              for (const p of pairs) options.push(p);
            }
          } else {
            const hasLeadSuit = player.hand.some((c) => c.suit === leadSuit && !c.isTwo);
            if (hasLeadSuit) {
              const suitCards = player.getCardsBySuit(leadSuit).filter((c) => !c.isTwo);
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
      };
      module.exports = PlayEngine;
    }
  });

  // src/ScoringEngine.js
  var require_ScoringEngine = __commonJS({
    "src/ScoringEngine.js"(exports, module) {
      var {
        SCORING_DEALER_WIN,
        SCORING_CATCHER_WIN,
        WINNING_SCORE
      } = require_constants();
      var ScoringEngine = class {
        /**
         * 计算闲家总分（从每手牌的点数累加）
         */
        static calculateCatcherScore(trickHistory, bottomCards, lastTrickWinnerIsCatcher) {
          let catcherScore = 0;
          for (const trick of trickHistory) {
            catcherScore += trick.catcherPoints || 0;
          }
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
            return { multiplier: 1, label: "1\u756A" };
          } else {
            for (const row of SCORING_CATCHER_WIN) {
              if (catcherScore >= row.minScore) {
                if (!row.maxScore || catcherScore <= row.maxScore) {
                  return { multiplier: row.multiplier, label: row.label };
                }
              }
            }
            return { multiplier: 20, label: "20\u756A" };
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
          if (mode === "solo") {
            const base = multiplier;
            for (let i = 0; i < playerCount; i++) {
              if (i === dealerIndex) {
                const amount = dealerWin ? 8 * base : -8 * base;
                payouts.push({ playerIndex: i, amount, label: "\u5E84\u5BB6" });
              } else {
                const amount = dealerWin ? -2 * base : 2 * base;
                payouts.push({ playerIndex: i, amount, label: "\u95F2\u5BB6" });
              }
            }
          } else if (mode === "hidden_solo") {
            const base = multiplier;
            for (let i = 0; i < playerCount; i++) {
              if (i === dealerIndex) {
                const amount = dealerWin ? 4 * base : -4 * base;
                payouts.push({ playerIndex: i, amount, label: "\u5E84\u5BB6(\u6697\u72EC\u6253)" });
              } else {
                const amount = dealerWin ? -1 * base : 1 * base;
                payouts.push({ playerIndex: i, amount, label: "\u95F2\u5BB6" });
              }
            }
          } else {
            const base = multiplier;
            for (let i = 0; i < playerCount; i++) {
              if (i === dealerIndex) {
                const amount = dealerWin ? 2 * base : -2 * base;
                payouts.push({ playerIndex: i, amount, label: "\u5E84\u5BB6" });
              } else if (i === friendIndex) {
                const amount = dealerWin ? 1 * base : -1 * base;
                payouts.push({ playerIndex: i, amount, label: "\u670B\u53CB" });
              } else {
                const amount = dealerWin ? -1 * base : 1 * base;
                payouts.push({ playerIndex: i, amount, label: "\u95F2\u5BB6" });
              }
            }
          }
          return payouts;
        }
        /**
         * 便捷结算
         */
        static settle(trickHistory, bottomCards, lastTrickWinnerIsCatcher, playerCount, dealerIndex, friendIndex, mode) {
          const catcherScore = this.calculateCatcherScore(
            trickHistory,
            bottomCards,
            lastTrickWinnerIsCatcher
          );
          const dealerWin = this.isDealerWin(catcherScore);
          const { multiplier, label } = this.getMultiplier(catcherScore, dealerWin);
          const payouts = this.calculatePayouts(
            playerCount,
            dealerIndex,
            friendIndex,
            multiplier,
            mode,
            dealerWin
          );
          return {
            catcherScore,
            dealerWin,
            multiplier,
            multiplierLabel: label,
            payouts
          };
        }
      };
      module.exports = ScoringEngine;
    }
  });

  // src/AIPlayer.js
  var require_AIPlayer = __commonJS({
    "src/AIPlayer.js"(exports, module) {
      var BiddingEngine = require_BiddingEngine();
      var PlayEngine = require_PlayEngine();
      var { BID_TYPES } = require_constants();
      var AIPlayer = class {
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
          const validBids = available.filter(
            (bid) => BiddingEngine.canOverride(bid, currentHighestBid)
          );
          if (validBids.length === 0) return null;
          const jokerBids = validBids.filter(
            (b) => b.type === BID_TYPES.BIG_JOKER_PAIR || b.type === BID_TYPES.SMALL_JOKER_PAIR
          );
          if (jokerBids.length > 0) return jokerBids[0];
          const pairBids = validBids.filter((b) => b.type === BID_TYPES.PAIR);
          if (pairBids.length > 0) {
            return pairBids.sort((a, b) => BiddingEngine.getBidStrength(b) - BiddingEngine.getBidStrength(a))[0];
          }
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
          if (Math.random() < 0.25 && player.hand.length >= 18) {
            return { type: "solo" };
          }
          const nonTwos = player.hand.filter((c) => !c.isTwo);
          if (nonTwos.length > 0) {
            const friendCard = nonTwos[Math.floor(Math.random() * nonTwos.length)];
            return { type: "friend", friendCard };
          }
          return { type: "friend", friendCard: player.hand[0] };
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
          const nonTrumpCards = player.hand.filter(
            (c) => !c.isJoker && !c.isTwo && c.suit !== trumpSuit
          ).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
          if (nonTrumpCards.length > 0) {
            return [nonTrumpCards[0]];
          }
          const sorted = [...player.hand].sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
          return [sorted[0]];
        }
        /**
         * AI跟牌策略
         */
        static _chooseFollow(player, trickContext) {
          const { leadCards, leadSuit, trumpSuit } = trickContext;
          const numCards = leadCards.length;
          const isTrumpLead = leadCards[0].isTwo || leadCards[0].isJoker || leadSuit === trumpSuit;
          const isTrumpCard = (c) => c.isJoker || c.isTwo || c.suit === trumpSuit;
          if (isTrumpLead) {
            const hasTrump = player.hasTrump(trumpSuit);
            if (numCards === 1) {
              return this._chooseFollowTrumpSingle(player, trumpSuit, hasTrump);
            } else {
              return this._chooseFollowMultiGeneric(player, isTrumpCard, trumpSuit, hasTrump, numCards);
            }
          } else {
            const hasLeadSuit = player.hand.some((c) => c.suit === leadSuit && !c.isTwo);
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
            const suitCards = player.getCardsBySuit(leadSuit).filter((c) => !c.isTwo).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
            return [suitCards[0]];
          }
          const trumpCards = player.hand.filter(
            (c) => c.isJoker || c.isTwo || c.suit === trumpSuit
          ).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
          if (trumpCards.length > 0 && Math.random() < 0.5) {
            return [trumpCards[0]];
          }
          const nonTrump = player.hand.filter((c) => {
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
            const trumpCards = player.hand.filter(
              (c) => c.isJoker || c.isTwo || c.suit === trumpSuit
            ).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
            return [trumpCards[0]];
          }
          const sorted = [...player.hand].sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
          return [sorted[0]];
        }
        /**
         * AI跟多张（对牌/拖拉机）- 普通
         */
        static _chooseFollowMulti(player, leadCards, leadSuit, trumpSuit, hasLeadSuit, numCards) {
          if (hasLeadSuit) {
            const suitCards = player.getCardsBySuit(leadSuit).filter((c) => !c.isTwo).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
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
            const validCards = player.hand.filter((c) => filterFn(c)).sort((a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit));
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
          const sorted = [...player.hand].sort(
            (a, b) => a.getPower(trumpSuit) - b.getPower(trumpSuit)
          );
          const keepTrump = [];
          const keepScore = [];
          const discard = [];
          for (const card of sorted) {
            const isTrumpCard = card.isJoker || card.suit === trumpSuit || card.isTwo && card.suit === trumpSuit;
            const isScore = card.isScore;
            if (discard.length < 8) {
              if (!isTrumpCard && !isScore) {
                discard.push(card);
              } else if (isScore && !isTrumpCard) {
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
          while (discard.length < 8 && keepScore.length > 0) {
            discard.push(keepScore.shift());
          }
          while (discard.length < 8 && keepTrump.length > 0) {
            discard.push(keepTrump.shift());
          }
          while (discard.length < 8) {
            const card = sorted.find((c) => !discard.includes(c));
            if (card) discard.push(card);
            else break;
          }
          return discard.slice(0, 8);
        }
      };
      module.exports = AIPlayer;
    }
  });

  // browser-entry.js
  var require_browser_entry = __commonJS({
    "browser-entry.js"() {
      var Card = require_Card();
      var Deck = require_Deck();
      var Player = require_Player();
      var HandEvaluator = require_HandEvaluator();
      var BiddingEngine = require_BiddingEngine();
      var PlayEngine = require_PlayEngine();
      var ScoringEngine = require_ScoringEngine();
      var AIPlayer = require_AIPlayer();
      var constants = require_constants();
      window.GameCore = {
        Card,
        Deck,
        Player,
        HandEvaluator,
        BiddingEngine,
        PlayEngine,
        ScoringEngine,
        AIPlayer,
        constants
      };
    }
  });
  require_browser_entry();
})();
