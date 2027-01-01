// 上线开关，改完保存就生效
module.exports={
 // 地区排行榜：
 //  'off'  完全关掉，游戏不联网
 //  'demo' 只在开发者工具和预览里显示，用的是示例数据；体验版和正式版里自动隐藏
 //  'dev'  只在开发者工具和预览里显示，连的是真实数据；体验版和正式版里自动隐藏
 //  'on'   所有版本都显示真实数据。'dev' 和 'on' 都要先部署云函数（步骤见 README）
 rank:'dev',
 cloudEnv:'prepared-starfish-d2ddmef2463094', // 云开发的环境 ID，rank 为 'dev' 或 'on' 时必填
};
