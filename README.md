# 小泥猪（微信小游戏）

躲开农夫，滚满一身泥！60 个闯关关卡（6 章，每章 10 关），外加 10 个高手关。

## 在本地打开

1. `git clone https://github.com/honhai123/small_dirty_pig.git`（以后更新用 `git pull`）
2. 打开微信开发者工具，左侧选**小游戏**，点**导入**，目录选仓库根目录 `small_dirty_pig`。
3. AppID 处点**测试号**（或填自己的 AppID），确定后就能在模拟器里玩。
4. 真机试玩：点工具栏的**预览**，用手机微信扫码。

没有构建步骤，也不用 `npm install`，改完代码保存就会刷新。

选测试号后，开发者工具会改写 `project.config.json` 里的 `appid`。这一处改动不用提交；拉取时如果冲突，先运行 `git checkout project.config.json`。

## 代码在哪里

| 文件 | 内容 |
|---|---|
| `game.js`、`game.json` | 入口和小游戏配置 |
| `js/levels.js` | 关卡表，每行一关：场景、布局、机关、提示。**加关卡、调难度改这里** |
| `js/main.js` | 规则、画面、菜单和结算、触控、主循环 |
| `js/body.js` | 小猪身体的滚动和沾泥计算 |
| `js/sound.js` | 音乐和音效，全部现场合成 |
| `js/pig-voice.js` | 真实猪叫录音数据 |
| `js/platform.js` | 所有微信接口（画布、存档、震动、触摸等） |
| `fonts/title.ttf` | 标题字体，只含游戏里用到的字 |
| `tools/` | 开发用，不会打进小游戏包 |

改了游戏里的文案后，运行 `pip install fonttools && python3 tools/make-font.py` 重新生成字体，否则新出现的字会显示成系统字体。

在调试器控制台里可以直接跳关：`GameGlobal.muddyPig.play(8)`，编号从 0 开始：0 到 59 是闯关关卡，60 到 69 是高手关。

开发者工具、预览和体验版里所有关卡都能直接点；正式版要按顺序解锁。

## 场景玩法

每种场景有一个专属玩法，写在 `js/levels.js` 每一关的“机关”里，可以随意组合：`leaf` 藏身草堆、`valve` 水阀浇泥坑、`pit:2` 引农夫浇泥坑、`dog`+`ball` 踢球引狗、`chase` 轮流晒干的泥潭、`rain` 雨后泥坑、`ice` 雪球撞冰、`wind2` 大风吹帽子、`night`+`flies` 萤火虫照明。规则在 `js/main.js` 的“场景玩法”一节。

## 素材来源

- 猪叫：Freesound 的 tompallant #257858、MatiasEzcurra #147240、JarredGibb #233151，作者标注 CC0。
- 字体：站酷快乐体（ZCOOL KuaiLe），SIL Open Font License，许可证见 `fonts/OFL.txt`。
- 音乐：原创，由代码合成。
