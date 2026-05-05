// ===== 常量定义 =====

const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

// 牌面大小顺序（用于同花色内比较）
const RANK_ORDER = Object.fromEntries(RANKS.map((r, i) => [r, i + 3]));

// 分牌分值
const SCORE_VALUES = { '5': 5, '10': 10, 'K': 10 };

// 花色显示符号
const SUIT_DISPLAY = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
  joker: '🃏'
};

// 牌面显示
const RANK_DISPLAY = {
  '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  '10': '10', 'J': 'J', 'Q': 'Q', 'K': 'K', 'A': 'A', '2': '2',
  'small_joker': '小王', 'big_joker': '大王'
};

// 花色中文名
const SUIT_NAMES = {
  spades: '黑桃',
  hearts: '红桃',
  clubs: '梅花',
  diamonds: '方块'
};

// 叫主类型
const BID_TYPES = {
  SINGLE: 'single',
  PAIR: 'pair',
  SMALL_JOKER_PAIR: 'small_joker_pair',
  BIG_JOKER_PAIR: 'big_joker_pair'
};

// 叫主强度（用于压制判断）
const BID_STRENGTH = {
  single: 1,
  pair: 10,
  small_joker_pair: 20,
  big_joker_pair: 30
};

// 花色顺序（对2叫主时：方块<梅花<红桃<黑桃）
const SUIT_ORDER = { diamonds: 0, clubs: 1, hearts: 2, spades: 3 };

// 出牌阶段
const PHASES = {
  DEALING: 'dealing',
  BIDDING: 'bidding',
  DECLARING: 'declaring',
  PLAYING: 'playing',
  SETTLEMENT: 'settlement'
};

// 番数表 - 庄家方赢
const SCORING_DEALER_WIN = [
  { maxScore: 0, multiplier: 10, label: '光头' },
  { maxScore: 20, multiplier: 4, label: '4番' },
  { maxScore: 40, multiplier: 3, label: '3番' },
  { maxScore: 60, multiplier: 2, label: '2番' },
  { maxScore: 75, multiplier: 1, label: '1番' }
];

// 番数表 - 闲家方赢
const SCORING_CATCHER_WIN = [
  { minScore: 80, maxScore: 95, multiplier: 1, label: '1番' },
  { minScore: 100, maxScore: 115, multiplier: 2, label: '2番' },
  { minScore: 120, maxScore: 135, multiplier: 3, label: '3番' },
  { minScore: 140, maxScore: 145, multiplier: 4, label: '4番' },
  { minScore: 150, multiplier: 20, label: '20番' }
];

// 游戏配置
const NUM_PLAYERS = 5;
const HAND_SIZE = 20;
const BOTTOM_SIZE = 8;
const TOTAL_CARDS = 108;
const WINNING_SCORE = 80; // 闲家达到80分即赢

module.exports = {
  SUITS, RANKS, RANK_ORDER, SCORE_VALUES,
  SUIT_DISPLAY, RANK_DISPLAY, SUIT_NAMES,
  BID_TYPES, BID_STRENGTH, SUIT_ORDER, PHASES,
  SCORING_DEALER_WIN, SCORING_CATCHER_WIN,
  NUM_PLAYERS, HAND_SIZE, BOTTOM_SIZE, TOTAL_CARDS, WINNING_SCORE
};
