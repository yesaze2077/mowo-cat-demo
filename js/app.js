(function () {
  const STORAGE_KEY = 'mowo_cat_unified_v5';

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function formatToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function calcDaysTogether(dateStr) {
    if (!dateStr) return null;
    const diff = Math.floor((new Date('2026-12-11') - new Date(dateStr)) / 86400000);
    return Math.max(1, diff);
  }

  function calcCatAgeLabel(birthDate, targetDate) {
    if (!birthDate) return '';
    const b = new Date(birthDate);
    const t = new Date(targetDate || '2026-12-11');
    const months = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
    if (months < 1) return '满月前';
    if (months < 12) return `${months}个月`;
    const y = Math.floor(months / 12);
    const m = months % 12;
    return m > 0 ? `${y}岁${m}个月` : `${y}岁`;
  }

  function getBreed(breedId) {
    return window.CAT_DATA.breeds.find((b) => b.id === breedId) || window.CAT_DATA.breeds[0];
  }

  // ===== 唯一源头数据模型：Records（每一条公开笔记、私密记录、就医疫苗单据，统一为 Record，自动衍生故事线/猫记/时光机/护照） =====
  function buildInitialRecords() {
    const me = window.CAT_DATA.currentUser;
    const records = [];

    // 1. 社区公开笔记（含自己与他人的）
    window.CAT_DATA.initialPosts.forEach((p) => {
      const matchedPhoto = window.CAT_DATA.initialPhotos.find((ph) => ph.linkedPostId === p.id);
      records.push({
        id: p.id,
        title: p.title,
        body: p.body,
        image: p.image,
        images: matchedPhoto && matchedPhoto.images ? deepClone(matchedPhoto.images) : [p.image],
        mediaType: matchedPhoto ? (matchedPhoto.mediaType || 'photo') : 'photo',
        duration: matchedPhoto ? (matchedPhoto.duration || '') : '',
        catIds: matchedPhoto && matchedPhoto.catIds ? deepClone(matchedPhoto.catIds) : (p.catId ? [p.catId] : []),
        date: p.createdAt,
        milestone: matchedPhoto ? (matchedPhoto.milestone || '') : '',
        tags: deepClone(p.tags || ['日常']),
        visibility: p.visibility || 'public',
        authorId: p.authorId,
        authorName: p.authorName,
        authorAvatar: p.authorAvatar,
        authorColor: p.authorColor,
        likes: p.likes,
        liked: !!p.liked,
        collects: p.collects,
        collected: !!p.collected,
        comments: deepClone(p.comments || []),
        aiHintBreedId: null
      });
    });

    // 2. 仅自己/家人可见的私密记录 & 就医疫苗记录（不污染公开猫记，但自然汇入指定猫的故事线与护照）
    window.CAT_DATA.initialPhotos
      .filter((ph) => !ph.linkedPostId)
      .forEach((ph) => {
        const isPartner = ph.uploader === '小周';
        records.push({
          id: ph.id,
          title: ph.milestone ? `${ph.milestone}记录` : '',
          body: ph.note,
          image: ph.image,
          images: deepClone(ph.images || [ph.image]),
          mediaType: ph.mediaType || 'photo',
          duration: ph.duration || '',
          catIds: deepClone(ph.catIds || (ph.catId ? [ph.catId] : [])),
          date: ph.date,
          milestone: ph.milestone || '',
          tags: deepClone(ph.tags || ['日常']),
          visibility: 'private',
          authorId: isPartner ? 'u_partner' : me.id,
          authorName: isPartner ? '小周' : me.nickname,
          authorAvatar: isPartner ? '周' : me.avatarText,
          authorColor: isPartner ? '#E58238' : '#111111',
          likes: 0,
          liked: false,
          collects: 0,
          collected: false,
          comments: [],
          aiHintBreedId: null
        });
      });

    return records.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function createInitialState() {
    return {
      cats: deepClone(window.CAT_DATA.initialCats),
      records: buildInitialRecords(),
      followedCatIds: ['cat_1', 'cat_2', 'cat_5'],
      followedAuthorIds: ['u_partner', 'u_xiaoman', 'u_azhe'],
      familyMembers: deepClone(window.CAT_DATA.familyMembers),
      exchangeLogs: [
        { id: 'ex1', catName: '圆圆', serialNo: 'CAT-0005', friend: '小满', direction: '收到猫卡', date: '2026-11-12' },
        { id: 'ex2', catName: '虎子', serialNo: 'CAT-0006', friend: '阿哲', direction: '互换完成', date: '2026-11-28' }
      ],
      nextSerial: 7
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.records) && Array.isArray(parsed.cats) ? parsed : createInitialState();
    } catch (_) {
      return createInitialState();
    }
  }

  let dataState = loadState();

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(dataState)); } catch (_) {}
  }

  // ===== UI 运行状态 =====
  const ui = {
    mode: 'interactive', // 'interactive' | 'board'
    activeTab: 'camera', // 默认正中首屏：拍猫！5 个 2 字菜单：feed(猫记) | album(相册) | camera(拍猫) | dex(图鉴) | profile(我的)
    viewStack: [],
    presetIdx: 0,
    cameraMode: 'photo', // 'photo' | 'video'

    // 步骤二：小红书式纯白发布页状态（只负责编辑与发布一条记录）
    compose: {
      images: [],
      mediaType: 'photo',
      title: '',
      body: '',
      tags: ['日常'],
      catIds: ['cat_1'],
      milestone: '普通日常',
      date: formatToday(),
      visibility: 'public', // 'public' | 'private'
      ai: null
    },

    // 原地拍立得建猫卡弹层（可从编辑页唤起，也可从发完后的详情页轻引导唤起）
    mintContext: null, // null | { source: 'compose' | 'post', recordId?, image, ai, name, breedId, ownership }

    // 猫记（小红书流）
    feedChannel: 'discover', // 'discover' | 'follow'
    followFilter: 'all', // 'all' | 'cats' | 'people'
    searchOpen: false,
    feedQuery: '',

    // 相册（由记录自动衍生出的单猫故事线 + 网格 + 时光机）
    albumCatId: 'all',
    albumView: 'story', // 'story' | 'grid'
    activeMemoryId: null,
    activeMemorySlide: 0,

    // 图鉴
    dexSubTab: 'cards', // 'cards' | 'breeds'
    cardFilter: 'all',

    // 我的
    profileSubTab: 'posts', // 'posts' | 'collects'

    modal: null,
    toastText: '',
    toastTimer: null
  };

  // 5 个 2 字菜单图标：猫记 · 相册 · 拍猫 · 图鉴 · 我的
  const TAB_ICONS = {
    feed: '<svg viewBox="0 0 24 24"><path d="M5 4.5h14v15H5z"/><path d="M8.5 9h7M8.5 13h7M8.5 16.5h4"/></svg>',
    album: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2.8"/><circle cx="8.8" cy="9.8" r="1.4"/><path d="M20.5 15.5l-4.5-4.5-6.5 6.5"/></svg>',
    camera: '<svg viewBox="0 0 24 24"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.4-2h4.2l1.4 2h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.4"/></svg>',
    dex: '<svg viewBox="0 0 24 24"><rect x="4" y="3.5" width="16" height="17" rx="3"/><circle cx="12" cy="10.5" r="2.8"/><path d="M8 16.5h8"/></svg>',
    profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.6"/><path d="M5.5 19.5c1.5-3.2 3.9-4.7 6.5-4.7s5 1.5 6.5 4.7"/></svg>'
  };

  const CAT_SILHOUETTE_SVG = '<svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor"><path d="M7.5 11.2L9.8 5L14.1 8.5C15.3 8.1 16.7 8.1 17.9 8.5L22.2 5L24.5 11.2C26.2 13.1 27 15.6 26.5 18.4C25.8 22.9 21.6 26 16 26C10.4 26 6.2 22.9 5.5 18.4C5 15.6 5.8 13.1 7.5 11.2Z"/></svg>';

  const RECORD_TYPES = ['日常记录', '✦ 第一次', '🎂 生日/周年', '🏥 就医/疫苗', '🎄 节日纪念', '❄️ 季节瞬间'];
  const QUICK_TOPICS = ['日常', '睡姿', '干饭', '搞怪', '美照', '养猫心得', '偶遇'];

  const AUTHOR_PROFILES = {
    u_partner: { id: 'u_partner', nickname: '小周', avatarText: '周', color: '#E58238', city: '杭州', bio: '和椰子冻一起照顾阿橘与年糕的日常摄影师。', fans: 64, catIds: ['cat_2', 'cat_1'] },
    u_xiaoman: { id: 'u_xiaoman', nickname: '小满', avatarText: '满', color: '#6D5BD0', city: '上海', bio: '圆脸银渐层爱好者，热衷收集各种可爱猫卡。', fans: 218, catIds: ['cat_5'] },
    u_azhe: { id: 'u_azhe', nickname: '阿哲', avatarText: '哲', color: '#3B6E8C', city: '苏州', bio: '家有阳台巡逻队长虎子，偶尔拍拍小区奶牛猫。', fans: 142, catIds: ['cat_6', 'cat_4'] },
    u_linxi: { id: 'u_linxi', nickname: '林夕', avatarText: '林', color: '#B85D3B', city: '成都', bio: '德文卷毛猫家长，分享实用新手养猫经验。', fans: 310, catIds: [] }
  };

  function getCat(id) { return dataState.cats.find((c) => c.id === id) || null; }
  function getRecord(id) { return dataState.records.find((r) => r.id === id) || null; }

  function isMyOrFamilyRecord(rec) {
    return rec.authorId === window.CAT_DATA.currentUser.id || rec.authorId === 'u_partner';
  }

  function recordBelongsToCat(rec, catId) {
    return Array.isArray(rec.catIds) && rec.catIds.includes(catId);
  }

  function ensurePassport(cat) {
    if (!cat.passport) {
      cat.passport = {
        weight: '待补充',
        diet: '常规主粮定时喂食 · 保持饮水充足',
        personality: cat.feature || '性格温柔可爱，初次见面请轻声互动',
        careNote: '每日铲屎与换水，出门前确认门窗关紧',
        vetHospital: '未填写常驻诊所',
        vaccines: []
      };
    }
    if (!cat.status) cat.status = 'alive';
    return cat.passport;
  }

  function getLitBreedMap() {
    const map = {};
    dataState.cats.forEach((c) => {
      if (!map[c.breedId]) map[c.breedId] = [];
      map[c.breedId].push(c);
    });
    return map;
  }

  function getCurrentPreset() {
    return window.CAT_DATA.cameraPresets[ui.presetIdx] || window.CAT_DATA.cameraPresets[0];
  }

  function buildAiForPhoto(isUploadedLocal, preferBreedId) {
    if (preferBreedId) {
      const b = getBreed(preferBreedId);
      return {
        breedId: b.id,
        suggestedName: b.name.slice(0, 2) + '宝',
        mixText: `86% ${b.name} · 14% 镜头感满级小猫`,
        mix: [{ name: b.name, pct: 86 }, { name: '镜头感满级小猫', pct: 14 }]
      };
    }
    if (!isUploadedLocal) {
      const p = getCurrentPreset();
      return {
        breedId: p.aiHintBreedId,
        suggestedName: p.suggestedName,
        mixText: p.mix.map((m) => `${m.pct}% ${m.name.replace('隐藏成分：', '')}`).join(' · '),
        mix: p.mix
      };
    }
    const litMap = getLitBreedMap();
    const unlit = window.CAT_DATA.breeds.find((b) => !litMap[b.id]) || window.CAT_DATA.breeds[0];
    return {
      breedId: unlit.id,
      suggestedName: '小咪',
      mixText: `78% ${unlit.name} · 22% 治愈粘人精`,
      mix: [{ name: unlit.name, pct: 78 }, { name: '治愈粘人精', pct: 22 }]
    };
  }

  function getDynamicMemories(selectedCat) {
    const base = deepClone(window.CAT_DATA.timeMachineMemories);
    const userMilestones = dataState.records.filter(
      (r) => isMyOrFamilyRecord(r) && r.milestone && r.milestone !== '日常记录' && r.id.startsWith('rec_17')
    );
    if (userMilestones.length > 0) {
      const latest = userMilestones[0];
      const cat = latest.catIds[0] ? getCat(latest.catIds[0]) : null;
      base.unshift({
        id: 'mem_dynamic_latest',
        catId: latest.catIds[0] || 'all',
        triggerType: '刚刚珍藏 · 新回忆',
        badge: latest.milestone,
        title: (latest.title || latest.body || `${cat ? cat.name : '猫咪'}的新时刻`).slice(0, 22),
        subtitle: `${latest.date} · 由记录自动汇入时光机`,
        cover: latest.image,
        slides: userMilestones.slice(0, 4).map((m) => ({
          image: m.image,
          date: m.date,
          tag: m.milestone,
          caption: m.body || m.title,
          isVideo: m.mediaType === 'video'
        }))
      });
    }
    if (!selectedCat) return base;
    return base.filter((m) => m.catId === selectedCat.id || m.catId === 'all');
  }

  function showToast(msg) {
    ui.toastText = msg;
    render();
    if (ui.toastTimer) clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => { ui.toastText = ''; render(); }, 2100);
  }

  function pushView(name, params = {}) {
    ui.viewStack.push({ name, params });
    render();
  }

  function popView() {
    ui.viewStack.pop();
    ui.mintContext = null;
    render();
  }

  function switchTab(tab) {
    ui.activeTab = tab;
    ui.viewStack = [];
    ui.modal = null;
    ui.mintContext = null;
    ui.activeMemoryId = null;
    render();
  }

  function openComposeWithMedia(images, mediaType, isLocalUpload, preselectCatIds, preselectMilestone) {
    const ai = buildAiForPhoto(isLocalUpload);
    ui.compose = {
      images: images.slice(0, 4),
      mediaType: images.length > 1 ? 'collage' : (mediaType || 'photo'),
      title: '',
      body: '',
      tags: ['日常'],
      catIds: preselectCatIds !== undefined ? preselectCatIds : ['cat_1'],
      milestone: preselectMilestone || '日常记录',
      date: formatToday(),
      visibility: 'public',
      ai
    };
    pushView('compose');
  }

  function renderCapsule(dark = false) {
    return `<span class="wx-capsule ${dark ? 'dark' : ''}"><span>•••</span><span class="wx-capsule-div"></span><span>◎</span></span>`;
  }

  // ===== 5 个 2 字底栏：猫记 · 相册 · 拍猫(居中) · 图鉴 · 我的 =====
  function renderMinTabbar(activeTab, darkOverlay = false) {
    return `
      <nav class="min-tabbar ${darkOverlay ? 'overlay-dark' : ''}" aria-label="底部导航">
        <button class="mt-item ${activeTab === 'feed' ? 'active' : ''}" data-tab="feed" type="button">
          ${TAB_ICONS.feed}<span>猫记</span>
        </button>
        <button class="mt-item ${activeTab === 'album' ? 'active' : ''}" data-tab="album" type="button">
          ${TAB_ICONS.album}<span>相册</span>
        </button>
        <button class="mt-item center-slot ${activeTab === 'camera' ? 'active' : ''}" data-tab="camera" type="button">
          <span class="center-cam-pill">${TAB_ICONS.camera}</span>
          <span>拍猫</span>
        </button>
        <button class="mt-item ${activeTab === 'dex' ? 'active' : ''}" data-tab="dex" type="button">
          ${TAB_ICONS.dex}<span>图鉴</span>
        </button>
        <button class="mt-item ${activeTab === 'profile' ? 'active' : ''}" data-tab="profile" type="button">
          ${TAB_ICONS.profile}<span>我的</span>
        </button>
      </nav>
    `;
  }

  // ===== 步骤 1（正中默认首屏）：拍猫 —— 只做一件事：定格或选好画面 =====
  function renderCameraFullScreen(forBoard = false) {
    const preset = getCurrentPreset();
    const myRecs = dataState.records.filter(isMyOrFamilyRecord);
    const latestThumb = myRecs[0] ? myRecs[0].image : './assets/cat-ragdoll.jpg';

    return `
      <div class="camera-full-screen">
        <img class="cam-bg-img" src="${escapeHtml(preset.image)}" alt="全屏拍猫取景" />
        <div class="cam-vignette"></div>
        <div class="cam-fg">
          <div>
            <div class="wx-statusbar" style="color:#FFF;"><span>18:08</span><span>5G 100%</span></div>
            <div class="wx-top-row">
              <button style="padding:5px 11px;border-radius:99px;background:rgba(0,0,0,0.34);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.22);color:#FFF;font-size:11.5px;font-weight:700;" data-action="open-real-camera" type="button">📷 真机镜头</button>
              ${renderCapsule(true)}
            </div>
          </div>

          <div class="cam-center-float"></div>

          <div>
            <div class="cam-bottom-dock">
              <div class="cam-mode-switch">
                <button class="cam-mode-btn ${ui.cameraMode === 'photo' ? 'active' : ''}" data-action="set-cam-mode" data-val="photo" type="button">照片</button>
                <button class="cam-mode-btn ${ui.cameraMode === 'video' ? 'active' : ''}" data-action="set-cam-mode" data-val="video" type="button">短视频</button>
              </div>

              <div class="cam-preset-dots">
                ${window.CAT_DATA.cameraPresets.map((p, i) => `
                  <button class="cam-preset-text ${ui.presetIdx === i ? 'active' : ''}" data-action="select-preset" data-idx="${i}" type="button">${escapeHtml(p.label.slice(-2))}</button>
                `).join('')}
              </div>

              <div class="cam-shutter-grid">
                <button class="cam-album-thumb" data-action="pick-local-photo" type="button" title="从手机相册多选猫照">
                  <img src="${escapeHtml(latestThumb)}" alt="相册选图" />
                </button>
                <button class="cam-shutter-ring ${ui.cameraMode === 'video' ? 'video' : ''}" data-action="shutter-snap" type="button" aria-label="拍摄进入编辑">
                  <span></span>
                </button>
                <button class="cam-switch-btn" data-action="cycle-preset" type="button" title="切换示例猫">↻</button>
              </div>
            </div>
            ${renderMinTabbar('camera', true)}
          </div>
        </div>
        ${!forBoard && ui.toastText ? `<div class="toast-pill">${escapeHtml(ui.toastText)}</div>` : ''}
      </div>
    `;
  }

  // ===== 步骤 2：小红书式纯白发布编辑页 —— 只做一件事：写好这条记录并配置标签/关联猫 =====
  function renderComposeScreen(opts = {}) {
    const c = opts.mockCompose || ui.compose;
    const myCats = dataState.cats.filter((cat) => cat.ownership !== 'friend');
    const ai = c.ai || buildAiForPhoto(false);
    const aiBreed = getBreed(ai.breedId);
    const isNewBreed = !getLitBreedMap()[ai.breedId];
    const todayStr = formatToday();
    const dateLabel = !c.date || c.date === todayStr ? '今天' : c.date;

    return `
      <div class="compose-page" style="position:relative;">
        <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
        <div class="wx-top-row" style="border-bottom:1px solid var(--line);">
          <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
          <span style="font-size:15px;font-weight:800;">记录猫咪</span>
          ${renderCapsule(false)}
        </div>

        <div class="compose-body">
          <!-- 1. 已选素材横排（支持 1-4 张，可删除/补加） -->
          <div class="compose-media-strip">
            ${c.images.map((img, i) => `
              <div class="cm-thumb">
                <img src="${escapeHtml(img)}" alt="素材${i + 1}" />
                ${c.mediaType === 'video' && i === 0 ? '<span class="video-dur-pill" style="right:4px;bottom:4px;padding:2px 6px;font-size:9px;">▶ 0:12</span>' : ''}
                ${c.images.length > 1 ? `<button class="cm-del" data-action="compose-del-img" data-idx="${i}" type="button">×</button>` : ''}
              </div>
            `).join('')}
            ${c.images.length < 4 && c.mediaType !== 'video' ? `
              <button class="cm-add-box" data-action="compose-add-img" type="button">
                <span style="font-size:20px;line-height:1;">+</span>
                <span>加图 (${c.images.length}/4)</span>
              </button>
            ` : ''}
          </div>

          <!-- 2. 标题与正文（小红书原味纯净排版） -->
          <input id="composeTitleInput" class="compose-title-input" type="text" value="${escapeHtml(c.title)}" placeholder="填写标题（选填）" />
          <textarea id="composeBodyInput" class="compose-body-input" placeholder="记录此刻的故事、日常趣事或就医细节...">${escapeHtml(c.body)}</textarea>

          <div class="compose-topic-row">
            ${QUICK_TOPICS.map((t) => `
              <button class="ct-pill ${(c.tags || []).includes(t) ? 'active' : ''}" data-action="compose-toggle-topic" data-val="${t}" type="button"># ${t}</button>
            `).join('')}
          </div>

          <!-- 3. 关联猫咪（决定自动归入哪只猫的故事线；也可一键 AI 建新猫卡） -->
          <div class="compose-section">
            <div class="compose-sec-head">
              <strong>关联猫咪</strong>
              <span>${c.catIds.length ? '发布后自动归入该猫故事线' : '未选猫将作为纯养猫笔记'}</span>
            </div>
            <div class="compose-cat-list">
              ${myCats.map((cat) => `
                <button class="ccat-chip ${c.catIds.includes(cat.id) ? 'active' : ''}" data-action="compose-toggle-cat" data-cat-id="${cat.id}" type="button">
                  <img src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
                  <span>${escapeHtml(cat.name)}</span>
                </button>
              `).join('')}
              <button class="ccat-ai-new" data-action="open-mint-from-compose" type="button">
                <span>✨ ${isNewBreed ? `点亮${aiBreed.name.replace('中华田园', '')}` : '+ 新猫建卡'}</span>
              </button>
            </div>
          </div>

          <!-- 4. 记录类型（日常 / 第一次 / 生日 / 就医疫苗自动同步护照 / 节日） -->
          <div class="compose-section">
            <div class="compose-sec-head">
              <strong>时刻印记</strong>
              <span>${c.milestone === '🏥 就医/疫苗' ? '将自动同步至猫咪护照 🛂' : c.milestone !== '日常记录' ? '将自动收入时光机回忆 ✨' : '选填'}</span>
            </div>
            <div class="compose-cat-list">
              ${RECORD_TYPES.map((rt) => `
                <button class="ct-pill ${c.milestone === rt ? 'active' : ''}" data-action="compose-set-ms" data-val="${escapeHtml(rt)}" type="button">${escapeHtml(rt)}</button>
              `).join('')}
            </div>
          </div>

          <!-- 5. 拍摄日期 & 可见范围 -->
          <div class="compose-row-item">
            <span>📅 拍摄日期</span>
            <label class="compose-date-btn">
              <span>${escapeHtml(dateLabel)} ›</span>
              <input id="composeDateInput" type="date" value="${escapeHtml(c.date || todayStr)}" />
            </label>
          </div>

          <div class="compose-row-item">
            <span>👁️ 谁可以看</span>
            <div class="vis-switch">
              <button class="vis-opt ${c.visibility === 'public' ? 'active' : ''}" data-action="compose-set-vis" data-val="public" type="button">公开到猫记</button>
              <button class="vis-opt ${c.visibility === 'private' ? 'active' : ''}" data-action="compose-set-vis" data-val="private" type="button">仅相册私密</button>
            </div>
          </div>
        </div>

        <div class="compose-footer">
          <button class="draft-btn-min" data-action="save-draft" type="button">
            <span style="font-size:15px;">📝</span>
            <span>存草稿</span>
          </button>
          <button class="publish-btn-main" data-action="submit-record" type="button">
            ${c.visibility === 'public' ? '发布笔记' : '存为私密记录'}
          </button>
        </div>

        ${opts.forceMintOverlay ? renderMintOverlay({ image: c.images[0], ai, name: ai.suggestedName, breedId: ai.breedId, ownership: 'owned' }) : ''}
        ${!opts.forBoard ? renderGlobalOverlays() : ''}
      </div>
    `;
  }

  // ===== 步骤 3（按需独立浮层）：铸造专属猫卡（仅负责一件事：给新猫建卡） =====
  function renderMintOverlay(ctx) {
    if (!ctx) return '';
    const breedId = ctx.breedId || ctx.ai.breedId;
    const nameVal = ctx.name !== undefined ? ctx.name : ctx.ai.suggestedName;
    const litMap = getLitBreedMap();
    const isNew = !litMap[breedId];
    const existingSameBreed = (litMap[breedId] || []).find((c) => c.ownership !== 'friend');

    return `
      <div class="mint-overlay" data-action="close-mint">
        <div style="font-size:11.5px;font-weight:700;color:${isNew ? '#FDE047' : '#86EFAC'};margin-bottom:8px;letter-spacing:0.6px;" data-stop="1">
          ${isNew ? '✨ 即将点亮新品种图鉴' : '✨ 为这只新猫生成专属猫卡'} · #${String(dataState.nextSerial).padStart(4, '0')}
        </div>
        ${existingSameBreed ? `
          <button class="dup-cat-hint" data-action="merge-existing-cat" data-cat-id="${existingSameBreed.id}" type="button" data-stop="1">
            <span>是已有的「${escapeHtml(existingSameBreed.name)}」？防重复建卡</span>
            <span>直接关联它 ›</span>
          </button>
        ` : ''}
        <div class="polaroid-mint-card" data-stop="1">
          <img class="polaroid-mint-img" src="${escapeHtml(ctx.image)}" alt="新猫卡" />
          <div class="pm-inline-row">
            <input id="mintInlineName" class="pm-name-input" type="text" value="${escapeHtml(nameVal)}" placeholder="给猫咪起个名字" />
            <select id="mintInlineBreed" class="pm-breed-select">
              ${window.CAT_DATA.breeds.map((b) => `<option value="${b.id}" ${b.id === breedId ? 'selected' : ''}>${escapeHtml(b.name)}</option>`).join('')}
            </select>
          </div>
          <div class="pm-mix-line">${escapeHtml(ctx.ai.mixText)}</div>
          <div class="pm-owner-pills">
            <button class="pm-owner-btn ${ctx.ownership === 'owned' ? 'active' : ''}" data-action="set-mint-own" data-val="owned" type="button">我家主子</button>
            <button class="pm-owner-btn ${ctx.ownership === 'encountered' ? 'active' : ''}" data-action="set-mint-own" data-val="encountered" type="button">偶遇记录</button>
          </div>
        </div>
        <div style="width:100%;display:grid;grid-template-columns:1fr 1.5fr;gap:10px;margin-top:14px;" data-stop="1">
          <button class="pbtn-ghost" data-action="close-mint-btn" type="button">取消</button>
          <button class="pbtn-solid" data-action="confirm-mint-card" type="button">确认生成猫卡</button>
        </div>
      </div>
    `;
  }

  // ===== Tab 1：猫记（小红书式纯白无边框双列瀑布流，由公开记录自动汇聚） =====
  function renderFeedScreen(forBoard = false) {
    let posts = dataState.records.filter((r) => r.visibility === 'public');

    if (ui.feedChannel === 'follow') {
      posts = posts.filter((r) => {
        const mc = (r.catIds || []).some((id) => dataState.followedCatIds.includes(id));
        const ma = dataState.followedAuthorIds.includes(r.authorId);
        if (ui.followFilter === 'cats') return mc;
        if (ui.followFilter === 'people') return ma;
        return mc || ma;
      });
    }

    const q = ui.feedQuery.trim().toLowerCase();
    if (q) {
      posts = posts.filter((r) => {
        const catNames = (r.catIds || []).map((id) => getCat(id)?.name || '').join(' ').toLowerCase();
        return (r.title || '').toLowerCase().includes(q) || (r.body || '').toLowerCase().includes(q) || catNames.includes(q);
      });
    }

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <div class="top-nav-tabs">
          <button class="top-nav-tab ${ui.feedChannel === 'discover' ? 'active' : ''}" data-action="set-feed-ch" data-val="discover" type="button">发现</button>
          <button class="top-nav-tab ${ui.feedChannel === 'follow' ? 'active' : ''}" data-action="set-feed-ch" data-val="follow" type="button">关注</button>
        </div>
        <div class="top-right-group">
          <button class="icon-btn-min" data-action="toggle-search" type="button" aria-label="搜索">🔍</button>
          ${renderCapsule(false)}
        </div>
      </div>

      ${ui.searchOpen ? `
        <div class="search-expand">
          <div class="search-expand-box">
            <span>🔍</span>
            <input id="feedSearchInput" type="text" placeholder="搜猫名、品种、日常笔记..." value="${escapeHtml(ui.feedQuery)}" />
          </div>
        </div>
      ` : ''}

      ${ui.feedChannel === 'follow' ? `
        <div class="sub-filter-line">
          <button class="${ui.followFilter === 'all' ? 'active' : ''}" data-action="set-follow-f" data-val="all" type="button">全部</button>
          <button class="${ui.followFilter === 'cats' ? 'active' : ''}" data-action="set-follow-f" data-val="cats" type="button">关注的猫</button>
          <button class="${ui.followFilter === 'people' ? 'active' : ''}" data-action="set-follow-f" data-val="people" type="button">关注的人</button>
        </div>
      ` : ''}

      <div class="phone-body">
        ${posts.length === 0 ? '<div class="empty-min">暂无匹配的猫咪笔记</div>' : `
          <div class="xhs-grid">
            ${posts.map((post, idx) => `
              <article class="xhs-card" data-action="open-post" data-record-id="${post.id}">
                <div class="xhs-img-box ${idx % 3 === 0 ? 'tall' : 'sq'}">
                  <img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title || post.body)}" />
                  ${post.mediaType === 'video' ? `<span class="video-dur-pill" style="right:6px;bottom:6px;padding:2px 7px;font-size:9.5px;">▶ ${escapeHtml(post.duration || '0:12')}</span>` : ''}
                </div>
                <div class="xhs-title">${escapeHtml(post.title || post.body)}</div>
                <div class="xhs-meta">
                  <button class="xhs-author" data-action="open-author" data-author-id="${post.authorId}" type="button">
                    <span class="xhs-av" style="background:${post.authorColor};">${escapeHtml(post.authorAvatar)}</span>
                    <span>${escapeHtml(post.authorName)}</span>
                  </button>
                  <button class="xhs-like ${post.liked ? 'liked' : ''}" data-action="toggle-like" data-record-id="${post.id}" type="button">
                    <span>${post.liked ? '♥' : '♡'}</span><span>${post.likes}</span>
                  </button>
                </div>
              </article>
            `).join('')}
          </div>
        `}
      </div>
      ${renderMinTabbar('feed', false)}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 笔记详情页（小红书纯净图文 + 关联猫卡锚点 + 作者新发未建卡轻引导） =====
  function renderPostDetailScreen(recordId, forBoard = false) {
    const rec = getRecord(recordId) || dataState.records[0];
    const linkedCats = (rec.catIds || []).map((id) => getCat(id)).filter(Boolean);
    const isMine = rec.authorId === window.CAT_DATA.currentUser.id;
    const isFollowing = dataState.followedAuthorIds.includes(rec.authorId);
    const showMintNudge = isMine && linkedCats.length === 0 && rec.aiHintBreedId;

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row" style="border-bottom:1px solid var(--line);">
        <div class="detail-author-bar">
          <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;margin-left:-6px;">‹</button>
          <button style="display:inline-flex;align-items:center;gap:8px;" data-action="open-author" data-author-id="${rec.authorId}" type="button">
            <span class="detail-author-av" style="background:${rec.authorColor};">${escapeHtml(rec.authorAvatar)}</span>
            <span style="font-size:13.5px;font-weight:700;">${escapeHtml(rec.authorName)}</span>
          </button>
        </div>
        <div class="top-right-group">
          ${!isMine ? `
            <button class="follow-btn-min ${isFollowing ? 'on' : ''}" data-action="toggle-follow-author" data-author-id="${rec.authorId}" type="button">${isFollowing ? '已关注' : '关注'}</button>
          ` : ''}
          ${renderCapsule(false)}
        </div>
      </div>

      <div class="phone-body">
        ${showMintNudge ? `
          <div class="post-mint-nudge">
            <span>✨ AI 识出「${escapeHtml(getBreed(rec.aiHintBreedId).name.replace('中华田园', ''))}」，要顺手生成猫卡吗？</span>
            <button data-action="open-mint-from-post" data-record-id="${rec.id}" type="button">生成猫卡</button>
          </div>
        ` : ''}

        <img class="post-hero-photo" src="${escapeHtml(rec.image)}" alt="笔记配图" style="margin-top:${showMintNudge ? '10px' : '0'};" />
        <div class="post-article">
          ${rec.title ? `<h1>${escapeHtml(rec.title)}</h1>` : ''}
          <p>${escapeHtml(rec.body)}</p>
          <div class="post-time-line">
            ${escapeHtml(rec.date)}${rec.milestone ? ` · ${escapeHtml(rec.milestone)}` : ''} · 位置已自动脱敏
          </div>

          ${linkedCats.map((lc) => `
            <button class="linked-cat-min" data-action="open-cat" data-cat-id="${lc.id}" type="button">
              <div class="lcm-left">
                <img src="${escapeHtml(lc.cover)}" alt="${escapeHtml(lc.name)}" />
                <div>
                  <strong>${escapeHtml(lc.name)}</strong>
                  <span>${escapeHtml(getBreed(lc.breedId).name)} · ${escapeHtml(lc.serialNo)}</span>
                </div>
              </div>
              <span class="lcm-arrow">看猫卡 ›</span>
            </button>
          `).join('')}
        </div>

        <div class="comments-wrap">
          <div style="font-size:12px;font-weight:700;color:var(--ink-3);margin-bottom:12px;">共 ${rec.comments.length} 条评论</div>
          ${rec.comments.length === 0 ? '<div style="font-size:12.5px;color:var(--ink-3);">还没有评论，夸夸这只小猫吧</div>' : rec.comments.map((c) => `
            <div class="comment-row">
              <span class="c-av">${escapeHtml(c.author.slice(0, 1))}</span>
              <div class="c-main">
                <strong>${escapeHtml(c.author)}</strong><small>${escapeHtml(c.time)}</small>
                <p>${escapeHtml(c.text)}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="post-footer-bar">
        <form class="c-input-form" data-action="submit-comment" data-record-id="${rec.id}">
          <input name="text" type="text" placeholder="说点什么..." autocomplete="off" />
          <button type="submit" style="font-size:12px;font-weight:700;color:#111;">发送</button>
        </form>
        <button class="pf-act ${rec.liked ? 'liked' : ''}" data-action="toggle-like" data-record-id="${rec.id}" type="button">
          <span>${rec.liked ? '♥' : '♡'}</span><span>${rec.likes}</span>
        </button>
        <button class="pf-act ${rec.collected ? 'collected' : ''}" data-action="toggle-collect" data-record-id="${rec.id}" type="button">
          <span>🐾</span><span>${rec.collects}</span>
        </button>
      </div>
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== Tab 2：相册（由用户所有发帖/私密/就医记录，按每只猫自动归纳出的「故事线」时间序列 + 网格 + 顶部时光机） =====
  function renderAlbumScreen(forBoard = false, forceMemoryOverlay = false) {
    const myCats = dataState.cats.filter((c) => c.ownership !== 'friend');
    const selectedCat = ui.albumCatId === 'all' ? null : getCat(ui.albumCatId);

    // 核心：相册故事线 = 我和家人所有记录（发帖 + 私密 + 就医）按指定猫自动归集的时间序列！
    const entries = dataState.records
      .filter((r) => isMyOrFamilyRecord(r) && (selectedCat ? recordBelongsToCat(r, selectedCat.id) : (r.catIds && r.catIds.length > 0)))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const memories = getDynamicMemories(selectedCat);

    const groups = [];
    const map = {};
    entries.forEach((rec) => {
      const ym = (rec.date || '2026-12').slice(0, 7).replace('-', '年') + '月';
      if (!map[ym]) {
        const age = selectedCat && selectedCat.birthDate ? calcCatAgeLabel(selectedCat.birthDate, rec.date) : '';
        const days = selectedCat && selectedCat.homeDate ? calcDaysTogether(selectedCat.homeDate) : null;
        const sub = selectedCat
          ? [selectedCat.name, age || (days ? `相伴第 ${days} 天` : '')].filter(Boolean).join(' · ')
          : `${entries.length} 条猫咪记录`;
        map[ym] = { title: ym, sub, items: [] };
        groups.push(map[ym]);
      }
      map[ym].items.push(rec);
    });

    function renderStoryMedia(rec) {
      const imgs = rec.images && rec.images.length ? rec.images : [rec.image];
      if (rec.mediaType === 'collage' && imgs.length >= 3) {
        return `
          <button class="story-collage-3" data-action="open-lightbox" data-record-id="${rec.id}" type="button">
            <img src="${escapeHtml(imgs[0])}" alt="图1" />
            <img src="${escapeHtml(imgs[1])}" alt="图2" />
            <img src="${escapeHtml(imgs[2])}" alt="图3" />
          </button>
        `;
      }
      if (rec.mediaType === 'collage' && imgs.length === 2) {
        return `
          <button class="story-collage-2" data-action="open-lightbox" data-record-id="${rec.id}" type="button">
            <img src="${escapeHtml(imgs[0])}" alt="图1" />
            <img src="${escapeHtml(imgs[1])}" alt="图2" />
          </button>
        `;
      }
      return `
        <button class="story-media-single" data-action="open-lightbox" data-record-id="${rec.id}" type="button">
          <img src="${escapeHtml(rec.image)}" alt="猫咪记录" />
          ${rec.mediaType === 'video' ? `<span class="video-dur-pill">▶ ${escapeHtml(rec.duration || '0:12')}</span>` : ''}
        </button>
      `;
    }

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:18px;font-weight:800;">相册</span>
          <div class="album-view-toggle">
            <button class="avt-btn ${ui.albumView === 'story' ? 'active' : ''}" data-action="set-album-view" data-val="story" type="button">故事线</button>
            <button class="avt-btn ${ui.albumView === 'grid' ? 'active' : ''}" data-action="set-album-view" data-val="grid" type="button">网格</button>
          </div>
        </div>
        <div class="top-right-group">
          <button style="font-size:11.5px;font-weight:700;color:var(--ink-2);" data-action="open-family" type="button">共享</button>
          ${renderCapsule(false)}
        </div>
      </div>

      <div class="cat-av-strip">
        <button class="cat-av-btn ${ui.albumCatId === 'all' ? 'active' : ''}" data-action="select-album-cat" data-cat-id="all" type="button">
          <span class="cat-av-circle all-c">全</span>
          <span>全部</span>
        </button>
        ${myCats.map((c) => `
          <button class="cat-av-btn ${ui.albumCatId === c.id ? 'active' : ''}" data-action="select-album-cat" data-cat-id="${c.id}" type="button">
            <span class="cat-av-circle"><img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" /></span>
            <span>${escapeHtml(c.name)}</span>
          </button>
        `).join('')}
      </div>

      ${selectedCat && selectedCat.ownership === 'owned' ? `
        <div class="album-cat-slimbar">
          <div>
            <strong>${escapeHtml(selectedCat.name)}</strong>
            <span>${selectedCat.birthDate ? calcCatAgeLabel(selectedCat.birthDate) + ' · ' : ''}${selectedCat.homeDate ? `相伴第 ${calcDaysTogether(selectedCat.homeDate)} 天` : getBreed(selectedCat.breedId).name}</span>
          </div>
          <button style="font-weight:700;color:#111;" data-action="open-passport" data-cat-id="${selectedCat.id}" type="button">🛂 档案/护照 ›</button>
        </div>
      ` : ''}

      <div class="phone-body">
        ${memories.length > 0 ? `
          <div class="memory-strip">
            ${memories.map((mem) => `
              <button class="memory-card" data-action="open-memory" data-mem-id="${mem.id}" type="button">
                <img src="${escapeHtml(mem.cover)}" alt="${escapeHtml(mem.title)}" />
                <div class="memory-grad"></div>
                <div class="memory-content">
                  <div class="memory-top-row">
                    <span class="memory-badge">${escapeHtml(mem.badge)}</span>
                    <span class="memory-play-chip">▶ 时光机</span>
                  </div>
                  <div>
                    <div class="memory-title">${escapeHtml(mem.title)}</div>
                    <div class="memory-sub">${escapeHtml(mem.subtitle)}</div>
                  </div>
                </div>
              </button>
            `).join('')}
          </div>
        ` : ''}

        ${entries.length === 0 ? '<div class="empty-min">发帖或记录就医/日常后，这里会自动归纳出猫咪故事线</div>' : ui.albumView === 'story' ? `
          <div class="storyline-wrap">
            ${entries.map((rec) => {
              const relatedCats = (rec.catIds || []).map((id) => getCat(id)).filter(Boolean);
              const primaryCat = relatedCats[0] || null;
              const catLabel = relatedCats.map((c) => c.name).join(' & ');
              const age = primaryCat && primaryCat.birthDate ? calcCatAgeLabel(primaryCat.birthDate, rec.date) : '';
              const dateShort = (rec.date || '').slice(5).replace('-', '月') + '日';
              const isMs = !!(rec.milestone && rec.milestone !== '日常记录');
              const isVac = rec.milestone === '🏥 就医/疫苗' || rec.milestone === '🏥 疫苗/体检';
              return `
                <article class="story-node">
                  <span class="story-dot ${isMs ? 'milestone' : ''}">${isMs ? '✦' : ''}</span>
                  <div class="story-head">
                    <span class="story-date">${escapeHtml(dateShort)}${catLabel ? ` · ${escapeHtml(catLabel)}` : ''}${age ? `（${escapeHtml(age)}）` : ''}</span>
                    ${isMs ? `<span class="story-ms-tag">${escapeHtml(rec.milestone)}</span>` : ''}
                  </div>
                  ${renderStoryMedia(rec)}
                  ${rec.title ? `<div style="margin:9px 2px 0;font-size:14px;font-weight:700;color:#111;">${escapeHtml(rec.title)}</div>` : ''}
                  ${rec.body ? `<p class="story-text" style="margin-top:${rec.title ? '4px' : '9px'};">${escapeHtml(rec.body)}</p>` : ''}
                  <div class="story-foot">
                    <span>${rec.visibility === 'public' ? '公开猫记' : '🔒 私密记录'} · ${escapeHtml(rec.authorName)}</span>
                    ${isVac && primaryCat
                      ? `<button class="story-sync-link" data-action="open-passport" data-cat-id="${primaryCat.id}" type="button">🛂 已归档至护照 ›</button>`
                      : rec.visibility === 'public'
                        ? `<button class="story-sync-link" data-action="open-post" data-record-id="${rec.id}" type="button">看互动 · ${rec.likes}赞 ›</button>`
                        : `<button style="color:var(--ink-3);" data-action="open-edit-story" data-record-id="${rec.id}" type="button">编辑</button>`
                    }
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        ` : groups.map((g) => `
          <section>
            <div class="ios-month-head">
              <strong>${escapeHtml(g.title)}</strong>
              <span>${escapeHtml(g.sub)}</span>
            </div>
            <div class="ios-grid-3">
              ${g.items.map((rec) => `
                <button class="ios-cell" data-action="open-lightbox" data-record-id="${rec.id}" type="button">
                  <img src="${escapeHtml(rec.image)}" alt="猫片" />
                  ${rec.mediaType === 'video' ? '<span style="position:absolute;right:5px;bottom:5px;font-size:9.5px;font-weight:800;color:#FFF;background:rgba(0,0,0,0.55);padding:1px 5px;border-radius:4px;">▶ ' + escapeHtml(rec.duration || '0:12') + '</span>' : ''}
                </button>
              `).join('')}
            </div>
          </section>
        `).join('')}
      </div>
      ${renderMinTabbar('album', false)}
      ${forceMemoryOverlay ? renderTimeMachinePlayer(window.CAT_DATA.timeMachineMemories[0], 0) : ''}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  function renderTimeMachinePlayer(mem, slideIdx) {
    if (!mem) return '';
    const slides = mem.slides || [];
    const idx = Math.max(0, Math.min(slideIdx, slides.length - 1));
    const slide = slides[idx];
    const memCat = mem.catId && mem.catId !== 'all' ? getCat(mem.catId) : null;
    const isRainbow = memCat && memCat.status === 'rainbow';
    return `
      <div class="tm-player">
        <img class="tm-bg" src="${escapeHtml(slide.image)}" alt="回忆画面" />
        <div class="tm-grad"></div>
        <div class="tm-ui">
          <div>
            <div class="tm-progress-bars">
              ${slides.map((_, i) => `<div class="tm-bar ${i < idx ? 'done' : i === idx ? 'active' : ''}"><div class="tm-bar-fill"></div></div>`).join('')}
            </div>
            <div class="tm-head">
              <div>
                <div style="font-size:12px;font-weight:800;">${escapeHtml(mem.badge)}</div>
                <div style="font-size:10.5px;opacity:0.72;margin-top:2px;">${isRainbow ? '✨ 喵星静谧纪念册' : escapeHtml(mem.triggerType)} · 轻点画面左右翻页</div>
              </div>
              <button style="color:#FFF;font-size:20px;padding:4px 8px;" data-action="close-memory" type="button" aria-label="关闭时光机">✕</button>
            </div>
          </div>

          <div class="tm-tap-zones">
            <button data-action="tm-prev" type="button" aria-label="上一幕"></button>
            <button data-action="tm-next" type="button" aria-label="下一幕"></button>
          </div>

          <div class="tm-caption-block">
            <span class="tm-slide-tag">${escapeHtml(slide.tag)}</span>
            <div class="tm-slide-date">${escapeHtml(slide.date)}</div>
            <p class="tm-slide-text">${escapeHtml(slide.caption)}</p>
            <div class="tm-bottom-actions">
              <button class="pbtn-ghost" data-action="open-memory-poster" data-mem-id="${escapeHtml(mem.id)}" type="button" style="height:40px;font-size:12.5px;">生成回忆长图</button>
              ${isRainbow
                ? `<button class="pbtn-solid" data-action="tm-letter" type="button" style="height:40px;font-size:12.5px;">✨ 写一句给它</button>`
                : `<button class="pbtn-solid" data-action="tm-shoot-now" data-cat-id="${escapeHtml(mem.catId)}" type="button" style="height:40px;font-size:12.5px;">今昔对比拍一张</button>`
              }
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ===== Tab 4：图鉴（卡档一体按关系分层：置顶「我家主子(含档案/护照)」 + 下方「集卡册(偶遇与好友)」 + 30种纯猫百科） =====
  function renderDexScreen(forBoard = false) {
    const litMap = getLitBreedMap();
    const litCount = Object.keys(litMap).length;
    const total = window.CAT_DATA.breeds.length;

    const ownedCards = dataState.cats.filter((c) => c.ownership === 'owned');
    const collectedCards = dataState.cats.filter((c) => c.ownership !== 'owned');
    const filteredCards = ui.cardFilter === 'all'
      ? dataState.cats
      : dataState.cats.filter((c) => c.ownership === ui.cardFilter);

    function renderPolaroidCardItem(cat) {
      const isOwned = cat.ownership === 'owned';
      const age = isOwned && cat.birthDate ? calcCatAgeLabel(cat.birthDate) : '';
      return `
        <button class="polaroid-card" data-action="open-cat" data-cat-id="${cat.id}" type="button">
          <div class="pc-img">
            <img src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
            <span class="pc-num">#${escapeHtml(cat.serialNo.replace('CAT-', ''))}</span>
            ${isOwned ? '<span class="pc-passport-tag">🛂 档案/护照</span>' : ''}
          </div>
          <div class="pc-name-row">
            <strong>${escapeHtml(cat.name)}</strong>
            <span>${isOwned ? (age || '主子') : escapeHtml(cat.sourceLabel.slice(0, 2))}</span>
          </div>
          <div class="pc-breed">${escapeHtml(getBreed(cat.breedId).name)}</div>
        </button>
      `;
    }

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <div class="top-nav-tabs">
          <button class="top-nav-tab ${ui.dexSubTab === 'cards' ? 'active' : ''}" data-action="set-dex-sub" data-val="cards" type="button">猫卡</button>
          <button class="top-nav-tab ${ui.dexSubTab === 'breeds' ? 'active' : ''}" data-action="set-dex-sub" data-val="breeds" type="button">品种</button>
        </div>
        <div class="top-right-group">
          <span style="font-size:12px;font-weight:700;color:var(--ink-2);">${litCount} / ${total}</span>
          ${renderCapsule(false)}
        </div>
      </div>

      ${ui.dexSubTab === 'cards' ? `
        <div class="sub-filter-line">
          <button class="${ui.cardFilter === 'all' ? 'active' : ''}" data-action="set-card-f" data-val="all" type="button">全部 ${dataState.cats.length}</button>
          <button class="${ui.cardFilter === 'owned' ? 'active' : ''}" data-action="set-card-f" data-val="owned" type="button">自家猫档 ${ownedCards.length}</button>
          <button class="${ui.cardFilter === 'encountered' ? 'active' : ''}" data-action="set-card-f" data-val="encountered" type="button">偶遇</button>
          <button class="${ui.cardFilter === 'friend' ? 'active' : ''}" data-action="set-card-f" data-val="friend" type="button">好友换卡</button>
        </div>
        <div class="phone-body">
          ${ui.cardFilter === 'all' ? `
            ${ownedCards.length > 0 ? `
              <div class="dex-group-head">
                <strong>我家主子 (${ownedCards.length})</strong>
                <span>卡档一体 · 含终身护照与就医档案</span>
              </div>
              <div class="card-gallery" style="padding-bottom:12px;">
                ${ownedCards.map(renderPolaroidCardItem).join('')}
              </div>
            ` : ''}
            <div class="dex-group-head">
              <strong>集卡册 · 偶遇与好友 (${collectedCards.length})</strong>
              <span>纪念相遇与互换 · 点亮品种百科</span>
            </div>
            <div class="card-gallery">
              ${collectedCards.map(renderPolaroidCardItem).join('')}
            </div>
          ` : `
            <div class="card-gallery">
              ${filteredCards.map(renderPolaroidCardItem).join('')}
            </div>
          `}
        </div>
      ` : `
        <div class="phone-body">
          <div class="breed-wall">
            ${window.CAT_DATA.breeds.map((b) => {
              const catsOf = litMap[b.id] || [];
              const isLit = catsOf.length > 0;
              return `
                <button class="bw-item ${isLit ? '' : 'locked'}" data-action="open-breed" data-breed-id="${b.id}" type="button">
                  <span class="bw-circle ${isLit ? '' : 'locked'}">
                    ${isLit ? `<img src="${escapeHtml(catsOf[0].cover)}" alt="${escapeHtml(b.name)}" />` : CAT_SILHOUETTE_SVG}
                  </span>
                  <span class="bw-name">${escapeHtml(b.name.replace('中华田园', ''))}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `}
      ${renderMinTabbar('dex', false)}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 猫卡详情页（按关系自动分层：自家主子显示终身档案/护照 + 全量故事线；偶遇/好友卡仅显示纯粹藏品信息与公开动态） =====
  function renderCatDetailScreen(catId, forBoard = false) {
    const cat = getCat(catId) || dataState.cats[0];
    const breed = getBreed(cat.breedId);
    const isOwned = cat.ownership === 'owned';
    const catRecs = dataState.records.filter((r) => recordBelongsToCat(r, cat.id) && (isOwned || r.visibility === 'public'));
    const isFollowed = dataState.followedCatIds.includes(cat.id);
    const age = cat.birthDate ? calcCatAgeLabel(cat.birthDate) : '';
    const pp = isOwned ? ensurePassport(cat) : null;
    const vacCount = isOwned
      ? catRecs.filter((r) => r.milestone === '🏥 就医/疫苗' || r.milestone === '🏥 疫苗/体检').length + (pp.vaccines ? pp.vaccines.length : 0)
      : 0;

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
        <span style="font-size:14.5px;font-weight:800;">${isOwned ? '猫咪档案与猫卡' : '收藏猫卡'}</span>
        ${renderCapsule(false)}
      </div>

      <div class="phone-body">
        <div class="cat-detail-wrap">
          <div class="cd-polaroid">
            <img src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
            <div class="cd-title">
              <h2>${escapeHtml(cat.name)}</h2>
              <button style="font-size:12px;font-weight:700;color:var(--ink-2);" data-action="open-breed" data-breed-id="${breed.id}" type="button">${escapeHtml(breed.name)} ›</button>
            </div>
            <div class="cd-meta-lines">
              <div>${escapeHtml(cat.serialNo)} · ${escapeHtml(cat.sourceLabel)}${age ? ` · ${escapeHtml(age)}` : ''}${cat.status === 'rainbow' ? ' · ✨ 在喵星' : ''}</div>
              <div>首次记录：${escapeHtml(cat.firstRecorder)}（${escapeHtml(cat.firstRecordDate)}）</div>
              ${cat.fromFriend ? `<div>收藏自好友 ${escapeHtml(cat.fromFriend)} 的微信猫卡分享</div>` : ''}
              ${cat.feature ? `<div style="margin-top:6px;color:#111;">${escapeHtml(cat.feature)}</div>` : ''}
            </div>

            ${isOwned ? `
              <button class="passport-entry-pill" data-action="open-passport" data-cat-id="${cat.id}" type="button">
                <div>
                  <strong>🛂 终身猫籍护照 · CAT PASSPORT</strong>
                  <span>${vacCount} 条就医/疫苗档案 · 上门喂猫与跨院转诊交接</span>
                </div>
                <span style="font-size:15px;opacity:0.8;">›</span>
              </button>
            ` : (cat.aiMix && cat.aiMix.length ? `
              <div style="margin-top:10px;padding:9px 11px;border-radius:11px;background:var(--bg-subtle);font-size:11.5px;color:var(--ink-2);">
                ✨ AI 血统趣味构成：${cat.aiMix.map((m) => `${m.pct}% ${escapeHtml(m.name.replace('隐藏成分：', ''))}`).join(' · ')}
              </div>
            ` : '')}
          </div>

          <div class="cd-section-title">
            <span>${isOwned ? `${escapeHtml(cat.name)}的故事线 (${catRecs.length})` : `关联公开笔记 (${catRecs.length})`}</span>
            ${isOwned ? `<button style="font-size:12px;color:var(--ink-3);font-weight:600;" data-action="jump-cat-album" data-cat-id="${cat.id}" type="button">看时间轴 ›</button>` : ''}
          </div>
          ${catRecs.length === 0 ? `<div style="font-size:12px;color:var(--ink-3);padding:8px 0;">${isOwned ? '暂无关联记录' : '暂无更多公开笔记'}</div>` : `
            <div class="ios-grid-3" style="border-radius:12px;overflow:hidden;">
              ${catRecs.slice(0, 6).map((rec) => `
                <button class="ios-cell" data-action="${rec.visibility === 'public' ? 'open-post' : 'open-lightbox'}" data-record-id="${rec.id}" type="button">
                  <img src="${escapeHtml(rec.image)}" alt="猫片" />
                </button>
              `).join('')}
            </div>
          `}
        </div>
      </div>

      <div class="sticky-actions">
        ${!isOwned ? `<button class="btn-icon-pill" data-action="toggle-follow-cat" data-cat-id="${cat.id}" type="button">${isFollowed ? '★ 已追更' : '☆ 追更'}</button>` : ''}
        <button class="btn-soft" data-action="share-cat" data-cat-id="${cat.id}" type="button">换卡分享</button>
        ${cat.ownership !== 'friend'
          ? `<button class="btn-black" data-action="shoot-for-cat" data-cat-id="${cat.id}" type="button">记一笔</button>`
          : `<button class="btn-black" data-action="open-breed" data-breed-id="${breed.id}" type="button">看品种百科</button>`
        }
      </div>
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 终身猫籍护照页 =====
  function renderCatPassportScreen(catId, forBoard = false) {
    const cat = getCat(catId) || dataState.cats[0];
    const breed = getBreed(cat.breedId);
    const pp = ensurePassport(cat);
    const age = cat.birthDate ? calcCatAgeLabel(cat.birthDate) : '未知';
    const days = cat.homeDate ? calcDaysTogether(cat.homeDate) : null;
    const isRainbow = cat.status === 'rainbow';

    const storyVaccines = dataState.records
      .filter((r) => recordBelongsToCat(r, cat.id) && (r.milestone === '🏥 就医/疫苗' || r.milestone === '🏥 疫苗/体检'))
      .map((r) => ({ date: r.date, title: r.title || '就医 / 疫苗留档', detail: r.body, recordId: r.id, thumb: r.image }));

    const allHealthLogs = [
      ...storyVaccines,
      ...(pp.vaccines || []).map((v) => ({ date: v.date, title: v.title, detail: v.detail, recordId: null, thumb: null }))
    ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
        <div class="top-right-group">
          <button style="font-size:12px;font-weight:700;color:var(--ink-2);" data-action="open-edit-passport" data-cat-id="${cat.id}" type="button">编辑</button>
          ${renderCapsule(false)}
        </div>
      </div>

      <div class="phone-body">
        <div class="passport-page">
          <div class="passport-booklet">
            <div class="pp-banner">
              <div class="pp-banner-left">
                <span class="pp-eyebrow">CAT PASSPORT · 终身猫籍护照</span>
                <span class="pp-banner-title">${escapeHtml(cat.serialNo)}</span>
              </div>
              <button class="pp-status-toggle ${isRainbow ? 'rainbow' : ''}" data-action="toggle-cat-status" data-cat-id="${cat.id}" type="button">
                ${isRainbow ? '✨ 在喵星' : '● 在身边'}
              </button>
            </div>

            <div class="pp-id-block">
              <img class="pp-photo" src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
              <div class="pp-fields">
                <div class="pp-field"><label>NAME 姓名</label><strong>${escapeHtml(cat.name)}</strong></div>
                <div class="pp-field"><label>BREED 品种</label><strong>${escapeHtml(breed.name.replace('中华田园', ''))}</strong></div>
                <div class="pp-field"><label>AGE 宠龄</label><strong>${escapeHtml(age)}</strong></div>
                <div class="pp-field"><label>WEIGHT 体重</label><strong>${escapeHtml(pp.weight)}</strong></div>
                <div class="pp-field full"><label>SEX & STATUS 性别 / 相伴</label><strong>${escapeHtml(cat.gender || '猫咪')}${days ? ` · 到家第 ${days} 天` : ''}</strong></div>
              </div>
            </div>

            <div class="pp-section">
              <div class="pp-sec-head">
                <strong>上门喂猫 / 寄养交接说明</strong>
                <span>不绑医院 · 随猫终身</span>
              </div>
              <div class="pp-care-item"><b>饮食习惯</b>${escapeHtml(pp.diet)}</div>
              <div class="pp-care-item"><b>性格禁忌</b>${escapeHtml(pp.personality)}</div>
              <div class="pp-care-item"><b>日常照护</b>${escapeHtml(pp.careNote)}</div>
              <div class="pp-care-item"><b>常驻医院</b>${escapeHtml(pp.vetHospital)}</div>
            </div>

            <div class="pp-section">
              <div class="pp-sec-head">
                <strong>🏥 跨院就医与疫苗档案 (${allHealthLogs.length})</strong>
                <button style="font-size:11px;font-weight:700;color:#111;" data-action="shoot-vaccine-for-cat" data-cat-id="${cat.id}" type="button">+ 记一条</button>
              </div>
              ${allHealthLogs.length === 0 ? '<div style="font-size:12px;color:var(--ink-3);">记录时选择「🏥 就医/疫苗」即自动归档至此</div>' : allHealthLogs.map((v) => `
                <div class="pp-vac-row">
                  <div class="pp-vac-left">
                    <strong>${escapeHtml(v.title)}</strong>
                    <span>${escapeHtml(v.detail)}</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                    <span class="pp-vac-date">${escapeHtml(v.date)}</span>
                    ${v.thumb ? `<button data-action="open-lightbox" data-record-id="${v.recordId}" type="button"><img class="pp-vac-thumb" src="${escapeHtml(v.thumb)}" alt="单据" /></button>` : ''}
                  </div>
                </div>
              `).join('')}
            </div>

            <div class="pp-mrz">P&lt;MOWO&lt;${escapeHtml(cat.serialNo.replace('-', ''))}&lt;&lt;${escapeHtml(breed.id.toUpperCase())}&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div>
          </div>
        </div>
      </div>

      <div class="sticky-actions">
        <button class="btn-soft" data-action="open-handoff-card" data-cat-id="${cat.id}" type="button">生成交接长图</button>
        <button class="btn-black" data-action="share-passport-wx" data-cat-id="${cat.id}" type="button">发给宠托师 / 医生</button>
      </div>
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 品种详情 =====
  function renderBreedDetailScreen(breedId, forBoard = false) {
    const breed = getBreed(breedId);
    const catsOf = getLitBreedMap()[breed.id] || [];
    const isLit = catsOf.length > 0;
    const traits = [
      ['亲人度', breed.traits.friendly],
      ['粘人度', breed.traits.clingy],
      ['新手友好', breed.traits.beginner],
      ['活跃度', breed.traits.active],
      ['掉毛度', breed.traits.shedding]
    ];

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
        ${renderCapsule(false)}
      </div>

      <div class="phone-body">
        <div class="cat-detail-wrap">
          <div style="text-align:center;padding:8px 0 18px;">
            <div class="bw-circle ${isLit ? '' : 'locked'}" style="width:94px;height:94px;margin:0 auto 12px;">
              ${isLit ? `<img src="${escapeHtml(catsOf[0].cover)}" alt="${escapeHtml(breed.name)}" />` : CAT_SILHOUETTE_SVG}
            </div>
            <h2 style="margin:0;font-size:20px;font-weight:800;">${escapeHtml(breed.name)}</h2>
            <p style="margin:4px 0 0;font-size:12px;color:var(--ink-3);">${escapeHtml(breed.en)} · ${isLit ? `已收录 ${catsOf.length} 只` : '待点亮'}</p>
            <p style="margin:12px 0 0;font-size:13.5px;color:#222;">“${escapeHtml(breed.tagline)}”</p>
          </div>

          <div style="padding:14px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-bottom:14px;">
            ${traits.map(([label, val]) => `
              <div class="trait-row">
                <span style="color:var(--ink-2);font-weight:600;">${label}</span>
                <div class="trait-dots">${[1,2,3,4,5].map((n) => `<span class="trait-dot ${n <= val ? 'on' : ''}"></span>`).join('')}</div>
                <span style="text-align:right;font-weight:700;">${val}/5</span>
              </div>
            `).join('')}
          </div>

          <div style="font-size:13px;line-height:1.65;color:var(--ink-2);margin-bottom:16px;">
            <strong style="color:#111;">特征：</strong>${escapeHtml(breed.markers)}<br/>
            <strong style="color:#111;">性格：</strong>${escapeHtml(breed.temperament)}
          </div>

          ${isLit ? `
            <div class="cd-section-title"><span>我的${escapeHtml(breed.name)}</span></div>
            <div class="card-gallery" style="padding:0;">
              ${catsOf.map((cat) => `
                <button class="polaroid-card" data-action="open-cat" data-cat-id="${cat.id}" type="button">
                  <div class="pc-img"><img src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" /></div>
                  <div class="pc-name-row"><strong>${escapeHtml(cat.name)}</strong><span>${escapeHtml(cat.serialNo)}</span></div>
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>

      <div class="sticky-actions">
        <button class="btn-black" data-action="shoot-for-breed" data-breed-id="${breed.id}" type="button">去拍一只${escapeHtml(breed.name.replace('中华田园', ''))}点亮图鉴</button>
      </div>
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== Tab 5：我的（以「人」为主体的个人中心 + 顶部基本信息内嵌「我的猫咪（N只）」展区 + 对外公开笔记/收藏） =====
  function renderProfileScreen(forBoard = false) {
    const me = window.CAT_DATA.currentUser;
    const ownedCats = dataState.cats.filter((c) => c.ownership === 'owned');
    const myPublicPosts = dataState.records.filter((r) => r.authorId === me.id && r.visibility === 'public');
    const collects = dataState.records.filter((r) => r.collected);
    const likes = myPublicPosts.reduce((s, r) => s + r.likes + r.collects, 0);

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="open-drawer" type="button" aria-label="设置与家庭共享">☰</button>
        ${renderCapsule(false)}
      </div>

      <div class="phone-body">
        <div class="profile-person-card">
          <div class="ph-row">
            <div class="ph-av">${escapeHtml(me.avatarText)}</div>
            <div class="ph-info">
              <h2>${escapeHtml(me.nickname)}</h2>
              <p>MOWO 号：${escapeHtml(me.mowoId)} · IP 属地${escapeHtml(me.city)}</p>
            </div>
          </div>

          <p class="pp-user-bio">在日常光影里认真记录小猫的每一年 🐾</p>

          <div class="ph-stats">
            <div class="ph-stat"><strong>${dataState.followedAuthorIds.length}</strong><span>关注</span></div>
            <div class="ph-stat"><strong>${dataState.followedCatIds.length}</strong><span>追更的猫</span></div>
            <div class="ph-stat"><strong>86</strong><span>粉丝</span></div>
            <div class="ph-stat"><strong>${likes}</strong><span>获赞与收藏</span></div>
          </div>

          <!-- 顶部基本信息内嵌：已有猫咪区域（清晰展示养了多少只猫，点猫进入对应猫卡与档案） -->
          <div class="my-cats-box">
            <div class="mcb-head">
              <strong>我的猫咪 <span class="mcb-count-pill">${ownedCats.length}只</span></strong>
              <button style="font-size:11px;color:var(--ink-3);font-weight:600;" data-jump="dex-cards" type="button">全部猫卡 (${dataState.cats.length}) ›</button>
            </div>
            <div class="mcb-scroll">
              ${ownedCats.map((c) => {
                const age = c.birthDate ? calcCatAgeLabel(c.birthDate) : '自家主子';
                return `
                  <button class="mcb-cat-item" data-action="open-cat" data-cat-id="${c.id}" type="button">
                    <img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" />
                    <div class="mcb-cat-meta">
                      <strong>${escapeHtml(c.name)}</strong>
                      <span>${escapeHtml(getBreed(c.breedId).name.replace('中华田园', ''))} · ${escapeHtml(age)}</span>
                    </div>
                  </button>
                `;
              }).join('')}
              <button class="mcb-add-cat" data-action="add-owned-cat" type="button">+ 添加猫咪</button>
            </div>
          </div>
        </div>

        <div class="sub-filter-line" style="border-bottom:1px solid var(--line);margin-bottom:8px;padding-top:10px;">
          <button class="${ui.profileSubTab === 'posts' ? 'active' : ''}" data-action="set-prof-sub" data-val="posts" type="button">笔记 ${myPublicPosts.length}</button>
          <button class="${ui.profileSubTab === 'collects' ? 'active' : ''}" data-action="set-prof-sub" data-val="collects" type="button">收藏 ${collects.length}</button>
        </div>

        ${ui.profileSubTab === 'posts' ? `
          ${myPublicPosts.length === 0 ? '<div class="empty-min">还没有公开发布的猫记（私密记录已归档在「相册」）</div>' : `
            <div class="xhs-grid">
              ${myPublicPosts.map((rec, idx) => `
                <article class="xhs-card" data-action="open-post" data-record-id="${rec.id}">
                  <div class="xhs-img-box ${idx % 2 === 0 ? 'sq' : 'tall'}">
                    <img src="${escapeHtml(rec.image)}" alt="笔记" />
                  </div>
                  <div class="xhs-title">${escapeHtml(rec.title || rec.body)}</div>
                  <div class="xhs-meta"><span>${escapeHtml(rec.date)}</span><span>♡ ${rec.likes}</span></div>
                </article>
              `).join('')}
            </div>
          `}
        ` : `
          <div class="xhs-grid">
            ${collects.length === 0 ? '<div class="empty-min" style="grid-column:1/-1;">还没有收藏的猫咪笔记</div>' : collects.map((rec) => `
              <article class="xhs-card" data-action="open-post" data-record-id="${rec.id}">
                <div class="xhs-img-box sq"><img src="${escapeHtml(rec.image)}" alt="收藏" /></div>
                <div class="xhs-title">${escapeHtml(rec.title || rec.body)}</div>
                <div class="xhs-meta"><span>${escapeHtml(rec.authorName)}</span><span>🐾 ${rec.collects}</span></div>
              </article>
            `).join('')}
          </div>
        `}
      </div>
      ${renderMinTabbar('profile', false)}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 他人主页（同样以「人」为主 + 顶部展示 TA 养的猫咪区域 + TA 的公开笔记） =====
  function renderAuthorProfileScreen(authorId, forBoard = false) {
    if (authorId === window.CAT_DATA.currentUser.id) return renderProfileScreen(forBoard);
    const author = AUTHOR_PROFILES[authorId] || {
      id: authorId, nickname: '猫友', avatarText: '猫', color: '#111', city: '杭州', bio: '热爱记录猫咪日常。', fans: 32, catIds: []
    };
    const authorCats = (author.catIds || []).map((id) => getCat(id)).filter(Boolean);
    const authorPosts = dataState.records.filter((r) => r.authorId === authorId && r.visibility === 'public');
    const totalLikes = authorPosts.reduce((s, r) => s + r.likes + r.collects, 0);
    const isFollowing = dataState.followedAuthorIds.includes(authorId);

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
        <div class="top-right-group">
          <button class="follow-btn-min ${isFollowing ? 'on' : ''}" data-action="toggle-follow-author" data-author-id="${authorId}" type="button">${isFollowing ? '已关注' : '+ 关注'}</button>
          ${renderCapsule(false)}
        </div>
      </div>

      <div class="phone-body">
        <div class="profile-person-card">
          <div class="ph-row">
            <div class="ph-av" style="background:${author.color};">${escapeHtml(author.avatarText)}</div>
            <div class="ph-info">
              <h2>${escapeHtml(author.nickname)}</h2>
              <p>IP 属地${escapeHtml(author.city)} · 养猫创作人</p>
            </div>
          </div>

          <p class="pp-user-bio">${escapeHtml(author.bio)}</p>

          <div class="ph-stats">
            <div class="ph-stat"><strong>${author.fans}</strong><span>粉丝</span></div>
            <div class="ph-stat"><strong>${totalLikes}</strong><span>获赞与收藏</span></div>
            <div class="ph-stat"><strong>${authorCats.length}</strong><span>养猫数</span></div>
          </div>

          <div class="my-cats-box">
            <div class="mcb-head">
              <strong>TA 的猫咪 <span class="mcb-count-pill">${authorCats.length}只</span></strong>
              <span>${authorCats.length ? '点猫可看猫卡或追更' : '云吸猫创作者'}</span>
            </div>
            ${authorCats.length ? `
              <div class="mcb-scroll">
                ${authorCats.map((c) => `
                  <button class="mcb-cat-item" data-action="open-cat" data-cat-id="${c.id}" type="button">
                    <img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" />
                    <div class="mcb-cat-meta">
                      <strong>${escapeHtml(c.name)}</strong>
                      <span>${escapeHtml(getBreed(c.breedId).name.replace('中华田园', ''))}</span>
                    </div>
                  </button>
                `).join('')}
              </div>
            ` : '<div style="font-size:11.5px;color:var(--ink-3);">暂未公开绑定自家猫咪档案</div>'}
          </div>
        </div>

        <div class="sub-filter-line" style="border-bottom:1px solid var(--line);margin-bottom:8px;padding-top:10px;">
          <button class="active" type="button">TA 的笔记 ${authorPosts.length}</button>
        </div>

        <div class="xhs-grid">
          ${authorPosts.map((rec, idx) => `
            <article class="xhs-card" data-action="open-post" data-record-id="${rec.id}">
              <div class="xhs-img-box ${idx % 2 === 0 ? 'sq' : 'tall'}"><img src="${escapeHtml(rec.image)}" alt="笔记" /></div>
              <div class="xhs-title">${escapeHtml(rec.title || rec.body)}</div>
              <div class="xhs-meta"><span>${escapeHtml(rec.date)}</span><span>♡ ${rec.likes}</span></div>
            </article>
          `).join('')}
        </div>
      </div>
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 全局轻弹层 =====
  function renderGlobalOverlays() {
    let html = '';

    if (ui.activeMemoryId) {
      const mem = getDynamicMemories(null).find((m) => m.id === ui.activeMemoryId);
      if (mem) html += renderTimeMachinePlayer(mem, ui.activeMemorySlide);
    }

    if (ui.mintContext) {
      html += renderMintOverlay(ui.mintContext);
    }

    if (ui.modal) {
      const { type, payload } = ui.modal;

      if (type === 'lightbox') {
        const rec = getRecord(payload.recordId);
        if (rec) {
          const cat = rec.catIds && rec.catIds[0] ? getCat(rec.catIds[0]) : null;
          const age = cat && cat.birthDate ? calcCatAgeLabel(cat.birthDate, rec.date) : '';
          html += `
            <div class="overlay-mask lightbox" data-action="close-modal">
              <div style="display:flex;justify-content:space-between;align-items:center;" data-stop="1">
                <button style="color:#FFF;font-size:20px;padding:4px 8px;" data-action="close-modal-btn" type="button">✕</button>
                <span style="font-size:12.5px;font-weight:700;">${cat ? escapeHtml(cat.name) : ''} ${age ? `· ${escapeHtml(age)}` : ''}</span>
                <span style="font-size:11.5px;opacity:0.65;">${escapeHtml(rec.date)}</span>
              </div>
              <img src="${escapeHtml(rec.image)}" style="width:100%;max-height:60%;object-fit:contain;border-radius:12px;" data-stop="1" alt="原图" />
              <div data-stop="1">
                ${rec.milestone ? `<span class="tm-slide-tag" style="margin-bottom:6px;">${escapeHtml(rec.milestone)}</span>` : ''}
                ${rec.title ? `<div style="font-size:14.5px;font-weight:700;margin-bottom:4px;">${escapeHtml(rec.title)}</div>` : ''}
                <p style="margin:0 0 12px;font-size:13px;color:rgba(255,255,255,0.86);line-height:1.5;">${escapeHtml(rec.body || '')}</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button class="pbtn-solid" data-action="open-edit-story" data-record-id="${rec.id}" type="button" style="flex:1;height:38px;font-size:12px;">编辑记录</button>
                  <button class="pbtn-ghost" data-action="toggle-record-vis" data-record-id="${rec.id}" type="button" style="flex:1;height:38px;font-size:12px;">${rec.visibility === 'public' ? '转为私密' : '公开到猫记'}</button>
                  ${cat ? `<button class="pbtn-ghost" data-action="set-cover" data-record-id="${rec.id}" type="button" style="padding:0 12px;height:38px;font-size:12px;">设封面</button>` : ''}
                  <button class="pbtn-ghost" data-action="del-record" data-record-id="${rec.id}" type="button" style="padding:0 12px;height:38px;font-size:12px;color:#FCA5A5;">删</button>
                </div>
              </div>
            </div>
          `;
        }
      }

      if (type === 'edit-story') {
        const rec = getRecord(payload.recordId);
        if (rec) {
          html += `
            <div class="overlay-mask" data-action="close-modal">
              <form class="sheet-white" data-action="save-edit-story" data-record-id="${rec.id}" data-stop="1">
                <div class="sheet-bar"></div>
                <strong style="font-size:15px;display:block;margin-bottom:12px;">编辑这条猫咪记录</strong>
                <div class="sheet-field"><label>标题（选填）</label><input class="sheet-input" name="title" value="${escapeHtml(rec.title || '')}" /></div>
                <div class="sheet-field"><label>拍摄日期</label><input class="sheet-input" name="date" type="date" value="${escapeHtml(rec.date)}" /></div>
                <div class="sheet-field">
                  <label>时刻印记（选「🏥 就医/疫苗」自动同步进护照）</label>
                  <select class="sheet-input" name="milestone">
                    ${RECORD_TYPES.map((m) => `<option value="${escapeHtml(m === '日常记录' ? '' : m)}" ${(rec.milestone || '') === (m === '日常记录' ? '' : m) ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('')}
                  </select>
                </div>
                <div class="sheet-field"><label>正文内容</label><textarea class="sheet-input" name="body" rows="3">${escapeHtml(rec.body || '')}</textarea></div>
                <div style="display:flex;gap:8px;margin-top:12px;">
                  <button class="btn-soft" data-action="close-modal-btn" type="button">取消</button>
                  <button class="btn-black" type="submit">保存更新</button>
                </div>
              </form>
            </div>
          `;
        }
      }

      if (type === 'edit-passport') {
        const cat = getCat(payload.catId);
        if (cat) {
          const pp = ensurePassport(cat);
          html += `
            <div class="overlay-mask" data-action="close-modal">
              <form class="sheet-white" data-action="save-edit-passport" data-cat-id="${cat.id}" data-stop="1">
                <div class="sheet-bar"></div>
                <strong style="font-size:15px;display:block;margin-bottom:12px;">编辑「${escapeHtml(cat.name)}」护照信息</strong>
                <div class="sheet-field"><label>当前体重</label><input class="sheet-input" name="weight" value="${escapeHtml(pp.weight)}" /></div>
                <div class="sheet-field"><label>饮食习惯</label><input class="sheet-input" name="diet" value="${escapeHtml(pp.diet)}" /></div>
                <div class="sheet-field"><label>性格与禁忌</label><input class="sheet-input" name="personality" value="${escapeHtml(pp.personality)}" /></div>
                <div class="sheet-field"><label>日常照护</label><input class="sheet-input" name="careNote" value="${escapeHtml(pp.careNote)}" /></div>
                <div class="sheet-field"><label>常驻医院</label><input class="sheet-input" name="vetHospital" value="${escapeHtml(pp.vetHospital)}" /></div>
                <div style="display:flex;gap:8px;margin-top:12px;">
                  <button class="btn-soft" data-action="close-modal-btn" type="button">取消</button>
                  <button class="btn-black" type="submit">保存护照</button>
                </div>
              </form>
            </div>
          `;
        }
      }

      if (type === 'handoff-card') {
        const cat = getCat(payload.catId);
        if (cat) {
          const pp = ensurePassport(cat);
          html += `
            <div class="overlay-mask center" data-action="close-modal">
              <div class="modal-white" data-stop="1" style="text-align:left;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span style="font-size:11px;font-weight:800;letter-spacing:0.8px;color:var(--ink-3);">上门喂猫 / 寄养交接长图</span>
                  <span style="font-size:10.5px;color:#16A34A;font-weight:700;">已隐去精确地址</span>
                </div>
                <div class="wx-card-mock" style="margin:6px 0 12px;">
                  <div style="display:flex;gap:10px;align-items:center;margin-bottom:8px;">
                    <img src="${escapeHtml(cat.cover)}" style="width:52px;height:52px;border-radius:10px;margin:0;object-fit:cover;" alt="${escapeHtml(cat.name)}" />
                    <div>
                      <strong style="font-size:15px;">${escapeHtml(cat.name)} · ${escapeHtml(pp.weight)}</strong>
                      <div style="font-size:11px;color:var(--ink-2);">${escapeHtml(cat.serialNo)} · ${escapeHtml(cat.gender || '家养猫')}</div>
                    </div>
                  </div>
                  <div style="font-size:11.5px;line-height:1.55;color:#222;">
                    <div><strong>🍚 饮食：</strong>${escapeHtml(pp.diet)}</div>
                    <div><strong>⚠️ 禁忌：</strong>${escapeHtml(pp.personality)}</div>
                    <div><strong>🏥 医院：</strong>${escapeHtml(pp.vetHospital)}</div>
                  </div>
                  <div class="mp-footer">
                    <span>MOWO 终身猫籍护照 · 扫码制作你家猫的护照</span>
                    <span class="mp-qr-mock">码</span>
                  </div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button class="btn-soft" data-action="close-modal-btn" type="button">关闭</button>
                  <button class="btn-black" data-action="save-handoff-toast" type="button">保存发给宠托师</button>
                </div>
              </div>
            </div>
          `;
        }
      }

      if (type === 'memory-poster') {
        const mem = getDynamicMemories(null).find((m) => m.id === payload.memId) || window.CAT_DATA.timeMachineMemories[0];
        const s1 = mem.slides[0];
        const s2 = mem.slides[mem.slides.length - 1] || s1;
        html += `
          <div class="overlay-mask center" data-action="close-modal">
            <div class="modal-white" data-stop="1">
              <div style="font-size:11px;font-weight:800;color:var(--ink-3);letter-spacing:1px;">时光机回忆长图 · 朋友圈/小红书直出</div>
              <div class="memory-poster-card">
                <div style="font-size:11px;font-weight:700;color:var(--ink-2);">${escapeHtml(mem.badge)}</div>
                <strong style="display:block;font-size:15px;margin-top:3px;">${escapeHtml(mem.title)}</strong>
                <div class="mp-pair">
                  <div class="mp-frame"><img src="${escapeHtml(s1.image)}" alt="那时" /><span>${escapeHtml(s1.date.slice(0, 10))}</span></div>
                  <div class="mp-frame"><img src="${escapeHtml(s2.image)}" alt="如今" /><span>${escapeHtml(s2.date.slice(0, 10))}</span></div>
                </div>
                <div style="font-size:11.5px;color:#333;line-height:1.5;">“${escapeHtml(s2.caption)}”</div>
                <div class="mp-footer">
                  <span>MOWO 纯猫时光机 · 记录猫的一生故事</span>
                  <span class="mp-qr-mock">码</span>
                </div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">返回</button>
                <button class="btn-black" data-action="save-memory-poster-toast" type="button">保存到手机</button>
              </div>
            </div>
          </div>
        `;
      }

      if (type === 'share-cat') {
        const cat = getCat(payload.catId);
        if (cat) {
          html += `
            <div class="overlay-mask" data-action="close-modal">
              <div class="sheet-white" data-stop="1">
                <div class="sheet-bar"></div>
                <strong style="font-size:15px;">发给微信好友 / 养猫群换卡</strong>
                <div class="wx-card-mock">
                  <div style="font-size:11px;color:var(--ink-3);">MOWO 纯猫图鉴</div>
                  <div style="font-size:13.5px;font-weight:700;margin-top:4px;">送你一张「${escapeHtml(cat.name)}」的专属猫卡（${escapeHtml(cat.serialNo)}），来换卡点亮图鉴！</div>
                  <img src="${escapeHtml(cat.cover)}" alt="分享" />
                  <div style="font-size:10.5px;color:var(--ink-3);">首次记录者：${escapeHtml(cat.firstRecorder)} · 已清除 EXIF 定位</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button class="btn-soft" data-action="save-poster" type="button">存拍立得海报</button>
                  <button class="btn-black" data-action="send-wx-share" type="button">转发微信好友</button>
                </div>
              </div>
            </div>
          `;
        }
      }

      if (type === 'incoming-gift') {
        const g = window.CAT_DATA.incomingFriendGift;
        const exists = dataState.cats.some((c) => c.id === g.id);
        html += `
          <div class="overlay-mask center" data-action="close-modal">
            <div class="modal-white" data-stop="1">
              <div style="font-size:12px;font-weight:700;color:var(--ink-2);">🎁 群友「${escapeHtml(g.fromFriend)}」给你发来一张猫卡</div>
              <div class="wx-card-mock">
                <img src="${escapeHtml(g.cover)}" alt="${escapeHtml(g.name)}" style="margin-top:0;" />
                <strong style="font-size:15px;">${escapeHtml(g.name)} · ${escapeHtml(getBreed(g.breedId).name)}</strong>
                <div style="font-size:11.5px;color:var(--ink-2);margin-top:3px;">${escapeHtml(g.feature)}</div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">稍后</button>
                <button class="btn-black" data-action="accept-gift" type="button">${exists ? '已在图鉴中' : '收入图鉴并点亮品种'}</button>
              </div>
            </div>
          </div>
        `;
      }

      if (type === 'unlocked') {
        const { breed, cat, fromFriend } = payload;
        const myOwned = dataState.cats.filter((c) => c.ownership !== 'friend').slice(0, 3);
        html += `
          <div class="overlay-mask center" data-action="close-modal">
            <div class="modal-white" data-stop="1">
              <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;color:var(--ink-3);">NEW BREED UNLOCKED</div>
              <h3 style="margin:6px 0 12px;font-size:19px;font-weight:800;">点亮新品种：${escapeHtml(breed.name)}</h3>
              <img src="${escapeHtml(cat.cover)}" style="width:110px;height:110px;border-radius:50%;object-fit:cover;margin:0 auto 10px;box-shadow:0 8px 20px rgba(0,0,0,0.12);" alt="新品种" />
              <p style="font-size:12.5px;color:var(--ink-2);margin:0 0 12px;">已收下 ${escapeHtml(cat.serialNo)} 专属猫卡，品种图鉴进度 +1</p>
              ${fromFriend && myOwned.length ? `
                <div class="return-gift-bar">
                  <div style="font-size:11.5px;font-weight:700;color:#111;">礼尚往来：回赠一张我的猫卡给「${escapeHtml(fromFriend)}」</div>
                  <div class="return-gift-list">
                    ${myOwned.map((mc) => `
                      <button class="rg-chip" data-action="send-return-gift" data-cat-name="${escapeHtml(mc.name)}" data-friend="${escapeHtml(fromFriend)}" type="button">
                        <img src="${escapeHtml(mc.cover)}" alt="${escapeHtml(mc.name)}" />
                        <span>回赠 ${escapeHtml(mc.name)}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
              <div style="display:flex;gap:8px;margin-top:14px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">好的</button>
                <button class="btn-black" data-action="go-breeds" type="button">看品种图鉴</button>
              </div>
            </div>
          </div>
        `;
      }

      if (type === 'family') {
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;">家庭共创相册</strong>
              <p style="font-size:12px;color:var(--ink-3);margin:4px 0 12px;">邀请伴侣或家人加入，共同记录同一只自家猫咪的成长故事线</p>
              ${dataState.familyMembers.map((m) => `
                <div class="drawer-row"><span>${escapeHtml(m.nickname)}</span><small>${escapeHtml(m.role)}</small></div>
              `).join('')}
              <button class="btn-black" data-action="invite-family" type="button" style="width:100%;margin-top:14px;">通过微信邀请家人</button>
            </div>
          </div>
        `;
      }

      if (type === 'drawer') {
        const usedMb = (dataState.records.filter(isMyOrFamilyRecord).length * 0.35 + 12.4).toFixed(1);
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:8px;">相册、共享与测试</strong>
              <div class="drawer-row"><span>☁️ 云相册空间</span><small>${usedMb} MB / 500 MB</small></div>
              <button class="drawer-row" data-action="open-family" type="button"><span>👨‍👩‍👧 家庭共创相册</span><small>${dataState.familyMembers.length} 人 ›</small></button>
              <button class="drawer-row" data-action="open-exchange-logs" type="button"><span>🃏 好友猫卡互换记录</span><small>${dataState.exchangeLogs.length} 条 ›</small></button>
              <button class="drawer-row" data-action="export-all" type="button"><span>📦 导出全部原图与护照</span><small>数据永不绑架 ›</small></button>
              <button class="drawer-row" data-action="mobile-sim-gift" type="button"><span>🎁 模拟收到群友猫卡</span><small>手机端体验换卡 ›</small></button>
              <button class="drawer-row" data-action="mobile-reset-demo" type="button"><span>🔄 重置全部演示数据</span><small>恢复初始状态 ›</small></button>
            </div>
          </div>
        `;
      }

      if (type === 'exchange-logs') {
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:8px;">好友猫卡互换记录 (${dataState.exchangeLogs.length})</strong>
              ${dataState.exchangeLogs.map((ex) => `
                <div class="drawer-row">
                  <span>🃏 ${escapeHtml(ex.catName)}（${escapeHtml(ex.serialNo)}）· ${escapeHtml(ex.friend)}</span>
                  <small>${escapeHtml(ex.direction || '互换')} · ${escapeHtml(ex.date)}</small>
                </div>
              `).join('')}
              <button class="btn-soft" data-action="close-modal-btn" type="button" style="width:100%;margin-top:12px;">关闭</button>
            </div>
          </div>
        `;
      }
    }

    if (ui.toastText) {
      html += `<div class="toast-pill">${escapeHtml(ui.toastText)}</div>`;
    }
    return html;
  }

  // ===== 主路由 =====
  function renderActivePhone() {
    if (ui.viewStack.length > 0) {
      const top = ui.viewStack[ui.viewStack.length - 1];
      if (top.name === 'compose') return renderComposeScreen();
      if (top.name === 'post-detail') return renderPostDetailScreen(top.params.recordId);
      if (top.name === 'author-profile') return renderAuthorProfileScreen(top.params.authorId);
      if (top.name === 'cat-detail') return renderCatDetailScreen(top.params.catId);
      if (top.name === 'cat-passport') return renderCatPassportScreen(top.params.catId);
      if (top.name === 'breed-detail') return renderBreedDetailScreen(top.params.breedId);
    }
    if (ui.activeTab === 'feed') return renderFeedScreen();
    if (ui.activeTab === 'album') return renderAlbumScreen();
    if (ui.activeTab === 'dex') return renderDexScreen();
    if (ui.activeTab === 'profile') return renderProfileScreen();
    return renderCameraFullScreen();
  }

  // ===== 8 屏 UI 总画板 =====
  function renderBoardView() {
    const snap = { feedChannel: ui.feedChannel, albumCatId: ui.albumCatId, albumView: ui.albumView, dexSubTab: ui.dexSubTab, searchOpen: ui.searchOpen };
    ui.feedChannel = 'discover';
    ui.searchOpen = false;
    const mockCompose = {
      images: ['./assets/cat-orange.jpg', './assets/cat-ragdoll.jpg'],
      mediaType: 'collage',
      title: '下午四点的窗台黄金光',
      body: '阿橘和年糕贴在一起晒太阳，太治愈了！',
      tags: ['日常', '睡姿'],
      catIds: ['cat_1', 'cat_2'],
      milestone: '✦ 第一次',
      date: formatToday(),
      visibility: 'public',
      ai: buildAiForPhoto(false, 'orange')
    };
    const screens = [
      { label: '1. Step 1 · 全屏拍猫（只管取景）', html: renderCameraFullScreen(true) },
      { label: '2. Step 2 · 小红书式纯白发布页', html: renderComposeScreen({ forBoard: true, mockCompose }) },
      { label: '3. 猫记 · 无边框纯白小红书流', html: renderFeedScreen(true) },
      { label: '4. 相册 · 自动归纳单猫故事线', html: (() => { ui.albumCatId = 'cat_1'; ui.albumView = 'story'; return renderAlbumScreen(true, false); })() },
      { label: '5. 图鉴 · 自家猫档 vs 集卡册分层', html: (() => { ui.dexSubTab = 'cards'; ui.cardFilter = 'all'; return renderDexScreen(true); })() },
      { label: '6. 终身猫籍护照（跨院就医与交接）', html: renderCatPassportScreen('cat_1', true) },
      { label: '7. 图鉴 · 30 种纯猫圆徽章墙', html: (() => { ui.dexSubTab = 'breeds'; return renderDexScreen(true); })() },
      { label: '8. 我的 · 人本主页 + 我的猫咪区', html: renderProfileScreen(true) }
    ];
    Object.assign(ui, snap);

    return `
      <div class="board-intro">
        <div>
          <h2>MOWO · 记录驱动全链路 MVP（5 个 2 字菜单 · 8 屏总画板）</h2>
          <p>猫记 · 相册 · [拍猫] · 图鉴 · 我的 —— 拍摄、发帖、猫卡分步解耦，每步只核心做一件事。</p>
        </div>
        <button class="ctrl-pill dark" data-action="back-interactive" type="button">返回交互体验</button>
      </div>
      <div class="board-grid">
        ${screens.map((s) => `
          <div class="board-slot">
            <span class="board-label">${escapeHtml(s.label)}</span>
            <div class="board-phone">${s.html}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function render() {
    const iStage = document.getElementById('interactiveStage');
    const bStage = document.getElementById('boardStage');
    const btnI = document.getElementById('btnModeInteractive');
    const btnB = document.getElementById('btnModeBoard');

    if (ui.mode === 'board') {
      iStage.style.display = 'none';
      bStage.style.display = 'block';
      btnI.classList.remove('active');
      btnB.classList.add('active');
      bStage.innerHTML = renderBoardView();
      return;
    }

    iStage.style.display = 'flex';
    bStage.style.display = 'none';
    btnI.classList.add('active');
    btnB.classList.remove('active');

    document.getElementById('appRoot').innerHTML = renderActivePhone();

    // 绑定编辑页实时输入
    const titleIn = document.getElementById('composeTitleInput');
    if (titleIn) titleIn.addEventListener('input', (e) => { ui.compose.title = e.target.value; });

    const bodyIn = document.getElementById('composeBodyInput');
    if (bodyIn) bodyIn.addEventListener('input', (e) => { ui.compose.body = e.target.value; });

    const dateIn = document.getElementById('composeDateInput');
    if (dateIn) {
      dateIn.addEventListener('change', (e) => {
        ui.compose.date = e.target.value || formatToday();
        render();
      });
    }

    const mintNameIn = document.getElementById('mintInlineName');
    if (mintNameIn) mintNameIn.addEventListener('input', (e) => { if (ui.mintContext) ui.mintContext.name = e.target.value; });

    const mintBreedSel = document.getElementById('mintInlineBreed');
    if (mintBreedSel) {
      mintBreedSel.addEventListener('change', (e) => {
        if (ui.mintContext) {
          ui.mintContext.breedId = e.target.value;
          render();
        }
      });
    }

    const searchIn = document.getElementById('feedSearchInput');
    if (searchIn) {
      searchIn.addEventListener('input', (e) => {
        const pos = e.target.selectionStart;
        ui.feedQuery = e.target.value;
        render();
        const next = document.getElementById('feedSearchInput');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }
  }

  // ===== 全局事件代理 =====
  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action], [data-tab], [data-jump]');
    if (!target) return;

    if ((target.classList.contains('overlay-mask') || target.classList.contains('mint-overlay')) && e.target.closest('[data-stop="1"]')) {
      return;
    }

    if (target.dataset.jump) {
      const j = target.dataset.jump;
      ui.mode = 'interactive';
      if (j === 'dex-cards') { ui.dexSubTab = 'cards'; switchTab('dex'); return; }
      if (j === 'dex-breeds') { ui.dexSubTab = 'breeds'; switchTab('dex'); return; }
      if (j === 'passport') {
        ui.activeTab = 'dex';
        ui.viewStack = [{ name: 'cat-passport', params: { catId: 'cat_1' } }];
        ui.modal = null;
        render();
        return;
      }
      switchTab(j);
      return;
    }

    if (target.dataset.tab) {
      switchTab(target.dataset.tab);
      return;
    }

    const action = target.dataset.action;

    switch (action) {
      case 'back-interactive':
        ui.mode = 'interactive';
        render();
        break;
      case 'back':
        popView();
        break;
      case 'close-modal':
      case 'close-modal-btn':
        ui.modal = null;
        render();
        break;
      case 'select-preset':
        ui.presetIdx = Number(target.dataset.idx) || 0;
        render();
        break;
      case 'set-cam-mode':
        ui.cameraMode = target.dataset.val;
        render();
        break;
      case 'cycle-preset':
        ui.presetIdx = (ui.presetIdx + 1) % window.CAT_DATA.cameraPresets.length;
        render();
        break;
      case 'pick-local-photo':
      case 'compose-add-img':
        document.getElementById('realFileInput').click();
        break;
      case 'open-real-camera':
        document.getElementById('realCameraInput').click();
        break;
      case 'shutter-snap': {
        const p = getCurrentPreset();
        openComposeWithMedia([p.image], ui.cameraMode, false);
        break;
      }
      case 'compose-del-img': {
        const idx = Number(target.dataset.idx);
        if (ui.compose.images.length > 1) {
          ui.compose.images.splice(idx, 1);
          ui.compose.mediaType = ui.compose.images.length > 1 ? 'collage' : 'photo';
          render();
        }
        break;
      }
      case 'compose-toggle-topic': {
        const t = target.dataset.val;
        const i = ui.compose.tags.indexOf(t);
        if (i >= 0) ui.compose.tags.splice(i, 1);
        else ui.compose.tags.push(t);
        render();
        break;
      }
      case 'compose-toggle-cat': {
        const cid = target.dataset.catId;
        const i = ui.compose.catIds.indexOf(cid);
        if (i >= 0) ui.compose.catIds.splice(i, 1);
        else ui.compose.catIds.push(cid);
        render();
        break;
      }
      case 'compose-set-ms':
        ui.compose.milestone = target.dataset.val;
        render();
        break;
      case 'compose-set-vis':
        ui.compose.visibility = target.dataset.val;
        render();
        break;
      case 'save-draft':
        showToast('已存入草稿箱');
        break;
      case 'open-mint-from-compose': {
        const ai = ui.compose.ai || buildAiForPhoto(false);
        ui.mintContext = {
          source: 'compose',
          image: ui.compose.images[0] || getCurrentPreset().image,
          ai,
          name: ai.suggestedName,
          breedId: ai.breedId,
          ownership: 'owned'
        };
        render();
        break;
      }
      case 'open-mint-from-post': {
        const rec = getRecord(target.dataset.recordId);
        if (!rec) break;
        const ai = buildAiForPhoto(false, rec.aiHintBreedId);
        ui.mintContext = {
          source: 'post',
          recordId: rec.id,
          image: rec.image,
          ai,
          name: ai.suggestedName,
          breedId: ai.breedId,
          ownership: 'owned'
        };
        render();
        break;
      }
      case 'close-mint':
      case 'close-mint-btn':
        ui.mintContext = null;
        render();
        break;
      case 'set-mint-own':
        if (ui.mintContext) {
          ui.mintContext.ownership = target.dataset.val;
          render();
        }
        break;
      case 'merge-existing-cat': {
        const cid = target.dataset.catId;
        const ctx = ui.mintContext;
        ui.mintContext = null;
        if (ctx && ctx.source === 'compose') {
          if (!ui.compose.catIds.includes(cid)) ui.compose.catIds.push(cid);
        } else if (ctx && ctx.source === 'post') {
          const rec = getRecord(ctx.recordId);
          if (rec && !rec.catIds.includes(cid)) {
            rec.catIds.push(cid);
            rec.aiHintBreedId = null;
            saveState();
          }
        }
        render();
        const cat = getCat(cid);
        showToast(`已直接关联「${cat ? cat.name : '已有猫咪'}」，避免重复建卡`);
        break;
      }
      case 'confirm-mint-card': {
        const ctx = ui.mintContext;
        if (!ctx) break;
        const name = (ctx.name || '').trim() || '新认识的小猫';
        const breedId = ctx.breedId || ctx.ai.breedId;
        const breed = getBreed(breedId);
        const litBefore = !!getLitBreedMap()[breedId];
        const serialNo = 'CAT-' + String(dataState.nextSerial).padStart(4, '0');
        dataState.nextSerial += 1;
        const me = window.CAT_DATA.currentUser;

        const newCat = {
          id: 'cat_' + Date.now(),
          serialNo,
          name,
          breedId,
          ownership: ctx.ownership || 'owned',
          sourceLabel: ctx.ownership === 'encountered' ? '偶遇记录' : '我家主子',
          birthDate: '',
          homeDate: formatToday(),
          gender: ctx.ownership === 'encountered' ? '偶遇小猫' : '家养主子',
          feature: breed.tagline,
          cover: ctx.image,
          firstRecorder: me.nickname,
          firstRecordDate: formatToday(),
          fromFriend: null,
          status: 'alive',
          aiMix: ctx.ai ? ctx.ai.mix : []
        };
        dataState.cats.unshift(newCat);

        if (ctx.source === 'compose') {
          ui.compose.catIds = [newCat.id];
          ui.mintContext = null;
          saveState();
          if (!litBefore) ui.modal = { type: 'unlocked', payload: { breed, cat: newCat, fromFriend: null } };
          render();
          if (litBefore) showToast(`已生成「${name}」猫卡并自动关联到当前笔记`);
        } else if (ctx.source === 'post') {
          const rec = getRecord(ctx.recordId);
          if (rec) {
            rec.catIds = [newCat.id];
            rec.aiHintBreedId = null;
          }
          ui.mintContext = null;
          saveState();
          if (!litBefore) ui.modal = { type: 'unlocked', payload: { breed, cat: newCat, fromFriend: null } };
          render();
          if (litBefore) showToast(`已生成「${name}」猫卡并归入它的故事线`);
        } else {
          ui.mintContext = null;
          saveState();
          ui.activeTab = 'dex';
          ui.dexSubTab = 'cards';
          ui.viewStack = [{ name: 'cat-detail', params: { catId: newCat.id } }];
          if (!litBefore) ui.modal = { type: 'unlocked', payload: { breed, cat: newCat, fromFriend: null } };
          render();
        }
        break;
      }
      case 'submit-record': {
        const c = ui.compose;
        const me = window.CAT_DATA.currentUser;
        const ms = c.milestone === '日常记录' ? '' : c.milestone;
        const firstCat = c.catIds[0] ? getCat(c.catIds[0]) : null;
        const title = c.title.trim();
        const body = c.body.trim() || title || (firstCat ? `记录了${firstCat.name}此刻的故事` : '分享一条养猫日常记录');
        const newRec = {
          id: 'rec_' + Date.now(),
          title: title || (c.visibility === 'public' ? body.slice(0, 26) : ''),
          body,
          image: c.images[0] || getCurrentPreset().image,
          images: c.images.length ? c.images.slice() : [getCurrentPreset().image],
          mediaType: c.images.length > 1 ? 'collage' : (c.mediaType || 'photo'),
          duration: c.mediaType === 'video' ? '0:12' : '',
          catIds: c.catIds.slice(),
          date: c.date || formatToday(),
          milestone: ms,
          tags: c.tags.slice(),
          visibility: c.visibility,
          authorId: me.id,
          authorName: me.nickname,
          authorAvatar: me.avatarText,
          authorColor: '#111111',
          likes: c.visibility === 'public' ? 1 : 0,
          liked: c.visibility === 'public',
          collects: 0,
          collected: false,
          comments: [],
          aiHintBreedId: c.catIds.length === 0 && c.ai ? c.ai.breedId : null
        };
        dataState.records.unshift(newRec);
        saveState();

        if (c.visibility === 'public') {
          ui.activeTab = 'feed';
          ui.viewStack = [{ name: 'post-detail', params: { recordId: newRec.id } }];
          render();
          showToast(
            ms === '🏥 就医/疫苗' ? '已发布并同步归档至故事线与猫咪护照 🛂' :
            c.catIds.length ? '笔记已发布，并自动归纳进猫咪故事线 ✨' : '猫咪笔记发布成功'
          );
        } else {
          ui.albumCatId = c.catIds.length === 1 ? c.catIds[0] : 'all';
          ui.albumView = 'story';
          switchTab('album');
          showToast(ms === '🏥 就医/疫苗' ? '已私密存入故事线，并归档至猫咪护照 🛂' : '已私密存入猫咪故事线');
        }
        break;
      }

      // 猫记互动
      case 'set-feed-ch':
        ui.feedChannel = target.dataset.val;
        render();
        break;
      case 'set-follow-f':
        ui.followFilter = target.dataset.val;
        render();
        break;
      case 'toggle-search':
        ui.searchOpen = !ui.searchOpen;
        if (!ui.searchOpen) ui.feedQuery = '';
        render();
        break;
      case 'open-post':
        pushView('post-detail', { recordId: target.dataset.recordId });
        break;
      case 'open-author': {
        e.stopPropagation();
        const aid = target.dataset.authorId;
        if (aid === window.CAT_DATA.currentUser.id) {
          switchTab('profile');
        } else {
          pushView('author-profile', { authorId: aid });
        }
        break;
      }
      case 'add-owned-cat': {
        const ai = buildAiForPhoto(false);
        ui.mintContext = {
          source: 'direct',
          image: getCurrentPreset().image,
          ai,
          name: '',
          breedId: ai.breedId,
          ownership: 'owned'
        };
        render();
        break;
      }
      case 'toggle-like': {
        e.stopPropagation();
        const r = getRecord(target.dataset.recordId);
        if (!r) break;
        r.liked = !r.liked;
        r.likes += r.liked ? 1 : -1;
        saveState();
        render();
        break;
      }
      case 'toggle-collect': {
        const r = getRecord(target.dataset.recordId);
        if (!r) break;
        r.collected = !r.collected;
        r.collects += r.collected ? 1 : -1;
        saveState();
        render();
        showToast(r.collected ? '已猫爪收藏' : '已取消收藏');
        break;
      }
      case 'toggle-follow-author': {
        const aid = target.dataset.authorId;
        const i = dataState.followedAuthorIds.indexOf(aid);
        if (i >= 0) dataState.followedAuthorIds.splice(i, 1);
        else dataState.followedAuthorIds.push(aid);
        saveState();
        render();
        break;
      }
      case 'toggle-follow-cat': {
        const cid = target.dataset.catId;
        const i = dataState.followedCatIds.indexOf(cid);
        if (i >= 0) dataState.followedCatIds.splice(i, 1);
        else dataState.followedCatIds.push(cid);
        saveState();
        render();
        showToast(i >= 0 ? '已取消追更' : '已追更这只猫');
        break;
      }

      // 相册与时光机
      case 'select-album-cat':
        ui.albumCatId = target.dataset.catId;
        render();
        break;
      case 'set-album-view':
        ui.albumView = target.dataset.val;
        render();
        break;
      case 'open-memory':
        ui.activeMemoryId = target.dataset.memId;
        ui.activeMemorySlide = 0;
        render();
        break;
      case 'close-memory':
        ui.activeMemoryId = null;
        ui.activeMemorySlide = 0;
        render();
        break;
      case 'tm-prev':
        ui.activeMemorySlide = Math.max(0, ui.activeMemorySlide - 1);
        render();
        break;
      case 'tm-next': {
        const mem = getDynamicMemories(null).find((m) => m.id === ui.activeMemoryId);
        if (!mem) break;
        if (ui.activeMemorySlide < mem.slides.length - 1) ui.activeMemorySlide += 1;
        else { ui.activeMemoryId = null; ui.activeMemorySlide = 0; }
        render();
        break;
      }
      case 'open-memory-poster':
        ui.activeMemoryId = null;
        ui.modal = { type: 'memory-poster', payload: { memId: target.dataset.memId } };
        render();
        break;
      case 'save-memory-poster-toast':
        ui.modal = null;
        render();
        showToast('今昔对比回忆长图已存至手机 ✨');
        break;
      case 'tm-letter':
        ui.activeMemoryId = null;
        render();
        showToast('已为在喵星的它留下一封温柔手记 ✨');
        break;
      case 'tm-shoot-now':
        ui.activeMemoryId = null;
        switchTab('camera');
        showToast('拍一张此刻的它，续写故事线 📸');
        break;
      case 'open-lightbox':
        ui.modal = { type: 'lightbox', payload: { recordId: target.dataset.recordId } };
        render();
        break;
      case 'open-edit-story':
        ui.modal = { type: 'edit-story', payload: { recordId: target.dataset.recordId } };
        render();
        break;
      case 'toggle-record-vis': {
        const rec = getRecord(target.dataset.recordId);
        if (!rec) break;
        rec.visibility = rec.visibility === 'public' ? 'private' : 'public';
        if (rec.visibility === 'public' && !rec.title) rec.title = (rec.body || '猫咪日常').slice(0, 26);
        saveState();
        ui.modal = null;
        render();
        showToast(rec.visibility === 'public' ? '已公开到「猫记」发现流' : '已转为私密，仅相册故事线可见');
        break;
      }
      case 'set-cover': {
        const rec = getRecord(target.dataset.recordId);
        const cat = rec && rec.catIds[0] ? getCat(rec.catIds[0]) : null;
        if (cat && rec) {
          cat.cover = rec.image;
          saveState();
          ui.modal = null;
          render();
          showToast(`已设为「${cat.name}」的猫卡封面`);
        }
        break;
      }
      case 'del-record':
        dataState.records = dataState.records.filter((r) => r.id !== target.dataset.recordId);
        saveState();
        ui.modal = null;
        render();
        showToast('记录已删除');
        break;

      // 图鉴与护照
      case 'set-dex-sub':
        ui.dexSubTab = target.dataset.val;
        render();
        break;
      case 'set-card-f':
        ui.cardFilter = target.dataset.val;
        render();
        break;
      case 'open-cat':
        pushView('cat-detail', { catId: target.dataset.catId });
        break;
      case 'open-passport':
        pushView('cat-passport', { catId: target.dataset.catId });
        break;
      case 'toggle-cat-status': {
        const cat = getCat(target.dataset.catId);
        if (!cat) break;
        cat.status = cat.status === 'rainbow' ? 'alive' : 'rainbow';
        saveState();
        render();
        showToast(cat.status === 'rainbow' ? '已切换为「在喵星」静谧纪念模式 ✨' : '已恢复为「在身边」状态');
        break;
      }
      case 'open-edit-passport':
        ui.modal = { type: 'edit-passport', payload: { catId: target.dataset.catId } };
        render();
        break;
      case 'open-handoff-card':
        ui.modal = { type: 'handoff-card', payload: { catId: target.dataset.catId } };
        render();
        break;
      case 'save-handoff-toast':
        ui.modal = null;
        render();
        showToast('上门喂猫/寄养交接长图已存至相册 🛂');
        break;
      case 'share-passport-wx':
        showToast('已呼起微信发送猫咪护照给宠托师 / 医生');
        break;
      case 'shoot-vaccine-for-cat':
        openComposeWithMedia([getCurrentPreset().image], 'photo', false, [target.dataset.catId], '🏥 就医/疫苗');
        break;
      case 'open-breed':
        pushView('breed-detail', { breedId: target.dataset.breedId });
        break;
      case 'go-breeds':
        ui.modal = null;
        ui.dexSubTab = 'breeds';
        switchTab('dex');
        break;
      case 'jump-cat-album':
        ui.albumCatId = target.dataset.catId;
        ui.albumView = 'story';
        switchTab('album');
        break;
      case 'shoot-for-cat':
        openComposeWithMedia([getCurrentPreset().image], 'photo', false, [target.dataset.catId], '日常记录');
        break;
      case 'shoot-for-breed': {
        const bid = target.dataset.breedId;
        const ai = buildAiForPhoto(false, bid);
        ui.mintContext = {
          source: 'direct',
          image: getCurrentPreset().image,
          ai,
          name: ai.suggestedName,
          breedId: bid,
          ownership: 'owned'
        };
        render();
        break;
      }
      case 'share-cat':
        ui.modal = { type: 'share-cat', payload: { catId: target.dataset.catId } };
        render();
        break;
      case 'save-poster':
        ui.modal = null;
        render();
        showToast('拍立得猫卡海报已存至手机相册');
        break;
      case 'send-wx-share':
        ui.modal = null;
        render();
        showToast('已呼起微信转发，等待群友换卡');
        break;
      case 'accept-gift': {
        const g = deepClone(window.CAT_DATA.incomingFriendGift);
        if (!dataState.cats.some((c) => c.id === g.id)) {
          const litBefore = !!getLitBreedMap()[g.breedId];
          dataState.cats.unshift(g);
          dataState.exchangeLogs.unshift({
            id: 'ex_' + Date.now(),
            catName: g.name,
            serialNo: g.serialNo,
            friend: g.fromFriend,
            direction: '收到猫卡',
            date: formatToday()
          });
          saveState();
          ui.activeTab = 'dex';
          ui.dexSubTab = 'cards';
          ui.viewStack = [{ name: 'cat-detail', params: { catId: g.id } }];
          ui.modal = !litBefore ? { type: 'unlocked', payload: { breed: getBreed(g.breedId), cat: g, fromFriend: g.fromFriend } } : null;
          render();
          if (litBefore) showToast(`已收下「${g.fromFriend}」的猫卡`);
        } else {
          ui.modal = null;
          render();
          showToast('已收藏过这张猫卡');
        }
        break;
      }
      case 'send-return-gift': {
        const cname = target.dataset.catName;
        const friend = target.dataset.friend;
        dataState.exchangeLogs.unshift({
          id: 'ex_' + Date.now(),
          catName: cname,
          serialNo: '回赠',
          friend,
          direction: '互换完成',
          date: formatToday()
        });
        saveState();
        ui.modal = null;
        render();
        showToast(`已将「${cname}」猫卡回赠给 ${friend}，互换完成 🃏`);
        break;
      }

      // 我的与抽屉
      case 'set-prof-sub':
        ui.profileSubTab = target.dataset.val;
        render();
        break;
      case 'open-drawer':
        ui.modal = { type: 'drawer', payload: {} };
        render();
        break;
      case 'open-family':
        ui.modal = { type: 'family', payload: {} };
        render();
        break;
      case 'invite-family':
        ui.modal = null;
        render();
        showToast('已生成家庭相册微信邀请卡片');
        break;
      case 'open-exchange-logs':
        ui.modal = { type: 'exchange-logs', payload: {} };
        render();
        break;
      case 'export-all':
        ui.modal = null;
        render();
        showToast('已开始打包全部原图与猫咪护照');
        break;
      case 'mobile-sim-gift':
        ui.modal = { type: 'incoming-gift', payload: {} };
        render();
        break;
      case 'mobile-reset-demo':
        localStorage.removeItem(STORAGE_KEY);
        dataState = createInitialState();
        ui.presetIdx = 0;
        ui.cameraMode = 'photo';
        ui.albumCatId = 'all';
        ui.albumView = 'story';
        ui.feedQuery = '';
        ui.searchOpen = false;
        switchTab('camera');
        showToast('已重置全部演示数据');
        break;
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (form.dataset.action === 'submit-comment') {
      e.preventDefault();
      const rec = getRecord(form.dataset.recordId);
      const input = form.querySelector('input[name="text"]');
      const text = input ? input.value.trim() : '';
      if (!rec || !text) return;
      rec.comments.push({ id: 'c_' + Date.now(), author: window.CAT_DATA.currentUser.nickname, text, time: '刚刚' });
      saveState();
      render();
      showToast('已评论');
    }
    if (form.dataset.action === 'save-edit-story') {
      e.preventDefault();
      const rec = getRecord(form.dataset.recordId);
      if (!rec) return;
      const fd = new FormData(form);
      rec.title = (fd.get('title') || '').trim();
      rec.date = fd.get('date') || rec.date;
      rec.milestone = fd.get('milestone') || '';
      rec.body = (fd.get('body') || '').trim();
      saveState();
      ui.modal = null;
      render();
      showToast(rec.milestone === '🏥 就医/疫苗' ? '已更新并同步至猫咪护照 🛂' : '记录已更新');
    }
    if (form.dataset.action === 'save-edit-passport') {
      e.preventDefault();
      const cat = getCat(form.dataset.catId);
      if (!cat) return;
      const pp = ensurePassport(cat);
      const fd = new FormData(form);
      pp.weight = (fd.get('weight') || '').trim() || pp.weight;
      pp.diet = (fd.get('diet') || '').trim() || pp.diet;
      pp.personality = (fd.get('personality') || '').trim() || pp.personality;
      pp.careNote = (fd.get('careNote') || '').trim() || pp.careNote;
      pp.vetHospital = (fd.get('vetHospital') || '').trim() || pp.vetHospital;
      saveState();
      ui.modal = null;
      render();
      showToast('终身猫籍护照已更新 🛂');
    }
  });

  function handleLocalFiles(fileList) {
    const files = Array.from(fileList || []).slice(0, 4);
    if (!files.length) return;
    Promise.all(files.map((file) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    }))).then((results) => {
      const top = ui.viewStack[ui.viewStack.length - 1];
      if (top && top.name === 'compose') {
        ui.compose.images = ui.compose.images.concat(results).slice(0, 4);
        ui.compose.mediaType = ui.compose.images.length > 1 ? 'collage' : 'photo';
        render();
      } else {
        openComposeWithMedia(results, results.length > 1 ? 'collage' : 'photo', true);
      }
    });
  }

  document.getElementById('realFileInput').addEventListener('change', (e) => {
    handleLocalFiles(e.target.files);
    e.target.value = '';
  });

  document.getElementById('realCameraInput').addEventListener('change', (e) => {
    handleLocalFiles(e.target.files);
    e.target.value = '';
  });

  document.getElementById('btnModeInteractive').addEventListener('click', () => { ui.mode = 'interactive'; render(); });
  document.getElementById('btnModeBoard').addEventListener('click', () => { ui.mode = 'board'; render(); });
  document.getElementById('btnSimulateGift').addEventListener('click', () => {
    ui.mode = 'interactive';
    ui.modal = { type: 'incoming-gift', payload: {} };
    render();
  });
  document.getElementById('btnResetDemo').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    dataState = createInitialState();
    ui.presetIdx = 0;
    ui.cameraMode = 'photo';
    ui.albumCatId = 'all';
    ui.albumView = 'story';
    ui.feedQuery = '';
    ui.searchOpen = false;
    ui.mode = 'interactive';
    switchTab('camera');
    showToast('已重置演示数据');
  });

  render();
})();
