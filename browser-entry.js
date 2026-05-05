// Browser bundle entry point for esbuild - placed at project root for proper path resolution
const Card = require('./src/Card');
const Deck = require('./src/Deck');
const Player = require('./src/Player');
const HandEvaluator = require('./src/HandEvaluator');
const BiddingEngine = require('./src/BiddingEngine');
const PlayEngine = require('./src/PlayEngine');
const ScoringEngine = require('./src/ScoringEngine');
const AIPlayer = require('./src/AIPlayer');
const constants = require('./src/constants');

window.GameCore = {
  Card, Deck, Player,
  HandEvaluator, BiddingEngine, PlayEngine, ScoringEngine, AIPlayer,
  constants
};
