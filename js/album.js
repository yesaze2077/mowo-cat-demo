// 私人照片墙、合集、公开猫卡均由 records 投影。访客和收集入口有独立的读取范围。
const CatAlbum = (() => {
  const me = window.CAT_DATA.currentUser;
  // v16 示例猫按固定 ID 迁移。旧版用户亲建卡的编号是时间戳，未知来源不授予命名权限。
  const seeds = [...window.CAT_DATA.initialCats, window.CAT_DATA.incomingFriendGift];
  const creator = (cat) =>
    cat.creatorId ||
    seeds.find((c) => c.id === cat.id)?.creatorId ||
    (/^cat_\d{13}$/.test(cat.id) && cat.ownership !== 'friend' && cat.firstRecorder === me.nickname ? me.id : '');
  const canName = (cat) => !!cat && creator(cat) === me.id;
  const uid = PhotoStore.id;
  function create(api) {
    const {
      ui,
      state,
      getCat,
      mine,
      publicRecord,
      isMyOrFamilyRecord,
      medical,
      visiting,
      ico,
      escapeHtml: h,
      renderCapsule,
      calcCatAgeLabel,
      calcDaysTogether,
      formatToday,
      render,
      showToast: toast,
      saveState,
      popView,
      pushView,
      openMint,
      profiles
    } = api;
    const page = () => ui.viewStack.at(-1)?.params || {};
    const library = () => (state().library ||= { sets: [], trash: [], requests: [], saved: [] });
    const actor = (id) => (id === me.id ? { ...me, nickname: state().profile.nickname } : profiles[id]);
    const go = (screen, params = {}) => {
      ui.modal = null;
      pushView('library', { screen, ...params });
    };
    const modal = (kind, params = {}) => {
      ui.modal = { type: 'library', payload: { kind, ...params } };
      render();
    };
    const activeCat = () => getCat(ui.albumCatId);
    const catOptions = () =>
      [...state().cats,...CatEncounter.community(state()).filter(c=>api.encounter().personal(me.id,c.id).length)].filter(
        (c) =>
          c.ownership !== 'friend' ||
          state().records.some((r) => mine(r) && !medical(r) && r.catIds.includes(c.id))
      );
    const ownPhotos = () => photos(state().records.filter(mine));
    const input = document.getElementById('albumFiles');
    let selected = null,
      destination = '',
      picking = null,
      busy = false,
      focus = '',
      queue = null;
    const btn = (key, label, cls = '', value = '', attrs = '') =>
      `<button type="button" class="${cls}" data-action="al-${key}" data-v="${h(value)}" ${attrs}>${label}</button>`;
    const icon = (key, name, label, value = '') =>
      btn(key, ico(name, 21), 'al-icon', value, `aria-label="${label}"`);
    const row = (key, name, label, right = '', value = '') =>
      btn(key, `${ico(name, 20)}<b>${label}</b><small>${right}</small>${ico('right', 15)}`, 'al-row', value);
    const foot = (content) => `<div class="sticky-actions al-footer">${content}</div>`;
    const head = (
      title,
      action = '',
      back = true
    ) => `<div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row al-top">${back ? icon('back', 'back', '返回') : ''}<strong>${h(title)}</strong>${action}${renderCapsule(false)}</div>`;
    const wrap = (content) =>
      `<div class="overlay-mask" data-action="close-modal"><div class="sheet-white al-sheet" data-stop="1"><div class="sheet-bar"></div>${content}</div></div>`;
    const tabs = (choices, current, key) =>
      `<div class="al-tabs">${choices.map(([v, label]) => btn(key, label, '', v, `aria-pressed="${v === current}"`)).join('')}</div>`;
    const image = (src, alt = '') => `<img src="${h(src)}" alt="${h(alt)}" loading="lazy">`;
    const empty = (s, content = '') =>
      `<div class="al-empty">${ico('album', 32)}<strong>${s}</strong>${content}</div>`;
    const labelDate = (date) => (date ? date.replaceAll('-', '.') : '日期未记');
    const names = (ids) =>
      ids
        .map((id) => getCat(id)?.name)
        .filter(Boolean)
        .join('、');
    const cloudButton = () => btn('cloud', ico('cloud', 21) + '云存档', 'al-cloud', '', 'aria-label="云存档"');
    const number = (c) => 'NO.' + h(c.serialNo.replace('CAT-', ''));
    const sizeText = (size) =>
      size < 1048576 ? Math.round(size / 1024) + ' KB' : (size / 1048576).toFixed(1) + ' MB';
    const keyOf = (r, i) => r.photoKeys?.[i] || r.id + '_' + i;
    function photos(records) {
      return records
        .filter((r) => !medical(r))
        .flatMap((r) =>
          (r.images?.length ? r.images : [r.image])
            .map((src, i) => {
              const key = keyOf(r, i);
              return { r, key, src, i, cats: r.photoCats?.[key] || r.catIds };
            })
            .filter((p) => p.src)
        )
        .sort((a, b) => (b.r.date || '').localeCompare(a.r.date || ''));
    }
    function filter(list, id) {
      return list.filter((p) => id === 'all' || (id === 'unlinked' ? !p.cats.length : p.cats.includes(id)));
    }
    const wall = () => filter(photos(state().records.filter(isMyOrFamilyRecord)), ui.albumCatId);
    function save(changes) {
      const old = Object.fromEntries(Object.keys(changes).map((k) => [k, state()[k]]));
      Object.assign(state(), changes);
      if (saveState()) return true;
      Object.assign(state(), old);
      toast('本机空间不足，请重试');
      return false;
    }
    const update = (patch) => save({ library: { ...library(), ...patch } });
    function collections(list, cat) {
      const result = [];
      const add = (id, title, items, custom = false) => {
        if (items.length || custom) result.push({ id, title, items, custom });
      };
      const birth = cat?.birthDate,
        start = cat?.homeDate || cat?.firstRecordDate;
      const firstBirthday = birth && String(Number(birth.slice(0, 4)) + 1) + birth.slice(4);
      const firstMonth = (p) =>
        start && p.r.date >= start && Date.parse(p.r.date) - Date.parse(start) < 30 * 86400000;
      if (cat) {
        add('arrival', cat.ownership === 'owned' ? '到家第一个月' : '初遇的日子', list.filter(firstMonth));
        add(
          'young',
          '一岁以前',
          list.filter((p) => birth && p.r.date >= birth && p.r.date < firstBirthday)
        );
      }
      add(
        'pair',
        '它们的合照',
        list.filter((p) => p.cats.length > 1)
      );
      const months = new Set();
      add(
        'monthly',
        '每月一张',
        list.filter((p) => {
          const m = p.r.date?.slice(0, 7);
          if (!m || months.has(m)) return false;
          months.add(m);
          return true;
        })
      );
      add(
        'moments',
        '成长时刻',
        list.filter((p) => p.r.milestone && p.r.milestone !== '日常')
      );
      for (const set of library().sets) {
        const items = list.filter((p) => set.keys.includes(p.key));
        if (items.length || ui.albumCatId === 'all' || set.catId === ui.albumCatId)
          add(set.id, set.name, items, true);
      }
      return result;
    }
    const group = (id) => collections(wall(), activeCat()).find((s) => s.id === id);
    const listing = () => (page().screen === 'set' ? group(page().id)?.items || [] : wall());
    function mosaic(items) {
      const pics = [...new Set(items.map((item) => item.src))].slice(0, 3);
      return `<div class="al-mosaic m${pics.length}">${pics.length ? pics.map((src) => image(src)).join('') : ico('album', 35)}</div>`;
    }
    function sets(list, cat) {
      return `<div class="al-sets">${collections(list, cat)
        .map((s) =>
          btn(
            'set',
            `${mosaic(s.items)}
        <b>${h(s.title)}</b><small>${s.items.length} 张</small>`,
            'al-set',
            s.id
          )
        )
        .join('')}
        ${btn('new-set', `<div>${ico('plus', 28)}</div><b>新建合集</b>`, 'al-set')}</div>`;
    }
    function grid(list, key = 'photo', selectable = selected) {
      return `<div class="al-grid">${list
        .map((p) => {
          const chosen = selectable?.has(p.key);
          const disabled = selectable && !mine(p.r) && !destination;
          return btn(
            key,
            image(p.src) +
              (selectable ? `<i>${chosen ? ico('check', 14) : ''}</i>` : '') +
              (p.r.mediaType === 'video' ? ico('play', 14) : ''),
            'al-tile',
            p.key,
            `${disabled ? 'disabled' : ''} aria-label="${h(names(p.cats))} ${labelDate(p.r.date)} 第${p.i + 1}张" ${selectable ? `aria-pressed="${!!chosen}"` : ''}`
          );
        })
        .join('')}</div>`;
    }
    function calendar(list, cat, allowSelect = true) {
      if (!list.length) return empty('还没有照片', btn('add', '导入照片', 'al-pill'));
      const groups = new Map();
      for (const p of list) {
        const ym = p.r.date?.slice(0, 7) || '';
        if (!groups.has(ym)) groups.set(ym, []);
        groups.get(ym).push(p);
      }
      return [...groups]
        .map(([ym, items], i) => {
          const age = ym && cat?.birthDate ? calcCatAgeLabel(cat.birthDate, items[0].r.date) : '';
          const editable = items.filter((p) => mine(p.r) || destination);
          return `<div class="al-month"><b>${ym ? ym.replace('-', '年') + '月' : '日期未记'}</b><span>${h(age)}</span>
          ${selected && !editable.length ? '' : selected ? btn('month', editable.every((p) => selected.has(p.key)) ? '取消全选' : '全选', '', ym) : !i && allowSelect ? btn('select', '选择') : ''}</div>${grid(items)}`;
        })
        .join('');
    }
    function timeline(entries) {
      const groups = new Map(),
        result = [];
      for (const r of entries) {
        if (r.origin !== 'album' || publicRecord(r) || r.title || r.body || r.milestone || !r.date) {
          result.push(r);
          continue;
        }
        const k = JSON.stringify([r.date, r.catIds, r.authorId, r.sourceName]);
        if (!groups.has(k)) {
          const item = { ...r, images: [], batch: [] };
          groups.set(k, item);
          result.push(item);
        }
        const group = groups.get(k);
        group.images.push(...r.images);
        group.batch.push(r.id);
      }
      return result;
    }
    function home({ cat, entries, memories, story, board }) {
      const list = filter(photos(entries), ui.albumCatId);
      const all = [{ id: 'all', name: '全部' }, ...catOptions()];
      if (ownPhotos().some(a=>!a.cats.length))
        all.push({ id: 'unlinked', name: '未关联' });
      const count = list.length;
      const days = cat && calcDaysTogether(cat.homeDate);
      const active = selected && !board;
      return (
        head(
          active ? `已选 ${selected.size} 张` : '相册',
          active ? btn('cancel', '取消', 'al-text') : cloudButton() + icon('add', 'plus', '添加照片'),
          false
        ) +
        (!active
          ? `<div class="cat-av-strip al-cats">${all
              .map((c) =>
                btn(
                  'cat',
                  `<span class="cat-av-circle ${c.cover ? '' : 'all-c'}">${c.cover ? image(c.cover) : ico(c.id === 'all' ? 'tiles' : 'tag', 19)}</span><span>${h(c.name)}</span>`,
                  'cat-av-btn ' + (c.id === ui.albumCatId ? 'active' : ''),
                  c.id
                )
              )
              .join('')}</div>
          ${
            cat
              ? `<div class="al-summary">${btn('card', `<b>${h(cat.name)}</b> ${ico('right', 14)}`, '', cat.id)}
          <small>${count} 张${days && cat.ownership === 'owned' ? ' · 相伴 ' + days + ' 天' : ''}</small>
          ${cat.ownership === 'owned' ? `<button data-action="open-passport" data-cat-id="${cat.id}">档案 ${ico('right', 14)}</button>` : btn('stories', '大家的故事 ' + ico('right', 14), '', cat.id)}</div>`
              : ''
          }
          ${tabs(
            [
              ['photos', '照片'],
              ['story', '故事线'],
              ['sets', '合集']
            ],
            ui.albumView,
            'view'
          )}`
          : '') +
        `<div class="phone-body al-body" data-scroll-key="album-${ui.albumView}-${h(ui.albumCatId)}">
          ${
            !active && ui.albumView !== 'sets' && memories.length && list.length
              ? `<div class="memory-strip al-film">${memories
                  .map(
                    (m) => `
            <button class="memory-card" data-action="open-memory" data-mem-id="${m.id}">${image(m.cover)}<div class="memory-grad"></div>
            <div class="memory-content"><div class="memory-top-row"><span>${h(m.badge)}</span><span>${ico('play', 13)} 时光机</span></div>
            <div>${h(m.title)}</div></div></button>`
                  )
                  .join('')}</div>`
              : ''
          }
          ${!active && !board && ui.albumCatId==='unlinked' ? api.encounter().pending():''}
          ${ui.albumView === 'sets' ? sets(list, cat) : ui.albumView === 'story' ? story : calendar(list, cat)}
        </div>` +
        (active
          ? destination
            ? foot(
                btn(
                  'join',
                  '加入「' + h(library().sets.find((s) => s.id === destination).name) + '」',
                  'btn-black',
                  destination,
                  selected.size ? '' : 'disabled'
                )
              )
            : foot(
                ['关联猫咪', '加入合集', '下载', '删除']
                  .map((s, i) =>
                    btn(
                      ['link', 'into', 'download', 'delete'][i],
                      ico(['tag', 'album', 'download', 'bin'][i], 19) + s,
                      'al-tool',
                      '',
                      !selected.size ? 'disabled' : ''
                    )
                  )
                  .join('')
              )
          : api.renderMinTabbar('album'))
      );
    }

    // 收集链接只能投递。猫卡上的公开记录由所有人查看，作者的私密记录按上传者 ID 过滤。
    const publicFor = (cat) => state().records.filter((r) => publicRecord(r) && r.catIds.includes(cat.id));
    const canRename = (cat) =>
      !!cat && !visiting() && creator(cat) === (page().screen === 'stories' ? page().user : me.id);
    function card(cat) {
      if (cat.publicEncounter===false) return visiting() ? '' : `<div class="al-credit">${ico('lock',15)}仅自己可见 ${canRename(cat)?btn('rename',ico('pen',14)+'命名','',cat.id):''}</div>`;
      const list = filter(photos(publicFor(cat)), cat.id);
      return `<div class="al-credit">首建 · ${h(cat.firstRecorder)}${canRename(cat) ? `<span>${btn('receive', ico('send', 14) + '收集照片', '', cat.id)}${btn('rename', ico('pen', 14) + '命名', '', cat.id)}</span>` : ''}</div>
        ${btn('stories', `<strong>大家的故事</strong><span>${list.length} 张 ${ico('right', 16)}</span>`, 'al-card-link', cat.id)}
        ${
          list.length
            ? btn(
                'stories',
                list
                  .slice(0, 4)
                  .map((p) => image(p.src))
                  .join(''),
                'al-preview',
                cat.id
              )
            : ''
        }`;
    }
    function storyList(p) {
      const records =
        p.own && !visiting()
          ? state().records.filter((r) => r.authorId === p.user && !medical(r) && r.catIds.includes(p.id))
          : publicFor(getCat(p.id));
      return filter(photos(records), p.id);
    }
    // 可见范围按整条记录切换。猫卡只展示部分照片时，不能在这里把其他照片一起公开。
    function canChangeScope(p, r) {
      if (!r || visiting() || p.screen !== 'stories' || p.user !== r.authorId ||
          r.origin !== 'card' || medical(r) || !r.catIds.includes(p.id) ||
          getCat(p.id)?.publicEncounter===false) return false;
      return publicRecord(r) || photos([r]).every(photo=>photo.cats.includes(p.id));
    }
    function stories(p) {
      const cat = getCat(p.id),
        list = storyList(p);
      const byRecord = new Map();
      for (const item of list) {
        if (!byRecord.has(item.r)) byRecord.set(item.r, []);
        byRecord.get(item.r).push(item);
      }
      const first = h(cat.firstRecorder);
      return (
        head(
          cat.publicEncounter===false?'我的相遇':'大家的故事',
          visiting() || cat.publicEncounter===false ? '' : btn('actor', h(actor(p.user).nickname) + ico('down', 13), 'al-text')
        ) +
        `<div class="phone-body al-body" data-scroll-key="stories-${cat.id}-${p.user}-${p.own}">
          <div class="al-intro">${image(cat.cover)}<div><strong>${h(cat.name)}</strong><small>${number(cat)} · ${first} 首建</small></div>
          ${canRename(cat) ? icon('rename', 'pen', '命名', cat.id) : ''}</div>
          ${!p.own ? api.encounter().story(p,list) : ''}
          ${
            visiting() || cat.publicEncounter===false
              ? ''
              : tabs(
                  [
                    ['everyone', '公开故事'],
                    ['own', '我上传的']
                  ],
                  p.own ? 'own' : 'everyone',
                  'scope'
                )
          }
          ${p.own ? api.encounter().story(p,list) : ''}
          ${
            byRecord.size
              ? [...byRecord]
                  .map(
                    ([r, items]) => `<article class="al-story">
            <div><i>${h(r.authorAvatar || r.authorName.slice(0, 1))}</i><strong>${h(r.authorName)}</strong>
            <small>${labelDate(r.date)}</small>${!publicRecord(r) ? ico('lock', 15) : ''}</div>
            ${r.title || r.body ? `<p>${h(r.title || r.body)}</p>` : ''}
            ${grid(items, 'shared', null)}
            ${p.own && !visiting() && CatEncounter.shared(cat) && r.authorId===p.user ? api.encounter().btn('detach','取消关联',r.id,'al-text en-remove'):''}
            ${canChangeScope(p,r) ? btn('visibility', publicRecord(r) ? '转为私密' : '转为公开', 'al-text', r.id) : ''}
          </article>`
                  )
                  .join('')
              : empty(p.own ? '还没有上传' : '还没有公开故事')
          }
        </div>` +
        foot(cat.publicEncounter===false?btn('back','完成','btn-black al-center'):CatEncounter.shared(cat) ? api.encounter().invite(cat,p.user) : btn('contribute', ico('plus') + '上传照片', 'btn-black al-center', cat.id))
      );
    }
    function viewer(p) {
      const current = p.list[p.index],
        { r, src } = current;
      const ids = r.photoCats?.[current.key] || r.catIds;
      const own = !p.shared && mine(r);
      const meta = PhotoStore.meta(src);
      return `<div class="al-viewer">
        <div>${icon('back', 'close', '关闭')}<strong>${p.index + 1} / ${p.list.length}</strong>
          ${own ? icon('single', 'download', '下载照片') : '<span></span>'}</div>
        <div class="al-stage">${image(src, '照片')}
          ${p.index ? icon('prev', 'back', '上一张') : ''}
          ${p.index + 1 < p.list.length ? icon('next', 'right', '下一张') : ''}
        </div>
        <section><b>${h(names(ids) || '未关联')}</b>
          <small>${labelDate(r.date)} · ${h(r.sourceName || r.authorName)}${own && meta ? ' · ' + meta.quality + ' ' + sizeText(meta.size) : ''} ${publicRecord(r) ? '' : ico('lock', 14)}</small>
          ${r.title || r.body ? `<p>${h(r.title || r.body)}</p>` : ''}
        </section>
        ${
          own
            ? `<div class="al-actions">
          <button data-action="open-edit-story" data-record-id="${r.id}">${ico('pen')}写故事</button>
          <button data-action="${publicRecord(r) ? 'toggle-record-vis' : 'publish-story'}" data-record-id="${r.id}">${ico(publicRecord(r) ? 'lock' : 'send')}${publicRecord(r) ? '转为私密' : '发猫记'}</button>
          ${btn('mint', ico('card') + '生成猫卡')}${btn('remove', ico('bin') + '删除')}</div>`
            : ''
        }
      </div>`;
    }
    const chips = (ids, allowAll = false) =>
      `<div class="al-chips">${(allowAll ? state().cats : catOptions()).map((c) => btn('toggle-cat', image(c.cover) + h(c.name) + (ids.includes(c.id) ? ico('check', 14) : ''), '', c.id, `aria-pressed="${ids.includes(c.id)}"`)).join('')}</div>`;
    const opt = (name, choices, value) =>
      `<div class="al-options">${choices.map((v) => btn(name, v, '', v, `aria-pressed="${v === value}"`)).join('')}</div>`;
    function importing(p) {
      const cat = getCat(p.ids[0]),
        collect = p.request,
        card = p.origin === 'card';
      const included = p.items.filter((f) => f.selected);
      const allSame = included.every((item) => item.date === included[0]?.date);
      const missing = included.filter((item) => !item.date).length;
      const label = collect ? '提交照片' : p.scope === '公开' ? '公开上传' : card ? '私密上传' : '存入相册';
      return (
        head(collect ? '提交照片' : card ? '上传照片' : '导入照片') +
        `<div class="phone-body al-import" data-scroll-key="import">
          <div class="al-legend"><strong>已选 ${included.length} 张</strong>
          ${!p.chat ? btn('more', '继续添加 ' + ico('plus', 16), 'al-text') : ''}</div>
          <div class="al-grid">${p.items.map((f, i) => btn('include', image(f.url) + `<i>${f.selected ? ico('check', 14) : ''}</i>`, 'al-tile', i, `aria-label="第${i + 1}张" aria-pressed="${f.selected}"`)).join('')}</div>
          ${p.skipped || p.failed ? `<div class="al-feedback">${p.skipped ? '已跳过重复照片 ' + p.skipped + ' 张 ' : ''}${p.failed ? '读取失败 ' + p.failed + ' 张' : ''}</div>` : ''}
          ${
            collect || card
              ? `<div class="al-intro">${image(cat.cover)}<div><b>${h(cat.name)}</b><small>${number(cat)} · ${h(cat.firstRecorder)} 首建</small></div></div>`
              : `<div class="al-legend"><b>关联猫咪</b>${!p.ids.length ? '<small>未关联</small>' : ''}</div>${chips(p.ids, true)}`
          }
          <label class="al-field"><b>拍摄日期</b><span>${!allSame ? (missing ? missing + ' 张未记' : '多日') : ''}</span><input aria-label="拍摄日期" type="date" id="al-date" max="${formatToday()}" value="${allSame ? included[0]?.date || '' : ''}"></label>
          ${
            !collect
              ? `<div class="al-field"><b>画质</b>${opt('quality', ['原图', '高清'], p.quality)}</div>
            <div class="al-field"><b>可见范围</b>${opt('scope-choice', ['仅自己', '公开'], p.scope)}</div>`
              : '<div class="al-field"><b>接收人</b><span>相册发起人</span></div>'
          }
          ${card ? `<textarea id="al-caption" placeholder="写下这次相遇" maxlength="120">${h(p.caption)}</textarea>` : ''}
        </div>` +
        foot(
          btn(
            'save',
            busy ? '正在保存…' : label + ' · ' + included.length + ' 张',
            'btn-black',
            '',
            busy || !included.length ? 'disabled' : ''
          )
        )
      );
    }
    function cloud() {
      const list = ownPhotos(),
        lib = library(),
        keys = new Set(list.map((p) => p.key));
      const done = lib.saved.filter((k) => keys.has(k)).length;
      const bytes = list.reduce((n, p) => n + (PhotoStore.meta(p.src)?.size || 0), 0);
      const originals = list.filter((p) => PhotoStore.meta(p.src)?.quality === '原图').length;
      return (
        head('云存档') +
        `<div class="phone-body al-pane">
        <div class="al-storage">${ico('cloud', 38)}<strong>${list.length} 张照片</strong><span>仅存本机</span></div>
        <div class="al-field"><b>本机导入</b><span>${sizeText(bytes)}</span></div>
        <div class="al-field"><b>原图</b><span>${originals} 张</span></div>
        <div class="al-field"><b>云端</b><span>未连接</span></div>
        <section class="al-demo"><b>云存档演示</b><span>${queue ? `正在模拟上传 ${queue.index} / ${queue.keys.length}` : `${done} / ${list.length} 张`}</span>
          <progress max="${list.length || 1}" value="${done}"></progress>
          ${btn(queue ? 'pause' : 'backup', queue ? '暂停' : done === list.length ? '演示完成' : done ? '继续演示' : '开始演示', 'al-pill', '', done === list.length ? 'disabled' : '')}</section>
        ${row('trash', 'bin', '最近删除', lib.trash.length + ' 张')}
        ${row('export', 'download', '导出我的相册', list.length + ' 张')}
        ${row('receive', 'send', '收集照片', pendingText())}</div>`
      );
    }
    const active = (req) => !!req && !req.closed && req.until > Date.now();
    const pendingText = () => {
      const n = library().requests.reduce((n, r) => n + r.items.length, 0);
      return n ? n + ' 张待收录' : '';
    };
    function requests(p) {
      const cat = getCat(p.id);
      return (
        head('收集照片') +
        `<div class="phone-body al-pane" data-scroll-key="requests">
        <div class="al-legend"><b>选择猫卡</b></div>${chips([p.id])}
        <div class="al-field"><b>有效期</b>${opt('period', ['1 天', '7 天', '30 天'], p.period)}</div>
        ${btn('request', '创建收集入口', 'btn-black al-wide', '', cat ? '' : 'disabled')}
        ${library()
          .requests.map(
            (req) => `<section class="al-request"><div class="al-intro">
          ${image(getCat(req.catId).cover)}<div><b>${h(getCat(req.catId).name)}</b><small>${active(req) ? new Date(req.until).toLocaleDateString('zh-CN') + ' 截止' : '已关闭'}</small></div>
          ${active(req) ? btn('close-link', '关闭收集', 'al-text', req.id) : ''}</div>
          ${active(req) ? `<div class="al-split">${btn('guest', '体验好友上传', 'btn-soft', req.id)}${btn('copy', '复制本机链接', 'btn-soft', req.id)}</div>` : ''}
          ${
            req.items.length
              ? `<div class="al-legend">待收录 · ${req.items.length} 张</div>
            <div class="al-grid">${req.items.map((i) => image(i.src)).join('')}</div>
            <div class="al-split">${btn('reject', '忽略', 'btn-soft', req.id)}${btn('accept', '私密收录', 'btn-black', req.id)}</div>`
              : ''
          }</section>`
          )
          .join('')}
      </div>`
      );
    }
    function guest(p) {
      const req = library().requests.find((r) => r.id === p.id);
      const cat = req && getCat(req.catId);
      return (
        head('收集照片', '', !p.standalone) +
        `<div class="phone-body al-guest">
        ${
          active(req) && cat
            ? `${image(cat.cover)}<h2>${h(cat.name)}</h2><small>${number(cat)}</small>
          <strong>${p.sent ? '已提交 ' + p.sent + ' 张' : '邀请你分享照片'}</strong>
          ${btn('pick', p.sent ? '继续上传' : '选择照片', 'al-pill')}`
            : empty('收集入口不可用')
        }</div>`
      );
    }

    function screen(p) {
      switch (p.screen) {
        case 'viewer':
          return viewer(p);
        case 'stories':
          return stories(p);
        case 'import':
          return importing(p);
        case 'cloud':
          return cloud();
        case 'requests':
          return requests(p);
        case 'guest':
          return guest(p);
        case 'trash':
          return (
            head('最近删除') +
            `<div class="phone-body al-pane">${
              library().trash.length
                ? library()
                    .trash.map(
                      (t) =>
                        `<div class="al-intro">${image(t.src)}<div>${h(names(t.cats) || '未关联')}<small>${labelDate(t.date)}</small></div>${btn('recover', '私密恢复', 'al-pill', t.id)}</div>`
                    )
                    .join('')
                : empty('最近没有删除照片')
            }</div>`
          );
        case 'set': {
          const s = group(p.id);
          return (
            head(s?.title || '合集') +
            `<div class="phone-body al-body">${s?.items.length ? calendar(s.items, activeCat(), false) : empty('还没有照片')}</div>` +
            (s?.custom ? foot(btn('set-add', '添加照片', 'btn-black', s.id)) : '')
          );
        }
      }
    }
    function sheet(m) {
      const p = page(),
        cat = getCat(m.id);
      const cancel = btn('dismiss', '取消', 'btn-soft al-wide');
      const confirm = (text, action, label) =>
        wrap(
          `<h3>${text}</h3><div class="al-split">${btn('dismiss', '取消', 'btn-soft')}${btn(action, label, 'btn-black', m.id || '')}</div>`
        );
      switch (m.kind) {
        case 'add':
          return wrap(
            row('pick', 'album', '从手机相册导入') +
              row('chat', 'chat', '从微信聊天导入', '演示') +
              row('receive', 'send', '收集照片', pendingText()) +
              row('new-set', 'plus', '新建合集') +
              row('family', 'profile', '邀请家人') +
              cancel
          );
        case 'actor':
          return wrap(
            `<h3>切换演示身份</h3>` +
              [me.id, 'u_xiaoman', 'u_azhe']
                .map((id) => row('user', 'profile', h(actor(id).nickname), p.user === id ? '当前' : '', id))
                .join('') +
              cancel
          );
        case 'rename':
        case 'new-set':
          return wrap(`<h3>${cat ? '猫咪名字' : '新建合集'}</h3><input id="al-name" maxlength="16" aria-label="名称" placeholder="${cat ? '猫咪名字' : '合集名称'}" value="${h(cat?.name)}">
          ${btn(cat ? 'commit-name' : 'commit-set', '保存', 'btn-black al-wide', m.id || '')}`);
        case 'link':
          return wrap(
            `<h3>关联猫咪</h3>${chips(m.ids, true)}${btn('apply-link', '确认关联', 'btn-black al-wide')}`
          );
        case 'into':
          return wrap(
            `<h3>加入合集</h3>` +
              row('new-set', 'plus', '新建合集') +
              library()
                .sets.map((s) => row('join', 'album', h(s.name), '', s.id))
                .join('') +
              cancel
          );
        case 'visibility':
          return confirm(
            m.visible ? '只留在我上传的？' : '向所有人公开这条故事？',
            'change-scope',
            m.visible ? '转为私密' : '公开'
          );
        case 'delete':
          return confirm(
            `移至最近删除 · ${m.items.length} 张${m.items.some((a) => publicRecord(a.r)) ? '，同步从公开记录移除' : ''}`,
            'confirm-delete',
            '移至最近删除'
          );
        case 'publish':
          return confirm(`公开上传 ${m.count} 张照片？`, 'confirm-upload', '确认公开');
        case 'chat':
          return wrap(
            `<h3>微信聊天 · 演示</h3>` +
              row('chat-files', 'chat', '小周', '3 张', '0') +
              row('chat-files', 'chat', '小满', '2 张', '1') +
              cancel
          );
        case 'error':
          return wrap(`<h3>保存失败，请检查本机空间</h3>` + btn('save', '重试', 'btn-black al-wide') + cancel);
      }
    }
    const importPage = () => page().screen === 'import';
    function release(p) {
      if (p?.screen === 'import') p.items.forEach((f) => URL.revokeObjectURL(f.url));
    }
    function clear() {
      pause();
      ui.viewStack.forEach((v) => release(v.params));
      selected = null;
      destination = '';
      picking = null;
      focus = '';
    }
    function back() {
      if (busy) return;
      if (page().screen === 'viewer' && !page().shared) focus = page().list[page().index].key;
      release(page());
      popView();
    }
    function choose() {
      picking = { current: page(), top: ui.viewStack.at(-1), cat: ui.albumCatId };
      input.click();
    }
    input.onchange = async () => {
      const files = [...input.files],
        ctx = picking;
      input.value = '';
      if (!ctx || !files.length || busy) return;
      await prepareBatch(files, ctx);
    };
    async function prepareBatch(files, ctx, chat = false) {
      const p = ctx.current,
        parent = ctx.top,
        more = p.screen === 'import';
      const guestMode = p.screen === 'guest',
        cardMode = p.screen === 'stories';
      const user = cardMode || more ? p.user : me.id;
      const seen = new Set((more ? p.items : []).map((f) => f.hash));
      if (guestMode && !active(library().requests.find((r) => r.id === p.id))) return toast('收集已关闭');
      if (!guestMode && !p.request) {
        for (const photo of photos(state().records.filter((r) => r.authorId === user))) {
          const hash = PhotoStore.meta(photo.src)?.hash;
          const target = cardMode ? p.id : more && p.origin === 'card' ? p.ids[0] : null;
          if (hash && (!target || photo.cats.includes(target))) seen.add(hash);
        }
      }
      const items = [];
      let skipped = 0,
        failed = 0;
      busy = true;
      for (const [i, file] of files.entries()) {
        if (files.length > 3) toast(`正在读取 ${i + 1} / ${files.length}`);
        try {
          const item = await PhotoStore.prepare(file);
          if (item.hash && seen.has(item.hash)) {
            URL.revokeObjectURL(item.url);
            skipped++;
            continue;
          }
          seen.add(item.hash);
          items.push({ ...item, selected: true });
        } catch {
          failed++;
        }
      }
      busy = false;
      if (parent !== ui.viewStack.at(-1) || (!parent && ui.activeTab !== 'album')) {
        items.forEach((f) => URL.revokeObjectURL(f.url));
        return;
      }
      if (!items.length) {
        if (!more) {
          ui.modal = null;
          render();
        }
        return toast(failed ? '照片读取失败，请重新选择' : '照片已存入相册');
      }
      if (more) {
        p.items.push(...items);
        p.skipped += skipped;
        p.failed += failed;
        render();
        return;
      }
      const req = guestMode ? library().requests.find((r) => r.id === p.id) : null;
      if (guestMode && !active(req)) {
        items.forEach((f) => URL.revokeObjectURL(f.url));
        return toast('收集已关闭');
      }
      const cat = cardMode ? p.id : req?.catId || ctx.cat;
      go('import', {
        items,
        skipped,
        failed,
        origin: cardMode ? 'card' : 'album',
        user,
        chat,
        ids: getCat(cat) ? [cat] : [],
        request: req?.id,
        caption: '',
        quality: guestMode ? '高清' : '原图',
        scope: '仅自己'
      });
    }

    function record(src, date, ids, user = me.id) {
      const author = actor(user);
      return {
        id: 'rec_' + uid(),
        image: src,
        images: [src],
        date,
        catIds: [...ids],
        title: '',
        body: '',
        authorId: user,
        authorName: author.nickname,
        authorAvatar: author.avatarText,
        authorColor: author.color || '#121212',
        tags: [],
        mediaType: 'photo',
        milestone: '',
        visibility: 'private',
        origin: 'album',
        likes: 0,
        collects: 0,
        comments: [],
        liked: false,
        collected: false
      };
    }
    async function submit(p) {
      if (busy || !importPage()) return;
      const items = p.items.filter((f) => f.selected);
      if (!items.length) return;
      if (items.some((i) => i.date > formatToday())) return toast('拍摄日期不能晚于今天');
      const before = ui.viewStack.at(-2)?.params;
      const req = p.request && library().requests.find((r) => r.id === p.request);
      if (p.request && (!active(req) || before?.id !== req.id)) return toast('收集已关闭');
      if (p.origin === 'card' && (before?.user !== p.user || before.id !== p.ids[0])) return;
      ui.modal = null;
      busy = true;
      render();
      let urls = [];
      try {
        urls = await PhotoStore.put(items, p.quality);
        if (p !== page()) {
          await PhotoStore.remove(urls);
          return;
        }
        if (req) {
          const incoming = items.map((item, i) => ({ src: urls[i], date: item.date }));
          if (
            !active(req) ||
            !update({
              requests: library().requests.map((r) => (r !== req ? r : { ...r, items: [...incoming, ...r.items] }))
            })
          )
            throw Error();
          before.sent = items.length;
        } else {
          const records = [];
          for (const [i, item] of items.entries()) {
            const prev = records.at(-1);
            if (
              (p.origin === 'card' || p.scope === '公开') &&
              prev &&
              prev.date === item.date &&
              prev.images.length < 4
            ) {
              prev.images.push(urls[i]);
              prev.mediaType = 'collage';
            } else
              records.push({
                ...record(urls[i], item.date, p.ids, p.user),
                origin: p.origin,
                visibility: p.scope === '公开' ? 'public' : 'private',
                body: p.caption.trim()
              });
          }
          if (!save({ records: [...records, ...state().records] })) throw Error();
          if (p.origin === 'card') before.own = p.scope !== '公开' && !visiting();
          else {
            ui.albumCatId = p.ids.length === 1 ? p.ids[0] : p.ids.length ? 'all' : 'unlinked';
            ui.albumView = 'photos';
            focus = keyOf(records[0], 0);
          }
        }
        release(p);
        ui.viewStack.pop();
        busy = false;
        render();
        toast(req ? '已提交' : p.scope === '公开' ? '已公开上传' : `已存入本机 · ${items.length} 张`);
      } catch {
        busy = false;
        await PhotoStore.remove(urls).catch(() => {});
        if (page() === p) modal('error');
      }
    }
    function removeItems(items) {
      const keys = new Set(items.map((p) => p.key)),
        records = [],
        removed = [],
        trash = [];
      for (const r of state().records) {
        if (!mine(r) || medical(r)) {
          records.push(r);
          continue;
        }
        const all = photos([r]),
          kept = all.filter((p) => !keys.has(p.key));
        if (kept.length === all.length) {
          records.push(r);
          continue;
        }
        removed.push(r.id);
        all
          .filter((p) => keys.has(p.key))
          .forEach((p) =>
            trash.push({ id: uid(), src: p.src, date: r.date, cats: p.cats, title: r.title, body: r.body })
          );
        if (kept.length)
          records.push({
            ...r,
            images: kept.map((p) => p.src),
            image: kept[0].src,
            photoKeys: kept.map((p) => p.key),
            catIds: [...new Set(kept.flatMap((p) => p.cats))]
          });
      }
      const lib = library();
      return save({
        records,
        drafts: (state().drafts || []).filter((d) => !removed.includes(d.recordId)),
        library: {
          ...lib,
          trash: [...trash, ...lib.trash],
          saved: lib.saved.filter((k) => !keys.has(k)),
          sets: lib.sets.map((s) => ({ ...s, keys: s.keys.filter((k) => !keys.has(k)) }))
        }
      });
    }
    async function download(items, single = false) {
      if (!items.length || items.some((p) => !mine(p.r) || medical(p.r))) return toast('请选择自己的照片');
      try {
        const files = [],
          index = [];
        for (const [i, p] of items.entries()) {
          const blob = await PhotoStore.read(p.src);
          const ext = blob.type.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg';
          const name = (p.r.date || 'undated') + '-' + (i + 1) + '.' + ext;
          if (single) return PhotoStore.download(blob, name);
          files.push({ name, blob });
          index.push({
            file: name,
            date: p.r.date,
            cats: p.cats.map((id) => getCat(id)?.name),
            title: p.r.title,
            body: p.r.body
          });
        }
        files.push({ name: 'photos.json', blob: new Blob([JSON.stringify(index, null, 2)]) });
        PhotoStore.download(await PhotoStore.zip(files), 'MOWO-' + formatToday() + '.zip');
      } catch {
        toast('导出失败，请检查照片并分批重试');
      }
    }
    function backup() {
      const keys = ownPhotos()
        .map((p) => p.key)
        .filter((k) => !library().saved.includes(k));
      queue = { index: 0, keys };
      function tick() {
        if (!queue) return;
        const batch = queue.keys.slice(queue.index, queue.index + 3);
        queue.index += batch.length;
        if (!update({ saved: [...library().saved, ...batch] }) || queue.index >= keys.length) queue = null;
        if (page().screen === 'cloud') render();
        if (queue) queue.timer = setTimeout(tick, 360);
      }
      tick();
    }
    function pause() {
      clearTimeout(queue?.timer);
      queue = null;
    }
    const chosen = () => wall().filter((p) => selected?.has(p.key));
    const toggle = (set, v) => (set.has(v) ? set.delete(v) : set.add(v));
    function finish(message = '') {
      ui.modal = null;
      selected = null;
      destination = '';
      render();
      if (message) toast(message);
    }
    function openStories(id,user=me.id,own=false) {
      const c=getCat(id);
      if(!c || (c.publicEncounter===false && (visiting() || creator(c)!==user))) return;
      go('stories', { id, user, own:(own || c.publicEncounter===false)&&!visiting(), guest: user!==me.id });
    }
    function showPhoto(list, key, shared = false) {
      const index = list.findIndex((p) => p.key === key);
      if (index >= 0) go('viewer', { list, index, shared });
    }
    function move(step) {
      const p = page();
      if (p.list[p.index + step]) {
        p.index += step;
        render();
      }
    }

    async function action(name, v) {
      const p = page(),
        m = ui.modal?.payload,
        cat = getCat(v);
      if (busy) return;
      switch (name) {
        case 'back':
          if (p.screen === 'cloud') pause();
          return back();
        case 'dismiss':
          ui.modal = null;
          break;
        case 'cat':
          ui.albumCatId = v;
          break;
        case 'view':
          ui.albumView = v;
          break;
        case 'card':
          return pushView('cat-detail', { catId: v });
        case 'add':
        case 'actor':
        case 'chat':
        case 'into':
          return modal(name);
        case 'cloud':
        case 'trash':
          return go(name);
        case 'export':
          return download(ownPhotos());
        case 'backup':
          return backup();
        case 'pause':
          pause();
          break;
        case 'pick':
        case 'more':
          return choose();
        case 'chat-files': {
          const group = v === '0' ? ['orange', 'ragdoll', 'lihua'] : ['calico', 'tuxedo'];
          const files = await Promise.all(
            group.map(async (key) => (await fetch('./assets/cat-' + key + '.jpg')).blob())
          );
          return prepareBatch(files, { current: p, top: ui.viewStack.at(-1), cat: ui.albumCatId }, true);
        }
        case 'family':
          ui.modal = { type: 'family', payload: {} };
          break;
        case 'include':
          p.items[v].selected = !p.items[v].selected;
          break;
        case 'toggle-cat': {
          if (!cat) return;
          if (p.screen === 'requests') {
            p.id = v;
            break;
          }
          const ctx = m?.kind === 'link' ? m : p;
          if (ctx.request || ctx.origin === 'card') return;
          const set = new Set(ctx.ids);
          toggle(set, v);
          ctx.ids = [...set];
          break;
        }
        case 'quality':
          p.quality = v;
          break;
        case 'scope-choice':
          p.scope = v;
          break;
        case 'batch': {
          const list = wall().filter((a) => v.split(',').includes(a.r.id));
          if (list.length) showPhoto(list, list[0].key);
          return;
        }
        case 'save':
          if (p.scope === '公开') return modal('publish', { count: p.items.filter((i) => i.selected).length });
          return submit(p);
        case 'confirm-upload':
          return submit(p);
        case 'stories':
          return openStories(v);
        case 'user':
          if (visiting() || getCat(p.id)?.publicEncounter===false || ![me.id,'u_xiaoman','u_azhe'].includes(v)) return;
          ui.modal = null;
          p.user = v;
          p.own = false;
          p.guest = v !== me.id;
          if(ui.meet) ui.meet.user=v;
          break;
        case 'scope':
          if (visiting()) return;
          p.own = v === 'own';
          break;
        case 'contribute':
          return choose();
        case 'shared':
          return showPhoto(storyList(p), v, true);
        case 'visibility':
        case 'change-scope': {
          const r = state().records.find((r) => r.id === v);
          if (!canChangeScope(p, r)) return;
          if (name === 'visibility') return modal('visibility', { visible: publicRecord(r), id: v });
          const visibility = publicRecord(r) ? 'private' : 'public';
          if (save({ records: state().records.map((item) => (item === r ? { ...r, visibility } : item)) })) {
            p.own = visibility === 'private';
            finish(p.own ? '已转为私密' : '已公开');
          }
          return;
        }
        case 'rename':
          if (canRename(cat)) modal('rename', { id: v });
          return;
        case 'commit-name': {
          if (!canRename(cat) || m?.id !== cat.id) return;
          const value = document.getElementById('al-name').value.trim();
          if (!value) return toast('请填写名字');
          const key = state().cats.includes(cat) ? 'cats' : 'community';
          if (save({ [key]: state()[key].map((c) => (c === cat ? { ...c, name: value } : c)) }))
            finish('名字已更新');
          return;
        }
        case 'photo':
          if (!selected) return showPhoto(listing(), v);
          toggle(selected, v);
          break;
        case 'single':
          return download([p.list[p.index]], true);
        case 'prev':
          return move(-1);
        case 'next':
          return move(1);
        case 'mint': {
          const photo = p.list[p.index];
          if (!p.shared && mine(photo.r))
            openMint([photo.src, ...photo.r.images.filter((s) => s !== photo.src)], photo.r.id);
          return;
        }
        case 'cancel':
          selected = null;
          if (destination) {
            const id = destination;
            destination = '';
            ui.albumView = 'sets';
            return go('set', { id });
          }
          break;
        case 'select':
          selected = new Set();
          break;
        case 'month': {
          const list = wall().filter((a) => (mine(a.r) || destination) && (a.r.date || '').slice(0, 7) === v);
          const remove = list.every((a) => selected.has(a.key));
          list.forEach((a) => (remove ? selected.delete(a.key) : selected.add(a.key)));
          break;
        }
        case 'link':
        case 'delete':
        case 'download': {
          const items = chosen();
          if (!items.length || items.some((a) => !mine(a.r))) return toast('请选择自己的照片');
          if (name === 'download') return download(items);
          return modal(name, { items, ids: [] });
        }
        case 'apply-link': {
          if (!m.ids.length) return toast('请选择猫咪');
          const records = state().records.map((r) => {
            if (!mine(r) || medical(r)) return r;
            const list = photos([r]);
            if (!list.some((a) => selected.has(a.key))) return r;
            const photoCats = Object.fromEntries(
              list.map((a) => [a.key, selected.has(a.key) ? [...new Set([...a.cats, ...m.ids])] : a.cats])
            );
            return { ...r, photoCats, catIds: [...new Set(Object.values(photoCats).flat())] };
          });
          if (save({ records })) {
            if (ui.albumCatId === 'unlinked') ui.albumCatId = 'all';
            finish('已关联猫咪');
          }
          return;
        }
        case 'remove':
          return modal('delete', { items: [p.list[p.index]] });
        case 'confirm-delete':
          if (removeItems(m.items)) {
            if (p.screen === 'viewer') ui.viewStack.pop();
            finish('已移至最近删除');
          }
          return;
        case 'recover': {
          const item = library().trash.find((t) => t.id === v);
          if (!item) return;
          const rec = { ...record(item.src, item.date, item.cats), title: item.title, body: item.body };
          if (
            save({
              records: [rec, ...state().records],
              library: { ...library(), trash: library().trash.filter((t) => t !== item) }
            })
          )
            finish('已私密恢复');
          return;
        }
        case 'new-set':
          return modal('new-set');
        case 'commit-set': {
          const name = document.getElementById('al-name').value.trim();
          if (!name) return toast('请填写合集名称');
          const set = { id: uid(), name, catId: ui.albumCatId, keys: [...(selected || [])] };
          if (update({ sets: [set, ...library().sets] })) {
            ui.albumView = 'sets';
            finish('已创建合集');
          }
          return;
        }
        case 'set':
          return go('set', { id: v });
        case 'set-add':
          ui.viewStack.pop();
          ui.albumView = 'photos';
          selected = new Set();
          destination = v;
          break;
        case 'join':
          if (
            update({
              sets: library().sets.map((s) =>
                s.id !== v ? s : { ...s, keys: [...new Set([...s.keys, ...selected])] }
              )
            })
          ) {
            ui.albumView = 'sets';
            if (destination) {
              destination = '';
              selected = null;
              return go('set', { id: v });
            }
            finish('已加入合集');
          }
          return;

        case 'receive':
          return go('requests', { id: cat?.id || activeCat()?.id || catOptions()[0]?.id, period: '7 天' });
        case 'period':
          p.period = v;
          break;
        case 'request': {
          if (!getCat(p.id)) return;
          const req = { id: uid(), catId: p.id, until: Date.now() + parseInt(p.period, 10) * 86400000, items: [] };
          if (update({ requests: [req, ...library().requests] })) finish('已创建本机收集入口');
          return;
        }
        case 'guest':
          return go('guest', { id: v });
        case 'copy':
          await navigator.clipboard.writeText(location.href.split('#')[0] + '#collect/' + v);
          return toast('已复制本机演示链接');
        case 'close-link':
        case 'accept':
        case 'reject': {
          const req = library().requests.find((r) => r.id === v);
          if (!req || p.screen !== 'requests') return;
          const records =
            name === 'accept'
              ? req.items.map((i) => ({ ...record(i.src, i.date, [req.catId]), sourceName: '好友提交' }))
              : [];
          const next = name === 'close-link' ? { ...req, closed: true } : { ...req, items: [] };
          const requests = library().requests.map((r) => (r === req ? next : r));
          if (save({ records: [...records, ...state().records], library: { ...library(), requests } })) {
            if (name === 'reject') await PhotoStore.remove(req.items.map((i) => i.src));
            finish(name === 'accept' ? '已私密收录' : name === 'reject' ? '已忽略' : '已关闭收集');
          }
          return;
        }
      }
      render();
    }
    function bind(root) {
      const p = page();
      if (importPage()) {
        const date = root.querySelector('#al-date'),
          caption = root.querySelector('#al-caption');
        if (date)
          date.onchange = () => {
            p.items
              .filter((f) => f.selected)
              .forEach((f) => {
                f.date = date.value;
              });
            render();
          };
        if (caption)
          caption.oninput = () => {
            p.caption = caption.value;
          };
      }
      const stage = root.querySelector('.al-stage');
      if (stage) {
        let x;
        stage.ontouchstart = (e) => {
          x = e.touches[0].clientX;
        };
        stage.ontouchend = (e) => {
          const d = e.changedTouches[0].clientX - x;
          if (Math.abs(d) > 48) move(d < 0 ? 1 : -1);
        };
      }
      if (focus) {
        [...root.querySelectorAll('.al-tile')]
          .find((b) => b.dataset.v === focus)
          ?.scrollIntoView({ block: 'center' });
        focus = '';
      }
    }
    function standalone() {
      const match = location.hash.match(/^#collect\/([a-zA-Z0-9-]+)$/);
      if (!match) return false;
      document.body.classList.add('al-standalone');
      go('guest', { id: match[1], standalone: true });
      return true;
    }
    return {
      home,
      card,
      timeline,
      screen,
      sheet,
      action,
      bind,
      standalone,
      clear,
      removeItems,
      photos, actor, save, choose, openStories,
      reset() {
        pause();
        clear();
        PhotoStore.clear().catch(() => toast('清理本机照片失败'));
      }
    };
  }
  return { create, canName };
})();
