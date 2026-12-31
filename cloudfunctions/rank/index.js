// 地区排行榜云函数。两张表，都只由这里读写：
//  players  每个玩家一条：_id 是 openid，p 省份，n 昵称编号，s 苹果数，t 拿到这个成绩的时间
//  regions  每个省一条：_id 是省份，sum 苹果总数，num 人数
// 只存 openid、玩家自己选的省份和成绩，不存微信昵称、头像和定位
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database({ throwOnNotFound: false });
const _ = db.command;

const PROV = ['北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江', '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南', '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川', '贵州', '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆', '香港', '澳门', '台湾'];
const LEVELS = 60; // 闯关关卡数，和 js/levels.js 一致；第一关是教学关，没有苹果
const NAMES = 256;
const TOP = 50;

const players = () => db.collection('players');
const regions = () => db.collection('regions');

// 每关最多 3 个苹果，超出的数据直接拒绝
function scoreOf(stars) {
  if (!Array.isArray(stars) || stars.length > LEVELS || stars[0]) return -1;
  if (stars.some(v => !Number.isInteger(v) || v < 0 || v > 3)) return -1;
  return stars.reduce((a, b) => a + b, 0);
}

async function bump(p, sum, num) {
  if (!sum && !num) return;
  const add = () => regions().doc(p).update({ data: { sum: _.inc(sum), num: _.inc(num) } });
  if ((await add()).stats.updated) return;
  try {
    await regions().add({ data: { _id: p, sum, num } });
  } catch (e) { // 别人刚好先建好了这一条
    if (!(await add()).stats.updated) throw e;
  }
}

async function save(id, p, n, s) {
  for (let i = 0; i < 3; i++) {
    const old = (await players().doc(id).get()).data;
    if (!old) {
      try {
        await players().add({ data: { _id: id, p, n, s, t: Date.now() } });
      } catch (e) { continue; } // 同一个人同时提交了两次，重新读一遍
      await bump(p, s, 1);
      return;
    }
    const best = Math.max(old.s, s); // 换手机后本地成绩变少，云端仍保留最好的
    if (old.p === p && old.n === n && old.s === best) return;
    const r = await players().where({ _id: id, p: old.p, s: old.s })
      .update({ data: { p, n, s: best, t: best > old.s ? Date.now() : old.t } });
    if (!r.stats.updated) continue;
    if (old.p === p) await bump(p, best - old.s, 0);
    else {
      await bump(old.p, -old.s, -1);
      await bump(p, best, 1);
    }
    return;
  }
  throw new Error('busy');
}

async function leave(id) {
  const old = (await players().doc(id).get()).data;
  if (!old) return;
  const r = await players().where({ _id: id, p: old.p, s: old.s }).remove();
  if (!r.stats.removed) throw new Error('busy');
  await bump(old.p, -old.s, -1);
}

async function board(id) {
  const me = (await players().doc(id).get()).data;
  const all = await regions().where({ num: _.gt(0) }).orderBy('sum', 'desc').limit(PROV.length).get();
  const out = { regions: all.data.map(r => [r._id, r.sum, r.num]), top: [], me: null };
  if (!me) return out;
  const { p, s, t } = me;
  const [list, more, tie] = await Promise.all([
    players().where({ p }).orderBy('s', 'desc').orderBy('t', 'asc').limit(TOP).get(),
    players().where({ p, s: _.gt(s) }).count(),
    players().where({ p, s, t: _.lt(t) }).count(),
  ]);
  out.top = list.data.map(q => [q.n, q.s, q._id === id]); // 不把别人的 openid 发给手机
  out.me = { rank: more.total + tie.total + 1, score: s };
  return out;
}

async function run(e, id) {
  if (e.act === 'leave') { await leave(id); return { ok: true }; }
  if (e.p) {
    const s = scoreOf(e.stars);
    if (!PROV.includes(e.p) || !Number.isInteger(e.n) || e.n < 0 || e.n >= NAMES || s < 0) return { error: 'bad' };
    await save(id, e.p, e.n, s);
  }
  return e.act === 'board' ? board(id) : { ok: true };
}

exports.main = async e => {
  const id = cloud.getWXContext().OPENID;
  if (!id) return { error: 'no user' };
  try {
    return await run(e, id);
  } catch (err) {
    if (!/not exist|-502005/i.test(`${err.errCode} ${err.message} ${err.errMsg}`)) throw err;
    for (const c of ['players', 'regions']) await db.createCollection(c).catch(() => {}); // 第一次运行时自动建表
    return run(e, id);
  }
};
