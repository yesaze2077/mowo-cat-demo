// 猫卡详情、收藏和相遇邀请。公开页面从原卡及仍有效的记录重新投影。
const CatConnections = (() => {
  const C = CardStore;
  function create(api) {
    const {
      ui,
      state: s,
      getCat,
      getRecord,
      ico,
      escapeHtml: h,
      render,
      showToast: toast,
      album,
      encounter,
      formatToday,
      visiting,
      changeUser,
      switchTab,
      pushView,
      popView,
      openMint,
      renderCapsule
    } = api;
    const me = () => s().active,
      own = (id) => C.local(s(), id),
      raw = (id) => C.raw(s(), id),
      published = (id) => C.projected(s(), raw(id));
    const date = (d) => (d ? d.replaceAll('-', '.') : '日期未记');
    const number = (c) => 'NO.' + h(c.serialNo.replace('CAT-', ''));
    const mine = (id) => encounter.personal(me(), id);
    const img = (src, alt = '') => `<img src="${h(src || C.blank)}" alt="${h(alt)}">`;
    const btn = (a, t, v = '', cls = '', attrs = '') =>
      `<button type="button" data-action="v19-${a}" data-v="${h(v)}" class="${cls}" ${attrs}>${t}</button>`;
    const primary = (a, t, v = '') => btn(a, t, v, 'en-primary');
    const row = (a, i, t, v = '', meta = '') =>
      btn(a, ico(i, 19) + `<b>${t}</b><small>${meta}</small>` + ico('right', 15), v, 'en-line');
    const modal = (kind, args = {}) => {
      ui.modal = { type: 'v19', payload: { ...args, kind } };
      render();
    };
    const go = (kind, args = {}) => {
      ui.modal = null;
      pushView('v19', { ...args, kind });
    };
    const close = () => {
      ui.modal = null;
      render();
    };
    const page = () => ui.viewStack.at(-1)?.params || {};
    function open(id) {
      if (!getCat(id)) return toast('猫卡不可见');
      ui.modal = null;
      pushView('cat-detail', { catId: id });
    }
    const wrap = (title, body, foot = '') =>
      `<div class="overlay-mask" data-action="close-modal"><section data-stop="1" class="sheet-white en-sheet" role="dialog" aria-label="${h(title)}"><div class="sheet-bar"></div><header><strong>${h(title)}</strong>${btn('close', ico('close', 20), '', 'en-close', 'aria-label="关闭"')}</header><div class="en-scroll">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section></div>`;
    const stamp = (c, caption = '') =>
      `<div class="v19-id">${img(c.cover)}<div><strong>${h(c.name)}</strong><small>${caption || number(c) + ' · ' + h(c.firstRecorder)}</small></div></div>`;
    const tile = (c, a, meta = '') => btn(a, stamp(c, meta) + ico('right', 16), c.id, 'v19-tile');
    const empty = (msg) => `<div class="en-empty">${h(msg)}</div>`;
    const pair = (a, b) => C.pair(s(), a, b);
    const linked = (id) => C.confirmed(s(), id);
    const pending = () => C.pending(s());
    const peerList = (c) =>
      s()
        .community.filter((d) => C.eligible(d) && !pair(c.id, d.id))
        .map((d) => published(d.id));
    const found = (c, term = '') =>
      peerList(c)
        .filter((d) =>
          [d.name, number(d), d.serialNo, ...encounter.traits(d), api.getBreed(d.breedId).name]
            .join(' ')
            .toLowerCase()
            .includes(term.trim().toLowerCase())
        )
        .map((d) => tile(d, 'match'))
        .join('') || empty('没有找到相似猫卡');
    const saveCat = (c, patch, links = s().links) =>
      album.save({ cats: s().cats.map((cat) => (cat.id === c.id ? { ...cat, ...patch } : cat)), links });
    const valid = (a, b) => own(a) && published(b) && a !== b;
    const labels = { gift: '好友赠送', exchange: '交换获得', saved: '收藏' };
    function possible(c) {
      if (!C.eligible(c)) return '';
      const list = encounter.recommendations(c, peerList(c));
      if (!list.length) return '';
      return `<section class="v19-similar"><div class="en-title"><b>他们也遇见过它吗？</b>${btn('search', ico('search', 17), c.id, 'en-text', 'aria-label="找猫卡"')}</div>${list.map((d) => btn('compare', stamp(d, number(d) + ' · ' + h(encounter.traits(d).join(' · ') || d.firstRecorder)) + '<em>对比</em>', d.id, 'v19-tile')).join('')}</section>`;
    }
    function collection(c) {
      const saved = C.has(s(), c.id);
      return saved
        ? `<div class="v19-credit">${h(labels[saved.kind])} · ${h(c.firstRecorder)} · ${date(saved.date)}</div>`
        : '';
    }
    function personalHeader(c) {
      const items = mine(c.id),
        dates = [...new Set(items.map((a) => a.r.date).filter((d) => d && d <= formatToday()))];
      if (!items.length) return '';
      return btn(
        'history',
        `<div><b>我的相遇</b><small>${dates.length ? '初遇 ' + date(dates.at(-1)) : '日期未记'}${dates.length > 1 ? ' · 最近 ' + date(dates[0]) : ''}</small></div><span>${dates.length ? dates.length + ' 天 · ' : ''}${items.length} 张</span>` +
          ico('right', 15),
        c.id,
        'v19-history'
      );
    }
    function body(c, personal) {
      const links = linked(c.id),
        waiting = s().links.filter((l) => l.status === 'waiting' && C.involves(l, c.id));
      const stories = C.stories(s(), c.id);
      const legacy = mine(c.id).length && !personal && !ui.viewStack.some((view) => view.params?.sharedLink);
      return `<div class="v19-body">
      ${personal && c.ownership === 'encountered' ? personalHeader(c) : ''}
      ${personal && !C.visible(c) ? row('publish', 'lock', '仅自己可见', c.id, '公开猫卡') : ''}
      ${personal && waiting.length ? row('inbox', 'send', '相遇邀请', '', waiting.length + ' 条') : ''}
      ${personal ? possible(c) : collection(c)}
      ${links.length && (personal || stories.length) ? row('joint', 'tiles', '共同故事', c.id, stories.length ? stories.length + ' 张' : '添加照片') : ''}
      ${!personal && !own(c.id) && C.eligible(raw(c.id)) ? row('met', 'camera', '我也遇见过它', c.id) : ''}
      ${legacy ? row('history', 'album', '我上传的', c.id) : ''}
      ${album.card(c)}
      </div>`;
    }
    function actions(c, personal) {
      if (personal) {
        const remember = c.ownership === 'encountered';
        return `<div class="sticky-actions v19-foot">${btn('more', ico('menu', 19) + '更多', c.id, 'btn-soft')}${remember ? encounter.invite(c) : `<button class="btn-black" data-action="shoot-for-cat" data-cat-id="${c.id}">${ico('camera', 18)}记一笔</button>`}</div>`;
      }
      if (own(c.id))
        return `<div class="sticky-actions v19-foot">${btn('share', ico('send', 18) + '分享猫卡', c.id, 'btn-black')}</div>`;
      const follow = s().followedCatIds.includes(c.id),
        saved = C.has(s(), c.id);
      return `<div class="sticky-actions v19-foot">${btn('share', ico('send', 18), c.id, 'btn-soft v19-icon', 'aria-label="分享猫卡"')}
        <button class="btn-soft" data-action="toggle-follow-cat" data-cat-id="${c.id}">${follow ? '已追更' : '追更'}</button>
        ${btn(saved ? 'remove-save' : 'save', ico(saved ? 'check' : 'bookmark', 18) + (saved ? '已收录' : '收入图鉴'), c.id, 'btn-black')}</div>`;
    }
    function profile() {
      const count = pending().length;
      return `<div class="v19-profile">${btn('inbox', ico('send', 17) + '相遇邀请' + (count ? ' <i>' + count + '</i>' : ''), '', 'v19-inbox')}${btn('users', ico('profile', 16) + '切换体验身份' + ico('down', 13))}</div>`;
    }
    function compare(a, b) {
      if (!valid(a, b)) return toast('猫卡不可见');
      const link = pair(a, b);
      if (link?.status === 'confirmed') return go('joint', { id: a });
      if (link?.status === 'hidden') return toast('已忽略');
      if (!C.eligible(raw(b)) || own(a).ownership !== 'encountered') return;
      modal('compare', { a, b, index: 0 });
    }
    function compareSheet(m) {
      const a = own(m.a),
        b = published(m.b),
        l = pair(m.a, m.b);
      const refs = [
        ...new Set([
          b.cover,
          ...(encounter.known[b.id]?.refs || []),
          ...Array.from(C.allowed(s(), b).values(), (v) => v.src)
        ])
      ]
        .filter((src) => src !== C.blank)
        .slice(0, 6);
      if (!refs.length) refs.push(C.blank);
      const src = refs[m.index] || refs[0];
      if (m.zoom)
        return `<div class="overlay-mask en-zoom" data-action="v19-zoom"><button aria-label="返回对比">${ico('close', 22)}</button>${img(m.zoom === 'mine' ? a.cover : src)}</div>`;
      const tile = (c, url, v) =>
        btn('zoom', img(url) + `<span>${h(c.name)}${ico('search', 15)}</span>`, v, 'en-tile');
      const pending = l?.to === a.id;
      return wrap(
        l ? '相遇邀请' : '是同一只猫吗？',
        `<div class="en-vs">${tile(a, a.cover, 'mine')}${tile(b, src, 'peer')}</div>
        <div class="en-refs">${refs.map((url, i) => btn('angle', img(url), i, '', `aria-pressed="${i === m.index}" aria-label="公开照片 ${i + 1}"`)).join('')}</div>
        <div class="en-id"><strong>${h(b.name)}</strong>${number(b)}<small>${h(b.firstRecorder)}</small></div>
        <div class="en-traits">${encounter
          .traits(b)
          .map((v) => `<span>${h(v)}</span>`)
          .join('')}</div>`,
        l && !pending
          ? primary('cancel', '撤回邀请')
          : `<div class="en-pair">${btn(pending ? 'decline' : 'hide', '不是它')}${primary(pending ? 'accept' : 'preview', pending ? '确认是它' : '我也认识它')}</div>${btn('close', '暂不确定', '', 'en-later')}`
      );
    }
    function coverChoices(c) {
      return [
        ...new Set([
          ...(c.publicCover && c.publicCover !== C.blank ? [c.publicCover] : []),
          ...(C.seedPhoto(c, c.cover) ? [c.cover] : []),
          ...Array.from(C.allowed(s(), { ...c, publicEncounter: true }).values(), (a) => a.src),
          C.blank
        ])
      ];
    }
    function publishSheet(m, c) {
      const covers = coverChoices(c);
      const src = covers[m.index || 0] || C.blank;
      return wrap(
        m.b ? '公开猫卡并邀请' : '公开猫卡',
        `<div class="v19-public">${img(src)}<div><strong>${h(c.name)}</strong><small>${number(c)} · ${h(c.firstRecorder)}</small></div></div>
      <div class="en-title"><b>公开封面</b></div>
      <div class="en-refs v19-refs">${covers.map((src, i) => btn('cover', img(src), i, '', `aria-pressed="${i === (m.index || 0)}" aria-label="公开封面 ${i + 1}"`)).join('')}</div>
      ${m.b ? stamp(published(m.b)) : ''}`,
        primary('do-publish', m.b ? '公开并发送邀请' : '确认公开')
      );
    }
    function adoptSheet(m, c) {
      const first = mine(c.id)
        .map((a) => a.r.date)
        .filter(Boolean)
        .sort()[0];
      const similar = s().cats.filter(
        (d) =>
          d.ownership === 'owned' &&
          (c.name === d.name || (c.cover === d.cover && c.cover !== C.blank) || encounter.similar(c.cover, d))
      );
      return wrap(
        '接回家',
        stamp(c) +
          `<div class="v19-fields">
        <div>初遇<span>${date(first)}</span></div>
        <label>到家日期<input aria-label="到家日期" id="v19-date" type="date" max="${formatToday()}" value="${h(m.date)}"></label>
        <div>猫卡<span>${C.visible(c) ? '公开' : '仅自己可见'}</span></div>
        ${linked(c.id).length ? btn('leave-story', '保留共同故事' + ico(m.leave ? 'plus' : 'check', 17), '', '', 'aria-pressed="' + !m.leave + '"') : ''}</div>
        ${similar.length ? '<div class="en-title"><b>相似的家养猫</b></div>' + similar.map((d) => tile(d, 'archive', '查看已有档案')).join('') : ''}`,
        primary('home', similar.length ? '确认是另一只，接回家' : '确认接回家')
      );
    }
    function share(kind, id) {
      const c = kind === 'card' ? published(id) : null;
      const r = kind === 'post' ? getRecord(id) : null;
      if (!c && !C.publicRecord(r)) return toast('内容已不可见');
      modal('share', { type: kind, id });
    }
    async function poster(m) {
      const c = published(m.id);
      if (!c) return toast('猫卡已不可见');
      try {
        const art = await api.loadImgForCanvas(c.cover);
        if (!art) throw Error();
        if (ui.modal?.payload !== m || published(m.id)?.cover !== c.cover) return;
        const canvas = document.createElement('canvas'),
          ctx = canvas.getContext('2d'),
          breed = api.getBreed(c.breedId);
        canvas.width = 1080;
        canvas.height = 1360;
        ctx.fillStyle = breed.accentColor || '#f4f2ee';
        ctx.fillRect(0, 0, 1080, 1360);
        ctx.strokeStyle = breed.coatColor || '#8a8a8e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(28, 28, 1024, 1304, 42);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#191919';
        ctx.font = '700 32px monospace';
        ctx.fillText(number(c), 72, 104);
        ctx.textAlign = 'right';
        ctx.fillText('MOWO', 1008, 104);
        api.drawCoverImg(ctx, art, 68, 142, 944, 942, 20);
        ctx.textAlign = 'left';
        ctx.font = '750 66px system-ui';
        ctx.fillText(c.name, 72, 1190, 620);
        ctx.font = '500 34px system-ui';
        ctx.fillStyle = '#555';
        ctx.fillText(c.firstRecorder, 72, 1265, 910);
        ctx.textAlign = 'right';
        ctx.fillText(breed.name.replace('中华田园', ''), 1008, 1188, 264);
        ui.modal = { type: 'poster-image', payload: { dataUrl: canvas.toDataURL('image/png'), card: true } };
        render();
      } catch {
        toast('生成失败，请重试');
      }
    }
    function sheet(m) {
      const c = own(m.id || m.a);
      switch (m.kind) {
        case 'users':
          return wrap(
            '切换体验身份',
            ['u_me', 'u_xiaoman', 'u_azhe']
              .map((id) => row('user', 'profile', h(album.actor(id).nickname), id, id === me() ? '当前' : ''))
              .join('')
          );
        case 'more':
          return wrap(
            c.name,
            row('edit', 'pen', '编辑猫卡', c.id) +
              (C.visible(c)
                ? row('publish', 'album', '公开封面', c.id) +
                  row('share', 'send', '分享猫卡', c.id) +
                  row('private', 'lock', '转为私密', c.id)
                : row('publish', 'card', '公开猫卡', c.id)) +
              (c.ownership === 'encountered'
                ? row('search', 'search', '找猫卡', c.id) + row('adopt', 'catface', '接回家', c.id)
                : '') +
              (linked(c.id).length ? row('joint', 'tiles', '共同故事', c.id) : '')
          );
        case 'edit': {
          const covers = [...new Set([c.cover, ...mine(c.id).map((a) => a.src), C.blank])];
          return wrap(
            '编辑猫卡',
            `<input id="v19-name" aria-label="猫名" class="v19-name" maxlength="16" value="${h(m.name)}"><select aria-label="品种" id="v19-breed" class="v19-name">${[api.getBreed('unknown'), ...window.CAT_DATA.breeds].map((b) => `<option value="${h(b.id)}" ${b.id === m.breed ? 'selected' : ''}>${h(b.name)}</option>`).join('')}</select><div class="en-title"><b>我的封面</b></div><div class="en-refs v19-refs">${covers.map((v, i) => btn('edit-cover', img(v), i, '', `aria-pressed="${v === m.src}" aria-label="我的封面 ${i + 1}"`)).join('')}</div>`,
            primary('save-edit', '保存')
          );
        }
        case 'private':
          return wrap(
            '转为私密',
            stamp(c) + (linked(c.id).length ? '<div class="en-title"><b>同时解除共同故事</b></div>' : ''),
            primary('make-private', '确认转为私密')
          );
        case 'publish':
          return publishSheet(m, c);
        case 'adopt':
          return adoptSheet(m, c);
        case 'remove-save':
          return wrap(
            '已收入图鉴',
            stamp(published(m.id), h(labels[C.has(s(), m.id)?.kind])),
            primary('unsave', '移出图鉴')
          );
        case 'search':
          return wrap(
            '找猫卡',
            `<label class="en-query">${ico('search')}<input id="v19-query" type="search" placeholder="猫名、编号或特征" autocomplete="off"></label><div class="v19-found">${found(c)}</div>`
          );
        case 'met':
          return wrap(
            '我也遇见过它',
            s()
              .cats.filter((d) => d.ownership === 'encountered' && pair(d.id, m.id)?.status !== 'hidden')
              .map((d) => tile(d, 'pick-original'))
              .join('') +
              row('take', 'camera', '拍一张') +
              row('select', 'album', '从手机相册选择') +
              row('existing', 'tiles', '从 MOWO 相册选择')
          );
        case 'existing':
          return wrap(
            '选择记录',
            s()
              .records.filter((r) => r.authorId === me() && !api.medical(r) && r.image)
              .map((r) => btn('mint', img(r.image) + `<b>${date(r.date)}</b>` + ico('right', 16), r.id, 'en-row'))
              .join('') || empty('暂无记录')
          );
        case 'compare':
          return compareSheet(m);
        case 'send':
          return wrap('相遇邀请', stamp(published(m.a)) + stamp(published(m.b)), primary('send', '发送邀请'));
        case 'separate':
          return wrap('解除关联', stamp(c) + stamp(published(m.b)), primary('separate', '确认解除'));
        case 'choose': {
          const photos = Array.from(C.allowed(s(), c).values());
          return wrap(
            '添加公开照片',
            stamp(c) +
              `<div class="v19-choose">${photos.map((a, i) => btn('mark', img(a.src) + (m.keys.includes(a.key) ? ico('check', 18) : ''), a.key, '', `aria-pressed="${m.keys.includes(a.key)}" aria-label="选择照片 ${i + 1}"`)).join('')}</div>` +
              (photos.length ? '' : empty('暂无公开照片')),
            photos.length ? primary('choose', '保存 · ' + m.keys.length) : primary('write', '发猫记')
          );
        }
        case 'share': {
          const item = m.type === 'card' ? published(m.id) : getRecord(m.id);
          return wrap(
            m.type === 'card' ? '分享猫卡' : '分享猫记',
            m.type === 'card'
              ? stamp(item)
              : `<div class="v19-id">${img(item.image)}<strong>${h(item.title || item.body || item.authorName)}</strong></div>`,
            m.type === 'card'
              ? `<div class="en-pair">${btn('poster', '保存海报')}${primary('copy', '复制体验链接')}</div>`
              : primary('copy', '复制体验链接')
          );
        }
        case 'photo':
          return `<div class="overlay-mask en-zoom" data-action="close-modal"><button aria-label="关闭">${ico('close', 22)}</button>${img(m.src)}</div>`;
      }
      return '';
    }

    function inbox() {
      const list = s().links.filter((l) => C.accessible(s(), l) && l.status !== 'hidden');
      if (!list.length) return empty('暂无相遇邀请');
      return list
        .slice()
        .reverse()
        .map((l) => {
          const a = own(l.from) || own(l.to),
            b = published(C.other(l, a.id));
          const done = l.status === 'confirmed';
          const label = done ? '共同故事' : a.id === l.to ? '待确认' : '已发送';
          return btn(
            'review',
            stamp(b, h(b.firstRecorder) + ' · ' + h(a.name)) + '<em>' + label + '</em>',
            JSON.stringify([a.id, b.id]),
            'v19-tile'
          );
        })
        .join('');
    }
    function joint(id) {
      const links = linked(id),
        items = C.stories(s(), id);
      const personal = own(id) && !visiting();
      if (!links.length || (!personal && !items.length)) return empty('暂无共同故事');
      const people = new Set(items.map((i) => i.r.authorId)).size;
      const earliest = items.filter((a) => a.r.date).at(-1);
      const cards = [id, ...links.map((l) => C.other(l, id))];
      return `<h2>大家都叫它什么</h2>
        <div class="v19-aliases">${cards.map((cid) => btn('origin', stamp(published(cid), h(published(cid).firstRecorder)), cid)).join('')}</div>
        ${
          personal
            ? links
                .map((l) => {
                  const b = C.other(l, id),
                    hasPhotos = l.picks[id]?.length;
                  return `<div class="v19-controls">${links.length > 1 ? '<b>' + h(published(b).name) + '</b>' : ''}${btn('pick', ico('plus', 16) + (hasPhotos ? '管理照片' : '添加照片'), b)}${btn('unlink', '解除关联', b)}</div>`;
                })
                .join('')
            : ''
        }
        ${items.length ? `<div class="en-title"><b>${people} 人 · ${items.length} 张</b>${earliest ? btn('earliest', '最早的照片' + ico('down', 14), '', 'en-text') : ''}</div>` : empty('暂无共同照片')}
        ${items
          .map(
            ({ src, r, cat, key }) => `<article class="v19-story" ${key === earliest?.key ? 'data-first="1"' : ''}>
          ${btn('photo', img(src, r.authorName), key)}
          <div><b>${h(r.authorName)} · ${h(published(cat).name)}</b><small>${date(r.date)}</small></div>
        </article>`
          )
          .join('')}`;
    }
    function screen(p) {
      if (p.kind === 'hidden')
        return `<div class="phone-body v19-unavailable">${ico('lock', 26)}<b>内容已不可见</b>${btn('return', '去拍猫', '', 'btn-black')}</div>`;
      const list = p.kind === 'inbox';
      return `<div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
        <div class="wx-top-row al-top"><button class="icon-btn-min" data-action="back" aria-label="返回">${ico('back')}</button><strong>${list ? '相遇邀请' : '共同故事'}</strong>${renderCapsule()}</div>
        <div class="phone-body v19-page" data-scroll-key="v19-${p.id || p.kind}">${list ? inbox() : joint(p.id)}</div>`;
    }
    const shareURL = (kind, id) => location.href.split(/[?#]/)[0] + '?v=19#' + kind + '/' + encodeURIComponent(id);
    function start() {
      const match = location.hash.match(/^#(card|post)\/([a-z0-9_-]+)$/i);
      if (!match) return;
      const [, kind, id] = match;
      switchTab(kind === 'card' ? 'dex' : 'feed');
      if (kind === 'card' && published(id))
        pushView('cat-detail', { catId: id, visitorView: true, sharedLink: true });
      else if (kind === 'post' && C.publicRecord(getRecord(id)))
        pushView('post-detail', { recordId: id, visitorView: true, sharedLink: true });
      else go('hidden', { visitorView: true });
    }
    function action(a, v) {
      const p = page(),
        m = ui.modal?.payload || {},
        id = m.id || m.a || v,
        c = own(id);
      const done = (msg) => {
        close();
        if (msg) toast(msg);
      };
      switch (a) {
        case 'close':
          return close();
        case 'return':
          history.replaceState(null, '', location.href.split('#')[0]);
          return switchTab('camera');
        case 'users':
          return modal('users');
        case 'user':
          if (changeUser(v)) switchTab('profile');
          return;
        case 'inbox':
          if (!visiting()) go('inbox');
          return;
        case 'review':
          return compare(...JSON.parse(v));
        case 'history':
          if (visiting()) {
            switchTab('album');
          }
          album.openStories(v, me(), true);
          return;
        case 'archive':
          if (own(v)?.ownership === 'owned' && !visiting()) {
            ui.modal = null;
            pushView('cat-passport', { catId: v });
          }
          return;
        case 'more':
        case 'search':
        case 'private':
        case 'adopt':
        case 'publish':
        case 'edit':
          if (!own(v) || visiting()) return;
          return modal(a, {
            id: v,
            date: '',
            index: 0,
            name: own(v).name,
            src: own(v).cover,
            breed: own(v).breedId
          });
        case 'edit-cover':
          m.src = [...new Set([c.cover, ...mine(c.id).map((a) => a.src), C.blank])][+v];
          break;
        case 'save-edit': {
          const name = m.name.trim();
          if (!name) return toast('请填写猫名');
          if (saveCat(c, { name, breedId: m.breed, cover: m.src, seedCover: c.seedCover && c.cover === m.src }))
            done('已保存');
          return;
        }
        case 'cover':
          m.index = +v;
          break;
        case 'do-publish': {
          const publicCover = coverChoices(c)[m.index] || C.blank;
          const patch = { publicCover, publicEncounter: true };
          const test = { ...s(), cats: s().cats.map((d) => (d === c ? { ...d, ...patch } : d)) };
          const links = m.b ? C.transition(test, c.id, m.b, 'send') : s().links;
          if (!links) return toast('请查看相遇邀请');
          if (saveCat(c, patch, links)) done(m.b ? '邀请已发送' : '猫卡已公开');
          return;
        }
        case 'make-private':
          if (saveCat(c, { publicEncounter: false, publicCover: C.blank })) done('已转为私密');
          return;
        case 'leave-story':
          m.leave = !m.leave;
          break;
        case 'home': {
          if (!c || c.ownership !== 'encountered' || visiting()) return;
          if (m.date > formatToday()) return toast('到家日期不能晚于今天');
          const first =
            mine(id)
              .map((a) => a.r.date)
              .filter(Boolean)
              .sort()[0] || '';
          if (
            !saveCat(
              c,
              {
                ownership: 'owned',
                homeDate: m.date,
                firstRecordDate: first,
                sourceLabel: '我家主子',
                adopted: true
              },
              m.leave ? s().links.filter((l) => !C.involves(l, id)) : s().links
            )
          )
            return;
          ui.cardFilter = 'all';
          ui.modal = null;
          pushView('cat-passport', { catId: id });
          toast('已接回家');
          return;
        }
        case 'save':
          if (!published(v) || own(v) || C.has(s(), v)) return;
          if (album.save({ collection: [{ id: v, kind: 'saved', date: formatToday() }, ...s().collection] }))
            done('已收入图鉴');
          return;
        case 'remove-save':
          if (C.has(s(), v)) modal(a, { id: v });
          return;
        case 'unsave':
          if (album.save({ collection: s().collection.filter((k) => k.id !== id) })) done('已移出图鉴');
          return;
        case 'share':
          return share('card', v);
        case 'share-post':
          return share('post', v);
        case 'poster':
          return poster(m);
        case 'copy': {
          const url = shareURL(m.type, id);
          const fallback = () => window.prompt('复制体验链接', url);
          if (!navigator.clipboard) return fallback();
          navigator.clipboard.writeText(url).then(() => done('链接已复制'), fallback);
          return;
        }
        case 'met':
          if (!C.eligible(raw(v)) || own(v)) return;
          if (visiting()) {
            switchTab('dex');
            open(v);
          }
          return modal('met', { id: v });
        case 'pick-original':
          return compare(v, m.id);
        case 'take':
        case 'select':
          switchTab('camera');
          ui.meet = { user: me(), shot: 0, peer: id };
          render();
          if (a === 'select') document.getElementById('realFileInput').click();
          return;
        case 'existing':
          return modal(a, { id });
        case 'mint': {
          const r = getRecord(v);
          if (r?.authorId === me() && !api.medical(r))
            openMint(r.images, r.id, null, { type: 'encountered', peer: id });
          return;
        }
        case 'compare':
          return compare(p.catId, v);
        case 'match':
          return compare(m.id, v);
        case 'angle':
          m.index = +v;
          break;
        case 'zoom':
          m.zoom = v;
          break;
        case 'preview':
          return modal(C.visible(c) ? 'send' : 'publish', { a: c.id, b: m.b, index: 0 });
        case 'joint':
          return go('joint', { id: v });
        case 'origin':
          if (ui.viewStack.at(-2)?.params.catId === v) return popView();
          return open(v);
        case 'earliest':
          return document
            .querySelector('#appRoot [data-first]')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        case 'photo': {
          const item = C.stories(s(), p.id).find((i) => i.key === v);
          if (item) modal('photo', { src: item.src });
          return;
        }
        case 'pick':
        case 'unlink': {
          const l = pair(p.id, v);
          if (!own(p.id) || visiting() || l?.status !== 'confirmed') return;
          return modal(a === 'pick' ? 'choose' : 'separate', { a: p.id, b: v, keys: [...(l.picks[p.id] || [])] });
        }
        case 'mark':
          m.keys = m.keys.includes(v) ? m.keys.filter((k) => k !== v) : m.keys.concat(v);
          break;
        case 'write':
          ui.modal = null;
          ui.meet = null;
          return api.editRecord({ cats: [m.a], publish: true });
        case 'send':
        case 'accept':
        case 'cancel':
        case 'hide':
        case 'decline':
        case 'separate':
        case 'choose': {
          if (visiting()) return;
          const links = C.transition(s(), m.a, m.b, a, m.keys);
          if (!links) return toast('关联状态已变化');
          if (!album.save({ links })) return;
          ui.modal = null;
          if (a === 'accept') return go('joint', { id: m.a });
          if (a === 'separate' && !linked(m.a).length) popView();
          return done(
            {
              send: '已发送邀请',
              cancel: '已撤回',
              hide: '已忽略',
              decline: '已拒绝',
              separate: '已解除关联',
              choose: '已保存'
            }[a]
          );
        }
        default:
          return;
      }
      const root = document.querySelector('#appRoot .en-scroll');
      const top = root?.scrollTop || 0;
      render();
      const next = document.querySelector('#appRoot .en-scroll');
      if (next) next.scrollTop = top;
    }
    function bind(root) {
      const m = ui.modal?.payload;
      for (const key of ['name', 'date', 'breed'])
        root.querySelector('#v19-' + key)?.addEventListener('input', (e) => (m[key] = e.target.value));
      root.querySelector('#v19-query')?.addEventListener('input', (e) => {
        root.querySelector('.v19-found').innerHTML = found(own(m.id), e.target.value);
      });
    }
    return { action, body, actions, profile, sheet, screen, bind, compare, start };
  }
  return { create };
})();
