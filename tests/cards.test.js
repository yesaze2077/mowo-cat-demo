// node --test tests/cards.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const env = vm.createContext({ window: {} });
for (const file of ['data', 'archive', 'encounter', 'card-store']) {
  vm.runInContext(readFileSync(path.join(__dirname, '../js', file + '.js'), 'utf8'), env);
}
const C = vm.runInContext('CardStore', env);
const base = 'u_me',
  x = 'u_xiaoman',
  z = 'u_azhe';
const card = (id, creatorId) => ({
  id,
  creatorId,
  ownership: 'encountered',
  serialNo: 'CAT-' + id,
  firstRecorder: creatorId,
  name: id,
  publicEncounter: true,
  cover: 'secret',
  publicCover: id + '.jpg',
  homeDate: '2021-02-02',
  passport: { contact: 'private' }
});
const record = (id, authorId) => ({
  id: 'post-' + id,
  authorId,
  catIds: [id],
  visibility: 'public',
  images: [id + '.jpg'],
  date: '2026-12-17'
});
function fixture() {
  return C.migrate({
    nextSerial: 7,
    cats: [card('A', base)],
    community: [card('B', x), card('C', z)],
    drafts: [],
    profile: { nickname: 'A' },
    records: [record('A', base), record('B', x), record('C', z)]
  });
}
function as(s, user) {
  C.select(s, user, { nickname: user });
}
function act(s, a, b, op, keys) {
  const next = C.transition(s, a, b, op, keys);
  assert.ok(next, op);
  s.links = next;
}
function confirm(s) {
  act(s, 'A', 'B', 'send');
  as(s, x);
  act(s, 'B', 'A', 'accept');
  as(s, base);
}
test('旧公开投稿和私密投稿保留原作者及编号，重复迁移没有副作用', () => {
  const me = env.window.CAT_DATA;
  const s = {
    cats: structuredClone(me.initialCats),
    nextSerial: 7,
    records: [
      { ...record('cat_3', x), id: '1' },
      { ...record('cat_3', z), id: '2', visibility: 'private' }
    ],
    exchangeLogs: [{ serialNo: 'CAT-0006', direction: '互换完成' }]
  };
  const before = JSON.stringify(s.records);
  C.migrate(s);
  assert.equal(JSON.stringify(s.records), before);
  assert.equal(C.local(s, 'cat_3').serialNo, 'CAT-0003');
  assert.equal(C.has(s, 'cat_6').kind, 'exchange');
  assert.equal(C.owner(s, C.raw(s, 'cat_5')), false);
  assert.equal(C.allowed(s, C.local(s, 'cat_3')).size, 0);
  assert.equal(C.next(s), 7);
  const saved = JSON.stringify(s);
  assert.equal(JSON.stringify(C.migrate(JSON.parse(saved))), saved);
});
test('未知旧卡不能凭昵称冒领，已有编号不会重发', () => {
  const s = C.migrate({
    cats: [{ id: 'old', name: '小花', ownership: 'owned', firstRecorder: '椰子冻', serialNo: 'CAT-0007' }],
    records: [],
    nextSerial: 7
  });
  assert.equal(C.get(s, 'old'), null);
  assert.equal(C.next(s), 8);
});
test('收藏不转移原卡、记录、个人收藏状态和草稿', () => {
  const s = fixture();
  s.collection.push({ id: 'B', kind: 'saved' });
  s.records[1].collected = true;
  s.drafts.push({ id: 'test' });
  assert.equal(C.deck(s).length, 2);
  assert.equal(s.records.length, 3);
  assert.equal(C.get(s, 'B').cover, 'B.jpg');
  for (const key of ['passport', 'homeDate', 'portrait', 'zone']) assert.ok(!(key in C.get(s, 'B')));
  as(s, x);
  assert.equal(C.deck(s).length, 1);
  assert.equal(s.drafts.length, 0);
  assert.ok(!s.records[1].collected);
  assert.equal(C.local(s, 'B').cover, 'secret');
  C.local(s, 'B').publicEncounter = false;
  as(s, base);
  assert.equal(s.drafts.length, 1);
  assert.ok(s.records[1].collected);
  assert.equal(C.deck(s).length, 1);
  assert.equal(C.get(s, 'B'), null);
});
test('逐张关联只更新已选照片、拒绝篡改他人和医疗照片', () => {
  const s = fixture(),
    r = s.records[0];
  r.images.push('new.jpg');
  r.photoKeys = ['first', 'second'];
  r.catIds = [];
  assert.equal(C.updatePhotoLinks(s, [C.token(s.records[1], 0)], 'A'), null);
  assert.equal(C.updatePhotoLinks(s, [C.token(r, 0)], 'B'), null);
  const key = C.token(r, 1);
  Object.assign(s, C.updatePhotoLinks(s, [key], 'A'));
  assert.equal(s.records[0].photoCats.first.length, 0);
  assert.ok(C.allowed(s, s.cats[0]).has(key));
  s.records[0].milestone = '体重';
  assert.equal(C.updatePhotoLinks(s, [key], 'A'), null);
  assert.equal(C.allowed(s, s.cats[0]).size, 0);
});
test('不能自行确认或反向重复邀请，撤回与拒绝可区分', () => {
  const s = fixture();
  act(s, 'A', 'B', 'send');
  assert.equal(C.transition(s, 'A', 'B', 'accept'), null);
  assert.equal(C.transition(s, 'A', 'B', 'send'), null);
  act(s, 'A', 'B', 'cancel');
  act(s, 'A', 'B', 'send');
  as(s, x);
  assert.equal(C.transition(s, 'B', 'A', 'send'), null);
  assert.equal(C.transition(s, 'B', 'A', 'cancel'), null);
  act(s, 'B', 'A', 'decline');
  assert.equal(C.transition(s, 'B', 'A', 'send'), null);
  assert.equal(C.confirmed(s, 'B').length, 0);
});
test('私密原卡可忽略候选但不能发邀请', () => {
  const s = fixture();
  s.cats[0].publicEncounter = false;
  assert.equal(C.transition(s, 'A', 'B', 'send'), null);
  act(s, 'A', 'B', 'hide');
  assert.equal(C.clean(s)[0].status, 'hidden');
});
test('相互确认不自动展示任何照片，逐图授权且撤下后不自动恢复', () => {
  const s = fixture();
  confirm(s);
  const a = C.token(s.records[0], 0),
    b = C.token(s.records[1], 0);
  assert.equal(C.stories(s, 'A').length, 0);
  assert.equal(C.transition(s, 'A', 'B', 'choose', [b]), null);
  act(s, 'A', 'B', 'choose', [a, a]);
  as(s, x);
  act(s, 'B', 'A', 'choose', [b]);
  assert.equal(C.stories(s, 'B').length, 2);
  s.records[0].visibility = 'private';
  s.links = C.clean(s);
  assert.equal(C.get(s, 'A').cover, C.blank);
  s.records[0].visibility = 'public';
  assert.equal(C.stories(s, 'A').length, 1);
  act(s, 'B', 'A', 'choose', []);
  assert.equal(C.stories(s, 'A').length, 0);
  act(s, 'B', 'A', 'separate');
  assert.equal(s.records.length, 3);
});
test('只展示直接确认的关系，同一张照片在中心卡只算一次', () => {
  const s = fixture();
  confirm(s);
  as(s, x);
  act(s, 'B', 'C', 'send');
  as(s, z);
  act(s, 'C', 'B', 'accept');
  act(s, 'C', 'B', 'choose', [C.token(s.records[2], 0)]);
  as(s, x);
  for (const peer of ['A', 'C']) act(s, 'B', peer, 'choose', [C.token(s.records[1], 0)]);
  assert.equal(C.stories(s, 'B').length, 2);
  assert.equal(C.stories(s, 'A').length, 1);
  assert.equal(C.stories(s, 'A')[0].cat, 'B');
  assert.equal(C.pair(s, 'A', 'C'), undefined);
});
test('接回家保留已确认关系，停止推荐，转私密后重新公开不恢复旧关系', () => {
  const s = fixture();
  confirm(s);
  act(s, 'A', 'C', 'send');
  const c = C.local(s, 'A');
  c.ownership = 'owned';
  s.links = C.clean(s);
  assert.equal(C.eligible(c), false);
  assert.equal(s.links.length, 1);
  assert.equal(C.transition(s, 'A', 'C', 'send'), null);
  c.publicEncounter = false;
  s.links = C.clean(s);
  c.publicEncounter = true;
  assert.equal(s.links.length, 0);
});
