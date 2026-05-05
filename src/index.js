const GameController = require('./GameController');
const Session = require('./Session');

async function main() {
  const args = process.argv.slice(2);

  // 多人对站模式：--session <局数> --points <初始点数> --share <每份点数>
  if (args.includes('--session')) {
    const numGamesIdx = args.indexOf('--session') + 1;
    const numGames = numGamesIdx < args.length && !args[numGamesIdx].startsWith('--')
      ? parseInt(args[numGamesIdx]) : 5;

    const ptsIdx = args.indexOf('--points');
    const initialPoints = ptsIdx !== -1 ? parseInt(args[ptsIdx + 1]) : 100000;

    const shareIdx = args.indexOf('--share');
    const pointsPerShare = shareIdx !== -1 ? parseInt(args[shareIdx + 1]) : 100;

    const session = new Session({
      numGames,
      initialPoints,
      pointsPerShare
    });

    await session.run();
    return;
  }

  // 单局模式
  const game = new GameController();
  await game.play();

  // 多局测试：--multi <局数>
  if (args.includes('--multi')) {
    const numGamesIdx = args.indexOf('--multi') + 1;
    const numGames = numGamesIdx < args.length && !args[numGamesIdx].startsWith('--')
      ? parseInt(args[numGamesIdx]) : 5;

    for (let g = 1; g <= numGames; g++) {
      console.log(`\n========== 第 ${g} 局 ==========\n`);
      const game2 = new GameController();
      await game2.play();
    }
  }
}

main().catch(err => {
  console.error('游戏出错:', err);
  process.exit(1);
});
