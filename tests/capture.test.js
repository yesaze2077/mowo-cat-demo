// node --test tests/*.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const env = vm.createContext({ window: {} });
for (const file of ['data','archive','encounter','card-store','capture']) {
  vm.runInContext(readFileSync(path.join(__dirname, '../js', file + '.js'), 'utf8'), env);
}
const Capture = vm.runInContext('CatCapture', env);
const Cards = vm.runInContext('CardStore', env);
const frames = n => Array.from({length:n}, (_,i) => ({
  id:'frame-' + i, on:true, src: 'same.jpg', date:'2026-12-18'
}));
const plain = a => JSON.parse(JSON.stringify(a));

test('8 张同源照片只消费选中的 2 张，继续拍摄、补图不影响余片', () => {
  const roll = frames(8);
  const result = Capture.remaining(roll, [roll[6], null, roll[2]]);
  assert.deepEqual(result.map(f => f.id), [0,1,3,4,5,7].map(i=>'frame-'+i));
  assert.equal(roll.length, 8);
});

test('调整封面后仍逐图识别，仅手选的全组猫咪应用于全部照片', () => {
  const a = {id:'a',cat:'A'}, b = {id:'b',cat:'B'};
  const record = {images:['same','same','other'], catIds:['A','B','C']};
  let i=0;
  Capture.assignPhotos(record,[b,a,{id:'c'}],['A','B'],()=>String(++i));
  assert.deepEqual(plain(record.photoCats),{1:['B','C'],2:['A','C'],3:['C']});
  assert.deepEqual(plain(record.photoCats[record.photoKeys[2]]),['C']);
});

test('解除关联、不重复使用待选帧的键', () => {
  const record = {images:['same'],catIds:[]};
  Capture.assignPhotos(record,[{id:'frame',cat:'A'}],['A'],()=>'saved');
  assert.deepEqual(plain(record.photoCats),{saved:[]});
  assert.deepEqual(plain(record.catIds),[]);
});

test('V19 老数据可无待选照片，切换演示用户时互不带入', () => {
  const s=Cards.migrate({cats:[],records:[],drafts:[],profile:{nickname:'椰子冻'}});
  const other={nickname:'小满'};
  const select = id => Cards.select(s,id,other);
  select('u_xiaoman');
  select('u_me');
  s.roll = frames(3);
  select('u_xiaoman');
  assert.equal(s.roll?.length || 0,0);
  s.roll=frames(5);
  select('u_me');
  assert.equal(s.roll.length,3);
  select('u_xiaoman');
  assert.equal(s.roll.length,5);
});

function fixture() {
  const state={active:'u_me',cats:[{id:'A'}],records:[],roll:frames(8)};
  const ui={frameIndex:7,viewStack:[{name:'capture'}]};
  const api = {
    ui, state:()=>state, render(){}, showToast(){}, switchTab(t){ui.activeTab=t;},
    saveSelection:()=>true,
    pushView(name,params){ui.viewStack.push({name,params});},
    editRecord(c){ui.edited=c;},
    album:{
      record:(src,date,ids,user)=>({images:[src],catIds:ids,date,authorId:user,visibility:'private'}),
      save(patch){if(ui.fail)return false;Object.assign(state,patch);return true;}
    }
  };
  return {state,ui,c:Capture.create(api)};
}

test('私密保存不受四图限制，失败保留全部待选，重试只存选中项', () => {
  const {state,ui,c}=fixture();
  state.roll[0].on=false;
  state.roll[4].cat='A';
  ui.fail=true;
  c.action('save');
  assert.equal(state.roll.length,8);
  assert.equal(state.records.length,0);
  ui.fail=false;
  c.action('save');
  assert.equal(state.roll.length,1);
  assert.equal(state.records.length,7);
  assert.ok(state.records.every(r=>r.visibility==='private' && r.authorId==='u_me'));
  assert.equal(state.records.filter(r=>r.catIds.includes('A')).length,1);
  assert.equal(ui.activeTab,'album');
});

test('超过 4 张发帖先选片，按用户点选顺序进入编辑，编辑前不生成记录', () => {
  const {state,ui,c}=fixture();
  c.action('post');
  const page=ui.viewStack.at(-1);
  assert.equal(page.name,'shortlist');
  assert.equal(page.params.chosen.length,0);
  page.params.chosen=['frame-7','frame-2'];
  c.action('compose');
  assert.equal(ui.edited.publish,true);
  assert.deepEqual(plain(ui.edited.frames.map(f=>f.id)),page.params.chosen);
  assert.equal(state.records.length,0);
  assert.equal(state.roll.length,8);
});
