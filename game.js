const game=require('./js/main');
GameGlobal.muddyPig=game; // 方便在调试器里试关卡，例如 GameGlobal.muddyPig.play(8)
game.start();
