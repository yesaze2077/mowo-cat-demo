// 偶遇猫卡。预设照片只用于演示候选排序，用户照片不上传、不读取位置、不推断身份。
const CatEncounter = (() => {
  const user = () => window.CAT_DATA.currentUser.id;
  const demos = [0, 1, 2, 3].map((i) => './assets/encounter-' + i + '.jpg');
  const views = ['正面', '侧面', '背影', '另一只'];
  const known = {
    cat_3: {
      zone: 'west',
      tokens: ['三花', '白鼻梁', '环纹尾巴'],
      refs: [demos[1], demos[2], './assets/cat-calico.jpg']
    },
    cat_4: { zone: 'west', tokens: ['黑白', '白袜'], refs: [] },
    community_calico: { zone: 'east', tokens: ['三花', '黑眼罩', '黑尾巴'], refs: [demos[3]] }
  };
  const cues = new Map([
    [demos[0], ['三花', '白鼻梁', '环纹尾巴']],
    [demos[1], ['三花', '环纹尾巴']],
    [demos[2], ['三花']],
    [demos[3], ['三花', '黑眼罩', '黑尾巴']],
    ['./assets/cat-calico.jpg', ['三花', '白鼻梁']],
    ['./assets/cat-tuxedo.jpg', ['黑白', '白袜']]
  ]);
  function community(s) {
    return (s.community ||= [
      {
        id: 'community_calico',
        name: '花卷',
        serialNo: 'CAT-0816',
        creatorId: 'u_azhe',
        firstRecorder: '阿哲',
        ownership: 'friend',
        publicEncounter: true,
        breedId: 'calico',
        cover: demos[3],
        feature: '右眼黑色斑块，黑尾巴。',
        sourceLabel: '偶遇记录',
        firstRecordDate: '2026-10-02',
        aiMix: []
      }
    ]);
  }
  const shared = (c) => !!c && (c.ownership === 'encountered' || c.encounter === true);
  function create(api) {
    const {
      ui,
      state,
      album,
      getCat,
      ico,
      escapeHtml: h,
      formatToday,
      render,
      changed,
      showToast: toast,
      openMint,
      switchTab,
      publicRecord,
      medical,
      visiting
    } = api;
    const profiles = ['u_me', 'u_xiaoman', 'u_azhe'];
    const actor = (id) => album.actor(id || user());
    const page = () => ui.viewStack.at(-1)?.params || {};
    const catList = () => state().cats;
    const personal = (user, id) =>
      album
        .photos(state().records.filter((r) => r.authorId === user && !r.sourceName && r.origin !== 'test'))
        .filter((a) => (id ? a.cats.includes(id) : !a.cats.length));
    const no = (c) => 'NO.' + h(c.serialNo.replace('CAT-', ''));
    const traits = (c) => known[c.id]?.tokens || cues.get(c.cover) || [];
    const img = (src, alt = '') => `<img alt="${h(alt)}" src="${h(src)}">`;
    const btn = (a, label, v = '', cls = '', attrs = '') =>
      `<button type="button" data-action="en-${a}" data-v="${h(v)}" class="${cls}" ${attrs}>${label}</button>`;
    const line = (a, icon, label, v = '', tail = '') =>
      btn(a, ico(icon, 20) + `<b>${label}</b><small>${tail}</small>` + ico('right', 15), v, 'en-line');
    const modal = (kind, args = {}) => {
      ui.modal = { type: 'encounter', payload: { kind, ...args } };
      render();
    };
    const close = () => {
      ui.modal = null;
      render();
    };
    const sheetWrap = (title, body, foot = '') =>
      `<div class="overlay-mask" data-action="en-close"><section data-stop="1" class="sheet-white en-sheet" role="dialog" aria-label="${title}"><div class="sheet-bar"></div><header><strong>${title}</strong>${btn('close', ico('close', 20), '', 'en-close', 'aria-label="关闭"')}</header><div class="en-scroll">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section></div>`;
    const primary = (a, label, v = '') => btn(a, label, v, 'en-primary');

    const demo = (user = 'u_xiaoman', shot = 0) => ({ user, shot, zone: '', past: false });
    const sample = () => (ui.meet ? demos[ui.meet.shot] : null);
    const start = () => {
      if (new URLSearchParams(location.search).get('meet') === '1') ui.meet = demo(user());
    };
    function launcher() {
      return btn(
        'demo',
        ico('catface', 16) +
          (ui.meet ? h(actor(ui.meet.user).nickname) + ' · 试拍' : '偶遇试拍') +
          ico('down', 13),
        '',
        'cam-glass-pill en-launch'
      );
    }
    function chooser(m) {
      const mine = m.user === user() ? catList().filter(shared) : [];
      const selected = (b) => 'aria-pressed="' + b + '"';
      return sheetWrap(
        '偶遇试拍',
        `<div class="en-people">${profiles.map((id) => btn('person', h(actor(id).nickname), id, '', selected(m.user === id))).join('')}</div>
 <div class="en-samples">${views.map((s, i) => btn('view', img(demos[i]) + s, i, '', selected(m.shot === i))).join('')}</div>
 <div class="en-setting">${ico('date')}拍摄日期${btn('past', m.past ? '7 天前' : '今天')}${ico('down', 14)}</div>
 ${m.past ? '' : `<div class="en-setting">${ico('tag')}模拟区域${btn('zone', m.zone ? (m.zone === 'west' ? '西区' : '东区') : '不使用')}${ico('down', 14)}</div>`}
 ${m.user === user() ? pending(m.user) : ''}${mine.map((c) => line('mycard', shared(c) ? 'card' : 'lock', h(c.name), c.id, no(c))).join('')}`,
        `<div class="en-pair">${btn('exit', '退出试拍')}${primary('start', '去拍猫')}</div>`
      );
    }
    // 模拟区域只做弱排序。多个候选时保留其他区域，绝不按距离直接确认或排除。
    const seenCats = (user) =>
      new Set(
        state()
          .records.filter((r) => r.authorId === user && !medical(r))
          .flatMap((r) => r.catIds)
      );
    function ranked(src, user, zone = '', ctx = null, seenIds = seenCats(user), pool = catList()) {
      const tokens = cues.get(src) || [];
      return pool
        .map((c) => {
          const overlap = traits(c).filter((t) => tokens.includes(t)).length;
          const exact = src === c.cover && src !== CardStore.blank;
          const score =
            (exact ? 6 : 0) +
            overlap * 2 +
            (ctx?.breedId && ctx.breedId !== 'unknown' && ctx.breedId === c.breedId ? 1 : 0);
          return {
            c,
            score,
            rank: score + (seenIds.has(c.id) ? 0.3 : 0) + (zone && known[c.id]?.zone === zone ? 0.5 : 0)
          };
        })
        .filter((a) => a.score)
        .sort((a, b) => b.rank - a.rank)
        .slice(0, 3)
        .map((a) => a.c);
    }
    const similar = (src, c) => ranked(src, user(), '', null, new Set(), [c]).length > 0;
    const recommendations = (c, pool) => ranked(c.cover, user(), c.zone || '', c, new Set(), pool);
    const short = (d) => (d ? d.replaceAll('-', '.') : '日期未记');
    const delta = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
    const last = (user, id, date, exclude) =>
      personal(user, id).find((a) => a.r.id !== exclude && a.r.date && a.r.date <= date);
    function lastMeeting(user, id, date, exclude) {
      const a = last(user, id, date, exclude);
      if (!a) return '';
      const days = delta(a.r.date, date);
      return `<div class="en-last">${img(a.src)}<div><b>${days ? '再次遇见' : '今天见过'} </b><small>上次遇见 · ${days ? days + ' 天前' : '同一天'}</small></div></div>`;
    }
    function row(c, action = 'compare', tip = '对比', subtitle = '') {
      return btn(
        action,
        `${img(c.cover)}<span><b>${h(c.name)}</b><small>${no(c)} · ${subtitle || traits(c).slice(1).join(' · ') || h(c.firstRecorder) + ' 首建'}</small></span><em>${tip}${ico('right', 14)}</em>`,
        c.id,
        'en-row'
      );
    }
    function hasSuggestion(c) {
      if (!c.images.length || medical(c)) return false;
      return (
        c.catIds.some((id) => shared(CardStore.local(state(), id))) ||
        (!c.catIds.length &&
          ranked(c.images[c.index] || c.images[0], state().active).length &&
          !c.defer &&
          !c.rejected?.length)
      );
    }
    function suggest(c) {
      if (!c.images.length || medical(c)) return '';
      const user = c.user || state().active,
        linked = c.catIds.map(getCat).filter((cat) => CardStore.owner(state(), cat) && (shared(cat) || c.demo));
      const src = c.images[c.index] || c.images[0];
      const list = ranked(src, user, c.zone).filter((cat) => !c.rejected?.includes(cat.id));
      const search = c.demo
        ? btn('search', ico('search', 14) + '找猫卡', '', 'en-text')
        : '<button class="en-text" data-action="choose-cats">选择猫咪</button>';
      if (!c.demo && !hasSuggestion(c)) return '';
      if (linked.length)
        return `<div class="en-suggest"><div class="en-title"><b>已关联</b>${search}</div>${linked.map((cat) => row(cat, 'unlink', '移除') + (shared(cat) ? lastMeeting(user, cat.id, c.date, c.recordId) : '')).join('')}</div>`;
      if (!list.length || c.defer || c.catIds.length)
        return c.demo || !c.catIds.length
          ? `<div class="en-title"><b>${c.defer ? '稍后关联' : '偶遇猫咪'}</b>${search}</div>`
          : '';
      if (list.length === 1) {
        const cat = list[0],
          old = last(user, cat.id, c.date, c.recordId);
        const days = old ? delta(old.r.date, c.date) : 0;
        const subtitle = old ? '上次遇见 · ' + (days ? days + ' 天前' : '同一天') : '';
        return `<div class="en-suggest"><div class="en-title"><b>可能是它</b>${search}</div>
          <div class="v19-quick">${row(cat, 'quick', '关联', subtitle)}${btn('compare', '对比', cat.id, 'en-text')}</div></div>`;
      }
      return `<div class="en-suggest"><div class="en-title"><b>相似猫咪</b>${search}</div>${list.map((cat) => row(cat)).join('')}</div>`;
    }
    function compare(m) {
      const c = getCat(m.id),
        refs = [
          ...new Set([
            c.cover,
            ...album
              .photos(state().records.filter((r) => r.authorId === state().active))
              .filter((a) => a.cats.includes(c.id))
              .map((a) => a.src)
          ])
        ].slice(0, 6);
      const src =
        refs[
          m.angle ??
            Math.max(
              0,
              refs.findIndex((s) => s !== m.src)
            )
        ] || refs[0];
      const tile = (s, label, key) =>
        btn('zoom', img(s, label) + `<span>${h(label)}${ico('search', 15)}</span>`, key, 'en-tile');
      if (m.zoom)
        return `<div class="overlay-mask en-zoom" data-action="en-unzoom"><button aria-label="返回对比">${ico('close', 24)}</button>${img(m.zoom === 'mine' ? m.src : src)}</div>`;
      return sheetWrap(
        '是同一只猫吗？',
        `<div class="en-vs">${tile(m.src, '我拍的', 'mine')}${tile(src, c.name, 'ref')}</div>
 <div class="en-refs">${refs.map((s, i) => btn('angle', img(s), i, '', `aria-label="我的照片 ${i + 1}" aria-pressed="${src === s}"`)).join('')}</div>
 <div class="en-id"><strong>${h(c.name)}</strong>${no(c)}<small>${h(c.firstRecorder)} 首建</small></div>
 <div class="en-traits">${traits(c)
   .map((t) => `<span>${t}</span>`)
   .join('')}</div>
 ${m.ids.length > 1 ? `<div class="en-next">${m.ids.map((id) => btn('candidate', img(getCat(id).cover) + h(getCat(id).name), id, '', `aria-pressed="${id === c.id}"`)).join('')}</div>` : ''}`,
        `<div class="en-pair">${btn('reject', '不是它')}${primary('confirm', '确认是它')}</div>${btn('later', '暂不确定', '', 'en-later')}`
      );
    }
    function searchRows(m) {
      const q = (m.q || '').toLowerCase().trim();
      return (
        catList()
          .filter((c) => [c.name, c.serialNo, no(c), ...traits(c)].join(' ').toLowerCase().includes(q))
          .map((c) => row(c))
          .join('') || '<div class="en-empty">没有找到猫卡</div>'
      );
    }
    function bind(root) {
      const field = root.querySelector('#en-query');
      if (field)
        field.oninput = () => {
          const m = ui.modal.payload;
          m.q = field.value;
          root.querySelector('.en-results').innerHTML = searchRows(m);
        };
    }
    function pending(user = state().active) {
      const n = personal(user).length;
      return n
        ? line(
            'pending',
            'album',
            ui.albumCatId === 'unlinked' && ui.activeTab === 'album' ? '找猫卡' : '未关联',
            user,
            n + ' 张'
          )
        : '';
    }
    function story(p, items) {
      if (!shared(getCat(p.id))) return '';
      if (!p.own || visiting())
        return `<div class="en-credit">${new Set(items.map((a) => a.r.authorId)).size} 人遇见 · ${items.length} 张公开照片</div>`;
      const dates = [...new Set(items.map((a) => a.r.date).filter((d) => d && d <= formatToday()))];
      if (!items.length) return '';
      if (dates.length < 2)
        return `<div class="en-title en-single"><b>${dates.length ? '初遇 · ' + short(dates[0]) : '日期未记'}</b><small>${dates.length ? '1 天 · ' : ''}${items.length} 张</small></div>`;
      const gap = delta(dates[1], dates[0]);
      const recent = items.find((a) => a.r.date === dates[0]),
        prior = items.find((a) => a.r.date === dates[1]);
      return `<section class="en-history">
 <div class="en-title"><strong>再次遇见</strong><small>遇见 ${dates.length} 天 · ${items.length} 张</small></div>
 <div class="en-moments"><div>${img(prior.src)}<span>上次 · ${short(prior.r.date)}</span></div><div>${img(recent.src)}<span>最近 · ${short(recent.r.date)}</span></div></div>
 <div class="en-title"><small>初遇 · ${short(dates.at(-1))}</small><b>相隔 ${gap} 天</b></div></section>`;
    }
    function invite(cat, user = state().active) {
      const label = personal(user, cat.id).length ? '再次遇见' : '记录相遇';
      return btn('invite', ico('camera', 18) + label, cat.id, 'btn-black al-center');
    }
    function sheet(m) {
      switch (m.kind) {
        case 'demo':
          return chooser(m);
        case 'compare':
          return compare(m);
        case 'photos':
          return sheetWrap(
            '选择关联照片',
            `<div class="v19-choose">${album
              .photos([m.r])
              .map((a, i) =>
                btn(
                  'mark',
                  img(a.src) + (m.keys.includes(a.key) ? ico('check', 16) : ''),
                  a.key,
                  '',
                  `aria-pressed="${m.keys.includes(a.key)}" aria-label="选择第 ${i + 1} 张"`
                )
              )
              .join('')}</div>`,
            primary('continue', '选择猫咪 · ' + m.keys.length)
          );
        case 'search':
          return sheetWrap(
            '找猫卡',
            `<label class="en-query">${ico('search')}<input id="en-query" type="search" placeholder="猫名、编号或特征" autocomplete="off"></label><div class="en-results">${searchRows(m)}</div>`
          );
        case 'invite':
          return sheetWrap(
            h(getCat(m.id).name),
            line('camera', 'camera', '拍一张') +
              line('upload', 'album', '从手机相册选择') +
              line('library', 'tiles', '从 MOWO 相册选择')
          );
        case 'saved':
          return sheetWrap(
            publicRecord(m.r) ? '已公开发布' : '已私密保存',
            `<div class="en-saved">${img(m.r.image)}<b>${h(m.r.authorName)} · ${short(m.r.date)}</b></div>` +
              line('search', 'search', '关联已有猫卡') +
              line('mint', 'card', '新建猫卡'),
            primary('close', '完成')
          );
        case 'pending':
        case 'library': {
          const pick = m.kind === 'library',
            items = personal(m.user),
            seen = seenCats(m.user);
          return sheetWrap(
            pick ? '选择未关联照片' : '未关联',
            items.length
              ? items
                  .map((a) => {
                    const best = pick ? null : ranked(a.src, m.user, '', null, seen)[0];
                    const note = pick
                      ? publicRecord(a.r)
                        ? '公开'
                        : '仅自己可见'
                      : best
                        ? '可能是 ' + h(best.name)
                        : '找猫卡';
                    return btn(
                      pick ? 'toggle' : 'review',
                      img(a.src) +
                        `<span><b>${note}</b><small>${short(a.r.date)} · ${h(a.r.authorName)}</small></span>${pick ? `<i>${m.selected.includes(a.key) ? ico('check', 16) : ''}</i>` : ico('right', 16)}`,
                      a.key,
                      'en-row',
                      `aria-pressed="${m.selected.includes(a.key)}"`
                    );
                  })
                  .join('')
              : '<div class="en-empty">没有未关联的照片</div>',
            pick && items.length
              ? primary('apply', '关联到' + h(getCat(m.id).name) + ' · ' + m.selected.length)
              : ''
          );
        }
      }
    }
    // 逐图更新映射与记录索引。未勾选的同帖照片、可见范围和作者保持原值。
    function changeLinks(user, id, keys, remove = false) {
      const items = album
        .photos(state().records.filter((r) => r.authorId === user))
        .filter((a) => keys.includes(a.key));
      if (!items.length || items.length !== keys.length) return false;
      const update = CardStore.updatePhotoLinks(
        state(),
        items.map((a) => CardStore.token(a.r, a.i)),
        id,
        remove
      );
      return update && album.save(update);
    }
    function showStories(user, id, own = true) {
      ui.modal = null;
      ui.mintContext = null;
      const p = page();
      if (p.screen === 'stories' && p.id === id && p.user === user) {
        p.own = own;
        render();
      } else album.openStories(id, user, own);
    }
    function done(rec) {
      if (!ui.meet || medical(rec)) return false;
      const id = rec.catIds.find((id) => CardStore.local(state(), id));
      const trial = ui.meet;
      switchTab('camera');
      ui.meet = { ...trial, past: false };
      if (id && !shared(getCat(id))) {
        ui.meet = null;
        return false;
      }
      if (id) {
        showStories(rec.authorId, id, true);
        toast(publicRecord(rec) ? '已公开发布' : '已私密保存');
      } else modal('saved', { r: rec, mode: 'record', src: rec.image, user: rec.authorId });
      return true;
    }
    function scan(frame) {
      const ids = ranked(frame.src, user(), frame.zone).map(cat => cat.id);
      modal(ids.length ? 'compare' : 'search', {
        mode: 'capture', src: frame.src, user: user(), keys: [frame.id], ids, id: ids[0]
      });
    }
    function link(m) {
      if (!CardStore.local(state(), m.id)) return;
      if (m.mode === 'capture') return api.linkFrame(m.keys[0], m.id);
      if (m.mode === 'compose') {
        const c = ui.compose;
        if (!c || medical(c)) return;
        if (c.frames?.[c.index]) {
          const previous = c.frames[c.index].cat;
          c.frames[c.index].cat = m.id;
          if (!c.initialCats.includes(m.id)) c.initialCats.push(m.id);
          if (previous && !c.frames.some(f => f?.cat === previous)) c.catIds = c.catIds.filter(id => id !== previous);
        }
        c.catIds = [...new Set([...(c.demo && !c.frames ? [] : c.catIds), m.id])];
        c.defer = false;
        ui.modal = null;
        changed();
        return;
      }
      if (!changeLinks(m.user, m.id, m.keys)) return;
      showStories(m.user, m.id);
      toast('已关联' + getCat(m.id).name);
    }
    function action(a, v) {
      const m = ui.modal?.payload,
        c = ui.compose;
      switch (a) {
        case 'mycard':
          if (CardStore.local(state(), v)) {
            ui.modal = null;
            api.pushView('cat-detail', { catId: v });
          }
          return;
        case 'demo':
          return modal('demo', ui.meet || demo(user()));
        case 'person':
          m.user = v;
          break;
        case 'view':
          m.shot = Number(v);
          break;
        case 'past':
          m.past = !m.past;
          if (m.past) m.zone = '';
          break;
        case 'zone':
          if (m.past) return;
          m.zone = m.zone === 'west' ? 'east' : m.zone ? '' : 'west';
          break;
        case 'start': {
          const { user, shot, zone, past } = m;
          if (!api.changeUser(user)) return;
          ui.meet = { user, shot, zone, past };
          ui.shootCat = null;
          ui.captureMode = '拍照';
          return close();
        }
        case 'exit':
          if (api.changeUser('u_me')) return switchTab('camera');
          return;
        case 'close':
          return close();
        case 'pending':
          return modal('pending', { user: v, selected: [] });
        case 'link-record': {
          const r = api.getRecord(v);
          if (!r || r.authorId !== state().active || medical(r) || visiting()) return;
          const keys = album.photos([r]).map((i) => i.key);
          return modal(keys.length > 1 ? 'photos' : 'search', {
            mode: 'record',
            src: r.image,
            user: r.authorId,
            keys: [keys[0]],
            r
          });
        }
        case 'mark':
          m.keys = m.keys.includes(v) ? m.keys.filter((k) => k !== v) : m.keys.concat(v);
          break;
        case 'continue':
          if (!m.keys.length) return toast('请选择照片');
          m.src = album.photos([m.r]).find((a) => m.keys.includes(a.key)).src;
          m.kind = 'search';
          break;
        case 'review': {
          const item = personal(m.user).find((i) => i.key === v);
          if (!item) return;
          const ids = ranked(item.src, m.user).map((c) => c.id);
          return modal(ids.length ? 'compare' : 'search', {
            mode: 'record',
            src: item.src,
            user: m.user,
            keys: [v],
            ids,
            id: ids[0]
          });
        }
        case 'search':
          return m?.kind === 'saved'
            ? action('link-record', m.r.id)
            : modal('search', { mode: 'compose', src: c.images[c.index] || c.images[0], user: c.user });
        case 'compare': {
          const fromSearch = m?.kind === 'search';
          const src = fromSearch ? m.src : c.images[c.index] || c.images[0];
          const ids = fromSearch
            ? [v]
            : ranked(src, c.user, c.zone)
                .map((a) => a.id)
                .filter((id) => !c.rejected?.includes(id));
          return modal('compare', {
            mode: fromSearch ? m.mode : 'compose',
            src,
            id: v,
            ids,
            user: fromSearch ? m.user : c.user,
            keys: m?.keys,
            r: m?.r
          });
        }
        case 'angle':
          m.angle = +v;
          break;
        case 'zoom':
          m.zoom = v;
          break;
        case 'unzoom':
          m.zoom = null;
          break;
        case 'candidate':
          m.id = v;
          m.angle = null;
          break;
        case 'later':
          if (m.mode === 'compose') {
            ui.modal = null;
            c.defer = true;
            return changed();
          }
          return close();
        case 'reject': {
          if (m.mode === 'compose') {
            (c.rejected ||= []).push(m.id);
            changed(false);
          }
          m.ids = m.ids.filter((id) => id !== m.id);
          if (!m.ids.length) {
            if (m.mode === 'record' || m.mode === 'capture')
              return modal('search', { user: m.user, mode: m.mode, src: m.src, r: m.r, keys: m.keys });
            return close();
          }
          m.id = m.ids[0];
          m.angle = null;
          break;
        }
        case 'quick':
          return link({ mode: 'compose', id: v });
        case 'confirm':
          return link(m);
        case 'unlink':
          c.catIds = c.catIds.filter((id) => id !== v);
          return changed();
        case 'mint':
          return openMint(m.r.images, m.r.id);
        case 'invite': {
          if (!CardStore.local(state(), v) || visiting()) return;
          return modal('invite', { id: v, user: state().active });
        }
        case 'camera': {
          const { user, id } = m;
          switchTab('camera');
          ui.shootCat = id;
          ui.meet = demo(user, 1);
          break;
        }
        case 'upload':
          if (page().screen !== 'stories') album.openStories(m.id, m.user);
          else close();
          return album.choose();
        case 'library':
          return modal('library', { id: m.id, user: m.user, selected: [] });
        case 'toggle': {
          m.selected = m.selected.includes(v) ? m.selected.filter((k) => k !== v) : [...m.selected, v];
          const body = document.querySelector('#appRoot .en-scroll'),
            top = body.scrollTop;
          render();
          document.querySelector('#appRoot .en-scroll').scrollTop = top;
          return;
        }
        case 'apply':
          if (!m.selected.length) return toast('请选择照片');
          if (changeLinks(m.user, m.id, m.selected)) {
            showStories(m.user, m.id);
            toast('已关联 ' + m.selected.length + ' 张');
          }
          return;
        case 'detach': {
          const p = page();
          if (visiting() || !p.own || p.screen !== 'stories') return;
          const keys = personal(p.user, p.id)
            .filter((a) => a.r.id === v)
            .map((a) => a.key);
          if (changeLinks(p.user, p.id, keys, true)) {
            render();
            toast('已取消关联');
          }
          return;
        }
      }
      render();
    }

    return {
      done,
      start,
      launcher,
      scan,
      sample,
      action,
      sheet,
      bind,
      suggest,
      hasSuggestion,
      invite,
      story,
      pending,
      actor,
      showStories,
      personal,
      shared,
      btn,
      similar,
      recommendations,
      traits,
      known
    };
  }
  return { create, community, shared };
})();
