(function () {
  const STORAGE_KEY = 'mowo_cat_unified_v11';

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
        images: p.images && p.images.length ? deepClone(p.images) : (matchedPhoto && matchedPhoto.images ? deepClone(matchedPhoto.images) : [p.image]),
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
    const me = window.CAT_DATA.currentUser;
    return {
      profile: {
        nickname: me.nickname,
        city: me.city,
        bio: '在日常光影里认真记录小猫的每一年 🐾',
        catBadge: ''
      },
      cats: deepClone(window.CAT_DATA.initialCats),
      records: buildInitialRecords(),
      testHistory: [],
      drafts: [
        {
          id: 'dr_1',
          title: '给阿橘新换的窗台猫抓板',
          body: '刚拆箱一秒就躺上去了，准备周末再补拍两张阳光照。',
          images: ['./assets/cat-orange.jpg'],
          catIds: ['cat_1'],
          tags: ['日常'],
          milestone: '日常',
          visibility: 'public',
          date: '2026-12-12'
        }
      ],
      privacy: {
        publicCards: true,
        stripExif: true
      },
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

    // 帖子详情当前多图页码
    postSlideIdx: 0,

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

    // 我的 & 他人主页分栏
    profileSubTab: 'posts', // 'posts' | 'cards' | 'collects'
    authorSubTab: 'posts', // 'posts' | 'cards'

    // 裂变彩蛋：测猫相 / 人猫匹配度（承接页 -> 实景取景 -> 扫描 -> 海报结果 -> 历史记录）
    catTest: {
      mode: 'breed', // 'breed' | 'bond'
      step: 'landing', // 'landing' | 'capture' | 'scanning' | 'result' | 'history'
      facing: 'user', // 'user' | 'environment'
      bondActiveSide: 'human', // 'human' | 'cat'
      humanPhoto: null,
      catPhoto: null,
      catId: null,
      hideFaceOnPost: false,
      result: null,
      runSeed: 0
    },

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
  const LOCK_SVG = '<svg class="svg-lock-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="11" width="15" height="9.5" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>';
  const SHARE_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';
  const MULTI_PHOTO_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="7.5" width="12.5" height="12.5" rx="2"/><path d="M8.5 7.5V5.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2"/></svg>';

  const RECORD_TYPES = ['日常', '第一次', '生日/周年', '就医/疫苗', '节日'];
  const QUICK_TOPICS = ['日常', '睡姿', '干饭', '搞怪', '美照', '养猫心得', '偶遇'];

  const CAT_TEST_PROFILES = [
    { breedId: 'ragdoll', subMix: '82% 布偶猫 · 18% 奶牛猫', badge: '布偶猫系', cover: './assets/cat-ragdoll.jpg', score: 95, tags: ['温柔颜控', '慢热粘人', '偶尔发疯'], quote: '外表高冷仙女，熟了之后只想 24 小时贴贴。', meters: [['粘人度', 96], ['松弛感', 94], ['反差萌', 91]] },
    { breedId: 'orange', subMix: '86% 橘猫 · 14% 英短蓝猫', badge: '橘猫系', cover: './assets/cat-orange.jpg', score: 97, tags: ['随和好哄', '松弛感满分', '干饭第一'], quote: '有阳光、有好吃的，就是今天最顶级的幸福。', meters: [['松弛感', 99], ['亲和力', 96], ['干饭魂', 98]] },
    { breedId: 'lihua', subMix: '80% 狸花猫 · 20% 黑猫', badge: '狸花猫系', cover: './assets/cat-lihua.jpg', score: 93, tags: ['独立清醒', '外酷内暖', '直觉敏锐'], quote: '自带边界感，但认定的人会一直默默护着。', meters: [['独立值', 95], ['忠诚度', 98], ['反差萌', 92]] },
    { breedId: 'tuxedo', subMix: '78% 奶牛猫 · 22% 暹罗猫', badge: '奶牛猫系', cover: './assets/cat-tuxedo.jpg', score: 96, tags: ['脑洞清奇', '自带笑点', '活力满格'], quote: '有你在的局绝不冷场，随时随地制造快乐。', meters: [['幽默感', 98], ['活跃度', 97], ['好奇心', 95]] },
    { breedId: 'british_silver', subMix: '84% 银渐层 · 16% 三花猫', badge: '银渐层系', cover: './assets/cat-british.jpg', score: 94, tags: ['礼貌傲娇', '质感生活', '安静治愈'], quote: '表面淡定克制，其实内心戏超级丰富。', meters: [['优雅度', 97], ['松弛感', 93], ['亲和力', 90]] },
    { breedId: 'calico', subMix: '81% 三花猫 · 19% 橘猫', badge: '三花猫系', cover: './assets/cat-calico.jpg', score: 96, tags: ['自带好运', '有主见', '偏爱明显'], quote: '只对喜欢的人露出软肚皮，是限量版小幸运。', meters: [['幸运值', 98], ['主见度', 94], ['甜度', 95]] }
  ];

  const BOND_TITLES = [
    { title: '窗台同频搭子', catRank: 70, quote: '一个爱晒太阳，一个爱摸肚皮，灵魂频率完全一致。', meters: [['眼神神似', 96], ['作息同频', 99], ['脾气互补', 97]] },
    { title: '双向奔赴甜度满格', catRank: 65, quote: '温柔的人总会被温柔的小猫偏爱，互相治愈的满分配对。', meters: [['眼神神似', 95], ['亲密默契', 98], ['治愈指数', 96]] },
    { title: '快乐永动机组合', catRank: 75, quote: '脑回路完美接梗，家里每天都在上演喜剧片。', meters: [['眼神神似', 94], ['脑洞同频', 98], ['快乐指数', 96]] },
    { title: '安静陪伴天花板', catRank: 60, quote: '不用多说话，窝在同一个沙发角落就刚刚好。', meters: [['眼神神似', 97], ['松弛同频', 98], ['默契指数', 95]] }
  ];

  const CAT_EAR_GUIDE_SVG = '<svg viewBox="0 0 240 265" fill="none"><path d="M52 104 L42 36 Q41 26 51 31 L100 66 Q120 60 140 66 L189 31 Q199 26 198 36 L188 104 C205 126 210 156 202 186 C192 224 159 248 120 248 C81 248 48 224 38 186 C30 156 35 126 52 104 Z" stroke="rgba(255,255,255,0.86)" stroke-width="2.2" stroke-dasharray="6 5" stroke-linejoin="round"/></svg>';
  const ACTIVITY_FACE_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10L6.5 4l4 3h3l4-3L19 10c1.5 2 1.8 5 1 7.5C18.8 20 15.8 21.5 12 21.5S5.2 20 4 17.5C3.2 15 3.5 12 5 10z"/></svg>';
  const ACTIVITY_BOND_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7-4.5-8.8-8.8C2 8.7 4 5.5 7.3 5.5c2 0 3.5 1.1 4.7 2.7 1.2-1.6 2.7-2.7 4.7-2.7C20 5.5 22 8.7 20.8 11.7 19 16 12 20.5 12 20.5z"/></svg>';

  let activeCameraStream = null;
  let activeCameraFacing = null;

  function stopLiveCamera() {
    if (activeCameraStream) {
      try { activeCameraStream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
      activeCameraStream = null;
      activeCameraFacing = null;
    }
  }

  function startLiveCamera(videoEl, facing) {
    if (!videoEl || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    if (activeCameraStream && activeCameraFacing === facing) {
      if (videoEl.srcObject !== activeCameraStream) {
        videoEl.srcObject = activeCameraStream;
        videoEl.play().catch(() => {});
      }
      return;
    }
    stopLiveCamera();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } }, audio: false })
      .then((stream) => {
        const top = ui.viewStack[ui.viewStack.length - 1];
        if (!top || top.name !== 'cat-test' || ui.catTest.step !== 'capture') {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        activeCameraStream = stream;
        activeCameraFacing = facing;
        const currentVideo = document.getElementById('ctLiveVideo');
        if (currentVideo) {
          currentVideo.srcObject = stream;
          currentVideo.play().catch(() => {});
        }
      })
      .catch(() => {
        // 无相机权限或桌面端无摄像头时静默降级为拟真取景器
      });
  }

  function makeFallbackAvatarDataUrl(label, bg) {
    const cv = document.createElement('canvas');
    cv.width = 480;
    cv.height = 600;
    const ctx = cv.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 480, 600);
    grad.addColorStop(0, bg || '#27272A');
    grad.addColorStop(1, '#111113');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 480, 600);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(240, 270, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 84px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((label || '我').slice(0, 1), 240, 274);
    return cv.toDataURL('image/png');
  }

  function captureFromVideoOrFallback(mirrored, fallbackType) {
    const vid = document.getElementById('ctLiveVideo');
    if (vid && vid.videoWidth > 0 && vid.videoHeight > 0) {
      const cv = document.createElement('canvas');
      cv.width = 600;
      cv.height = 750;
      const ctx = cv.getContext('2d');
      const vw = vid.videoWidth;
      const vh = vid.videoHeight;
      const targetRatio = cv.width / cv.height;
      let sx = 0, sy = 0, sw = vw, sh = vh;
      if (vw / vh > targetRatio) {
        sw = vh * targetRatio;
        sx = (vw - sw) / 2;
      } else {
        sh = vw / targetRatio;
        sy = (vh - sh) / 2;
      }
      if (mirrored) {
        ctx.translate(cv.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(vid, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
      return cv.toDataURL('image/jpeg', 0.9);
    }
    if (fallbackType === 'cat') {
      const preset = getCurrentPreset();
      return preset ? preset.image : './assets/cat-orange.jpg';
    }
    const me = window.CAT_DATA.currentUser;
    const prof = dataState.profile || { nickname: me.nickname };
    return makeFallbackAvatarDataUrl(prof.nickname || me.avatarText, '#23252A');
  }

  function playCatCallSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.34);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    } catch (_) {}
  }

  function buildBreedTestRecord(humanPhoto) {
    const idx = ui.catTest.runSeed % CAT_TEST_PROFILES.length;
    ui.catTest.runSeed += 1;
    const p = CAT_TEST_PROFILES[idx];
    const breed = getBreed(p.breedId);
    return {
      id: 'tst_' + Date.now(),
      mode: 'breed',
      date: formatToday(),
      breedId: p.breedId,
      breedName: breed.name.replace('中华田园', ''),
      badge: p.badge,
      subMix: p.subMix,
      cover: p.cover,
      humanPhoto: humanPhoto || null,
      score: p.score,
      tags: p.tags.slice(),
      quote: p.quote,
      meters: deepClone(p.meters)
    };
  }

  function buildBondTestRecord(humanPhoto, catPhoto, catId) {
    const cat = catId ? getCat(catId) : null;
    const idx = ui.catTest.runSeed % BOND_TITLES.length;
    ui.catTest.runSeed += 1;
    const tpl = BOND_TITLES[idx];
    const score = Math.min(99, Math.max(92, 95 + ((ui.catTest.runSeed * 3) % 5)));
    return {
      id: 'tst_' + Date.now(),
      mode: 'bond',
      date: formatToday(),
      catId: cat ? cat.id : null,
      catName: cat ? cat.name : '小猫',
      humanPhoto: humanPhoto || null,
      catPhoto: catPhoto || (cat ? cat.cover : './assets/cat-orange.jpg'),
      score,
      title: tpl.title,
      catRank: tpl.catRank,
      quote: tpl.quote,
      meters: deepClone(tpl.meters)
    };
  }

  function loadImgForCanvas(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawCoverImg(ctx, img, x, y, w, h, r) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.clip();
    if (img) {
      const ir = img.width / img.height;
      const br = w / h;
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (ir > br) { sw = img.height * br; sx = (img.width - sw) / 2; }
      else { sh = img.width / br; sy = (img.height - sh) / 2; }
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    } else {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  async function generateTestPosterDataUrl(rec) {
    const cv = document.createElement('canvas');
    cv.width = 750;
    cv.height = 1040;
    const ctx = cv.getContext('2d');
    const me = window.CAT_DATA.currentUser;
    const prof = dataState.profile || { nickname: me.nickname };

    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, 750, 1040);

    ctx.fillStyle = '#9A9A9A';
    ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(rec.mode === 'breed' ? 'MOWO · 猫相档案' : `${prof.nickname} × ${rec.catName}`, 48, 72);

    ctx.fillStyle = '#111111';
    ctx.font = '900 58px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${rec.score}%`, 702, 82);
    ctx.textAlign = 'left';

    if (rec.mode === 'breed') {
      const catImg = await loadImgForCanvas(rec.cover);
      drawCoverImg(ctx, catImg, 48, 112, 654, 480, 24);
      if (rec.humanPhoto) {
        const hImg = await loadImgForCanvas(rec.humanPhoto);
        if (hImg) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(636, 526, 50, 0, Math.PI * 2);
          ctx.fillStyle = '#FFF';
          ctx.fill();
          ctx.restore();
          drawCoverImg(ctx, hImg, 591, 481, 90, 90, 45);
        }
      }
      ctx.fillStyle = '#111111';
      ctx.font = '900 42px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(rec.breedName, 48, 652);
      ctx.fillStyle = '#666666';
      ctx.font = '700 24px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(rec.subMix || '', 48, 694);
    } else {
      const [hImg, cImg] = await Promise.all([loadImgForCanvas(rec.humanPhoto), loadImgForCanvas(rec.catPhoto)]);
      drawCoverImg(ctx, hImg, 48, 112, 318, 396, 20);
      drawCoverImg(ctx, cImg, 384, 112, 318, 396, 20);
      ctx.fillStyle = '#111111';
      ctx.font = '900 40px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(rec.title, 48, 574);
      ctx.fillStyle = '#666666';
      ctx.font = '700 23px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`家庭地位：${rec.catName} ${rec.catRank}% · ${prof.nickname} ${100 - rec.catRank}%`, 48, 616);
    }

    const qY = rec.mode === 'breed' ? 744 : 670;
    ctx.fillStyle = '#222222';
    ctx.font = '600 25px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`“${rec.quote}”`, 48, qY, 654);

    let mY = qY + 52;
    (rec.meters || []).forEach(([label, val]) => {
      ctx.fillStyle = '#555555';
      ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(label, 48, mY);
      ctx.fillStyle = '#E5E5EA';
      ctx.beginPath();
      ctx.roundRect(178, mY - 14, 430, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.roundRect(178, mY - 14, Math.round(430 * (val / 100)), 12, 6);
      ctx.fill();
      ctx.textAlign = 'right';
      ctx.fillText(`${val}%`, 702, mY);
      ctx.textAlign = 'left';
      mY += 44;
    });

    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(48, 944);
    ctx.lineTo(702, 944);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#888888';
    ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('MOWO', 48, 992);
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.roundRect(652, 958, 50, 50, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 20px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('码', 677, 990);
    return cv.toDataURL('image/png');
  }

  function isHealthMilestone(m) {
    return Boolean(m && (m.includes('就医') || m.includes('疫苗') || m.includes('体检')));
  }

  function isSpecialMilestone(m) {
    return Boolean(m && m !== '日常' && m !== '日常记录' && m !== '普通日常');
  }

  function cleanMilestoneText(m) {
    return String(m || '').replace(/^(?:✦|🎂|🏥|🎄|❄️|🍂)\s*/u, '');
  }

  const AUTHOR_PROFILES = {
    u_partner: { id: 'u_partner', mowoId: 'CAT-88022', nickname: '小周', avatarText: '周', color: '#E58238', city: '杭州', bio: '和椰子冻一起照顾阿橘与年糕的日常摄影师。', followingPeople: 18, followingCats: 12, fans: 64, catIds: ['cat_2', 'cat_1'], cardIds: ['cat_2', 'cat_1', 'cat_4'] },
    u_xiaoman: { id: 'u_xiaoman', mowoId: 'CAT-10209', nickname: '小满', avatarText: '满', color: '#6D5BD0', city: '上海', bio: '圆脸银渐层爱好者，热衷收集各种可爱猫卡。', followingPeople: 45, followingCats: 26, fans: 218, catIds: ['cat_5'], cardIds: ['cat_5', 'cat_1', 'cat_3'] },
    u_azhe: { id: 'u_azhe', mowoId: 'CAT-30516', nickname: '阿哲', avatarText: '哲', color: '#3B6E8C', city: '苏州', bio: '家有阳台巡逻队长虎子，偶尔拍拍小区奶牛猫。', followingPeople: 29, followingCats: 19, fans: 142, catIds: ['cat_6'], cardIds: ['cat_6', 'cat_4'] },
    u_linxi: { id: 'u_linxi', mowoId: 'CAT-66104', nickname: '林夕', avatarText: '林', color: '#B85D3B', city: '成都', bio: '德文卷毛猫家长，分享实用新手养猫经验。', followingPeople: 52, followingCats: 34, fans: 310, catIds: [], cardIds: ['cat_3', 'cat_5'] }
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
      (r) => isMyOrFamilyRecord(r) && isSpecialMilestone(r.milestone) && r.id.startsWith('rec_17')
    );
    if (userMilestones.length > 0) {
      const latest = userMilestones[0];
      const cat = latest.catIds[0] ? getCat(latest.catIds[0]) : null;
      base.unshift({
        id: 'mem_dynamic_latest',
        catId: latest.catIds[0] || 'all',
        triggerType: '新回忆',
        badge: cleanMilestoneText(latest.milestone),
        title: (latest.title || latest.body || `${cat ? cat.name : '猫咪'}的新时刻`).slice(0, 22),
        subtitle: latest.date,
        cover: latest.image,
        slides: userMilestones.slice(0, 4).map((m) => ({
          image: m.image,
          date: m.date,
          tag: cleanMilestoneText(m.milestone),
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
    stopLiveCamera();
    ui.viewStack.pop();
    ui.mintContext = null;
    render();
  }

  function switchTab(tab) {
    stopLiveCamera();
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
      milestone: preselectMilestone || '日常',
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
              <div class="cam-top-left-group">
                <button class="cam-glass-pill" data-action="open-real-camera" type="button">📷 真机镜头</button>
                <button class="cam-glass-pill" data-action="open-cat-test" data-mode="breed" type="button">✨ 测猫系</button>
              </div>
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

  // ===== 步骤 2：小红书式纯白发布编辑页 =====
  function renderComposeScreen(opts = {}) {
    const c = opts.mockCompose || ui.compose;
    const myCats = dataState.cats.filter((cat) => cat.ownership !== 'friend');
    const ai = c.ai || buildAiForPhoto(false);
    const todayStr = formatToday();
    const dateLabel = !c.date || c.date === todayStr ? '今天' : c.date;

    return `
      <div class="compose-page" style="position:relative;">
        <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
        <div class="wx-top-row" style="border-bottom:1px solid var(--line);">
          <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
          <span style="font-size:15px;font-weight:800;">记录</span>
          ${renderCapsule(false)}
        </div>

        <div class="compose-body">
          <div class="compose-media-strip">
            ${c.images.map((img, i) => `
              <div class="cm-thumb">
                <img src="${escapeHtml(img)}" alt="素材${i + 1}" />
                ${c.mediaType === 'video' && i === 0 ? '<span class="video-dur-pill" style="right:4px;bottom:4px;padding:2px 6px;font-size:9px;">▶ 0:12</span>' : ''}
                ${c.images.length > 1 ? `<button class="cm-del" data-action="compose-del-img" data-idx="${i}" type="button">×</button>` : ''}
              </div>
            `).join('')}
            ${c.images.length < 4 && c.mediaType !== 'video' ? `
              <button class="cm-add-box" data-action="compose-add-img" type="button" aria-label="添加照片">
                <span style="font-size:24px;line-height:1;">+</span>
              </button>
            ` : ''}
          </div>

          <input id="composeTitleInput" class="compose-title-input" type="text" value="${escapeHtml(c.title)}" placeholder="添加标题" />
          <textarea id="composeBodyInput" class="compose-body-input" placeholder="添加正文...">${escapeHtml(c.body)}</textarea>

          <div class="compose-topic-row">
            ${QUICK_TOPICS.map((t) => `
              <button class="ct-pill ${(c.tags || []).includes(t) ? 'active' : ''}" data-action="compose-toggle-topic" data-val="${t}" type="button"># ${t}</button>
            `).join('')}
          </div>

          <div class="compose-section">
            <div class="compose-sec-head">
              <strong>关联猫咪</strong>
            </div>
            <div class="compose-cat-list">
              ${myCats.map((cat) => `
                <button class="ccat-chip ${c.catIds.includes(cat.id) ? 'active' : ''}" data-action="compose-toggle-cat" data-cat-id="${cat.id}" type="button">
                  <img src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
                  <span>${escapeHtml(cat.name)}</span>
                </button>
              `).join('')}
              <button class="ccat-ai-new" data-action="open-mint-from-compose" type="button">
                <span>+ 新猫咪</span>
              </button>
            </div>
          </div>

          <div class="compose-section">
            <div class="compose-sec-head">
              <strong>记录类型</strong>
            </div>
            <div class="compose-cat-list">
              ${RECORD_TYPES.map((rt) => `
                <button class="ct-pill ${cleanMilestoneText(c.milestone) === rt ? 'active' : ''}" data-action="compose-set-ms" data-val="${escapeHtml(rt)}" type="button">${escapeHtml(rt)}</button>
              `).join('')}
            </div>
          </div>

          <div class="compose-row-item">
            <span>日期</span>
            <label class="compose-date-btn">
              <span>${escapeHtml(dateLabel)} ›</span>
              <input id="composeDateInput" type="date" value="${escapeHtml(c.date || todayStr)}" />
            </label>
          </div>

          <div class="compose-row-item">
            <span>可见范围</span>
            <div class="vis-switch">
              <button class="vis-opt ${c.visibility === 'public' ? 'active' : ''}" data-action="compose-set-vis" data-val="public" type="button">公开</button>
              <button class="vis-opt ${c.visibility === 'private' ? 'active' : ''}" data-action="compose-set-vis" data-val="private" type="button">私密</button>
            </div>
          </div>
        </div>

        <div class="compose-footer">
          <button class="draft-btn-min" data-action="save-draft" type="button">
            <span>存草稿</span>
          </button>
          <button class="publish-btn-main" data-action="submit-record" type="button">
            ${c.visibility === 'public' ? '发布' : '保存'}
          </button>
        </div>

        ${opts.forceMintOverlay ? renderMintOverlay({ image: c.images[0], ai, name: ai.suggestedName, breedId: ai.breedId, ownership: 'owned' }) : ''}
        ${!opts.forBoard ? renderGlobalOverlays() : ''}
      </div>
    `;
  }

  // ===== 步骤 3（按需独立浮层）：生成猫卡 =====
  function renderMintOverlay(ctx) {
    if (!ctx) return '';
    const breedId = ctx.breedId || ctx.ai.breedId;
    const nameVal = ctx.name !== undefined ? ctx.name : ctx.ai.suggestedName;
    const litMap = getLitBreedMap();
    const existingSameBreed = (litMap[breedId] || []).find((c) => c.ownership !== 'friend');

    return `
      <div class="mint-overlay" data-action="close-mint">
        ${existingSameBreed ? `
          <button class="dup-cat-hint" data-action="merge-existing-cat" data-cat-id="${existingSameBreed.id}" type="button" data-stop="1">
            <span>关联已有「${escapeHtml(existingSameBreed.name)}」</span>
            <span>›</span>
          </button>
        ` : ''}
        <div class="polaroid-mint-card" data-stop="1">
          <img class="polaroid-mint-img" src="${escapeHtml(ctx.image)}" alt="新猫卡" />
          <div class="pm-inline-row">
            <input id="mintInlineName" class="pm-name-input" type="text" value="${escapeHtml(nameVal)}" placeholder="猫咪名字" />
            <select id="mintInlineBreed" class="pm-breed-select">
              ${window.CAT_DATA.breeds.map((b) => `<option value="${b.id}" ${b.id === breedId ? 'selected' : ''}>${escapeHtml(b.name.replace('中华田园', ''))}</option>`).join('')}
            </select>
          </div>
          <div class="pm-owner-pills">
            <button class="pm-owner-btn ${ctx.ownership === 'owned' ? 'active' : ''}" data-action="set-mint-own" data-val="owned" type="button">我的猫</button>
            <button class="pm-owner-btn ${ctx.ownership === 'encountered' ? 'active' : ''}" data-action="set-mint-own" data-val="encountered" type="button">偶遇</button>
          </div>
        </div>
        <div style="width:100%;display:grid;grid-template-columns:1fr 1.5fr;gap:10px;margin-top:14px;" data-stop="1">
          <button class="pbtn-ghost" data-action="close-mint-btn" type="button">取消</button>
          <button class="pbtn-solid" data-action="confirm-mint-card" type="button">生成猫卡</button>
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
            ${posts.map((post, idx) => {
              const imgCount = post.images && post.images.length ? post.images.length : 1;
              return `
              <article class="xhs-card" data-action="open-post" data-record-id="${post.id}">
                <div class="xhs-img-box ${idx % 3 === 0 ? 'tall' : 'sq'}">
                  <img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title || post.body)}" />
                  ${imgCount > 1 ? `<span class="xhs-multi-badge">${MULTI_PHOTO_SVG}</span>` : ''}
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
            `;
            }).join('')}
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
            <span>识别到「${escapeHtml(getBreed(rec.aiHintBreedId).name.replace('中华田园', ''))}」</span>
            <button data-action="open-mint-from-post" data-record-id="${rec.id}" type="button">生成猫卡</button>
          </div>
        ` : ''}

        ${(() => {
          const imgs = rec.images && rec.images.length ? rec.images : [rec.image];
          const curIdx = Math.max(0, Math.min(ui.postSlideIdx || 0, imgs.length - 1));
          if (imgs.length <= 1) {
            return `<img class="post-hero-photo" src="${escapeHtml(imgs[0])}" alt="笔记配图" style="margin-top:${showMintNudge ? '10px' : '0'};" />`;
          }
          return `
            <div class="post-carousel-wrap" style="margin-top:${showMintNudge ? '10px' : '0'};">
              <div id="postCarouselTrack" class="post-carousel-track" data-total="${imgs.length}">
                ${imgs.map((src, i) => `
                  <div class="post-carousel-slide"><img src="${escapeHtml(src)}" alt="笔记配图 ${i + 1}" /></div>
                `).join('')}
              </div>
              <span id="postCarouselCount" class="post-carousel-count">${curIdx + 1}/${imgs.length}</span>
              ${curIdx > 0 ? '<button class="post-carousel-nav prev" data-action="post-slide-prev" type="button" aria-label="上一张">‹</button>' : ''}
              ${curIdx < imgs.length - 1 ? '<button class="post-carousel-nav next" data-action="post-slide-next" type="button" aria-label="下一张">›</button>' : ''}
              <div id="postCarouselDots" class="post-carousel-dots">
                ${imgs.map((_, i) => `<span class="pc-dot ${i === curIdx ? 'active' : ''}"></span>`).join('')}
              </div>
            </div>
          `;
        })()}
        <div class="post-article">
          ${rec.title ? `<h1>${escapeHtml(rec.title)}</h1>` : ''}
          <p>${escapeHtml(rec.body)}</p>
          <div class="post-time-line">
            ${escapeHtml(rec.date)}
          </div>

          ${linkedCats.map((lc) => `
            <button class="linked-cat-min" data-action="open-cat" data-cat-id="${lc.id}" type="button">
              <div class="lcm-left">
                <img src="${escapeHtml(lc.cover)}" alt="${escapeHtml(lc.name)}" />
                <div>
                  <strong>${escapeHtml(lc.name)}</strong>
                  <span>${escapeHtml(getBreed(lc.breedId).name.replace('中华田园', ''))}</span>
                </div>
              </div>
              <span class="lcm-arrow">›</span>
            </button>
          `).join('')}
        </div>

        <div class="comments-wrap">
          <div style="font-size:12px;font-weight:700;color:var(--ink-3);margin-bottom:12px;">共 ${rec.comments.length} 条评论</div>
          ${rec.comments.length === 0 ? '<div style="font-size:12.5px;color:var(--ink-3);">暂无评论</div>' : rec.comments.map((c) => `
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

    function renderMomentsMedia(rec) {
      const imgs = rec.images && rec.images.length ? rec.images : [rec.image];
      let inner = `<img src="${escapeHtml(imgs[0])}" alt="猫咪记录" />`;
      if (imgs.length >= 3) {
        inner = `<div class="wx-m-grid-3"><img src="${escapeHtml(imgs[0])}" alt="图1" /><img src="${escapeHtml(imgs[1])}" alt="图2" /><img src="${escapeHtml(imgs[2])}" alt="图3" /></div>`;
      } else if (imgs.length === 2) {
        inner = `<div class="wx-m-grid-2"><img src="${escapeHtml(imgs[0])}" alt="图1" /><img src="${escapeHtml(imgs[1])}" alt="图2" /></div>`;
      }
      return `
        <div class="wx-m-media">
          ${inner}
          ${rec.mediaType === 'video' ? '<div class="wx-m-play"><span>▶</span></div>' : ''}
          ${rec.visibility === 'private' ? `<span class="wx-m-lock">${LOCK_SVG}</span>` : ''}
        </div>
      `;
    }

    const yearGroups = [];
    const yearMap = {};
    entries.forEach((rec) => {
      const yr = (rec.date || '2026-12-10').slice(0, 4);
      if (!yearMap[yr]) {
        yearMap[yr] = { year: yr, items: [] };
        yearGroups.push(yearMap[yr]);
      }
      yearMap[yr].items.push(rec);
    });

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
            <span>${selectedCat.birthDate ? calcCatAgeLabel(selectedCat.birthDate) : getBreed(selectedCat.breedId).name.replace('中华田园', '')}</span>
          </div>
          <button style="font-weight:700;color:#111;" data-action="open-passport" data-cat-id="${selectedCat.id}" type="button">猫咪护照 ›</button>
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
                    <span class="memory-badge">${escapeHtml(cleanMilestoneText(mem.badge))}</span>
                    <span class="memory-play-chip">▶ 时光机</span>
                  </div>
                  <div>
                    <div class="memory-title">${escapeHtml(mem.title)}</div>
                  </div>
                </div>
              </button>
            `).join('')}
          </div>
        ` : ''}

        ${entries.length === 0 ? '<div class="empty-min">暂无记录</div>' : ui.albumView === 'story' ? `
          <div class="wx-moments-wrap">
            ${yearGroups.map((yg) => `
              <div class="wx-year-head">${escapeHtml(yg.year)}年</div>
              ${yg.items.map((rec) => {
                const relatedCats = (rec.catIds || []).map((id) => getCat(id)).filter(Boolean);
                const primaryCat = relatedCats[0] || null;
                const parts = (rec.date || '2026-12-10').split('-');
                const monthNum = parseInt(parts[1] || '12', 10);
                const dayStr = String(parts[2] || '01').padStart(2, '0');
                const isMs = isSpecialMilestone(rec.milestone);
                const isVac = isHealthMilestone(rec.milestone);
                const subLeft = !selectedCat
                  ? relatedCats.map((c) => c.name).join(' · ')
                  : (isMs ? cleanMilestoneText(rec.milestone) : '');
                const imgs = rec.images && rec.images.length ? rec.images : [rec.image];
                const excerpt = (rec.visibility === 'private' && rec.body)
                  ? rec.body
                  : (rec.title && rec.body && rec.title !== rec.body
                    ? `${cleanMilestoneText(rec.title)} ${rec.body}`
                    : cleanMilestoneText(rec.title || rec.body || ''));
                const openAct = rec.visibility === 'public' ? 'open-post' : 'open-lightbox';
                return `
                  <article class="wx-moment-row">
                    <div class="wx-m-date">
                      <div class="wx-m-dayline">
                        <strong class="wx-m-day">${escapeHtml(dayStr)}</strong>
                        <span class="wx-m-month">${monthNum}月</span>
                      </div>
                      ${subLeft ? `<span class="wx-m-sub">${escapeHtml(subLeft)}</span>` : ''}
                    </div>
                    <div class="wx-m-card" data-action="${openAct}" data-record-id="${rec.id}" role="button">
                      ${renderMomentsMedia(rec)}
                      <div class="wx-m-text">
                        <p class="wx-m-excerpt">${escapeHtml(excerpt)}</p>
                        <div class="wx-m-meta">
                          <span>
                            ${imgs.length > 1 ? `共${imgs.length}张` : (rec.mediaType === 'video' ? (rec.duration || '0:12') : '')}
                            ${!selectedCat && isMs ? `<span class="wx-m-ms">${imgs.length > 1 || rec.mediaType === 'video' ? ' · ' : ''}${escapeHtml(cleanMilestoneText(rec.milestone))}</span>` : ''}
                          </span>
                          ${isVac && primaryCat
                            ? `<button class="wx-m-pp-btn" data-action="open-passport" data-cat-id="${primaryCat.id}" type="button">猫咪护照 ›</button>`
                            : ''
                          }
                        </div>
                      </div>
                    </div>
                  </article>
                `;
              }).join('')}
            `).join('')}
          </div>
        ` : groups.map((g) => `
          <section>
            <div class="ios-month-head">
              <strong>${escapeHtml(g.title)}</strong>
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
              <div style="font-size:12.5px;font-weight:800;">${escapeHtml(cleanMilestoneText(mem.badge))}</div>
              <button style="color:#FFF;font-size:20px;padding:4px 8px;" data-action="close-memory" type="button" aria-label="关闭时光机">✕</button>
            </div>
          </div>

          <div class="tm-tap-zones">
            <button data-action="tm-prev" type="button" aria-label="上一幕"></button>
            <button data-action="tm-next" type="button" aria-label="下一幕"></button>
          </div>

          <div class="tm-caption-block">
            <span class="tm-slide-tag">${escapeHtml(cleanMilestoneText(slide.tag))}</span>
            <div class="tm-slide-date">${escapeHtml(slide.date)}</div>
            <p class="tm-slide-text">${escapeHtml(slide.caption)}</p>
            <div class="tm-bottom-actions">
              <button class="pbtn-ghost" data-action="open-memory-poster" data-mem-id="${escapeHtml(mem.id)}" type="button" style="height:40px;font-size:12.5px;">保存长图</button>
              ${isRainbow
                ? `<button class="pbtn-solid" data-action="tm-letter" type="button" style="height:40px;font-size:12.5px;">写封信</button>`
                : `<button class="pbtn-solid" data-action="tm-shoot-now" data-cat-id="${escapeHtml(mem.catId)}" type="button" style="height:40px;font-size:12.5px;">拍张照</button>`
              }
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderCollectibleCatCard(cat, visitor = false) {
    const breed = getBreed(cat.breedId);
    const isOwned = cat.ownership === 'owned' && !visitor;
    const age = isOwned && cat.birthDate ? calcCatAgeLabel(cat.birthDate) : '';
    const serial = `NO.${cat.serialNo.replace('CAT-', '')}`;
    const stamp = isOwned ? '我的' : (visitor ? '' : escapeHtml(cat.sourceLabel.slice(0, 2)));
    const coat = breed.coatColor || '#8A8A8E';
    const accent = breed.accentColor || '#F6F5F2';
    const pipCount = Math.min(3, Math.max(1, Math.round((breed.traits?.friendly || 4) * 3 / 5)));

    return `
      <button class="polaroid-card" style="--card-coat:${escapeHtml(coat)};--card-accent:${escapeHtml(accent)};" data-action="open-cat" data-cat-id="${cat.id}" ${visitor ? 'data-visitor="1"' : ''} type="button">
        <div class="tc-inner">
          <div class="tc-head">
            <span class="tc-serial">${escapeHtml(serial)}</span>
            ${stamp ? `<span class="tc-stamp">${stamp}</span>` : `<span class="tc-stamp">MOWO</span>`}
          </div>
          <div class="tc-art">
            <img src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
          </div>
          <div class="tc-foot">
            <div class="tc-name-row">
              <strong>${escapeHtml(cat.name)}</strong>
              <span>${escapeHtml(age)}</span>
            </div>
            <div class="tc-sub-row">
              <span class="tc-breed">${escapeHtml(breed.name.replace('中华田园', ''))}</span>
              <span class="tc-pips">${[1, 2, 3].map((n) => `<span class="tc-pip ${n <= pipCount ? '' : 'dim'}"></span>`).join('')}</span>
            </div>
          </div>
        </div>
      </button>
    `;
  }

  // ===== Tab 4：图鉴（卡档一体按关系分层 + 30种纯猫百科） =====
  function renderDexScreen(forBoard = false) {
    const litMap = getLitBreedMap();
    const litCount = Object.keys(litMap).length;
    const total = window.CAT_DATA.breeds.length;

    const ownedCards = dataState.cats.filter((c) => c.ownership === 'owned');
    const collectedCards = dataState.cats.filter((c) => c.ownership !== 'owned');
    const filteredCards = ui.cardFilter === 'all'
      ? dataState.cats
      : dataState.cats.filter((c) => c.ownership === ui.cardFilter);

    const renderPolaroidCardItem = (cat) => renderCollectibleCatCard(cat, false);

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <div class="top-nav-tabs">
          <button class="top-nav-tab ${ui.dexSubTab === 'cards' ? 'active' : ''}" data-action="set-dex-sub" data-val="cards" type="button">猫卡</button>
          <button class="top-nav-tab ${ui.dexSubTab === 'breeds' ? 'active' : ''}" data-action="set-dex-sub" data-val="breeds" type="button">品种</button>
        </div>
        <div class="top-right-group">
          ${ui.dexSubTab === 'breeds' ? `<button class="dex-test-chip" data-action="open-cat-test" data-mode="breed" type="button">✨ 测猫系</button>` : ''}
          <span style="font-size:12px;font-weight:700;color:var(--ink-2);">${litCount} / ${total}</span>
          ${renderCapsule(false)}
        </div>
      </div>

      ${ui.dexSubTab === 'cards' ? `
        <div class="sub-filter-line">
          <button class="${ui.cardFilter === 'all' ? 'active' : ''}" data-action="set-card-f" data-val="all" type="button">全部</button>
          <button class="${ui.cardFilter === 'owned' ? 'active' : ''}" data-action="set-card-f" data-val="owned" type="button">我的猫</button>
          <button class="${ui.cardFilter === 'encountered' ? 'active' : ''}" data-action="set-card-f" data-val="encountered" type="button">偶遇</button>
          <button class="${ui.cardFilter === 'friend' ? 'active' : ''}" data-action="set-card-f" data-val="friend" type="button">好友</button>
        </div>
        <div class="phone-body">
          ${ui.cardFilter === 'all' ? `
            ${ownedCards.length > 0 ? `
              <div class="dex-group-head">
                <strong>我的猫咪</strong>
              </div>
              <div class="card-gallery" style="padding-bottom:12px;">
                ${ownedCards.map(renderPolaroidCardItem).join('')}
              </div>
            ` : ''}
            <div class="dex-group-head">
              <strong>收集的猫卡</strong>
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

  // ===== 猫卡详情页（视角权限严格裁剪：主人看自家猫才显示护照与全量故事线；访客看他人猫一律隐藏护照与私密记录） =====
  function renderCatDetailScreen(catId, forBoard = false, visitorView = false) {
    const cat = getCat(catId) || dataState.cats[0];
    const breed = getBreed(cat.breedId);
    const isOwnerView = (cat.ownership === 'owned') && !visitorView;
    const catRecs = dataState.records.filter((r) => recordBelongsToCat(r, cat.id) && (isOwnerView || r.visibility === 'public'));
    const isFollowed = dataState.followedCatIds.includes(cat.id);
    const age = cat.birthDate ? calcCatAgeLabel(cat.birthDate) : '';

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
        <span style="font-size:14.5px;font-weight:800;">猫卡</span>
        ${renderCapsule(false)}
      </div>

      <div class="phone-body">
        <div class="cat-detail-wrap">
          <div class="cd-polaroid" style="--card-coat:${escapeHtml(breed.coatColor || '#8A8A8E')};--card-accent:${escapeHtml(breed.accentColor || '#F6F5F2')};">
            <div class="cd-card-inner">
              <div class="cd-card-head">
                <span class="tc-serial" style="font-size:11px;">NO.${escapeHtml(cat.serialNo.replace('CAT-', ''))}</span>
                <span class="tc-stamp" style="font-size:10px;padding:2px 8px;">${isOwnerView ? '我的' : 'MOWO CARD'}</span>
              </div>
              <img class="cd-card-photo" src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
              <div class="cd-card-body">
                <div class="cd-title">
                  <h2>${escapeHtml(cat.name)}</h2>
                  <button style="font-size:12px;font-weight:700;color:var(--ink-2);" data-action="open-breed" data-breed-id="${breed.id}" type="button">${escapeHtml(breed.name.replace('中华田园', ''))} ›</button>
                </div>
                <div class="cd-meta-lines">
                  <div>${escapeHtml(age || breed.en)}${!visitorView && cat.fromFriend ? ` · 来自 ${escapeHtml(cat.fromFriend)}` : ''}${cat.status === 'rainbow' ? ' · 在喵星' : ''}</div>
                  ${cat.feature ? `<div style="margin-top:6px;color:#111;">${escapeHtml(cat.feature)}</div>` : ''}
                </div>

                ${isOwnerView ? `
                  <button class="passport-entry-pill" data-action="open-passport" data-cat-id="${cat.id}" type="button">
                    <strong>🛂 猫咪护照</strong>
                    <span>›</span>
                  </button>
                  <button class="cat-bond-entry" data-action="open-cat-test" data-mode="bond" data-cat-id="${cat.id}" type="button">
                    <strong>✨ 测人猫契合度</strong>
                    <span>›</span>
                  </button>
                ` : ''}
              </div>
            </div>
          </div>

          <div class="cd-section-title">
            <span>${isOwnerView ? '故事线' : '相关笔记'}</span>
            ${isOwnerView ? `<button style="font-size:12px;color:var(--ink-3);font-weight:600;" data-action="jump-cat-album" data-cat-id="${cat.id}" type="button">全部 ›</button>` : ''}
          </div>
          ${catRecs.length === 0 ? '<div style="font-size:12px;color:var(--ink-3);padding:8px 0;">暂无记录</div>' : `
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
        ${!isOwnerView ? `<button class="btn-icon-pill" data-action="toggle-follow-cat" data-cat-id="${cat.id}" type="button">${isFollowed ? '已追更' : '追更'}</button>` : ''}
        <button class="btn-soft" data-action="share-cat" data-cat-id="${cat.id}" type="button">分享猫卡</button>
        ${!visitorView && cat.ownership !== 'friend'
          ? `<button class="btn-black" data-action="shoot-for-cat" data-cat-id="${cat.id}" type="button">记一笔</button>`
          : `<button class="btn-black" data-action="open-breed" data-breed-id="${breed.id}" type="button">品种百科</button>`
        }
      </div>
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 猫咪护照页 =====
  function renderCatPassportScreen(catId, forBoard = false) {
    const cat = getCat(catId) || dataState.cats[0];
    const breed = getBreed(cat.breedId);
    const pp = ensurePassport(cat);
    const age = cat.birthDate ? calcCatAgeLabel(cat.birthDate) : '未知';
    const days = cat.homeDate ? calcDaysTogether(cat.homeDate) : null;
    const isRainbow = cat.status === 'rainbow';

    const storyVaccines = dataState.records
      .filter((r) => recordBelongsToCat(r, cat.id) && isHealthMilestone(r.milestone))
      .map((r) => ({ date: r.date, title: r.title || '就医 / 疫苗', detail: r.body, recordId: r.id, thumb: r.image }));

    const allHealthLogs = [
      ...storyVaccines,
      ...(pp.vaccines || []).map((v) => ({ date: v.date, title: v.title, detail: v.detail, recordId: null, thumb: null }))
    ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
        <span style="font-size:14.5px;font-weight:800;">猫咪护照</span>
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
                <span class="pp-eyebrow">CAT PASSPORT</span>
                <span class="pp-banner-title">${escapeHtml(cat.serialNo)}</span>
              </div>
              <button class="pp-status-toggle ${isRainbow ? 'rainbow' : ''}" data-action="toggle-cat-status" data-cat-id="${cat.id}" type="button">
                ${isRainbow ? '在喵星' : '在身边'}
              </button>
            </div>

            <div class="pp-id-block">
              <img class="pp-photo" src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
              <div class="pp-fields">
                <div class="pp-field"><label>名字</label><strong>${escapeHtml(cat.name)}</strong></div>
                <div class="pp-field"><label>品种</label><strong>${escapeHtml(breed.name.replace('中华田园', ''))}</strong></div>
                <div class="pp-field"><label>年龄</label><strong>${escapeHtml(age)}</strong></div>
                <div class="pp-field"><label>体重</label><strong>${escapeHtml(pp.weight)}</strong></div>
                <div class="pp-field full"><label>状态</label><strong>${escapeHtml(cat.gender || '猫咪')}${days ? ` · 相伴 ${days} 天` : ''}</strong></div>
              </div>
            </div>

            <div class="pp-section">
              <div class="pp-sec-head">
                <strong>日常照护</strong>
              </div>
              <div class="pp-care-item"><b>饮食</b>${escapeHtml(pp.diet)}</div>
              <div class="pp-care-item"><b>习性</b>${escapeHtml(pp.personality)}</div>
              <div class="pp-care-item"><b>照护</b>${escapeHtml(pp.careNote)}</div>
              <div class="pp-care-item"><b>医院</b>${escapeHtml(pp.vetHospital)}</div>
            </div>

            <div class="pp-section">
              <div class="pp-sec-head">
                <strong>健康记录</strong>
                <button style="font-size:11.5px;font-weight:700;color:#111;" data-action="shoot-vaccine-for-cat" data-cat-id="${cat.id}" type="button">+ 添加</button>
              </div>
              ${allHealthLogs.length === 0 ? '<div style="font-size:12px;color:var(--ink-3);">暂无记录</div>' : allHealthLogs.map((v) => `
                <div class="pp-vac-row">
                  <div class="pp-vac-left">
                    <strong>${escapeHtml(cleanMilestoneText(v.title))}</strong>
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
        <button class="btn-soft" data-action="open-handoff-card" data-cat-id="${cat.id}" type="button">生成照护卡</button>
        <button class="btn-black" data-action="share-passport-wx" data-cat-id="${cat.id}" type="button">微信分享</button>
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
            <div class="cd-section-title"><span>我的${escapeHtml(breed.name.replace('中华田园', ''))}</span></div>
            <div class="card-gallery" style="padding:0;">
              ${catsOf.map((cat) => renderCollectibleCatCard(cat, false)).join('')}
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

  function renderProfileCatCardItem(cat, visitor = false) {
    return renderCollectibleCatCard(cat, visitor);
  }

  // ===== Tab 5：我的（小红书同构极简骨架 · 主人视角） =====
  function renderProfileScreen(forBoard = false) {
    const me = window.CAT_DATA.currentUser;
    const prof = dataState.profile || { nickname: me.nickname, city: me.city, bio: '在日常光影里认真记录小猫的每一年 🐾' };
    const ownedCats = dataState.cats.filter((c) => c.ownership === 'owned');
    const myAllRecords = dataState.records.filter((r) => r.authorId === me.id);
    const myPublicPosts = myAllRecords.filter((r) => r.visibility === 'public');
    const collects = dataState.records.filter((r) => r.collected);
    const likes = myPublicPosts.reduce((s, r) => s + r.likes + r.collects, 0);
    const litCount = Object.keys(getLitBreedMap()).length;
    const totalBreeds = window.CAT_DATA.breeds.length;

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="open-drawer" type="button" aria-label="更多">☰</button>
        <div class="top-right-group">
          <button class="top-share-btn" data-action="share-profile" data-target-id="${me.id}" type="button" aria-label="分享主页">${SHARE_SVG}</button>
          ${renderCapsule(false)}
        </div>
      </div>

      <div class="phone-body">
        <div class="profile-person-card">
          <div class="ph-row">
            <div class="ph-av">${escapeHtml((prof.nickname || me.avatarText).slice(0, 1))}</div>
            <div class="ph-info">
              <div class="ph-name-line">
                <h2>${escapeHtml(prof.nickname)}</h2>
                ${prof.catBadge ? `<button class="ph-cat-badge" data-action="open-cat-test" data-mode="breed" type="button">${escapeHtml(prof.catBadge)}</button>` : ''}
              </div>
              <p>MOWO 号：${escapeHtml(me.mowoId)} · ${escapeHtml(prof.city)}</p>
            </div>
          </div>

          <p class="pp-user-bio">${escapeHtml(prof.bio)}</p>

          <div class="ph-stats-actions">
            <div class="ph-stats">
              <div class="ph-stat"><strong>${dataState.followedAuthorIds.length}</strong><span>关注</span></div>
              <div class="ph-stat"><strong>${dataState.followedCatIds.length}</strong><span>追猫</span></div>
              <div class="ph-stat"><strong>86</strong><span>粉丝</span></div>
              <div class="ph-stat"><strong>${likes}</strong><span>获赞与收藏</span></div>
            </div>
            <div class="ph-actions">
              <button class="ph-btn-ghost" data-action="open-edit-profile" type="button">编辑资料</button>
            </div>
          </div>

          <div class="profile-cats-strip">
            <span class="pcs-label">我的猫</span>
            ${ownedCats.map((c) => `
              <div class="pcs-cat-pill">
                <button class="pcs-cat-main" data-action="open-cat" data-cat-id="${c.id}" type="button">
                  <img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" />
                  <strong>${escapeHtml(c.name)}</strong>
                </button>
                <button class="pcs-pp-link" data-action="open-passport" data-cat-id="${c.id}" type="button">护照 ›</button>
              </div>
            `).join('')}
            <button class="pcs-add-btn" data-action="add-owned-cat" type="button" aria-label="添加猫咪">+</button>
          </div>

          ${(() => {
            const hist = dataState.testHistory || [];
            const lastBreed = hist.find((h) => h.mode === 'breed');
            const lastBond = hist.find((h) => h.mode === 'bond');
            return `
              <div class="profile-activity-row">
                <button class="pa-card" data-action="open-cat-test" data-mode="breed" type="button">
                  <span class="pa-left"><span class="pa-icon">${ACTIVITY_FACE_SVG}</span><strong>测猫相</strong></span>
                  <span class="pa-right">${lastBreed ? escapeHtml(lastBreed.badge) + ' ›' : '›'}</span>
                </button>
                <button class="pa-card" data-action="open-cat-test" data-mode="bond" type="button">
                  <span class="pa-left"><span class="pa-icon">${ACTIVITY_BOND_SVG}</span><strong>人猫匹配度</strong></span>
                  <span class="pa-right">${lastBond ? lastBond.score + '% ›' : '›'}</span>
                </button>
              </div>
            `;
          })()}
        </div>

        <div class="profile-tabs-row">
          <div class="profile-tabs-left">
            <button class="ptab-btn ${ui.profileSubTab === 'posts' ? 'active' : ''}" data-action="set-prof-sub" data-val="posts" type="button">猫记</button>
            <button class="ptab-btn ${ui.profileSubTab === 'cards' ? 'active' : ''}" data-action="set-prof-sub" data-val="cards" type="button">猫卡</button>
            <button class="ptab-btn ${ui.profileSubTab === 'collects' ? 'active' : ''}" data-action="set-prof-sub" data-val="collects" type="button">收藏 ${LOCK_SVG}</button>
          </div>
          ${ui.profileSubTab === 'cards' ? `
            <button class="ptab-dex-badge" data-jump="dex-breeds" type="button">${litCount} / ${totalBreeds} ›</button>
          ` : ''}
        </div>

        ${ui.profileSubTab === 'posts' ? `
          ${myAllRecords.length === 0 ? '<div class="empty-min">暂无猫记</div>' : `
            <div class="xhs-grid">
              ${myAllRecords.map((rec, idx) => {
                const isPriv = rec.visibility === 'private';
                return `
                  <article class="xhs-card" data-action="${isPriv ? 'open-lightbox' : 'open-post'}" data-record-id="${rec.id}">
                    <div class="xhs-img-box ${idx % 2 === 0 ? 'sq' : 'tall'}">
                      <img src="${escapeHtml(rec.image)}" alt="猫记" />
                      ${isPriv ? `<span class="xhs-lock-badge" title="仅自己可见">${LOCK_SVG}</span>` : ''}
                    </div>
                    <div class="xhs-title">${escapeHtml(rec.title || rec.body)}</div>
                    <div class="xhs-meta"><span>${escapeHtml(rec.date)}</span><span>${isPriv ? '私密' : `♡ ${rec.likes}`}</span></div>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        ` : ui.profileSubTab === 'cards' ? `
          <div class="card-gallery">
            ${dataState.cats.map((cat) => renderProfileCatCardItem(cat, false)).join('')}
          </div>
        ` : `
          <div class="xhs-grid">
            ${collects.length === 0 ? '<div class="empty-min" style="grid-column:1/-1;">暂无收藏</div>' : collects.map((rec) => `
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

  // ===== 他人主页（同构小红书极简骨架 · 外部访客权限严格裁剪：无私密记录、无护照、无收藏夹） =====
  function renderAuthorProfileScreen(authorId, forBoard = false) {
    if (authorId === window.CAT_DATA.currentUser.id) return renderProfileScreen(forBoard);
    const author = AUTHOR_PROFILES[authorId] || {
      id: authorId, mowoId: 'CAT-20418', nickname: '猫友', avatarText: '猫', color: '#111', city: '杭州', bio: '热爱记录猫咪日常。', followingPeople: 16, followingCats: 9, fans: 32, catIds: [], cardIds: []
    };
    const authorCats = (author.catIds || []).map((id) => getCat(id)).filter(Boolean);
    const authorCards = ((author.cardIds && author.cardIds.length ? author.cardIds : author.catIds) || [])
      .map((id) => getCat(id))
      .filter(Boolean);
    const authorBreedSet = new Set(authorCards.map((c) => c.breedId));
    const totalBreeds = window.CAT_DATA.breeds.length;
    const authorPosts = dataState.records.filter((r) => r.authorId === authorId && r.visibility === 'public');
    const totalLikes = authorPosts.reduce((s, r) => s + r.likes + r.collects, 0);
    const isFollowing = dataState.followedAuthorIds.includes(authorId);

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
        <div class="top-right-group">
          <button class="top-share-btn" data-action="share-profile" data-target-id="${authorId}" type="button" aria-label="分享主页">${SHARE_SVG}</button>
          ${renderCapsule(false)}
        </div>
      </div>

      <div class="phone-body">
        <div class="profile-person-card">
          <div class="ph-row">
            <div class="ph-av" style="background:${author.color};">${escapeHtml(author.avatarText)}</div>
            <div class="ph-info">
              <h2>${escapeHtml(author.nickname)}</h2>
              <p>MOWO 号：${escapeHtml(author.mowoId || 'CAT-20418')} · ${escapeHtml(author.city)}</p>
            </div>
          </div>

          <p class="pp-user-bio">${escapeHtml(author.bio)}</p>

          <div class="ph-stats-actions">
            <div class="ph-stats">
              <div class="ph-stat"><strong>${author.followingPeople || 16}</strong><span>关注</span></div>
              <div class="ph-stat"><strong>${author.followingCats || 9}</strong><span>追猫</span></div>
              <div class="ph-stat"><strong>${author.fans}</strong><span>粉丝</span></div>
              <div class="ph-stat"><strong>${totalLikes}</strong><span>获赞与收藏</span></div>
            </div>
            <div class="ph-actions">
              <button class="ph-btn-primary ${isFollowing ? 'following' : ''}" data-action="toggle-follow-author" data-author-id="${authorId}" type="button">${isFollowing ? '已关注' : '+ 关注'}</button>
            </div>
          </div>

          ${authorCats.length ? `
            <div class="profile-cats-strip">
              <span class="pcs-label">TA 的猫</span>
              ${authorCats.map((c) => `
                <div class="pcs-cat-pill">
                  <button class="pcs-cat-main" data-action="open-cat" data-cat-id="${c.id}" data-visitor="1" type="button">
                    <img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" />
                    <strong>${escapeHtml(c.name)}</strong>
                  </button>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="profile-tabs-row">
          <div class="profile-tabs-left">
            <button class="ptab-btn ${ui.authorSubTab === 'posts' ? 'active' : ''}" data-action="set-author-sub" data-val="posts" type="button">猫记</button>
            <button class="ptab-btn ${ui.authorSubTab === 'cards' ? 'active' : ''}" data-action="set-author-sub" data-val="cards" type="button">猫卡</button>
          </div>
          ${ui.authorSubTab === 'cards' ? `
            <span class="ptab-dex-badge">${authorBreedSet.size} / ${totalBreeds}</span>
          ` : ''}
        </div>

        ${ui.authorSubTab === 'posts' ? `
          ${authorPosts.length === 0 ? '<div class="empty-min">暂无猫记</div>' : `
            <div class="xhs-grid">
              ${authorPosts.map((rec, idx) => `
                <article class="xhs-card" data-action="open-post" data-record-id="${rec.id}">
                  <div class="xhs-img-box ${idx % 2 === 0 ? 'sq' : 'tall'}"><img src="${escapeHtml(rec.image)}" alt="猫记" /></div>
                  <div class="xhs-title">${escapeHtml(rec.title || rec.body)}</div>
                  <div class="xhs-meta"><span>${escapeHtml(rec.date)}</span><span>♡ ${rec.likes}</span></div>
                </article>
              `).join('')}
            </div>
          `}
        ` : `
          ${authorCards.length === 0 ? '<div class="empty-min">暂无公开猫卡</div>' : `
            <div class="card-gallery">
              ${authorCards.map((cat) => renderProfileCatCardItem(cat, true)).join('')}
            </div>
          `}
        `}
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
                <strong style="font-size:15px;display:block;margin-bottom:12px;">编辑记录</strong>
                <div class="sheet-field"><label>标题</label><input class="sheet-input" name="title" value="${escapeHtml(rec.title || '')}" /></div>
                <div class="sheet-field"><label>日期</label><input class="sheet-input" name="date" type="date" value="${escapeHtml(rec.date)}" /></div>
                <div class="sheet-field">
                  <label>记录类型</label>
                  <select class="sheet-input" name="milestone">
                    ${RECORD_TYPES.map((m) => `<option value="${escapeHtml(m === '日常' ? '' : m)}" ${cleanMilestoneText(rec.milestone || '') === (m === '日常' ? '' : m) ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('')}
                  </select>
                </div>
                <div class="sheet-field"><label>内容</label><textarea class="sheet-input" name="body" rows="3">${escapeHtml(rec.body || '')}</textarea></div>
                <div style="display:flex;gap:8px;margin-top:12px;">
                  <button class="btn-soft" data-action="close-modal-btn" type="button">取消</button>
                  <button class="btn-black" type="submit">保存</button>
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
                <strong style="font-size:15px;display:block;margin-bottom:12px;">编辑护照</strong>
                <div class="sheet-field"><label>体重</label><input class="sheet-input" name="weight" value="${escapeHtml(pp.weight)}" /></div>
                <div class="sheet-field"><label>饮食</label><input class="sheet-input" name="diet" value="${escapeHtml(pp.diet)}" /></div>
                <div class="sheet-field"><label>习性</label><input class="sheet-input" name="personality" value="${escapeHtml(pp.personality)}" /></div>
                <div class="sheet-field"><label>照护</label><input class="sheet-input" name="careNote" value="${escapeHtml(pp.careNote)}" /></div>
                <div class="sheet-field"><label>医院</label><input class="sheet-input" name="vetHospital" value="${escapeHtml(pp.vetHospital)}" /></div>
                <div style="display:flex;gap:8px;margin-top:12px;">
                  <button class="btn-soft" data-action="close-modal-btn" type="button">取消</button>
                  <button class="btn-black" type="submit">保存</button>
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
                <strong style="font-size:14px;display:block;margin-bottom:8px;">照护卡</strong>
                <div class="wx-card-mock" style="margin:6px 0 12px;">
                  <div style="display:flex;gap:10px;align-items:center;margin-bottom:8px;">
                    <img src="${escapeHtml(cat.cover)}" style="width:52px;height:52px;border-radius:10px;margin:0;object-fit:cover;" alt="${escapeHtml(cat.name)}" />
                    <div>
                      <strong style="font-size:15px;">${escapeHtml(cat.name)} · ${escapeHtml(pp.weight)}</strong>
                      <div style="font-size:11px;color:var(--ink-2);">${escapeHtml(cat.serialNo)}</div>
                    </div>
                  </div>
                  <div style="font-size:11.5px;line-height:1.6;color:#222;">
                    <div><strong>饮食：</strong>${escapeHtml(pp.diet)}</div>
                    <div><strong>习性：</strong>${escapeHtml(pp.personality)}</div>
                    <div><strong>照护：</strong>${escapeHtml(pp.careNote)}</div>
                    <div><strong>医院：</strong>${escapeHtml(pp.vetHospital)}</div>
                  </div>
                  <div class="mp-footer">
                    <span>MOWO</span>
                    <span class="mp-qr-mock">码</span>
                  </div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button class="btn-soft" data-action="close-modal-btn" type="button">关闭</button>
                  <button class="btn-black" data-action="save-handoff-toast" type="button">保存图片</button>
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
              <strong style="font-size:14px;display:block;margin-bottom:6px;">回忆长图</strong>
              <div class="memory-poster-card">
                <div style="font-size:11px;font-weight:700;color:var(--ink-2);">${escapeHtml(cleanMilestoneText(mem.badge))}</div>
                <strong style="display:block;font-size:15px;margin-top:3px;">${escapeHtml(mem.title)}</strong>
                <div class="mp-pair">
                  <div class="mp-frame"><img src="${escapeHtml(s1.image)}" alt="那时" /><span>${escapeHtml(s1.date.slice(0, 10))}</span></div>
                  <div class="mp-frame"><img src="${escapeHtml(s2.image)}" alt="如今" /><span>${escapeHtml(s2.date.slice(0, 10))}</span></div>
                </div>
                <div style="font-size:11.5px;color:#333;line-height:1.5;">“${escapeHtml(s2.caption)}”</div>
                <div class="mp-footer">
                  <span>MOWO</span>
                  <span class="mp-qr-mock">码</span>
                </div>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">关闭</button>
                <button class="btn-black" data-action="save-memory-poster-toast" type="button">保存图片</button>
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
                <strong style="font-size:15px;">分享猫卡</strong>
                <div class="wx-card-mock">
                  <div style="font-size:13.5px;font-weight:700;">${escapeHtml(cat.name)} · ${escapeHtml(getBreed(cat.breedId).name.replace('中华田园', ''))}</div>
                  <img src="${escapeHtml(cat.cover)}" alt="分享" />
                  <div style="font-size:11px;color:var(--ink-3);">${escapeHtml(cat.serialNo)}</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <button class="btn-soft" data-action="save-poster" type="button">保存海报</button>
                  <button class="btn-black" data-action="send-wx-share" type="button">微信好友</button>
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
              <div style="font-size:13px;font-weight:700;color:#111;">「${escapeHtml(g.fromFriend)}」分享了一张猫卡</div>
              <div class="wx-card-mock">
                <img src="${escapeHtml(g.cover)}" alt="${escapeHtml(g.name)}" style="margin-top:0;" />
                <strong style="font-size:15px;">${escapeHtml(g.name)} · ${escapeHtml(getBreed(g.breedId).name)}</strong>
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">关闭</button>
                <button class="btn-black" data-action="accept-gift" type="button">${exists ? '已收下' : '收下猫卡'}</button>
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
              <h3 style="margin:4px 0 12px;font-size:18px;font-weight:800;">点亮「${escapeHtml(breed.name.replace('中华田园', ''))}」</h3>
              <img src="${escapeHtml(cat.cover)}" style="width:104px;height:104px;border-radius:50%;object-fit:cover;margin:0 auto 10px;" alt="新品种" />
              ${fromFriend && myOwned.length ? `
                <div class="return-gift-bar">
                  <div style="font-size:11.5px;font-weight:700;color:#111;">回赠给「${escapeHtml(fromFriend)}」</div>
                  <div class="return-gift-list">
                    ${myOwned.map((mc) => `
                      <button class="rg-chip" data-action="send-return-gift" data-cat-name="${escapeHtml(mc.name)}" data-friend="${escapeHtml(fromFriend)}" type="button">
                        <img src="${escapeHtml(mc.cover)}" alt="${escapeHtml(mc.name)}" />
                        <span>${escapeHtml(mc.name)}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
              <div style="display:flex;gap:8px;margin-top:14px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">好的</button>
                <button class="btn-black" data-action="go-breeds" type="button">查看图鉴</button>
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
              <strong style="font-size:15px;display:block;margin-bottom:10px;">共享成员</strong>
              ${dataState.familyMembers.map((m) => `
                <div class="drawer-row"><span>${escapeHtml(m.nickname)}</span><small>${escapeHtml(m.role)}</small></div>
              `).join('')}
              <button class="btn-black" data-action="invite-family" type="button" style="width:100%;margin-top:14px;">邀请家人</button>
            </div>
          </div>
        `;
      }

      if (type === 'drawer') {
        const usedMb = (dataState.records.filter(isMyOrFamilyRecord).length * 0.35 + 12.4).toFixed(1);
        const drafts = dataState.drafts || [];
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:8px;">更多</strong>
              <button class="drawer-row" data-action="open-drafts" type="button"><span>草稿箱</span><small>${drafts.length} ›</small></button>
              <div class="drawer-row"><span>云相册空间</span><small>${usedMb} MB / 500 MB</small></div>
              <button class="drawer-row" data-action="open-family" type="button"><span>家庭共享</span><small>${dataState.familyMembers.length} 人 ›</small></button>
              <button class="drawer-row" data-action="open-exchange-logs" type="button"><span>换卡记录</span><small>${dataState.exchangeLogs.length} 条 ›</small></button>
              <button class="drawer-row" data-action="export-all" type="button"><span>导出原图与护照</span><small>›</small></button>
              <button class="drawer-row" data-action="open-privacy" type="button"><span>隐私设置</span><small>›</small></button>
              <button class="drawer-row" data-action="mobile-sim-gift" type="button"><span>收到好友猫卡</span><small>›</small></button>
              <button class="drawer-row" data-action="mobile-reset-demo" type="button"><span>重置数据</span><small>›</small></button>
            </div>
          </div>
        `;
      }

      if (type === 'drafts') {
        const drafts = dataState.drafts || [];
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:8px;">草稿箱</strong>
              ${drafts.length === 0 ? '<div style="font-size:12.5px;color:var(--ink-3);padding:12px 0;">暂无草稿</div>' : drafts.map((d) => `
                <button class="drawer-row" data-action="resume-draft" data-draft-id="${escapeHtml(d.id)}" type="button">
                  <span>${escapeHtml(d.title || d.body || '未命名草稿')}</span>
                  <small>${escapeHtml(d.date)} ›</small>
                </button>
              `).join('')}
              <button class="btn-soft" data-action="close-modal-btn" type="button" style="width:100%;margin-top:12px;">关闭</button>
            </div>
          </div>
        `;
      }

      if (type === 'privacy') {
        const pv = dataState.privacy || { publicCards: true, stripExif: true };
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:8px;">隐私设置</strong>
              <button class="drawer-row" data-action="toggle-privacy" data-key="publicCards" type="button">
                <span>主页展示公开猫卡</span>
                <span class="switch-pill-ui ${pv.publicCards ? 'on' : ''}"></span>
              </button>
              <button class="drawer-row" data-action="toggle-privacy" data-key="stripExif" type="button">
                <span>照片自动抹除定位</span>
                <span class="switch-pill-ui ${pv.stripExif ? 'on' : ''}"></span>
              </button>
              <div class="drawer-row">
                <span>收藏与护照仅自己可见</span>
                <small>已开启</small>
              </div>
              <button class="btn-soft" data-action="close-modal-btn" type="button" style="width:100%;margin-top:12px;">完成</button>
            </div>
          </div>
        `;
      }

      if (type === 'edit-profile') {
        const me = window.CAT_DATA.currentUser;
        const prof = dataState.profile || { nickname: me.nickname, city: me.city, bio: '在日常光影里认真记录小猫的每一年 🐾' };
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <form class="sheet-white" data-action="save-edit-profile" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:12px;">编辑资料</strong>
              <div class="sheet-field"><label>昵称</label><input class="sheet-input" name="nickname" value="${escapeHtml(prof.nickname)}" /></div>
              <div class="sheet-field"><label>城市</label><input class="sheet-input" name="city" value="${escapeHtml(prof.city)}" /></div>
              <div class="sheet-field"><label>简介</label><textarea class="sheet-input" name="bio" rows="2">${escapeHtml(prof.bio)}</textarea></div>
              <div style="display:flex;gap:8px;margin-top:12px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">取消</button>
                <button class="btn-black" type="submit">保存</button>
              </div>
            </form>
          </div>
        `;
      }

      if (type === 'share-profile') {
        const me = window.CAT_DATA.currentUser;
        const isSelf = payload.targetId === me.id;
        const prof = isSelf
          ? (dataState.profile || { nickname: me.nickname, city: me.city, bio: '在日常光影里认真记录小猫的每一年 🐾' })
          : (AUTHOR_PROFILES[payload.targetId] || { nickname: '猫友', city: '杭州', bio: '热爱记录猫咪日常。' });
        const cats = isSelf
          ? dataState.cats.filter((c) => c.ownership === 'owned')
          : ((AUTHOR_PROFILES[payload.targetId]?.catIds || []).map((id) => getCat(id)).filter(Boolean));
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;">分享主页</strong>
              <div class="wx-card-mock">
                <div style="font-size:14px;font-weight:800;">${escapeHtml(prof.nickname)} · ${escapeHtml(prof.city)}</div>
                <div style="font-size:11.5px;color:var(--ink-2);margin-top:4px;">${escapeHtml(prof.bio)}</div>
                ${cats.length ? `
                  <div style="display:flex;gap:6px;margin-top:10px;">
                    ${cats.map((c) => `<img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" style="width:48px;height:48px;border-radius:50%;margin:0;object-fit:cover;" />`).join('')}
                  </div>
                ` : ''}
              </div>
              <div style="display:flex;gap:8px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">取消</button>
                <button class="btn-black" data-action="send-wx-share" type="button">微信好友</button>
              </div>
            </div>
          </div>
        `;
      }

      if (type === 'poster-image') {
        html += `
          <div class="overlay-mask center" data-action="close-modal">
            <div class="modal-white" data-stop="1">
              <strong style="font-size:14px;display:block;margin-bottom:8px;">长按或下载保存</strong>
              <img src="${escapeHtml(payload.dataUrl)}" alt="测评海报" style="width:100%;border-radius:14px;border:1px solid rgba(0,0,0,0.08);margin-bottom:12px;" />
              <div style="display:flex;gap:8px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">关闭</button>
                <a class="btn-black" href="${escapeHtml(payload.dataUrl)}" download="mowo-cat-test.png" style="text-decoration:none;">下载海报</a>
              </div>
            </div>
          </div>
        `;
      }

      if (type === 'pick-cat-for-bond') {
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:12px;">选择猫卡</strong>
              <div class="compose-cat-list" style="flex-wrap:wrap;gap:8px;padding-bottom:8px;">
                ${dataState.cats.map((cat) => `
                  <button class="ccat-chip ${ui.catTest.catId === cat.id ? 'active' : ''}" data-action="select-bond-cat-card" data-cat-id="${cat.id}" type="button">
                    <img src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
                    <span>${escapeHtml(cat.name)}</span>
                  </button>
                `).join('')}
              </div>
              <button class="btn-soft" data-action="close-modal-btn" type="button" style="width:100%;margin-top:10px;">关闭</button>
            </div>
          </div>
        `;
      }

      if (type === 'exchange-logs') {
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:8px;">换卡记录</strong>
              ${dataState.exchangeLogs.map((ex) => `
                <div class="drawer-row">
                  <span>${escapeHtml(ex.catName)} · ${escapeHtml(ex.friend)}</span>
                  <small>${escapeHtml(ex.date)}</small>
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

  // ===== 裂变彩蛋：测猫相 / 人猫匹配度（承接页 -> 实景取景 -> 扫描 -> 海报结果 -> 历史记录） =====
  function renderCatTestScreen(forBoard = false) {
    const t = ui.catTest;
    const me = window.CAT_DATA.currentUser;
    const prof = dataState.profile || { nickname: me.nickname, catBadge: '' };
    const histAll = dataState.testHistory || [];
    const histOfMode = histAll.filter((h) => h.mode === t.mode);
    const latestRec = histOfMode[0] || null;
    const titleLabel = t.mode === 'breed' ? '测猫相' : '人猫匹配度';

    // 1. 拍摄取景页（测猫相：全屏深色猫耳自拍）
    if (t.step === 'capture' && t.mode === 'breed') {
      return `
        <div class="ct-cam-shell">
          <div class="wx-statusbar" style="color:#FFF;"><span>18:08</span><span>5G 100%</span></div>
          <div class="wx-top-row" style="position:relative;z-index:5;">
            <button class="icon-btn-min" data-action="ct-back-landing" type="button" style="font-size:20px;color:#FFF;">‹</button>
            <span style="font-size:14.5px;font-weight:800;color:#FFF;">测猫相</span>
            ${renderCapsule(true)}
          </div>
          <div class="ct-cam-viewport">
            <video id="ctLiveVideo" class="ct-live-video ${t.facing === 'user' ? 'mirror' : ''}" autoplay playsinline muted></video>
            <div class="ct-sim-avatar-bg">${escapeHtml((prof.nickname || me.avatarText).slice(0, 1))}</div>
            <span class="ct-guide-pill">正脸入框</span>
            <div class="ct-ear-guide">${CAT_EAR_GUIDE_SVG}</div>
          </div>
          <div class="ct-cam-dock">
            <button class="ct-cam-side-btn" data-action="pick-selfie" type="button">
              <span class="ct-cam-side-circle">🖼</span>
              <span>相册</span>
            </button>
            <button class="cam-shutter-ring" data-action="ct-snap-breed" type="button" aria-label="拍摄自拍"><span></span></button>
            <button class="ct-cam-side-btn" data-action="ct-flip-facing" type="button">
              <span class="ct-cam-side-circle">↻</span>
              <span>翻转</span>
            </button>
          </div>
          ${!forBoard ? renderGlobalOverlays() : ''}
        </div>
      `;
    }

    // 2. 拍摄取景页（人猫匹配度：左右 3:4 异步双拍）
    if (t.step === 'capture' && t.mode === 'bond') {
      const bothReady = Boolean(t.humanPhoto && t.catPhoto);
      const isHumanActive = t.bondActiveSide === 'human';
      const activeNeedsShot = isHumanActive ? !t.humanPhoto : !t.catPhoto;
      return `
        <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
        <div class="wx-top-row">
          <button class="icon-btn-min" data-action="ct-back-landing" type="button" style="font-size:20px;">‹</button>
          <span style="font-size:14.5px;font-weight:800;">人猫匹配度</span>
          ${renderCapsule(false)}
        </div>
        <div class="phone-body">
          <div class="ct-bond-stage">
            <div class="ct-dual-cam-grid">
              <div class="ct-cam-slot ${isHumanActive ? 'active' : ''}" data-action="ct-focus-side" data-side="human" role="button">
                <div class="ct-slot-top">
                  <span class="ct-slot-badge">我</span>
                  ${t.humanPhoto ? `<button class="ct-slot-retake" data-action="ct-retake-side" data-side="human" type="button">重拍</button>` : ''}
                </div>
                ${t.humanPhoto
                  ? `<img src="${escapeHtml(t.humanPhoto)}" alt="我" />`
                  : (isHumanActive
                    ? `<video id="ctLiveVideo" class="ct-live-video ${t.facing === 'user' ? 'mirror' : ''}" autoplay playsinline muted></video><div class="ct-slot-placeholder"><span style="font-size:26px;">🙂</span><span>前置取景</span></div>`
                    : `<div class="ct-slot-placeholder"><span style="font-size:24px;">+</span><span>拍自己</span></div>`)
                }
              </div>

              <div class="ct-cam-slot ${!isHumanActive ? 'active' : ''}" data-action="ct-focus-side" data-side="cat" role="button">
                <div class="ct-slot-top">
                  <span class="ct-slot-badge">${t.catId && getCat(t.catId) ? escapeHtml(getCat(t.catId).name) : '猫'}</span>
                  ${t.catPhoto ? `<button class="ct-slot-retake" data-action="ct-retake-side" data-side="cat" type="button">重拍</button>` : ''}
                </div>
                ${t.catPhoto
                  ? `<img src="${escapeHtml(t.catPhoto)}" alt="猫" />`
                  : (!isHumanActive
                    ? `<video id="ctLiveVideo" class="ct-live-video ${t.facing === 'user' ? 'mirror' : ''}" autoplay playsinline muted></video><div class="ct-slot-placeholder"><span style="font-size:26px;">🐱</span><span>后置取景</span></div>`
                    : `<div class="ct-slot-placeholder"><span style="font-size:24px;">+</span><span>拍猫咪</span></div>`)
                }
              </div>
            </div>

            <div class="ct-bond-tools">
              <button class="ct-tool-pill" data-action="${isHumanActive ? 'pick-selfie' : 'pick-bond-cat-file'}" type="button">🖼 相册</button>
              ${!isHumanActive ? `<button class="ct-tool-pill" data-action="open-pick-cat-card" type="button">🃏 选猫卡</button>` : ''}
              ${!isHumanActive ? `<button class="ct-tool-pill" data-action="play-cat-call" type="button">🔔 呼猫声</button>` : ''}
              <button class="ct-tool-pill" data-action="ct-flip-facing" type="button">↻ 翻转</button>
            </div>

            ${activeNeedsShot ? `
              <div class="ct-bond-shutter-bar">
                <button class="ct-shutter-dark" data-action="ct-snap-bond" type="button" aria-label="拍摄当前区域"><span></span></button>
              </div>
            ` : ''}

            <button class="btn-black ${bothReady ? '' : 'disabled'}" data-action="ct-start-eval" type="button" style="width:100%;">开始评估</button>
          </div>
        </div>
        ${!forBoard ? renderGlobalOverlays() : ''}
      `;
    }

    // 3. 承接页 / 历史记录 / 结果页（纯白极简外壳）
    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="${t.step === 'history' ? 'ct-back-landing' : 'back'}" type="button" style="font-size:20px;">‹</button>
        <span style="font-size:14.5px;font-weight:800;">${t.step === 'history' ? '测试记录' : titleLabel}</span>
        <div class="top-right-group">
          ${t.step !== 'history' && histAll.length > 0 ? `<button style="font-size:12px;font-weight:700;color:var(--ink-2);" data-action="ct-open-history" type="button">记录(${histAll.length})</button>` : ''}
          ${renderCapsule(false)}
        </div>
      </div>

      <div class="phone-body" style="position:relative;">
        <div class="ct-page">
          ${t.step === 'landing' ? `
            <div class="ct-mode-tabs">
              <button class="ct-mode-btn ${t.mode === 'breed' ? 'active' : ''}" data-action="set-test-mode" data-val="breed" type="button">测猫相</button>
              <button class="ct-mode-btn ${t.mode === 'bond' ? 'active' : ''}" data-action="set-test-mode" data-val="bond" type="button">人猫匹配度</button>
            </div>

            ${latestRec ? `
              <div class="ct-landing-hero" data-action="ct-view-history-item" data-rec-id="${latestRec.id}" role="button">
                <div class="ct-landing-preview">
                  ${latestRec.mode === 'breed'
                    ? `<img src="${escapeHtml(latestRec.cover)}" alt="${escapeHtml(latestRec.breedName)}" />`
                    : `<div class="ct-landing-preview-pair"><div><img src="${escapeHtml(latestRec.humanPhoto)}" alt="我" /></div><div><img src="${escapeHtml(latestRec.catPhoto)}" alt="猫" /></div></div>`
                  }
                  <span class="ct-landing-overlay-score">${latestRec.score}%</span>
                </div>
                <div style="display:flex;align-items:baseline;justify-content:space-between;">
                  <strong style="font-size:17px;font-weight:900;">${escapeHtml(latestRec.mode === 'breed' ? latestRec.breedName : latestRec.title)}</strong>
                  <span style="font-size:11.5px;color:var(--ink-3);font-weight:700;">查看海报 ›</span>
                </div>
              </div>
            ` : `
              <div class="ct-landing-hero">
                <div class="ct-landing-preview">
                  ${t.mode === 'breed'
                    ? `<img src="./assets/cat-ragdoll.jpg" alt="猫相样例" /><span class="ct-landing-overlay-score">95% 布偶猫系</span>`
                    : `<div class="ct-landing-preview-pair"><div style="color:#FFF;font-size:32px;font-weight:900;">${escapeHtml((prof.nickname || me.avatarText).slice(0, 1))}</div><div><img src="./assets/cat-orange.jpg" alt="阿橘" /></div></div><span class="ct-landing-overlay-score">98% 匹配度</span>`
                  }
                </div>
                <strong style="font-size:16.5px;font-weight:900;display:block;">${t.mode === 'breed' ? '测测你像哪种猫' : '测测你和猫有多配'}</strong>
              </div>
            `}

            <div class="ct-steps-trio">
              ${(t.mode === 'breed'
                ? [['1', '自拍入框'], ['2', '猫相分析'], ['3', '生成海报']]
                : [['1', '左拍自己'], ['2', '右拍猫咪'], ['3', '匹配评估']]
              ).map(([n, txt]) => `
                <div class="ct-step-chip">
                  <span class="ct-step-num">${n}</span>
                  <span>${txt}</span>
                </div>
              `).join('')}
            </div>

            <button class="btn-black" data-action="ct-enter-capture" type="button" style="width:100%;">${latestRec ? '再测一次' : '开始测试'}</button>
          ` : t.step === 'history' ? `
            ${histAll.length === 0 ? '<div class="empty-min">暂无测试记录</div>' : `
              <div class="ct-history-list">
                ${histAll.map((h) => `
                  <button class="ct-hist-item" data-action="ct-view-history-item" data-rec-id="${h.id}" type="button">
                    <img class="ct-hist-thumb" src="${escapeHtml(h.mode === 'breed' ? h.cover : h.catPhoto)}" alt="记录" />
                    <div class="ct-hist-main">
                      <strong>${escapeHtml(h.mode === 'breed' ? h.breedName : `${h.catName} · ${h.title}`)}</strong>
                      <span>${h.mode === 'breed' ? '测猫相' : '人猫匹配度'} · ${escapeHtml(h.date)}</span>
                    </div>
                    <span class="ct-hist-score">${h.score}%</span>
                  </button>
                `).join('')}
              </div>
            `}
          ` : (() => {
            const rec = t.result || latestRec || buildBreedTestRecord(null);
            const isBadgeOn = rec.mode === 'breed' && prof.catBadge === rec.badge;
            return `
              <div class="ct-poster-card">
                <div class="ct-poster-top">
                  <span class="ct-poster-kicker">${rec.mode === 'breed' ? 'MOWO · 猫相档案' : `${escapeHtml(prof.nickname)} × ${escapeHtml(rec.catName)}`}</span>
                  <span class="ct-poster-score">${rec.score}%</span>
                </div>

                ${rec.mode === 'breed' ? `
                  <div class="ct-poster-hero">
                    <img src="${escapeHtml(rec.cover)}" alt="${escapeHtml(rec.breedName)}" />
                    ${rec.humanPhoto ? `<span class="ct-selfie-pip"><img src="${escapeHtml(rec.humanPhoto)}" alt="我" /></span>` : ''}
                  </div>
                  <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;">
                    <h3 class="ct-poster-title">${escapeHtml(rec.breedName)}</h3>
                    <button style="font-size:12px;font-weight:700;color:var(--ink-2);" data-action="open-breed" data-breed-id="${rec.breedId}" type="button">品种百科 ›</button>
                  </div>
                  <div class="ct-sub-mix">${escapeHtml(rec.subMix)}</div>
                  <div class="ct-poster-tags">${rec.tags.map((tg) => `<span># ${escapeHtml(tg)}</span>`).join('')}</div>
                ` : `
                  <div class="ct-poster-pair">
                    <div class="ct-poster-pair-box">
                      ${rec.humanPhoto ? `<img src="${escapeHtml(rec.humanPhoto)}" alt="我" />` : `<span style="color:#FFF;font-size:30px;font-weight:900;">${escapeHtml((prof.nickname || me.avatarText).slice(0, 1))}</span>`}
                    </div>
                    <div class="ct-poster-pair-box">
                      <img src="${escapeHtml(rec.catPhoto)}" alt="${escapeHtml(rec.catName)}" />
                    </div>
                  </div>
                  <h3 class="ct-poster-title">${escapeHtml(rec.title)}</h3>
                  <div class="ct-rank-bar">
                    <div class="ct-rank-top">
                      <span>${escapeHtml(rec.catName)} ${rec.catRank}%</span>
                      <span>${escapeHtml(prof.nickname)} ${100 - rec.catRank}%</span>
                    </div>
                    <div class="ct-rank-track"><div class="ct-rank-fill" style="width:${rec.catRank}%;"></div></div>
                  </div>
                `}

                <p class="ct-poster-quote">“${escapeHtml(rec.quote)}”</p>
                ${(rec.meters || []).map(([label, val]) => `
                  <div class="ct-meter-row">
                    <span>${escapeHtml(label)}</span>
                    <div class="ct-meter-track"><div class="ct-meter-fill" style="width:${val}%;"></div></div>
                    <span style="text-align:right;color:#111;">${val}%</span>
                  </div>
                `).join('')}
                <div class="mp-footer">
                  <span>MOWO</span>
                  <span class="mp-qr-mock">码</span>
                </div>
              </div>

              <div class="ct-result-opts">
                ${rec.mode === 'breed' ? `
                  <button class="ct-opt-row" data-action="toggle-profile-cat-badge" data-badge="${escapeHtml(rec.badge)}" type="button">
                    <span>挂在主页 · ${escapeHtml(rec.badge)}</span>
                    <span class="switch-pill-ui ${isBadgeOn ? 'on' : ''}"></span>
                  </button>
                ` : (!rec.catId ? `
                  <button class="ct-opt-row" data-action="mint-from-bond-cat" type="button">
                    <span>为这只猫生成猫卡</span>
                    <span>›</span>
                  </button>
                ` : '')}
                <button class="ct-opt-row" data-action="toggle-hide-face-post" type="button">
                  <span>发猫记时隐藏自拍</span>
                  <span class="switch-pill-ui ${t.hideFaceOnPost ? 'on' : ''}"></span>
                </button>
              </div>
            `;
          })()}
        </div>

        ${t.step === 'scanning' ? `
          <div class="ct-scan-mask">
            <div class="ct-scan-box">
              <img src="${escapeHtml(t.mode === 'breed' ? (t.humanPhoto || './assets/cat-ragdoll.jpg') : (t.catPhoto || './assets/cat-orange.jpg'))}" alt="分析中" />
              <div class="ct-scan-beam"></div>
            </div>
            <strong style="font-size:14px;letter-spacing:0.6px;">${t.mode === 'breed' ? '猫相分析中...' : '匹配评估中...'}</strong>
          </div>
        ` : ''}
      </div>

      ${t.step === 'result' ? `
        <div class="sticky-actions">
          <button class="btn-icon-pill" data-action="ct-retest" type="button">重测</button>
          <button class="btn-soft" data-action="save-test-poster" type="button">保存海报</button>
          <button class="btn-black" data-action="publish-test-to-feed" type="button">发到猫记</button>
        </div>
      ` : ''}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 主路由 =====
  function renderActivePhone() {
    if (ui.viewStack.length > 0) {
      const top = ui.viewStack[ui.viewStack.length - 1];
      if (top.name === 'compose') return renderComposeScreen();
      if (top.name === 'post-detail') return renderPostDetailScreen(top.params.recordId);
      if (top.name === 'author-profile') return renderAuthorProfileScreen(top.params.authorId);
      if (top.name === 'cat-detail') return renderCatDetailScreen(top.params.catId, false, !!top.params.visitorView);
      if (top.name === 'cat-passport') return renderCatPassportScreen(top.params.catId);
      if (top.name === 'breed-detail') return renderBreedDetailScreen(top.params.breedId);
      if (top.name === 'cat-test') return renderCatTestScreen();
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
      { label: '1. 拍猫', html: renderCameraFullScreen(true) },
      { label: '2. 记录', html: renderComposeScreen({ forBoard: true, mockCompose }) },
      { label: '3. 猫记', html: renderFeedScreen(true) },
      { label: '4. 相册', html: (() => { ui.albumCatId = 'cat_1'; ui.albumView = 'story'; return renderAlbumScreen(true, false); })() },
      { label: '5. 图鉴 · 猫卡', html: (() => { ui.dexSubTab = 'cards'; ui.cardFilter = 'all'; return renderDexScreen(true); })() },
      { label: '6. 猫咪护照', html: renderCatPassportScreen('cat_1', true) },
      { label: '7. 图鉴 · 品种', html: (() => { ui.dexSubTab = 'breeds'; return renderDexScreen(true); })() },
      { label: '8. 我的', html: renderProfileScreen(true) }
    ];
    Object.assign(ui, snap);

    return `
      <div class="board-intro">
        <div>
          <h2>MOWO</h2>
        </div>
        <button class="ctrl-pill dark" data-action="back-interactive" type="button">返回体验</button>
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

    const track = document.getElementById('postCarouselTrack');
    if (track) {
      const total = Number(track.dataset.total) || 1;
      if (ui.postSlideIdx > 0) {
        track.scrollTo({ left: ui.postSlideIdx * track.clientWidth, behavior: 'instant' });
      }
      let scrollTimer = null;
      track.addEventListener('scroll', () => {
        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
          const w = track.clientWidth || 1;
          const idx = Math.max(0, Math.min(total - 1, Math.round(track.scrollLeft / w)));
          if (idx !== ui.postSlideIdx) {
            ui.postSlideIdx = idx;
            const cnt = document.getElementById('postCarouselCount');
            if (cnt) cnt.textContent = `${idx + 1}/${total}`;
            const dots = document.querySelectorAll('#postCarouselDots .pc-dot');
            dots.forEach((d, i) => d.classList.toggle('active', i === idx));
          }
        }, 60);
      }, { passive: true });
    }

    // 实景摄像头自动挂载与安全释放
    const liveVideo = document.getElementById('ctLiveVideo');
    const topView = ui.viewStack[ui.viewStack.length - 1];
    if (liveVideo && topView && topView.name === 'cat-test' && ui.catTest.step === 'capture') {
      startLiveCamera(liveVideo, ui.catTest.facing || 'user');
    } else {
      stopLiveCamera();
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
      if (j === 'cat-test') {
        ui.catTest.mode = 'breed';
        ui.catTest.step = 'landing';
        ui.catTest.result = null;
        ui.viewStack = [{ name: 'cat-test', params: {} }];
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
      case 'save-draft': {
        if (!dataState.drafts) dataState.drafts = [];
        dataState.drafts.unshift({
          id: 'dr_' + Date.now(),
          title: ui.compose.title.trim(),
          body: ui.compose.body.trim(),
          images: ui.compose.images.slice(),
          catIds: ui.compose.catIds.slice(),
          tags: ui.compose.tags.slice(),
          milestone: ui.compose.milestone,
          visibility: ui.compose.visibility,
          date: ui.compose.date || formatToday()
        });
        saveState();
        popView();
        showToast('已存草稿');
        break;
      }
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
        showToast(`已关联「${cat ? cat.name : '猫咪'}」`);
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
          if (litBefore) showToast(`已生成「${name}」猫卡`);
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
          if (litBefore) showToast(`已生成「${name}」猫卡`);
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
        const ms = (c.milestone === '日常' || c.milestone === '日常记录') ? '' : c.milestone;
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
          showToast('已发布');
        } else {
          ui.albumCatId = c.catIds.length === 1 ? c.catIds[0] : 'all';
          ui.albumView = 'story';
          switchTab('album');
          showToast('已保存');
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
        ui.postSlideIdx = 0;
        pushView('post-detail', { recordId: target.dataset.recordId });
        break;
      case 'post-slide-prev':
        ui.postSlideIdx = Math.max(0, (ui.postSlideIdx || 0) - 1);
        render();
        break;
      case 'post-slide-next':
        ui.postSlideIdx = (ui.postSlideIdx || 0) + 1;
        render();
        break;
      case 'open-author': {
        e.stopPropagation();
        const aid = target.dataset.authorId;
        if (aid === window.CAT_DATA.currentUser.id) {
          switchTab('profile');
        } else {
          ui.authorSubTab = 'posts';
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
        pushView('cat-detail', { catId: target.dataset.catId, visitorView: target.dataset.visitor === '1' });
        break;
      case 'open-passport':
        e.stopPropagation();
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
        openComposeWithMedia([getCurrentPreset().image], 'photo', false, [target.dataset.catId], '就医/疫苗');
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
        openComposeWithMedia([getCurrentPreset().image], 'photo', false, [target.dataset.catId], '日常');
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

      // 裂变彩蛋：测猫相 / 人猫匹配度（承接页 -> 拍摄 -> 扫描 -> 结果 -> 历史记录）
      case 'open-cat-test': {
        stopLiveCamera();
        const mode = target.dataset.mode || 'breed';
        ui.catTest.mode = mode;
        ui.catTest.step = 'landing';
        ui.catTest.result = null;
        if (target.dataset.catId) {
          const c = getCat(target.dataset.catId);
          ui.catTest.catId = c ? c.id : null;
          ui.catTest.catPhoto = c ? c.cover : null;
        }
        pushView('cat-test');
        break;
      }
      case 'set-test-mode':
        stopLiveCamera();
        ui.catTest.mode = target.dataset.val;
        ui.catTest.step = 'landing';
        ui.catTest.result = null;
        render();
        break;
      case 'ct-back-landing':
        stopLiveCamera();
        ui.catTest.step = 'landing';
        render();
        break;
      case 'ct-enter-capture':
        ui.catTest.step = 'capture';
        ui.catTest.result = null;
        if (ui.catTest.mode === 'breed') {
          ui.catTest.facing = 'user';
          ui.catTest.humanPhoto = null;
        } else {
          ui.catTest.humanPhoto = null;
          if (!ui.catTest.catId) ui.catTest.catPhoto = null;
          ui.catTest.bondActiveSide = 'human';
          ui.catTest.facing = 'user';
        }
        render();
        break;
      case 'ct-retest':
        ui.catTest.step = 'capture';
        ui.catTest.result = null;
        ui.catTest.humanPhoto = null;
        if (ui.catTest.mode === 'bond') {
          ui.catTest.catPhoto = null;
          ui.catTest.catId = null;
          ui.catTest.bondActiveSide = 'human';
          ui.catTest.facing = 'user';
        } else {
          ui.catTest.facing = 'user';
        }
        render();
        break;
      case 'ct-flip-facing':
        ui.catTest.facing = ui.catTest.facing === 'user' ? 'environment' : 'user';
        render();
        break;
      case 'ct-focus-side': {
        const side = target.dataset.side;
        if (!side || ui.catTest.bondActiveSide === side) break;
        ui.catTest.bondActiveSide = side;
        ui.catTest.facing = side === 'human' ? 'user' : 'environment';
        render();
        break;
      }
      case 'ct-retake-side': {
        e.stopPropagation();
        const side = target.dataset.side;
        if (side === 'human') {
          ui.catTest.humanPhoto = null;
          ui.catTest.bondActiveSide = 'human';
          ui.catTest.facing = 'user';
        } else {
          ui.catTest.catPhoto = null;
          ui.catTest.catId = null;
          ui.catTest.bondActiveSide = 'cat';
          ui.catTest.facing = 'environment';
        }
        render();
        break;
      }
      case 'play-cat-call':
        playCatCallSound();
        showToast('喵~ 已发出呼猫声');
        break;
      case 'open-pick-cat-card':
        ui.modal = { type: 'pick-cat-for-bond', payload: {} };
        render();
        break;
      case 'select-bond-cat-card': {
        const c = getCat(target.dataset.catId);
        if (c) {
          ui.catTest.catId = c.id;
          ui.catTest.catPhoto = c.cover;
          if (!ui.catTest.humanPhoto) {
            ui.catTest.bondActiveSide = 'human';
            ui.catTest.facing = 'user';
          }
        }
        ui.modal = null;
        render();
        break;
      }
      case 'pick-selfie': {
        const el = document.getElementById('selfieFileInput');
        if (el) el.click();
        break;
      }
      case 'pick-bond-cat-file': {
        const el = document.getElementById('bondCatFileInput');
        if (el) el.click();
        break;
      }
      case 'ct-snap-breed': {
        const photo = captureFromVideoOrFallback(ui.catTest.facing === 'user', 'human');
        ui.catTest.humanPhoto = photo;
        stopLiveCamera();
        ui.catTest.step = 'scanning';
        render();
        setTimeout(() => {
          const top = ui.viewStack[ui.viewStack.length - 1];
          if (!top || top.name !== 'cat-test' || ui.catTest.step !== 'scanning') return;
          const rec = buildBreedTestRecord(ui.catTest.humanPhoto);
          if (!dataState.testHistory) dataState.testHistory = [];
          dataState.testHistory.unshift(rec);
          saveState();
          ui.catTest.result = rec;
          ui.catTest.step = 'result';
          render();
        }, 900);
        break;
      }
      case 'ct-snap-bond': {
        const isHuman = ui.catTest.bondActiveSide === 'human';
        const photo = captureFromVideoOrFallback(ui.catTest.facing === 'user', isHuman ? 'human' : 'cat');
        if (isHuman) {
          ui.catTest.humanPhoto = photo;
          if (!ui.catTest.catPhoto) {
            ui.catTest.bondActiveSide = 'cat';
            ui.catTest.facing = 'environment';
          }
        } else {
          ui.catTest.catPhoto = photo;
          ui.catTest.catId = null;
          if (!ui.catTest.humanPhoto) {
            ui.catTest.bondActiveSide = 'human';
            ui.catTest.facing = 'user';
          }
        }
        render();
        break;
      }
      case 'ct-start-eval': {
        if (!ui.catTest.humanPhoto || !ui.catTest.catPhoto) break;
        stopLiveCamera();
        ui.catTest.step = 'scanning';
        render();
        setTimeout(() => {
          const top = ui.viewStack[ui.viewStack.length - 1];
          if (!top || top.name !== 'cat-test' || ui.catTest.step !== 'scanning') return;
          const rec = buildBondTestRecord(ui.catTest.humanPhoto, ui.catTest.catPhoto, ui.catTest.catId);
          if (!dataState.testHistory) dataState.testHistory = [];
          dataState.testHistory.unshift(rec);
          saveState();
          ui.catTest.result = rec;
          ui.catTest.step = 'result';
          render();
        }, 900);
        break;
      }
      case 'ct-open-history':
        stopLiveCamera();
        ui.catTest.step = 'history';
        render();
        break;
      case 'ct-view-history-item': {
        const rec = (dataState.testHistory || []).find((h) => h.id === target.dataset.recId);
        if (!rec) break;
        ui.catTest.mode = rec.mode;
        ui.catTest.result = rec;
        ui.catTest.step = 'result';
        render();
        break;
      }
      case 'toggle-profile-cat-badge': {
        const b = target.dataset.badge || '';
        const me = window.CAT_DATA.currentUser;
        if (!dataState.profile) dataState.profile = { nickname: me.nickname, city: me.city, bio: '', catBadge: '' };
        dataState.profile.catBadge = dataState.profile.catBadge === b ? '' : b;
        saveState();
        render();
        showToast(dataState.profile.catBadge ? `已挂在主页：${dataState.profile.catBadge}` : '已取消主页徽章');
        break;
      }
      case 'toggle-hide-face-post':
        ui.catTest.hideFaceOnPost = !ui.catTest.hideFaceOnPost;
        render();
        break;
      case 'mint-from-bond-cat': {
        const rec = ui.catTest.result;
        if (!rec || !rec.catPhoto) break;
        const ai = buildAiForPhoto(true);
        ui.mintContext = {
          source: 'direct',
          image: rec.catPhoto,
          ai,
          name: '',
          breedId: ai.breedId,
          ownership: 'owned'
        };
        render();
        break;
      }
      case 'save-test-poster': {
        const rec = ui.catTest.result;
        if (!rec) break;
        generateTestPosterDataUrl(rec).then((dataUrl) => {
          ui.modal = { type: 'poster-image', payload: { dataUrl } };
          render();
        });
        break;
      }
      case 'publish-test-to-feed': {
        const t = ui.catTest;
        const rec = t.result;
        if (!rec) break;
        const me = window.CAT_DATA.currentUser;
        const prof = dataState.profile || { nickname: me.nickname };
        let title = '';
        let body = '';
        let images = [];
        let catIds = [];
        if (rec.mode === 'breed') {
          title = `测猫相：${rec.score}% 像「${rec.breedName}」`;
          body = `${rec.subMix}。${rec.quote} ${rec.tags.map((tg) => '#' + tg).join(' ')}`;
          images = (!t.hideFaceOnPost && rec.humanPhoto) ? [rec.cover, rec.humanPhoto] : [rec.cover];
        } else {
          title = `我和${rec.catName}的匹配度 ${rec.score}% · ${rec.title}`;
          body = `家庭地位 ${rec.catName} ${rec.catRank}% / ${prof.nickname} ${100 - rec.catRank}%。${rec.quote}`;
          images = (!t.hideFaceOnPost && rec.humanPhoto) ? [rec.catPhoto, rec.humanPhoto] : [rec.catPhoto];
          if (rec.catId) catIds = [rec.catId];
        }
        const newRec = {
          id: 'rec_' + Date.now(),
          title,
          body,
          image: images[0],
          images,
          mediaType: images.length > 1 ? 'collage' : 'photo',
          duration: '',
          catIds,
          date: formatToday(),
          milestone: '',
          tags: ['猫系测试'],
          visibility: 'public',
          authorId: me.id,
          authorName: prof.nickname,
          authorAvatar: (prof.nickname || me.avatarText).slice(0, 1),
          authorColor: '#111111',
          likes: 1,
          liked: true,
          collects: 0,
          collected: false,
          comments: [],
          aiHintBreedId: null
        };
        dataState.records.unshift(newRec);
        saveState();
        ui.activeTab = 'feed';
        ui.postSlideIdx = 0;
        ui.viewStack = [{ name: 'post-detail', params: { recordId: newRec.id } }];
        render();
        showToast('已发布到猫记');
        break;
      }

      // 我的、他人主页与抽屉
      case 'set-prof-sub':
        ui.profileSubTab = target.dataset.val;
        render();
        break;
      case 'set-author-sub':
        ui.authorSubTab = target.dataset.val;
        render();
        break;
      case 'open-edit-profile':
        ui.modal = { type: 'edit-profile', payload: {} };
        render();
        break;
      case 'share-profile':
        ui.modal = { type: 'share-profile', payload: { targetId: target.dataset.targetId } };
        render();
        break;
      case 'open-drafts':
        ui.modal = { type: 'drafts', payload: {} };
        render();
        break;
      case 'resume-draft': {
        const dr = (dataState.drafts || []).find((d) => d.id === target.dataset.draftId);
        if (!dr) break;
        dataState.drafts = dataState.drafts.filter((d) => d.id !== dr.id);
        saveState();
        ui.modal = null;
        ui.compose = {
          images: dr.images && dr.images.length ? dr.images.slice() : [getCurrentPreset().image],
          mediaType: dr.images && dr.images.length > 1 ? 'collage' : 'photo',
          title: dr.title || '',
          body: dr.body || '',
          tags: dr.tags ? dr.tags.slice() : ['日常'],
          catIds: dr.catIds ? dr.catIds.slice() : ['cat_1'],
          milestone: dr.milestone || '日常',
          date: dr.date || formatToday(),
          visibility: dr.visibility || 'public',
          ai: buildAiForPhoto(false)
        };
        pushView('compose');
        break;
      }
      case 'open-privacy':
        ui.modal = { type: 'privacy', payload: {} };
        render();
        break;
      case 'toggle-privacy': {
        if (!dataState.privacy) dataState.privacy = { publicCards: true, stripExif: true };
        const k = target.dataset.key;
        dataState.privacy[k] = !dataState.privacy[k];
        saveState();
        render();
        break;
      }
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
      showToast('已保存');
    }
    if (form.dataset.action === 'save-edit-profile') {
      e.preventDefault();
      const me = window.CAT_DATA.currentUser;
      if (!dataState.profile) dataState.profile = { nickname: me.nickname, city: me.city, bio: '' };
      const fd = new FormData(form);
      dataState.profile.nickname = (fd.get('nickname') || '').trim() || dataState.profile.nickname;
      dataState.profile.city = (fd.get('city') || '').trim() || dataState.profile.city;
      dataState.profile.bio = (fd.get('bio') || '').trim();
      saveState();
      ui.modal = null;
      render();
      showToast('已更新');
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

  const selfieInput = document.getElementById('selfieFileInput');
  if (selfieInput) {
    selfieInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        ui.catTest.humanPhoto = reader.result;
        if (ui.catTest.mode === 'breed' && ui.catTest.step === 'capture') {
          stopLiveCamera();
          ui.catTest.step = 'scanning';
          render();
          setTimeout(() => {
            const rec = buildBreedTestRecord(ui.catTest.humanPhoto);
            if (!dataState.testHistory) dataState.testHistory = [];
            dataState.testHistory.unshift(rec);
            saveState();
            ui.catTest.result = rec;
            ui.catTest.step = 'result';
            render();
          }, 900);
        } else {
          if (ui.catTest.mode === 'bond' && !ui.catTest.catPhoto) {
            ui.catTest.bondActiveSide = 'cat';
            ui.catTest.facing = 'environment';
          }
          render();
        }
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });
  }

  const bondCatInput = document.getElementById('bondCatFileInput');
  if (bondCatInput) {
    bondCatInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        ui.catTest.catPhoto = reader.result;
        ui.catTest.catId = null;
        if (!ui.catTest.humanPhoto) {
          ui.catTest.bondActiveSide = 'human';
          ui.catTest.facing = 'user';
        }
        render();
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });
  }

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
