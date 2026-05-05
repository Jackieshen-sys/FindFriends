/**
 * app.js - 浏览器版入口
 * 初始化 UI 和 GameManager 并启动游戏
 */
(function () {
  // 等待DOM加载完成
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    const ui = new UI();
    const gm = new GameManager(ui);
    gm.startGame();
  }
})();
