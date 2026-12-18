(async function () {
  const STORAGE_KEY = 'mowo_cat_v19';
  const LEGACY_KEY = 'mowo_cat_unified_v11';
  const originalUser = {...window.CAT_DATA.currentUser};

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

  function calcDaysTogether(dateStr, target = formatToday()) {
    if (!dateStr || dateStr > target) return null;
    return Math.max(1, Math.round((Date.parse(target) - Date.parse(dateStr)) / 86400000));
  }

  function calcCatAgeLabel(birthDate, targetDate = formatToday()) {
    if (!birthDate || targetDate < birthDate) return '';
    const [y, m, d] = birthDate.split('-').map(Number);
    const [year, month, day] = targetDate.split('-').map(Number);
    const last = new Date(year, month, 0).getDate();
    const months = (year - y) * 12 + month - m - Number(day < Math.min(d, last));
    if (months < 1) return '满月前';
    if (months < 12) return `${months}个月`;
    return `${Math.floor(months / 12)}岁` + (months % 12 ? `${months % 12}个月` : '');
  }

  function getBreed(breedId) {
    if (breedId === 'unknown') return { id: 'unknown', name: '未知品种', tagline: '', traits: {} };
    return window.CAT_DATA.breeds.find((b) => b.id === breedId) || window.CAT_DATA.breeds[0];
  }

  // ===== 唯一源头数据模型：Records（每一条公开笔记、私密记录、就医疫苗单据，统一为 Record，自动衍生故事线/猫记/时光机/档案） =====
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

    // 2. 仅自己/家人可见的私密记录 & 就医疫苗记录（不污染公开猫记，但自然汇入指定猫的故事线与档案）
    window.CAT_DATA.initialPhotos
      .filter((ph) => !ph.linkedPostId)
      .forEach((ph) => {
        const isPartner = ph.uploader === '小周';
        records.push({
          id: ph.id,
          title: ph.title || (ph.milestone ? `${ph.milestone}记录` : ''),
          body: ph.note || '',
          image: ph.image || '',
          images: deepClone(ph.images || (ph.image ? [ph.image] : [])),
          healthType: ph.healthType || '',
          weightKg: ph.weightKg ?? null,
          mediaType: ph.mediaType || 'photo',
          duration: ph.duration || '',
          catIds: deepClone(ph.catIds || (ph.catId ? [ph.catId] : [])),
          date: ph.date,
          milestone: ph.healthType || ph.milestone || '',
          tags: deepClone(ph.tags || ['日常']),
          visibility: isPartner ? 'family' : 'private',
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
        bio: '在日常光影里认真记录小猫的每一年',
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
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw, PhotoStore.restore);
      return parsed && Array.isArray(parsed.records) && Array.isArray(parsed.cats) ? parsed : createInitialState();
    } catch (_) {
      return createInitialState();
    }
  }

  let storeReady = true;
  try { await PhotoStore.open(); } catch { storeReady = false; }
  let dataState = CardStore.migrate(CatArchive.migrate(loadState(), originalUser));

  function saveState() {
    try {
      const links=CardStore.clean(dataState);
      const revoked=[...dataState.cats,...dataState.community].filter(c=>c.publicCover && c.publicCover!==CardStore.blank &&
        !CardStore.seedPhoto(c,c.publicCover) && !CardStore.allowedCover(dataState,c,c.publicCover));
      const cleanCard=c=>revoked.includes(c)?{...c,publicCover:CardStore.blank}:c;
      const next={...dataState,links,cats:dataState.cats.map(cleanCard),community:dataState.community.map(cleanCard)};
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next, PhotoStore.persist));
      for(const c of revoked)c.publicCover=CardStore.blank;
      dataState.links=links;
      return true;
    } catch (_) {
      return false;
    }
  }

  // ===== UI 运行状态 =====
  const ui = {
    mode: 'interactive', // 'interactive' | 'board'
    activeTab: 'camera', // 默认正中首屏：记录。5 个 2 字菜单：feed(猫记) | album(相册) | camera(记录) | dex(图鉴) | profile(我的)
    viewStack: [],
    presetIdx: 0,

    compose: null,
    mintContext: null,
    live: false,
    facing: 'environment',
    shootCat: null,
    captureMode: '拍照',
    frameIndex: 0,
    capturedNow: false,
    directCard: null,
    focusRecord: null,
    importing: false,

    // 帖子详情当前多图页码
    postSlideIdx: 0,

    // 猫记（小红书流）
    feedChannel: 'discover', // 'discover' | 'follow'
    followFilter: 'all', // 'all' | 'cats' | 'people'
    searchOpen: false,
    feedQuery: '',

    // 相册（由记录自动衍生出的单猫故事线 + 网格 + 时光机）
    albumCatId: 'all',
    albumView: 'photos', // photos | story | sets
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
      bondActiveSide: 'cat', // 'human' | 'cat'
      humanPhoto: null,
      catPhoto: null,
      catId: null,
      hideFaceOnPost: false,
      result: null,
      runSeed: 0
    },

    modal: null
  };

  // 5 个 2 字菜单图标：猫记 · 相册 · 记录 · 图鉴 · 我的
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
    const daily = videoEl?.id === 'dailyVideo';
    function unavailable() {
      if(!videoEl?.isConnected)return;
      if(!daily){
        const shutter=document.querySelector('#appRoot .v19-bond .ct-shutter-dark');
        if(shutter)shutter.insertAdjacentHTML('afterend','<small>使用示例照片</small>');
        return;
      }
      ui.live = false;
      render();
      showToast('镜头不可用，可从相册选图');
    }
    if (!videoEl || !navigator.mediaDevices?.getUserMedia) return unavailable();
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
        if (!videoEl.isConnected || document.hidden) {
          stream.getTracks().forEach(tr => tr.stop());
          return;
        }
        activeCameraStream = stream;
        activeCameraFacing = facing;
        videoEl.srcObject = stream;
        videoEl.play().catch(unavailable);
      })
      .catch(unavailable);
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
      cv.height = ui.catTest.mode==='bond'?800:750;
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
      osc.onended = () => ctx.close().catch(() => {});
      osc.start(now);
      osc.stop(now + 0.38);
      return true;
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

  function isSpecialMilestone(m) {
    return Boolean(m && m !== '日常' && m !== '日常记录' && m !== '普通日常');
  }

  function cleanMilestoneText(m) {
    return String(m || '').replace(/^(?:✦|🎂|🏥|🎄|❄️|🍂)\s*/u, '');
  }

  const AUTHOR_PROFILES = {
    u_me: {...originalUser,color:'#1F5A45',bio:'在日常光影里认真记录小猫的每一年',followingPeople:3,followingCats:3,fans:32},
    u_partner: { id: 'u_partner', mowoId: 'CAT-88022', nickname: '小周', avatarText: '周', color: '#E58238', city: '杭州', bio: '和椰子冻一起照顾阿橘与年糕的日常摄影师。', followingPeople: 18, followingCats: 12, fans: 64, catIds: ['cat_2', 'cat_1'], cardIds: ['cat_2', 'cat_1', 'cat_4'] },
    u_xiaoman: { id: 'u_xiaoman', mowoId: 'CAT-10209', nickname: '小满', avatarText: '满', color: '#6D5BD0', city: '上海', bio: '圆脸银渐层爱好者，热衷收集各种可爱猫卡。', followingPeople: 45, followingCats: 26, fans: 218, catIds: ['cat_5'], cardIds: ['cat_5', 'cat_1', 'cat_3'] },
    u_azhe: { id: 'u_azhe', mowoId: 'CAT-30516', nickname: '阿哲', avatarText: '哲', color: '#3B6E8C', city: '苏州', bio: '家有阳台巡逻队长虎子，偶尔拍拍小区奶牛猫。', followingPeople: 29, followingCats: 19, fans: 142, catIds: ['cat_6'], cardIds: ['cat_6', 'cat_4'] },
    u_linxi: { id: 'u_linxi', mowoId: 'CAT-66104', nickname: '林夕', avatarText: '林', color: '#B85D3B', city: '成都', bio: '德文卷毛猫家长，分享实用新手养猫经验。', followingPeople: 52, followingCats: 34, fans: 310, catIds: [], cardIds: ['cat_3', 'cat_5'] }
  };

  const defaults=deepClone(ui);
  const applyUser = () => Object.assign(window.CAT_DATA.currentUser, AUTHOR_PROFILES[dataState.active], {nickname:dataState.profile.nickname});
  applyUser();
  function changeUser(id) {
    if (!['u_me','u_xiaoman','u_azhe'].includes(id)) return false;
    if(id===dataState.active)return true;
    const prev=dataState.active;
    CardStore.select(dataState,id,AUTHOR_PROFILES[id]);
    if(!saveState()){
      CardStore.select(dataState,prev,AUTHOR_PROFILES[prev]);
      showToast('切换失败，请检查本机空间');
      return false;
    }
    album.clear();
    stopLiveCamera();
    applyUser();
    Object.assign(ui,deepClone(defaults),{meet:null,viewStack:[]});
    return true;
  }
  function resetDemo(){
    Object.assign(window.CAT_DATA.currentUser,originalUser);
    dataState=CardStore.migrate(CatArchive.migrate(createInitialState(),originalUser));
    saveState();
  }
  function getCat(id) { return CardStore.get(dataState,id); }
  function getRecord(id) { return dataState.records.find((r) => r.id === id) || null; }

  function isMyOrFamilyRecord(rec) {
    return mine(rec) || (dataState.active==='u_me' && rec.authorId === 'u_partner' && !medical(rec) && (rec.visibility === 'family' || publicRecord(rec)));
  }

  function recordBelongsToCat(rec, catId) {
    return Array.isArray(rec.catIds) && rec.catIds.includes(catId);
  }

  function getLitBreedMap() {
    const map = {};
    CardStore.deck(dataState).forEach((c) => {
      if (c.breedId === 'unknown') return;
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
    const base = dataState.active==='u_me' && dataState.records.some(r => isMyOrFamilyRecord(r) && !r.id.startsWith('rec_'))
      ? deepClone(window.CAT_DATA.timeMachineMemories) : [];
    const userMilestones = dataState.records.filter(
      (r) => isMyOrFamilyRecord(r) && !medical(r) && isSpecialMilestone(r.milestone) && r.id.startsWith('rec_') && (!selectedCat || recordBelongsToCat(r, selectedCat.id))
    );
    if (userMilestones.length > 0) {
      const preview=r=>selectedCat?album.photos([r]).find(p=>p.cats.includes(selectedCat.id))?.src:r.image;
      const latest = userMilestones[0];
      const cat = latest.catIds[0] ? getCat(latest.catIds[0]) : null;
      base.unshift({
        id: 'mem_dynamic_latest',
        catId: selectedCat?.id || latest.catIds[0] || 'all',
        triggerType: '新回忆',
        badge: cleanMilestoneText(latest.milestone),
        title: (latest.title || latest.body || `${cat ? cat.name : '猫咪'}的新时刻`).slice(0, 22),
        subtitle: latest.date,
        cover: preview(latest),
        slides: userMilestones.slice(0, 4).map((m) => ({
          image: preview(m),
          date: m.date,
          tag: cleanMilestoneText(m.milestone),
          caption: m.body || m.title,
          isVideo: m.mediaType === 'video'
        }))
      });
    }
    if (!selectedCat) return base;
    return base.filter((m) => m.catId === selectedCat.id);
  }

  function showToast(msg) {
    const root = document.getElementById('appRoot');
    root.querySelector('.toast-pill')?.remove();
    const el = document.createElement('div');
    el.className = 'toast-pill';
    el.setAttribute('role', 'status');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), 1900);
  }

  const topView = () => ui.viewStack.at(-1)?.name;
  const mine = r => r && r.authorId === window.CAT_DATA.currentUser.id;
  // 编辑器也预设了 healthType，只有记录类型决定是否按医疗数据隔离。
  const medical = r => !!r && CatArchive.isHealth(r.milestone);
  const publicRecord = CardStore.publicRecord;
  // 他人主页、他人的公开猫记和访客猫卡下钻时均保持访客视角，返回后自然恢复。
  const visiting = () => ui.viewStack.some(({ name, params }) =>
    name === 'author-profile' || params?.visitorView ||
    (name === 'post-detail' && !mine(getRecord(params.recordId)))
  );
  // 优先展示自家猫，选择过程中不改变头像顺序。
  const myCatsFor = health => dataState.cats
    .filter(cat => health ? cat.ownership === 'owned' : cat.ownership !== 'friend')
    .sort((a, b) => Number(b.ownership === 'owned') - Number(a.ownership === 'owned'));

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
    ui.meet = null;
    album.clear();
    stopLiveCamera();
    ui.live = false;
    ui.shootCat = null;
    ui.captureMode = '拍照';
    ui.capturedNow = false;
    ui.directCard = null;
    ui.activeTab = tab;
    ui.viewStack = [];
    ui.modal = null;
    ui.mintContext = null;
    ui.activeMemoryId = null;
    render();
  }

  // 草稿保留原记录 ID。再次编辑、发布、撤回都更新同一条记录。
  let draftTimer;
  function saveDraft() {
    clearTimeout(draftTimer);
    const c = ui.compose;
    // 试拍的其他示例身份不会进入主账号的草稿箱。
    if (c?.user && c.user !== window.CAT_DATA.currentUser.id) return true;
    if (!c?.dirty || !['compose', 'extra-camera'].includes(topView())) return true;
    const { dirty, ...draft } = c;
    const previous = dataState.drafts || [];
    dataState.drafts = [deepClone(draft), ...previous.filter(d => d.id !== c.id)];
    if (!saveState()) {
      dataState.drafts = previous;
      showToast('草稿未保存，请检查本地空间');
      return false;
    }
    c.dirty = false;
    return true;
  }

  function changed(repaint = true) {
    ui.compose.dirty = true;
    clearTimeout(draftTimer);
    if (repaint) {
      render();
      saveDraft();
    } else {
      draftTimer = setTimeout(saveDraft, 350);
    }
  }

  window.addEventListener('pagehide', () => { saveDraft(); stopLiveCamera(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { saveDraft(); stopLiveCamera(); }
    else if (ui.live && document.getElementById('dailyVideo')) render();
  });

  function editRecord({ images = [], frames = null, cats = [], captured = false, record = null, draft = null, publish = false, health = false, kind = '就医' } = {}) {
    if ((record && !mine(record)) || (draft?.recordId && !record)) return;
    const src = draft || record;
    const locked = health || medical(record) || !!draft?.locked;
    const isHealth = locked || medical(src);
    const trial = !src && !isHealth && ui.meet;
    const availableIds = myCatsFor(isHealth).map(cat => cat.id).concat(isHealth?[]:record?.catIds||[]);
    const chosen = (src?.catIds || cats).filter(id => availableIds.includes(id));
    ui.capturedNow = captured;
    ui.compose = {
      id: draft?.id || 'dr_' + Date.now(),
      recordId: record?.id || null,
      test:src?.test||record?.origin==='test',
      user: trial?.user || window.CAT_DATA.currentUser.id,
      zone: draft?.zone || frames?.[0]?.zone || '',
      demo: !!trial,
      images: (src?.images || images).slice(0, 4),
      frames: draft?.frames || frames?.map(({id,cat}) => ({id,cat})),
      initialCats: draft?.initialCats || (frames ? [...chosen] : undefined),
      index: draft?.index || 0,
      mediaType: src?.mediaType || 'photo',
      title: src?.title || '',
      body: src?.body || '',
      tags: [...(src?.tags || [])],
      catIds: isHealth ? chosen.slice(0, 1) : chosen,
      milestone: isHealth ? '就医/疫苗' : cleanMilestoneText(src?.milestone) || '日常',
      healthType: src?.healthType || kind,
      weightKg: src?.weightKg ?? '',
      locked,
      date: src?.date ?? frames?.[0]?.date ?? (trial?.past && captured ? new Date(Date.parse(formatToday()) - 7*86400000).toISOString().slice(0,10) : formatToday()),
      publish: !isHealth && (publish || !!draft?.publish || (!draft && publicRecord(record))),
      dirty: !frames && !src && images.length > 0
    };
    ui.continueLive = ui.live;
    ui.modal = null;
    ui.live = false;
    pushView('compose');
    saveDraft();
  }

  function showSaved(rec, notify = true) {
    ui.albumCatId = rec.catIds.length === 1 && CardStore.local(dataState,rec.catIds[0]) ? rec.catIds[0] : 'all';
    ui.albumView = 'story';
    ui.focusRecord = rec.id;
    switchTab('album');
    if (notify) showToast(medical(rec) ? '已保存至猫咪档案' : '已私密保存');
  }

  function submitRecord(publish) {
    if (topView() !== 'compose' || ui.importing) return;
    const c = ui.compose;
    const old = getRecord(c.recordId);
    if (c.recordId && !mine(old)) return showToast('原记录已删除');
    const health = c.locked || medical(old) || medical(c);
    if (publish && (!c.publish || health)) return;
    if (health && (c.catIds.length !== 1 || getCat(c.catIds[0])?.ownership !== 'owned')) {
      return showToast('请选择一只我的猫');
    }
    const weighing = health && c.healthType === '体重';
    if (weighing && (!/^\d+(?:\.\d{1,3})?$/.test(String(c.weightKg)) || !(+c.weightKg > 0) || !Number.isFinite(+c.weightKg))) {
      return showToast('请填写有效体重');
    }
    if (health && (!c.date || c.date > formatToday())) return showToast('请选择有效日期');
    if (!c.images.length && !(health && (c.body.trim() || c.title.trim() || weighing))) {
      return showToast(health ? '请填写记录或添加照片' : '请添加照片');
    }
    const me = encounter.actor(c.user);
    const rec = {
      ...(old || {
        id: 'rec_' + Date.now(), authorId: me.id, authorName: me.nickname,
        authorAvatar: me.avatarText, authorColor: me.color || '#111111', likes: 0, liked: false,
        collects: 0, collected: false, comments: [], duration: ''
      }),
      title: c.title.trim(), body: c.body.trim(), tags: [...c.tags],
      images: [...c.images], image: c.images[0] || '',
      mediaType: c.images.length > 1 ? 'collage' : c.mediaType === 'video' ? 'video' : 'photo',
      catIds: [...c.catIds], date: c.date,
      weightKg: weighing ? Number(c.weightKg) : null,
      milestone: health ? c.healthType : c.milestone === '日常' ? '' : c.milestone,
      healthType: health ? c.healthType : '',
      visibility: publish ? 'public' : 'private'
    };
    if (!old && c.zone)rec.zone=c.zone;
    if (!old && c.test)rec.origin='test';
    else if (!old && (c.demo || c.catIds.some(id=>CatEncounter.shared(getCat(id))))) rec.origin = 'card';
    if (old) {
      const changedCats = old.catIds.join() !== c.catIds.join();
      const reused=new Set();
      rec.photoKeys = rec.images.map(src => {
        const i = old.images.findIndex((item,index)=>item===src&&!reused.has(index));
        if(i>=0)reused.add(i);
        return i < 0 ? PhotoStore.id() : old.photoKeys?.[i] || old.id+'_'+i;
      });
      if (changedCats || old.photoCats) {
        const added=c.catIds.filter(id=>!old.catIds.includes(id));
        rec.photoCats=Object.fromEntries(rec.photoKeys.map(k=>[k, [...new Set([
          ...(old.photoCats ? old.photoCats[k]||[] : old.catIds).filter(id=>c.catIds.includes(id)),...added])]]));
        rec.catIds=[...new Set(Object.values(rec.photoCats).flat())];
      }
    }
    clearTimeout(draftTimer);
    const { records, drafts, roll } = dataState;
    if (c.frames) {
      if (!health) CatCapture.assignPhotos(rec, c.frames, c.initialCats, PhotoStore.id);
      dataState.roll = CatCapture.remaining(roll || [], c.frames);
    }
    dataState.records = [rec, ...records.filter(r => r.id !== rec.id)];
    dataState.drafts = (drafts || []).filter(d => d.id !== c.id);
    if (!saveState()) {
      Object.assign(dataState, { records, drafts, roll });
      c.dirty = true;
      return showToast('保存失败，请检查本地空间后重试');
    }
    ui.compose = null;
    const previousPage = ui.viewStack.at(-2);
    if (health && previousPage?.name === 'health-history') {
      previousPage.params = {catId: rec.catIds[0], kind: rec.healthType};
      popView();
      showToast('已保存');
      return;
    }
    if (!old && !health && encounter.done(rec)) return;
    if (!publish) return showSaved(rec);
    ui.captureMode = '拍照';
    ui.feedChannel = 'discover';
    ui.feedQuery = '';
    ui.searchOpen = false;
    ui.activeTab = 'feed';
    ui.postSlideIdx = 0;
    ui.viewStack = [{ name: 'post-detail', params: { recordId: rec.id } }];
    render();
    showToast('已公开发布');
  }

  function pickedPhotos(images) {
    if (topView() === 'extra-camera') ui.viewStack.pop();
    if (topView() === 'compose') {
      const c = ui.compose;
      const capacity = 4 - c.images.length;
      c.index = c.images.length;
      const additions = images.slice(0, capacity);
      c.images.push(...additions);
      c.frames?.push(...additions.map(() => null));
      ui.continueLive = ui.live;
      ui.live = false;
      changed();
      if (images.length > capacity) showToast('最多添加 4 张照片');
    } else if (ui.directCard) {
      const breedId = ui.directCard.breedId;
      ui.directCard = null;
      ui.live = false;
      openMint(images.slice(0, 4), null, breedId);
    }
  }

  function openMint(images, recordId, breedId, options={}) {
    if (!images?.length) return;
    ui.modal = null;
    const preset = window.CAT_DATA.cameraPresets.find(p => p.image === images[0]);
    ui.mintContext = {
      source: recordId ? 'post' : 'direct', recordId,
      user: getRecord(recordId)?.authorId || window.CAT_DATA.currentUser.id,
      images, image: images[0], name: '', ownership:options.type || (ui.meet?'encountered':''),
      indices: [0], peer:options.peer||ui.meet?.peer,
      breedId: breedId || preset?.aiHintBreedId || (images[0].includes('./assets/encounter-') ? 'calico' : 'unknown')
    };
    render();
  }

  function matchingCards(ctx) {
    const name=ctx.name.trim().toLowerCase();
    return myCatsFor(false).filter(c=> (name && name===c.name.trim().toLowerCase()) ||
      (ctx.image!==CardStore.blank && (ctx.image===c.cover || encounter.similar(ctx.image,c))));
  }
  function reuseCards(ctx) {
    return matchingCards(ctx).slice(0,3).map(cat => `<button data-action="reuse-card" data-cat-id="${cat.id}">
      <img src="${escapeHtml(cat.cover)}" alt=""/>
      <span><strong>${escapeHtml(cat.name)}</strong><small>NO.${escapeHtml(cat.serialNo.replace('CAT-', ''))}</small></span>
      <b>使用已有猫卡 ${ico('right', 14)}</b>
    </button>`).join('');
  }

  function mintLinks(ctx,rec,id){
    if(!rec) return {};
    const available=album.photos([rec]);
    const keys=ctx.images.map(src=>{
      const i=available.findIndex(p=>p.src===src);
      if(i<0)return null;
      const photo=available.splice(i,1)[0];
      return CardStore.token(rec,photo.i);
    });
    return CardStore.updatePhotoLinks(dataState,ctx.indices.map(i=>keys[i]),id);
  }
  function reuseCard(id){
    const ctx=ui.mintContext;
    if(!ctx||!matchingCards(ctx).some(c=>c.id===id))return;
    const rec=getRecord(ctx.recordId);
    if (!ctx.recordId) {
      ui.mintContext=null;
      return editRecord({images:ctx.images,cats:[id]});
    }
    if(!mine(rec)||medical(rec))return;
    const updates=mintLinks(ctx,rec,id);
    if(!updates||!album.save(updates))return;
    ui.mintContext=null;
    encounter.showStories(dataState.active,id);
    showToast('已关联'+getCat(id).name);
  }
  function confirmMint(){
    const ctx=ui.mintContext;
    if(!ctx?.ownership || ctx.user!==dataState.active)return showToast('请选择我的猫或偶遇');
    const rec=getRecord(ctx.recordId);
    if(ctx.recordId&&(!mine(rec)||medical(rec)))return;
    const breed=getBreed(ctx.breedId),num=CardStore.next(dataState);
    const cat={
      id:'cat_'+PhotoStore.id(),serialNo:CardStore.serial(num),
      name:ctx.name.trim()||'未命名', breedId:breed.id,
      ownership:ctx.ownership, sourceLabel:ctx.ownership==='owned'?'我家主子':'偶遇记录',
      birthDate:'', homeDate:'', gender:'',feature:breed.tagline,cover:ctx.image,
      creatorId:ctx.user,firstRecorder:dataState.profile.nickname,publicEncounter:false,
      publicCover:CardStore.blank,zone:rec?.zone||'', firstRecordDate:rec?.date||formatToday(), fromFriend:null,status:'alive',aiMix:[]
    };
    const firstBreed=breed.id!=='unknown'&&!getLitBreedMap()[breed.id];
    dataState.cats.unshift(cat);
    const updates=mintLinks(ctx,rec,cat.id);
    if(!updates||!album.save({...updates,nextSerial:num+1})){
      dataState.cats.shift();return showToast('建卡失败，请重试');
    }
    if(ui.albumCatId==='unlinked')ui.albumCatId='all';
    ui.mintContext=null;
    if(cat.ownership==='encountered'){
      ui.modal=null;
      pushView('cat-detail',{catId:cat.id});
      if(ctx.peer) connections.compare(cat.id,ctx.peer);
      else showToast('已收入图鉴');
      return;
    }
    ui.modal={type:'minted',payload:{cat,firstBreed}};
    render();
  }
  function renderCapsule(dark = false) {
    return `<span class="wx-capsule ${dark ? 'dark' : ''}"><span>•••</span><span class="wx-capsule-div"></span><span>◎</span></span>`;
  }

  // ===== 5 个 2 字底栏：猫记 · 相册 · 记录(居中) · 图鉴 · 我的 =====
  function renderMinTabbar(activeTab, darkOverlay = false) {
    return `
      <nav class="min-tabbar ${darkOverlay ? 'overlay-dark' : ''}" aria-label="底部导航">
        <button class="mt-item ${activeTab === 'feed' ? 'active' : ''}" data-tab="feed" type="button">
          ${TAB_ICONS.feed}<span>猫记</span>
        </button>
        <button class="mt-item ${activeTab === 'album' ? 'active' : ''}" data-tab="album" type="button">
          ${TAB_ICONS.album}<span>相册</span>
        </button>
        <button class="mt-item center-slot ${activeTab === 'camera' ? 'active' : ''}" data-tab="camera" aria-label="记录" type="button">
          <span class="center-cam-pill">${ico('capture',22)}${activeTab !== 'camera' && !visiting() && capture.roll().length ? `<b>${capture.roll().length}</b>` : ''}</span>
          <span>记录</span>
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

  // ===== 步骤 1（正中默认首屏）：记录 —— 只做一件事：定格或选好画面 =====
  const paths = {
    scan: 'M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M3 12h18',
    capture: 'M3 9h2l3-4h5M17 5h5m-2.5-2.5v5M21 11v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    cloud: 'M7 19h11a4.5 4.5 0 0 0 .5-9A7 7 0 0 0 5 9a5 5 0 0 0 2 10z',
    tiles: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    download: 'M12 3v12M7 10l5 5 5-5M4 16v4h16v-4',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    chat: 'M4 19l1-4a8 8 0 0 1-2-5 9 7 0 0 1 18 0 9 7 0 0 1-9 7H9zM8 10h.2m3.8 0h.2m3.8 0h.2',
    send: 'M3 10L21 3l-7 18-3-8zM11 13L21 3',
    right: 'M9 5l7 7-7 7', check: 'M4 12l5 5L20 6',
    shine: 'M12 2q1 9 10 10-9 1-10 10-1-9-10-10Q11 11 12 2z',
    back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18',
    plus: 'M12 5v14M5 12h14', down: 'M6 9l6 6 6-6',
    flip: 'M3 10a9 9 0 0116-4l2 3m0-5v5h-5M21 14a9 9 0 01-16 4l-2-3m0 5v-5h5',
    call: 'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12',
    date: 'M4 5h16v15H4zM8 3v4M16 3v4M4 10h16',
    tag: 'M3 3h9l10 10-9 9L3 12zM8 8h.1',
    catface: 'M3 12L4 4l5 3q3-1 6 0l5-3 1 8c1 11-19 11-18 0zM8 12v1m8-1v1m-5 2h2l-1 1z',
    scale: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3zM7 9q5-5 10 0l-2 4H9zm5 4 2-4',
    syringe: 'M16 3l5 5m-2.5-2.5-4 4m-3-3 6 6m-5-5L4 16v4h4l8.5-8.5M4 20l-2 2m6-10 2 2',
    shield: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8.5 11.5l2.5 2.5 5-5',
    health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    search: 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
    menu: 'M4 6h16M4 12h16M4 18h16',
    play: 'M7 4l12 8-12 8z',
    card: 'M5 3h14v18H5zM9 16h6M9 7h6v5H9z',
    bookmark: 'M5 3h14v18l-7-5-7 5z',
    heart: 'M12 21S2 14 2 8a5.5 5.5 0 0110-3 5.5 5.5 0 0110 3c0 6-10 13-10 13z',
    bin: 'M3 6h18M9 3h6M5 6l1 15h12l1-15M10 10v7M14 10v7',
    pen: 'M4 16L16 4l4 4L8 20H4zM13 7l4 4'
  };
  function ico(key, size = 18) {
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[key] ? `<path d="${paths[key]}"/>` : TAB_ICONS[key].replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
  }

  const album = CatAlbum.create({ui, state: () => dataState, getCat, mine, medical, publicRecord,
    isMyOrFamilyRecord, visiting, ico, escapeHtml, renderCapsule, renderMinTabbar, formatToday,
    calcCatAgeLabel, calcDaysTogether, render, showToast, saveState, popView, pushView,
    openMint, profiles: AUTHOR_PROFILES, encounter:()=>encounter});
  const encounter = CatEncounter.create({ui, state:()=>dataState, album, getCat, getRecord, ico,
    escapeHtml, formatToday, render, changed, showToast, openMint, switchTab,
    publicRecord, medical, visiting, editRecord, changeUser, pushView, getBreed, connections:()=>connections,
    linkFrame:(id,cat)=>capture.link(id,cat)});
  const capture = CatCapture.create({ui, state:()=>dataState, album, encounter, getCat, ico, escapeHtml,
    render, renderCapsule, formatToday, showToast, pushView, popView, switchTab, editRecord, photoCanvas,
    saveSelection: saveState});
  const connections=CatConnections.create({ui,state:()=>dataState, album, getCat,getRecord, ico,
    escapeHtml,formatToday,render,showToast,openMint,switchTab,publicRecord,medical,visiting,editRecord,
    changeUser,pushView,popView,renderCapsule,encounter,getBreed,loadImgForCanvas,drawCoverImg});
  const archive = CatArchive.create({
    getCat, getBreed, records: () => dataState.records, mine, visiting, escapeHtml,
    ico, renderCapsule, calcDaysTogether, calcCatAgeLabel, formatToday,
    photoData, showToast, saveState, popView
  });
  const firstOwnedId = () => dataState.cats.find(c => c.ownership === 'owned')?.id;
  const healthArtwork = 'data:image/svg+xml,' + encodeURIComponent(ico('health', 36).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));

  function renderCameraFullScreen(forBoard = false) {
    const extra = !forBoard && topView() === 'extra-camera';
    const live = !forBoard && ui.live;
    const cat = !extra && getCat(ui.shootCat);
    const main = !extra && !ui.directCard && !forBoard;
    const sample = !extra && !forBoard && ui.meet && (!cat || cat.breedId==='calico' && cat.cover!=='./assets/encounter-3.jpg') ? encounter.sample()
      : cat?.cover && !ui.directCard ? cat.cover : getCurrentPreset().image;
    const thumb = dataState.records.find(r => (ui.meet ? r.authorId===ui.meet.user : mine(r)) && r.image && !medical(r))?.image;
    return `
      <div class="camera-full-screen">
        ${live ? `<video class="cam-bg-img ${ui.facing === 'user' ? 'front' : ''}" id="dailyVideo" autoplay playsinline muted></video>`
          : `<img class="cam-bg-img sample ${ui.meet && !forBoard ? 'en-camera' : ''}"  src="${escapeHtml(sample)}" alt="拍猫取景" />`}
        <div class="cam-vignette"></div>
        <div class="cam-fg">
          <div>
            <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
            <div class="wx-top-row">
              <div class="cam-top-left-group">
                ${extra || ui.directCard || cat ? `<button class="cam-glass-pill" data-action="leave-camera">${ico('back', 16)}${extra ? '继续拍摄' : cat ? escapeHtml(cat.name) : '建猫卡'}</button>`
                  : capture.modes()}
                <button class="cam-glass-pill" data-action="open-real-camera">${ico('camera', 16)}${live ? '关闭镜头' : '开启镜头'}</button>
              </div>
              ${renderCapsule(true)}
            </div>
            ${main && !cat ? `<button class="cam-glass-pill cap-test" data-action="open-cat-test" data-mode="breed">${ACTIVITY_FACE_SVG}测猫相</button>` : ''}
          </div>
          <div>
            <div class="cam-bottom-dock ${main ? 'cap-dock' : ''}">
              <div class="cam-quick-row">
                ${main ? capture.quick() : `<button class="cam-glass-pill call" data-action="play-cat-call">${ico('call',17)}呼猫声</button>`}
              </div>
              <div class="cam-shutter-grid">
                <div class="cap-recent">${main ? capture.recent(thumb) :
                  `<button class="cam-album-thumb" data-action="pick-local-photo" aria-label="从相册选图">
                    ${thumb ? `<img src="${escapeHtml(thumb)}" alt="" />` : ico('album')}
                  </button>`}</div>
                <button class="cam-shutter-ring" data-action="shutter-snap" aria-label="拍照"><span></span></button>
                <button class="cam-switch-btn" data-action="flip-camera" aria-label="翻转镜头">${ico('flip', 23)}</button>
              </div>
            </div>
            ${extra || ui.directCard ? '<div class="cam-spacer"></div>' : renderMinTabbar('camera', true)}
          </div>
        </div>
        ${forBoard ? '' : renderGlobalOverlays()}
      </div>`;
  }

  // 同一张照片、近期记录和入口只改变排序，绝不根据品种判定猫咪身份。
  function catChoices(c) {
    const health = medical(c);
    const cats = myCatsFor(health);

    if (health) return { cats, group: [] };
    const history = dataState.records.filter(r => mine(r) && !medical(r) && r.catIds.length && r.id !== c.recordId);
    const recent = new Set(history.slice(0, 12).flatMap(r => r.catIds));
    const available = new Set(cats.map(cat => cat.id));
    const same = new Set(history.filter(r => r.images?.some(src => c.images.includes(src))).flatMap(r => r.catIds));
    const order = new Map([...recent].map((id, index) => [id, index]));
    const rank = cat => {
      if (c.images.includes(cat.cover)) return -2;
      if (same.has(cat.id)) return -1;
      return order.get(cat.id) ?? order.size;
    };
    cats.sort((a, b) => rank(a) - rank(b));
    const group = history.find(r => r.catIds.length > 1 &&
      r.catIds.every(id => available.has(id)))?.catIds || [];
    return { cats, group };
  }

  function catChips(c) {
    const { cats, group } = catChoices(c);
    const health = medical(c);
    if (!cats.length && !health) return '';
    const showGroup = !health && !c.recordId && group.some(id => !c.catIds.includes(id));
    const quick = cats.filter((cat, i) => i < 3 || c.catIds.includes(cat.id));
    return `<section class="compose-section">
      <div class="compose-sec-head">
        <strong>${health ? '我的猫咪' : '关联猫咪'}</strong>
        ${showGroup ? `<button class="recent-group" data-action="recent-group" aria-label="上次同框 ${escapeHtml(group.map(id => getCat(id).name).join('、'))}">
          <span>${group.slice(0,3).map(id => `<img src="${escapeHtml(getCat(id).cover)}" alt=""/>`).join('')}</span>上次同框</button>` : ''}
        ${!health && c.images.length && !showGroup && !c.demo ? encounter.btn('search',ico('search',14)+'找猫卡','','en-text') : ''}
        ${cats.length > 3 ? `<button class="all-cats"  data-action="choose-cats">全部 ${cats.length} ${ico('right', 13)}</button>` : ''}
      </div>
      <div class="compose-cat-list">
        ${quick.map(cat => `<button class="ccat-chip ${c.catIds.includes(cat.id) ? 'active' : ''}" aria-pressed="${c.catIds.includes(cat.id)}" data-action="compose-toggle-cat" data-cat-id="${cat.id}">
          <img src="${escapeHtml(cat.cover)}" alt=""/><span>${escapeHtml(cat.name)}</span>${c.catIds.includes(cat.id) ? ico('check', 13) : ''}</button>`).join('') || '<span>暂无我的猫咪</span>'}
      </div>
    </section>`;
  }

  function pickerRows({ cats, selected, query }) {
    const q = query.trim().toLowerCase();
    const matches = cats.filter(cat => [cat.name, getBreed(cat.breedId).name, cat.serialNo, cat.serialNo.replace('CAT-', 'NO.'), cat.ownership === 'owned' ? '我的猫' : '偶遇']
      .some(value => value.toLowerCase().includes(q)));
    return matches.map(cat => {
      const active = selected.includes(cat.id);
      return `<button class="pick-row" aria-pressed="${active}" data-action="pick-cat" data-cat-id="${cat.id}">
        <img src="${escapeHtml(cat.cover)}" alt=""/>
        <span><strong>${escapeHtml(cat.name)}</strong><small>${escapeHtml(getBreed(cat.breedId).name.replace('中华田园',''))} · ${cat.ownership === 'owned' ? '我的猫' : '偶遇'} · NO.${escapeHtml(cat.serialNo.replace('CAT-', ''))}</small></span>
        <i>${ico('check', 15)}</i>
      </button>`;
    }).join('') || '<div class="empty-min">未找到猫咪</div>';
  }

  function renderCatPicker(payload) {
    const { selected, single } = payload;
    return `<div class="overlay-mask" data-action="close-modal">
      <section class="sheet-white cat-picker" role="dialog" aria-label="选择猫咪" data-stop="1">
        <div class="sheet-bar"></div>
        <header><button data-action="close-modal-btn">取消</button>
          <strong>${single ? '我的猫咪' : '关联猫咪'}</strong>
          <button data-action="clear-cats">清空</button>
        </header>
        <label>${ico('search', 18)}<input type="search" placeholder="搜索猫名、品种或编号" autocomplete="off" /></label>
        <div class="pick-list">${pickerRows(payload)}</div>
        <button class="pick-done" data-action="apply-cats">完成${selected.length ? ' · ' + selected.length : ''}</button>
      </section>
    </div>`;
  }

  function photoEditor(c) {
    const i = c.index || 0;
    const n = c.images.length;
    return `${n ? `<div class="compose-hero">
        <div class="photo-track" data-action="view-photo">${c.images.map((src, k) => `<img src="${escapeHtml(src)}" alt="照片 ${k + 1}" />`).join('')}</div>
        ${n > 1 ? `<span class="photo-count">${i + 1} / ${n}</span>` : ''}
        <button class="remove-photo" data-action="compose-del-img" aria-label="移除当前照片">${ico('close', 17)}</button>
      </div>` : ''}
      <div class="photo-tools">
        ${c.images.map((src, k) => `<button class="photo-thumb ${k === i ? 'selected' : ''}" data-action="select-photo" data-idx="${k}" aria-label="查看第 ${k + 1} 张"><img src="${escapeHtml(src)}" alt="" /></button>`).join('')}
        ${n < 4 ? `<button class="add-photo" aria-label="添加照片" data-action="pick-local-photo">${ico('plus', 20)}</button>
          <button class="add-photo" aria-label="继续拍摄" data-action="extra-photo">${ico('camera', 21)}</button>` : ''}
        ${n > 1 ? `<button class="move-photo" data-action="move-photo" ${i ? '' : 'hidden'}>设为首图</button>` : ''}
      </div>`;
  }

  function renderComposeScreen(opts = {}) {
    const c = opts.mockCompose || ui.compose;
    const health = medical(c);
    const pub = !health && c.publish;
    const fromHistory = health && !opts.forBoard && ui.viewStack.at(-2)?.name === 'health-history';
    const weighing = health && c.healthType === '体重';
    const label = fromHistory ? (c.recordId ? '编辑' : '记录') + c.healthType : health ? '健康记录' : pub ? '发猫记' : '记录';
    const date = c.date === formatToday() ? '今天' : c.date || '选择日期';
    return `
      <div class="compose-page ${pub ? 'publishing' : ''} ${health ? 'health' : ''}">
        <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
        <div class="wx-top-row record-head">
          <button class="icon-btn-min" data-action="back" aria-label="返回">${ico('back', 22)}</button>
          <strong>${label}</strong>${renderCapsule(false)}
        </div>
        <div class="compose-body">
          ${fromHistory ? `<div class="archive-who"><img src="${escapeHtml(getCat(c.catIds[0]).cover)}" alt=""/>${escapeHtml(getCat(c.catIds[0]).name)}</div>` : ''}
          ${weighing ? `<label class="weight-entry"><input id="weightKg" aria-label="体重" inputmode="decimal" maxlength="8" placeholder="0.0" value="${escapeHtml(c.weightKg)}"/>kg</label>` : ''}
          ${weighing && fromHistory && !c.images.length ? '' : photoEditor(c)}
          ${pub || c.title || (health && !weighing) ? `<input id="composeTitleInput" class="compose-title-input" value="${escapeHtml(c.title)}" placeholder="${health ? c.healthType + '项目' : '添加标题'}" />` : ''}
          <textarea id="composeBodyInput" class="compose-body-input" placeholder="${health ? '记录内容…' : '写点什么…'}">${escapeHtml(c.body)}</textarea>
          ${pub ? `<div class="compose-topic-row">${QUICK_TOPICS.map(t => `<button class="ct-pill ${c.tags.includes(t) ? 'active' : ''}" data-action="compose-toggle-topic" data-val="${t}"># ${t}</button>`).join('')}</div>` : ''}
          <div id="en-suggest">${!health && !opts.forBoard ? encounter.suggest(c) : ''}</div>
          ${fromHistory || c.demo || (!health && encounter.hasSuggestion(c)) ? '' : catChips(c)}
          ${health && !fromHistory ? `<div class="health-options">${CatArchive.kinds.map(item => `<button class="ct-pill ${c.healthType === item ? 'active' : ''}" data-action="health-type" data-val="${item}">${item}</button>`).join('')}</div>` : ''}
          <div class="record-options">
            <label class="compose-date-btn">${ico('date', 16)}${escapeHtml(date)}${ico('down', 14)}
              <input aria-label="记录日期" id="composeDateInput" type="date" ${health ? `max="${formatToday()}"` : ''} value="${escapeHtml(c.date)}" />
            </label>
            ${c.demo ? `<span>${ico('profile',15)}${escapeHtml(encounter.actor(c.user).nickname)}</span>` : c.locked ? `<span>${LOCK_SVG} 仅自己可见</span>` : `<label class="record-type">${ico('tag', 16)}${health ? '健康记录' : escapeHtml(c.milestone)}${ico('down', 14)}
              <select id="composeType" aria-label="记录类型">${[...new Set([...RECORD_TYPES, c.milestone])].map(m => `<option value="${escapeHtml(m)}" ${m === c.milestone ? 'selected' : ''}>${CatArchive.isHealth(m) ? '健康记录' : escapeHtml(m)}</option>`).join('')}</select>
            </label>`}
          </div>
        </div>
        <div class="compose-footer">
          ${!health ? `<button class="record-secondary" data-action="${pub ? 'save-private' : 'begin-publish'}">${pub ? '私密保存' : '发猫记'}</button>` : ''}
          <button class="publish-btn-main" data-action="${pub ? 'submit-record' : 'save-private'}">
            ${pub ? '公开发布' : LOCK_SVG + (health ? ' 保存记录' : ' 私密保存')}
          </button>
        </div>
        ${opts.forBoard ? '' : renderGlobalOverlays()}
      </div>`;
  }

  function renderMintOverlay(ctx) {
    const breed = getBreed(ctx.breedId);
    const serial = String(CardStore.next(dataState)).padStart(4, '0');
    return `<div class="mint-overlay" data-action="close-mint">
      <div class="mint-wrap" data-stop="1">
        <div class="reuse-cards">${reuseCards(ctx)}</div>
        ${!ctx.recordId?`<button class="v19-pick" data-action="card-source-photo">${ico('album',16)}选择封面</button>`:''}
        <div class="polaroid-card mint-face" style="--card-coat:${breed.coatColor || '#756c61'};--card-accent:${breed.accentColor || '#f3efe8'}">
          <div class="tc-inner">
            <div class="tc-head"><span class="tc-serial">NO.${serial}</span><span class="tc-stamp">MOWO</span></div>
            <img class="polaroid-mint-img" src="${escapeHtml(ctx.image)}" alt="新猫卡"/>
            ${ctx.images?.length > 1 ? `<div class="mint-photos">${ctx.images.map((src, i) => `<button class="photo-thumb ${i === ctx.coverIndex || (!i && !ctx.coverIndex) ? 'selected' : ''}" data-action="mint-photo" data-idx="${i}" aria-label="选用照片 ${i + 1}"><img src="${escapeHtml(src)}" alt="" /></button>`).join('')}</div>` : ''}
            <div class="pm-inline-row">
              <input id="mintInlineName" class="pm-name-input" value="${escapeHtml(ctx.name)}" placeholder="给它取个名字" maxlength="16" />
              <select id="mintInlineBreed" class="pm-breed-select" aria-label="品种">
                ${[getBreed('unknown'), ...window.CAT_DATA.breeds].map(b => `<option value="${b.id}" ${b.id === breed.id ? 'selected' : ''}>${escapeHtml(b.name.replace('中华田园', ''))}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
        <div class="pm-owner-pills">
          ${(ctx.user===window.CAT_DATA.currentUser.id ? ['owned','encountered'] : ['encountered']).map(o => `<button class="pm-owner-btn ${ctx.ownership === o ? 'active' : ''}" aria-pressed="${ctx.ownership === o}" data-action="set-mint-own" data-val="${o}">${o === 'owned' ? '我的猫' : '偶遇'}</button>`).join('')}
        </div>
        ${ctx.recordId&&ctx.images.length>1?`<div class="v19-mint-links"><b>关联照片</b>${ctx.images.map((src,i)=>`<button aria-label="关联第 ${i+1} 张" aria-pressed="${ctx.indices.includes(i)}" data-action="mint-link" data-idx="${i}"><img src="${escapeHtml(src)}">${ctx.indices.includes(i)?ico('check',14):''}</button>`).join('')}</div>`:''}
        <div class="mint-actions">
          <button data-action="close-mint-btn">取消</button>
          <button class="confirm-card" data-action="confirm-mint-card" ${ctx.ownership ? '' : 'disabled'}>生成猫卡</button>
        </div>
      </div>
    </div>`;
  }


  // ===== Tab 1：猫记（小红书式纯白无边框双列瀑布流，由公开记录自动汇聚） =====
  function renderFeedScreen(forBoard = false) {
    let posts = dataState.records.filter(publicRecord);

    if (ui.feedChannel === 'follow') {
      posts = posts.filter((r) => {
        const mc = (r.catIds || []).some(id=>CardStore.visible(getCat(id))&&dataState.followedCatIds.includes(id));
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
          <button class="icon-btn-min" data-action="toggle-search" type="button" aria-label="搜索">${ico('search',17)}</button>
          ${renderCapsule(false)}
        </div>
      </div>

      ${ui.searchOpen ? `
        <div class="search-expand">
          <div class="search-expand-box">
            <span>${ico('search',17)}</span>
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
                  ${post.mediaType === 'video' ? `<span class="video-dur-pill" style="right:6px;bottom:6px;padding:2px 7px;font-size:9.5px;">${ico('play',10)} ${escapeHtml(post.duration || '0:12')}</span>` : ''}
                </div>
                <div class="xhs-title">${escapeHtml(post.title || post.body)}</div>
                <div class="xhs-meta">
                  <button class="xhs-author" data-action="open-author" data-author-id="${post.authorId}" type="button">
                    <span class="xhs-av" style="background:${post.authorColor};">${escapeHtml(post.authorAvatar)}</span>
                    <span>${escapeHtml(post.authorName)}</span>
                  </button>
                  <button class="xhs-like ${post.liked ? 'liked' : ''}" data-action="toggle-like" data-record-id="${post.id}" type="button">
                    ${ico('heart',14)}<span>${post.likes}</span>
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
    const rec = getRecord(recordId);
    if (!publicRecord(rec)) return renderFeedScreen(forBoard);
    const linkedCats = (rec.catIds || []).map(id=>mine(rec)&&!visiting()?getCat(id):CardStore.projected(dataState,CardStore.raw(dataState,id))).filter(Boolean);
    const isMine = rec.authorId === window.CAT_DATA.currentUser.id;
    const isFollowing = dataState.followedAuthorIds.includes(rec.authorId);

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

      <div class="phone-body" data-scroll-key="post-${escapeHtml(rec.id)}">
        ${(() => {
          const imgs = rec.images && rec.images.length ? rec.images : [rec.image];
          const curIdx = Math.max(0, Math.min(ui.postSlideIdx || 0, imgs.length - 1));
          if (imgs.length <= 1) {
            return `<img class="post-hero-photo" src="${escapeHtml(imgs[0])}" alt="笔记配图" />`;
          }
          return `
            <div class="post-carousel-wrap">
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
          ${rec.body ? `<p>${escapeHtml(rec.body)}</p>` : ''}
          ${rec.tags?.length ? `<div class="record-tags">${rec.tags.map(t => '#' + escapeHtml(t)).join('　')}</div>` : ''}
          <div class="post-time-line v19-time">
            ${escapeHtml(rec.date)}<button data-action="v19-share-post" data-v="${rec.id}">${ico('send',16)}分享猫记</button>
          </div>

          ${isMine && !visiting() ? `<div class="post-owner">
            <button data-action="open-edit-story" data-record-id="${rec.id}">${ico('pen',15)}编辑记录</button>
            <button data-action="toggle-record-vis" data-record-id="${rec.id}">${LOCK_SVG}转为私密</button>
            ${!linkedCats.length?`<button data-action="en-link-record" data-v="${rec.id}">${ico('catface',15)}关联猫咪</button>`:''}
            <button class="link-mint" data-action="open-mint-from-post" data-record-id="${rec.id}">${ico('card',15)}${linkedCats.length ? '再建猫卡' : '生成猫卡'}</button>
          </div>` : ''}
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
          ${ico('heart')}<span>${rec.likes}</span>
        </button>
        <button class="pf-act ${rec.collected ? 'collected' : ''}" data-action="toggle-collect" data-record-id="${rec.id}" type="button">
          ${ico('bookmark')}<span>${rec.collects}</span>
        </button>
      </div>
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== Tab 2：相册（由用户所有发帖/私密/就医记录，按每只猫自动归纳出的「故事线」时间序列 + 网格 + 顶部时光机） =====
  function renderAlbumScreen(forBoard = false, forceMemoryOverlay = false) {
    const myCats = dataState.cats.filter((c) => c.ownership !== 'friend');
    const hasUnlinked = encounter.personal(window.CAT_DATA.currentUser.id).length > 0;
    if (!hasUnlinked && ui.albumCatId === 'unlinked') ui.albumCatId = 'all';
    const unlinked = ui.albumCatId === 'unlinked';
    const selectedCat = ui.albumCatId === 'all' ? null : getCat(ui.albumCatId);

    // 核心：相册故事线 = 我和家人所有记录（发帖 + 私密 + 就医）按指定猫自动归集的时间序列！
    const entries = dataState.records
      .filter((r) => isMyOrFamilyRecord(r) && (unlinked ? mine(r) && album.photos([r]).some(a=>!a.cats.length) : !selectedCat || recordBelongsToCat(r, selectedCat.id)))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const memories = unlinked ? [] : getDynamicMemories(selectedCat);

    function renderMomentsMedia(rec) {
      const imgs = rec.images && rec.images.length ? rec.images : [rec.image];
      let inner = `<img src="${escapeHtml(imgs[0])}" alt="猫咪记录" />`;
      if (!rec.image) inner = `<div class="health-art">${ico('health', 26)}</div>`;
      if (imgs.length >= 3) {
        inner = `<div class="wx-m-grid-3"><img src="${escapeHtml(imgs[0])}" alt="图1" /><img src="${escapeHtml(imgs[1])}" alt="图2" /><img src="${escapeHtml(imgs[2])}" alt="图3" /></div>`;
      } else if (imgs.length === 2) {
        inner = `<div class="wx-m-grid-2"><img src="${escapeHtml(imgs[0])}" alt="图1" /><img src="${escapeHtml(imgs[1])}" alt="图2" /></div>`;
      }
      return `
        <div class="wx-m-media">
          ${inner}
          ${rec.mediaType === 'video' ? `<div class="wx-m-play"><span>${ico('play', 12)}</span></div>` : ''}
          ${rec.visibility === 'private' ? `<span class="wx-m-lock">${LOCK_SVG}</span>` : ''}
        </div>
      `;
    }

    const yearGroups = [];
    const yearMap = {};
    const stories=entries.map(r=>{
      if(!r.photoCats||ui.albumCatId==='all')return r;
      const images=album.photos([r]).filter(a=>unlinked?!a.cats.length:a.cats.includes(ui.albumCatId)).map(a=>a.src);
      return {...r,images,image:images[0]};
    });
    album.timeline(stories).forEach((rec) => {
      const yr = rec.date ? rec.date.slice(0, 4) + '年' : '日期未记';
      if (!yearMap[yr]) {
        yearMap[yr] = { year: yr, items: [] };
        yearGroups.push(yearMap[yr]);
      }
      yearMap[yr].items.push(rec);
    });

    const story = !entries.length ? '<div class="empty-min">暂无记录</div>' : `
          <div class="wx-moments-wrap">
            ${yearGroups.map((yg) => `
              <div class="wx-year-head">${escapeHtml(yg.year)}</div>
              ${yg.items.map((rec) => {
                const relatedCats = (rec.catIds || []).map((id) => getCat(id)).filter(Boolean);
                const primaryCat = relatedCats[0] || null;
                const parts = (rec.date || '').split('-');
                const monthNum = parseInt(parts[1] || '12', 10);
                const dayStr = String(parts[2] || '01').padStart(2, '0');
                const isMs = isSpecialMilestone(rec.milestone);
                const isVac = CatArchive.isHealth(rec.milestone);
                const subLeft = !selectedCat
                  ? relatedCats.map((c) => c.name).join(' · ')
                  : (isMs ? cleanMilestoneText(rec.milestone) : '');
                const imgs = rec.images && rec.images.length ? rec.images : [rec.image];
                const excerpt = CatArchive.weightText(rec) || ((rec.visibility === 'private' && rec.body)
                  ? rec.body
                  : (rec.title && rec.body && rec.title !== rec.body
                    ? `${cleanMilestoneText(rec.title)} ${rec.body}`
                    : cleanMilestoneText(rec.title || rec.body || '')));
                const openAct = rec.batch?.length>1 ? 'al-batch' : rec.visibility === 'public' ? 'open-post' : 'open-lightbox';
                return `
                  <article class="wx-moment-row">
                    <div class="wx-m-date">
                      <div class="wx-m-dayline">
                        <strong class="wx-m-day">${rec.date ? escapeHtml(dayStr) : "—"}</strong>
                        <span class="wx-m-month">${rec.date ? monthNum + "月" : ""}</span>
                      </div>
                      ${subLeft ? `<span class="wx-m-sub">${escapeHtml(subLeft)}</span>` : ''}
                    </div>
                    <div class="wx-m-card" data-action="${openAct}" data-v="${escapeHtml(rec.batch?.join(','))}" data-record-id="${rec.id}" role="button">
                      ${renderMomentsMedia(rec)}
                      <div class="wx-m-text">
                        <p class="wx-m-excerpt">${escapeHtml(excerpt || relatedCats.map(c=>c.name).join(' · ') || '照片')}</p>
                        <div class="wx-m-meta">
                          <span>
                            ${imgs.length > 1 ? `共${imgs.length}张` : (rec.mediaType === 'video' ? (rec.duration || '0:12') : '')}
                            ${!selectedCat && isMs ? `<span class="wx-m-ms">${imgs.length > 1 || rec.mediaType === 'video' ? ' · ' : ''}${escapeHtml(cleanMilestoneText(rec.milestone))}</span>` : ''}
                          </span>
                          ${!relatedCats.length && mine(rec) && !isVac && openAct!=='al-batch' ? `<button class="link-mint" data-action="en-link-record" data-v="${rec.id}">${ico('catface',15)}关联猫咪</button><button class="link-mint" data-action="open-mint-from-post" data-record-id="${rec.id}">${ico('card', 15)}${myCats.length ? '生成猫卡' : '生成第一张猫卡'}</button>` : ''}
                          ${isVac && primaryCat
                            ? `<button class="wx-m-pp-btn" data-action="open-lightbox" data-record-id="${rec.id}" type="button">查看记录 ${ico('right',12)}</button>`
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
        `;
    return album.home({cat:selectedCat, entries, memories:memories.map(m=>({...m,badge:cleanMilestoneText(m.badge)})), story, board:forBoard})
      + (forceMemoryOverlay ? renderTimeMachinePlayer(window.CAT_DATA.timeMachineMemories[0],0) : '')
      + (!forBoard ? renderGlobalOverlays() : '');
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

    const deck=CardStore.deck(dataState);
    const ownedCards = deck.filter(c=>c.ownership==='owned');
    const collectedCards = deck.filter(c=>c.ownership!=='owned');
    const filteredCards = deck.filter(c=>c.ownership===ui.cardFilter||CardStore.has(dataState,c.id)?.kind===ui.cardFilter);

    const renderPolaroidCardItem = (cat) => renderCollectibleCatCard(cat, false);

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <div class="top-nav-tabs">
          <button class="top-nav-tab ${ui.dexSubTab === 'cards' ? 'active' : ''}" data-action="set-dex-sub" data-val="cards" type="button">猫卡</button>
          <button class="top-nav-tab ${ui.dexSubTab === 'breeds' ? 'active' : ''}" data-action="set-dex-sub" data-val="breeds" type="button">品种</button>
        </div>
        <div class="top-right-group">
          ${ui.dexSubTab === 'cards' ? `<button class="link-mint" data-action="new-card">${ico('plus',16)}建卡</button>` : ''}
          ${ui.dexSubTab === 'breeds' ? `<button class="dex-test-chip" data-action="open-cat-test" data-mode="breed" type="button">${ACTIVITY_FACE_SVG} 测猫相</button>` : ''}
          <span style="font-size:12px;font-weight:700;color:var(--ink-2);">${litCount} / ${total}</span>
          ${renderCapsule(false)}
        </div>
      </div>

      ${ui.dexSubTab === 'cards' ? `
        <div class="sub-filter-line">
          ${Object.entries({all:'全部',owned:'我的猫',encountered:'偶遇',saved:'收藏',gift:'获赠',exchange:'交换'}).map(([key,name])=>`<button class="${ui.cardFilter===key?'active':''}" data-action="set-card-f" data-val="${key}" type="button">${name}</button>`).join('')}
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
              ${filteredCards.map(renderPolaroidCardItem).join('')||'<div class="v19-empty">暂无猫卡</div>'}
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

  // ===== 猫卡详情页（视角权限严格裁剪：主人看自家猫才显示档案与全量故事线；访客看他人猫一律隐藏档案与私密记录） =====
  function renderCatDetailScreen(catId, forBoard = false, visitorView = false) {
    const cat = visitorView ? CardStore.projected(dataState,CardStore.raw(dataState,catId)) : getCat(catId);
    if (!cat) return '<button class="empty-min" data-action="back">返回</button>';
    const breed = getBreed(cat.breedId);
    const isOwnerView = (cat.ownership === 'owned') && !visitorView;
    const personal = !visitorView && CardStore.owner(dataState,cat);
    const age = personal && cat.birthDate ? calcCatAgeLabel(cat.birthDate) : '';

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
        <span style="font-size:14.5px;font-weight:800;">猫卡</span>
        ${renderCapsule(false)}
      </div>

      <div class="phone-body" data-scroll-key="cat-${catId}">
        <div class="cat-detail-wrap">
          <div class="cd-polaroid" style="--card-coat:${escapeHtml(breed.coatColor || '#8A8A8E')};--card-accent:${escapeHtml(breed.accentColor || '#F6F5F2')};">
            <div class="cd-card-inner">
              <div class="cd-card-head">
                <span class="tc-serial" style="font-size:11px;">NO.${escapeHtml(cat.serialNo.replace('CAT-', ''))}</span>
                <span class="tc-stamp" style="font-size:10px;padding:2px 8px;">${personal ? isOwnerView?'我的':'偶遇' : 'MOWO CARD'}</span>
              </div>
              <img class="cd-card-photo" src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
              <div class="cd-card-body">
                <div class="cd-title">
                  <h2>${escapeHtml(cat.name)}</h2>
                  <button style="font-size:12px;font-weight:700;color:var(--ink-2);" data-action="open-breed" data-breed-id="${breed.id}" type="button" ${breed.id === 'unknown' ? 'disabled' : ''}>${escapeHtml(breed.name.replace('中华田园', ''))}${breed.id === 'unknown' ? '' : ' ›'}</button>
                </div>
                <div class="cd-meta-lines">
                  <div>${escapeHtml(personal ? [age,calcDaysTogether(cat.homeDate)?`相伴 ${calcDaysTogether(cat.homeDate)} 天`:null].filter(Boolean).join(" · ")||cat.firstRecorder : cat.firstRecorder)}${!visitorView && cat.fromFriend ? ` · 来自 ${escapeHtml(cat.fromFriend)}` : ''}${cat.status === 'rainbow' ? ' · 在喵星' : ''}</div>
                </div>

                ${isOwnerView ? `
                  <button class="passport-entry-pill" data-action="open-passport" data-cat-id="${cat.id}" type="button">
                    <strong>查看档案</strong>
                    ${ico('right',16)}
                  </button>
                  <button class="cat-bond-entry" data-action="open-cat-test" data-mode="bond" data-cat-id="${cat.id}" type="button">
                    <strong>人猫匹配度</strong>
                    <span>›</span>
                  </button>
                ` : ''}
              </div>
            </div>
          </div>

          ${isOwnerView ? `<button class="al-card-link" data-action="jump-cat-album" data-cat-id="${cat.id}"><strong>我的故事线</strong>${ico('right',16)}</button>` : ''}
          ${connections.body(cat,personal)}
        </div>
      </div>
      ${connections.actions(cat,personal)}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 品种详情 =====
  function renderBreedDetailScreen(breedId, forBoard = false) {
    const breed = getBreed(breedId);
    const visitor = visiting();
    const catsOf = visitor ? [] : getLitBreedMap()[breed.id] || [];
    const isLit = catsOf.length > 0;
    const cover = visitor ? CardStore.projected(dataState,CardStore.raw(dataState,ui.viewStack.at(-2)?.params?.catId))?.cover : catsOf[0]?.cover;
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
        <button class="icon-btn-min" data-action="back" type="button" aria-label="返回">${ico('back', 20)}</button>
        ${renderCapsule(false)}
      </div>

      <div class="phone-body">
        <div class="cat-detail-wrap">
          <div style="text-align:center;padding:8px 0 18px;">
            <div class="bw-circle ${cover ? '' : 'locked'}" style="width:94px;height:94px;margin:0 auto 12px;">
              ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(breed.name)}" />` : CAT_SILHOUETTE_SVG}
            </div>
            <h2 style="margin:0;font-size:20px;font-weight:800;">${escapeHtml(breed.name)}</h2>
            <p style="margin:4px 0 0;font-size:12px;color:var(--ink-3);">${escapeHtml(breed.en)}${visitor ? '' : isLit ? ` · 已收录 ${catsOf.length} 只` : ' · 待点亮'}</p>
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
            <div class="cd-section-title"><span>已收录的猫卡</span></div>
            <div class="card-gallery" style="padding:0;">
              ${catsOf.map((cat) => renderCollectibleCatCard(cat, false)).join('')}
            </div>
          ` : ''}
        </div>
      </div>

      ${visitor ? '' : `<div class="sticky-actions">
        <button class="btn-black" data-action="shoot-for-breed" data-breed-id="${breed.id}" type="button">${isLit ? '再建一张猫卡' : '拍猫点亮图鉴'}</button>
      </div>`}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  function renderProfileCatCardItem(cat, visitor = false) {
    return renderCollectibleCatCard(cat, visitor);
  }

  // ===== Tab 5：我的（小红书同构极简骨架 · 主人视角） =====
  function renderProfileScreen(forBoard = false) {
    const me = window.CAT_DATA.currentUser;
    const prof = dataState.profile || { nickname: me.nickname, city: me.city, bio: '在日常光影里认真记录小猫的每一年' };
    const ownedCats = dataState.cats.filter((c) => c.ownership === 'owned');
    const myAllRecords = dataState.records.filter(r => mine(r) && (publicRecord(r) || !r.origin || r.title || r.body || r.milestone));
    const myPublicPosts = myAllRecords.filter(publicRecord);
    const collects = dataState.records.filter(r => r.collected && publicRecord(r));
    const likes = myPublicPosts.reduce((s, r) => s + r.likes + r.collects, 0);
    const litCount = Object.keys(getLitBreedMap()).length;
    const totalBreeds = window.CAT_DATA.breeds.length;

    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="open-drawer" type="button" aria-label="更多">${ico('menu',20)}</button>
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
              <div class="ph-stat"><strong>${dataState.followedCatIds.filter(id=>CardStore.visible(getCat(id))&&!CardStore.local(dataState,id)).length}</strong><span>追猫</span></div>
              <div class="ph-stat"><strong>86</strong><span>粉丝</span></div>
              <div class="ph-stat"><strong>${likes}</strong><span>获赞与收藏</span></div>
            </div>
            <div class="ph-actions">
              <button class="ph-btn-ghost" data-action="open-edit-profile" type="button">编辑资料</button>
            </div>
          </div>

          ${connections.profile()}
          <div class="profile-cats-strip">
            <span class="pcs-label">我的猫</span>
            ${ownedCats.map((c) => `
              <div class="pcs-cat-pill">
                <button class="pcs-cat-main" data-action="open-cat" data-cat-id="${c.id}" type="button">
                  <img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" />
                  <strong>${escapeHtml(c.name)}</strong>
                </button>
                <button class="pcs-pp-link" data-action="open-passport" data-cat-id="${c.id}" type="button">档案 ${ico('right',12)}</button>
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
                      <img src="${escapeHtml(rec.image || healthArtwork)}" alt="猫记" />
                      ${isPriv ? `<span class="xhs-lock-badge" title="仅自己可见">${LOCK_SVG}</span>` : ''}
                    </div>
                    <div class="xhs-title">${escapeHtml(CatArchive.weightText(rec) || rec.title || rec.body || rec.healthType)}</div>
                    <div class="xhs-meta"><span>${escapeHtml(rec.date)}</span><span>${isPriv ? '私密' : `${ico('heart', 13)} ${rec.likes}`}</span></div>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        ` : ui.profileSubTab === 'cards' ? `
          <div class="card-gallery">
            ${CardStore.deck(dataState).map((cat) => renderProfileCatCardItem(cat, false)).join('')}
          </div>
        ` : `
          <div class="xhs-grid">
            ${collects.length === 0 ? '<div class="empty-min" style="grid-column:1/-1;">暂无收藏</div>' : collects.map((rec) => `
              <article class="xhs-card" data-action="open-post" data-record-id="${rec.id}">
                <div class="xhs-img-box sq"><img src="${escapeHtml(rec.image)}" alt="收藏" /></div>
                <div class="xhs-title">${escapeHtml(rec.title || rec.body)}</div>
                <div class="xhs-meta"><span>${escapeHtml(rec.authorName)}</span><span>${ico('bookmark',13)} ${rec.collects}</span></div>
              </article>
            `).join('')}
          </div>
        `}
      </div>
      ${renderMinTabbar('profile', false)}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 他人主页（同构小红书极简骨架 · 外部访客权限严格裁剪：无私密记录、无档案、无收藏夹） =====
  function visibleProfileCards(id) {
    const account=id===dataState.active?dataState:dataState.accounts[id];
    if(account?.privacy?.publicCards===false)return [];
    return [...dataState.community,...dataState.cats].filter(c=>c.creatorId===id)
      .map(c=>CardStore.projected(dataState,c)).filter(Boolean);
  }
  function renderAuthorProfileScreen(authorId, forBoard = false) {
    if (authorId === window.CAT_DATA.currentUser.id&&!visiting()) return renderProfileScreen(forBoard);
    const author = AUTHOR_PROFILES[authorId] || {
      id: authorId, mowoId: 'CAT-20418', nickname: '猫友', avatarText: '猫', color: '#111', city: '杭州', bio: '热爱记录猫咪日常。', followingPeople: 16, followingCats: 9, fans: 32, catIds: [], cardIds: []
    };
    const authorCards = visibleProfileCards(authorId);
    const authorCats = authorCards.filter(c=>CardStore.raw(dataState,c.id).ownership==='owned');
    const authorBreedSet = new Set(authorCards.map((c) => c.breedId));
    const totalBreeds = window.CAT_DATA.breeds.length;
    const authorPosts = dataState.records.filter((r) => r.authorId === authorId && publicRecord(r));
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
                  <div class="xhs-meta"><span>${escapeHtml(rec.date)}</span><span>${ico('heart', 13)} ${rec.likes}</span></div>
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
      const mem = getDynamicMemories(getCat(ui.albumCatId)).find((m) => m.id === ui.activeMemoryId);
      if (mem) html += renderTimeMachinePlayer(mem, ui.activeMemorySlide);
    }

    if (ui.modal?.type?.startsWith('cap-')) return capture.sheet();
    if(ui.modal?.type==='v19')return connections.sheet(ui.modal.payload);
    if (ui.modal?.type==='encounter') return encounter.sheet(ui.modal.payload);
    if (ui.mintContext) return renderMintOverlay(ui.mintContext);

    if (ui.modal) {
      const { type, payload } = ui.modal;

      if (type === 'library') html += album.sheet(payload);
      if (type === 'cat-picker') html += renderCatPicker(payload);

      if (type === 'view-photo') {
        html += `<div class="overlay-mask lightbox full-photo" data-action="close-modal">
          <button aria-label="关闭大图" data-action="close-modal-btn">${ico('close',24)}</button>
          <img src="${escapeHtml(ui.compose.images[ui.compose.index])}" alt="查看大图" />
        </div>`;
      }

      if (type === 'lightbox') {
        const rec = getRecord(payload.recordId);
        if (medical(rec)) return archive.detail(rec);
        if (rec && isMyOrFamilyRecord(rec)) {
          const names = rec.catIds.map(id => getCat(id)?.name).filter(Boolean).join(' · ');
          const priv = !publicRecord(rec);
          html += `<div class="overlay-mask lightbox record-view" data-action="close-modal">
            <div class="light-top" data-stop="1">
              <button data-action="close-modal-btn" aria-label="关闭">${ico('close', 23)}</button>
              <strong>${escapeHtml(names)}</strong>
              <span>${priv ? LOCK_SVG : ''} ${escapeHtml(rec.date)}</span>
            </div>
            ${rec.images.length ? `<div class="photo-track" data-stop="1">${rec.images.map(src => `<img src="${escapeHtml(src)}" alt="照片"/>`).join('')}</div>` : ''}
            ${rec.images.length > 1 ? `<div class="light-count">1 / ${rec.images.length}</div>` : ''}
            <div class="light-copy"  data-stop="1">
              ${rec.milestone ? `<span>${escapeHtml(rec.healthType || cleanMilestoneText(rec.milestone))}</span>` : ''}
              ${rec.title ? `<h3>${escapeHtml(rec.title)}</h3>` : ''}
              ${rec.body ? `<p>${escapeHtml(rec.body)}</p>` : ''}
            </div>
            ${mine(rec) ? `<div class="light-actions" data-stop="1">
              <button data-action="open-edit-story" data-record-id="${rec.id}">${ico('pen')}编辑记录</button>
              ${!medical(rec) ? `<button data-action="open-mint-from-post" data-record-id="${rec.id}">${ico('card')}生成猫卡</button>
                ${rec.catIds.length === 1 && CatAlbum.canName(getCat(rec.catIds[0])) && (!CatEncounter.shared(getCat(rec.catIds[0])) || publicRecord(rec)) ? `<button data-action="set-cover" data-record-id="${rec.id}">${ico('album')}设封面</button>` : ''}
                <button data-action="${priv ? 'publish-story' : 'toggle-record-vis'}" data-record-id="${rec.id}">${priv ? SHARE_SVG : LOCK_SVG}${priv ? '发猫记' : '转为私密'}</button>` : ''}
              <button data-action="confirm-del-record" data-record-id="${rec.id}">${ico('bin')}删除</button>
            </div>` : ''}
          </div>`;
        }
      }

      if (type === 'delete-record' || type === 'delete-draft') {
        const draft = type === 'delete-draft';
        html += `<div class="overlay-mask" data-action="close-modal"><div class="sheet-white" data-stop="1">
          <button class="drawer-row" data-action="${draft ? 'discard-draft' : 'del-record'}" data-draft-id="${payload.id}" data-record-id="${payload.id}">${draft ? '放弃草稿' : '删除记录'}</button>
          <button class="btn-soft" data-action="${draft ? 'open-drafts' : 'close-modal-btn'}">取消</button>
        </div></div>`;
      }

      if (type === 'minted') {
        const { cat, firstBreed } = payload;
        const breed = getBreed(cat.breedId);
        html += `<div class="mint-overlay issued" data-action="close-modal">
          <div class="mint-wrap" data-stop="1">
            <div class="issue-status" role="status">
              ${firstBreed ? `<button data-action="new-breed" data-breed-id="${breed.id}">${ico('shine',19)}已点亮 · ${escapeHtml(breed.name.replace('中华田园', ''))} ${ico('right',14)}</button>`
                : `${ico('check', 18)} 已加入「${cat.ownership === 'owned' ? '我的猫咪' : '收集的猫卡'}」`}
            </div>
            ${renderCollectibleCatCard(cat)}
            <div class="mint-actions">
              <button data-action="v19-archive" data-v="${cat.id}">完善档案</button>
              <button class="confirm-card" data-action="close-modal-btn">完成</button>
            </div>
          </div>
        </div>`;
      }

      if (type === 'card-source') {
        const choices = dataState.records.filter(r => mine(r) && r.image && !medical(r));
        html += `<div class="overlay-mask" data-action="close-modal"><div class="sheet-white" data-stop="1">
          <div class="sheet-bar"></div>
          ${payload.list ? `<div class="ios-grid-3">${choices.map(r => `<button class="ios-cell" data-action="open-mint-from-post" data-record-id="${r.id}"><img src="${escapeHtml(r.image)}" alt="${escapeHtml(r.date)}" /></button>`).join('')}</div>` : `
            <button class="drawer-row" data-action="card-source-camera">拍猫</button>
            <button class="drawer-row" data-action="card-source-photo">从手机相册选择</button>
            ${choices.length ? '<button class="drawer-row" data-action="card-source-record">从已有记录选择</button>' : ''}`}
          <button class="btn-soft" data-action="close-modal-btn">取消</button>
        </div></div>`;
      }


      if (type === 'memory-poster') {
        const mem = getDynamicMemories(getCat(ui.albumCatId)).find((m) => m.id === payload.memId) || window.CAT_DATA.timeMachineMemories[0];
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

      if (type === 'incoming-gift') {
        const g = window.CAT_DATA.incomingFriendGift;
        const exists = CardStore.has(dataState,g.id);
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
        const myOwned = visibleProfileCards(dataState.active).slice(0, 3);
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

        const drafts = dataState.drafts || [];
        html += `
          <div class="overlay-mask" data-action="close-modal">
            <div class="sheet-white" data-stop="1">
              <div class="sheet-bar"></div>
              <strong style="font-size:15px;display:block;margin-bottom:8px;">更多</strong>
              <button class="drawer-row" data-action="open-drafts" type="button"><span>草稿箱</span><small>${drafts.length} ›</small></button>
              <button class="drawer-row" data-action="al-cloud"><span>云存档</span><small>仅本机 ›</small></button>
              <button class="drawer-row" data-action="open-family" type="button"><span>家庭共享</span><small>${dataState.familyMembers.length} 人 ›</small></button>
              <button class="drawer-row" data-action="open-exchange-logs" type="button"><span>换卡记录</span><small>${dataState.exchangeLogs.length} 条 ›</small></button>
              <button class="drawer-row" data-action="export-all" type="button"><span>导出我的相册</span><small>›</small></button>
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
                <div class="draft-row"><button class="drawer-row" data-action="resume-draft" data-draft-id="${escapeHtml(d.id)}" type="button">
                  <span>${escapeHtml(d.title || d.body || '未命名草稿')}</span>
                  <small>${escapeHtml(d.date)} ›</small>
                </button><button aria-label="放弃草稿" data-action="confirm-discard" data-draft-id="${escapeHtml(d.id)}">${ico('bin', 16)}</button></div>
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
                <span>收藏与档案仅自己可见</span>
                <small>已开启</small>
              </div>
              <button class="btn-soft" data-action="close-modal-btn" type="button" style="width:100%;margin-top:12px;">完成</button>
            </div>
          </div>
        `;
      }

      if (type === 'edit-profile') {
        const me = window.CAT_DATA.currentUser;
        const prof = dataState.profile || { nickname: me.nickname, city: me.city, bio: '在日常光影里认真记录小猫的每一年' };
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
          ? (dataState.profile || { nickname: me.nickname, city: me.city, bio: '在日常光影里认真记录小猫的每一年' })
          : (AUTHOR_PROFILES[payload.targetId] || { nickname: '猫友', city: '杭州', bio: '热爱记录猫咪日常。' });
        const cats = visibleProfileCards(payload.targetId).filter(c=>CardStore.raw(dataState,c.id).ownership==='owned');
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
              <img src="${escapeHtml(payload.dataUrl)}" alt="${payload.card ? '猫卡海报' : '测评海报'}" style="width:100%;border-radius:14px;border:1px solid rgba(0,0,0,0.08);margin-bottom:12px;" />
              <div style="display:flex;gap:8px;">
                <button class="btn-soft" data-action="close-modal-btn" type="button">关闭</button>
                <a class="btn-black" href="${escapeHtml(payload.dataUrl)}" download="${payload.card ? 'mowo-card' : 'mowo-cat-test'}.png" style="text-decoration:none;">下载海报</a>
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
                ${CardStore.deck(dataState).filter(c=>c.cover!==CardStore.blank).map((cat) => `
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

    // 单镜头顺序拍摄，两张都就绪后才并排确认。
    if (t.step === 'capture' && t.mode === 'bond') {
      const ready=Boolean(t.humanPhoto && t.catPhoto);
      const human=t.bondActiveSide==='human';
      const stage=ready?'确认照片':human?'再拍自己':'先拍猫咪';
      const preview=(side,img,label)=>`<div class="ct-cam-slot">
        <img src="${escapeHtml(img)}" alt="${escapeHtml(label)}"/>
        <div class="ct-slot-top"><span class="ct-slot-badge">${escapeHtml(label)}</span>
        <button class="ct-slot-retake" data-action="ct-retake-side" data-side="${side}" aria-label="重拍${side==='cat'?'猫咪':'自己'}">重拍</button></div></div>`;
      return `<div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
        <div class="wx-top-row al-top">
          <button class="icon-btn-min" data-action="ct-back-landing" aria-label="返回">${ico('back',22)}</button>
          <strong>${stage}</strong>${renderCapsule(false)}
        </div>
        <div class="phone-body ct-bond-stage v19-bond ${ready?'paired':''}">
          ${ready?`<div class="ct-dual-cam-grid">
            ${preview('human',t.humanPhoto,'我')}${preview('cat',t.catPhoto,getCat(t.catId)?.name||'猫咪')}
          </div><button class="btn-black" data-action="ct-start-eval">开始评估</button>`:`
          <div class="ct-cam-slot v19-camera">
            ${ico(human?'profile':'catface',54)}
            <video id="ctLiveVideo" class="ct-live-video ${t.facing==='user'?'mirror':''}" autoplay playsinline muted></video>
            <div class="ct-slot-top"><span class="ct-slot-badge">${human?'2 / 2':'1 / 2'}</span>
              ${human?`<button class="ct-slot-retake" data-action="ct-retake-side" data-side="cat">重拍猫咪</button>`:''}
            </div>
          </div>
          <div class="ct-bond-tools">
            <button class="ct-tool-pill" data-action="${human?'pick-selfie':'pick-bond-cat-file'}">${ico('album',16)}相册</button>
            ${human?'':`<button class="ct-tool-pill" data-action="open-pick-cat-card">${ico('card',16)}选猫卡</button>
            <button class="ct-tool-pill" data-action="play-cat-call">${ico('call',16)}呼猫声</button>`}
            <button class="ct-tool-pill" data-action="ct-flip-facing">${ico('flip',16)}翻转</button>
          </div>
          <div class="ct-bond-shutter-bar"><button class="ct-shutter-dark" data-action="ct-snap-bond" aria-label="${human?'拍自己':'拍猫咪'}"><span></span></button></div>`}
        </div>${!forBoard?renderGlobalOverlays():''}`;
    }

    // 3. 承接页 / 历史记录 / 结果页（纯白极简外壳）
    return `
      <div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="${t.step === 'history' ? 'ct-back-landing' : 'back'}" type="button" style="font-size:20px;">‹</button>
        <span style="font-size:14.5px;font-weight:800;">${t.step === 'history' ? '测试记录' : titleLabel}</span>
        <div class="top-right-group">
          ${t.step !== 'history' && histAll.length > 0 ? `<button style="font-size:12px;font-weight:700;color:var(--ink-2);" data-action="ct-open-history" type="button">记录 · ${histAll.length}</button>` : ''}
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
                : [['1', t.catId?'已选猫咪':'先拍猫咪'], ['2', '再拍自己'], ['3', '匹配评估']]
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
    if (topView() === 'extra-camera') return renderCameraFullScreen();
    if (ui.viewStack.length > 0) {
      const top = ui.viewStack[ui.viewStack.length - 1];
      if (['capture','shortlist'].includes(top.name)) return capture.screen() + renderGlobalOverlays();
      if(top.name==='v19')return connections.screen(top.params)+renderGlobalOverlays();
      if (top.name === 'library') return album.screen(top.params) + renderGlobalOverlays();
      if (top.name === 'compose') return renderComposeScreen();
      if (top.name === 'post-detail') return renderPostDetailScreen(top.params.recordId);
      if (top.name === 'author-profile') return renderAuthorProfileScreen(top.params.authorId);
      if (top.name === 'cat-detail') return renderCatDetailScreen(top.params.catId, false, visiting());
      if (archive.isPage(top.name)) return archive.renderPage(top) + renderGlobalOverlays();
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
    const snap = { cardFilter: ui.cardFilter, feedChannel: ui.feedChannel, albumCatId: ui.albumCatId, albumView: ui.albumView, dexSubTab: ui.dexSubTab, searchOpen: ui.searchOpen };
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
      { label: '1. 记录 · 取景', html: renderCameraFullScreen(true) },
      { label: '2. 记录 · 编辑', html: renderComposeScreen({ forBoard: true, mockCompose }) },
      { label: '3. 猫记', html: renderFeedScreen(true) },
      { label: '4. 相册', html: (() => { ui.albumCatId = 'all'; ui.albumView = 'photos'; return renderAlbumScreen(true, false); })() },
      { label: '5. 图鉴 · 猫卡', html: (() => { ui.dexSubTab = 'cards'; ui.cardFilter = 'all'; return renderDexScreen(true); })() },
      { label: '6. 猫咪档案', html: archive.renderPage({ name: 'cat-passport', params: { catId: firstOwnedId() } }, true) },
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
      saveDraft();
      stopLiveCamera();
      iStage.style.display = 'none';
      bStage.style.display = 'block';
      btnI.classList.remove('active');
      btnB.classList.add('active');
      bStage.innerHTML = renderBoardView();
      return;
    }

    iStage.style.display = 'flex';
    bStage.style.display = 'none';
    bStage.replaceChildren();
    btnI.classList.add('active');
    btnB.classList.remove('active');

    const root = document.getElementById('appRoot');
    const scrollY = root.querySelector('.compose-body')?.scrollTop || 0;
    // 同一条猫记或同一个相册筛选在建卡浮层开关时保留阅读位置。
    const previous = root.querySelector('[data-scroll-key]');
    const pageY = previous?.scrollTop;
    root.innerHTML = renderActivePhone();
    capture.bind(root);
    album.bind(root);
    encounter.bind(root);
    connections.bind(root);
    if (archive.isPage(topView())) archive.bind(root, ui.viewStack.at(-1));
    const current = root.querySelector('[data-scroll-key]');
    if (previous && current?.dataset.scrollKey === previous.dataset.scrollKey) current.scrollTop = pageY;
    const body = root.querySelector('.compose-body');
    if (body) {
      body.scrollTop = scrollY;
      const track = body.querySelector('.photo-track');
      if (track) {
        track.scrollLeft = ui.compose.index * track.clientWidth;
        track.addEventListener('scroll', () => {
          if (!track.isConnected || !track.clientWidth) return;
          const i = Math.round(track.scrollLeft / track.clientWidth);
          if (!track.children[i]) return;
          if (ui.compose.index !== i) {
            ui.compose.index = i;
            body.querySelector('#en-suggest').innerHTML=encounter.suggest(ui.compose);
          }
          const count = body.querySelector('.photo-count');
          if (count) count.textContent = `${i+1} / ${track.children.length}`;
          body.querySelectorAll('.photo-thumb').forEach((el, k) => el.classList.toggle('selected', k === i));
          const move = body.querySelector('.move-photo');
          if (move) move.hidden = !i;
        }, { passive: true });
      }
    }
    if (ui.focusRecord && ui.activeTab === 'album' && !topView()) {
      const card = [...root.querySelectorAll('.wx-m-card')].find(el => el.dataset.recordId === ui.focusRecord);
      card?.scrollIntoView({ block: 'center' });
      card?.classList.add('just-saved');
      ui.focusRecord = null;
    }
    root.querySelector('.cat-av-btn.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    const gallery = root.querySelector('.record-view .photo-track');
    const count = root.querySelector('.light-count');
    if (gallery && count) gallery.addEventListener('scroll', () => {
      count.textContent = `${1 + Math.round(gallery.scrollLeft / gallery.clientWidth)} / ${gallery.children.length}`;
    }, { passive: true });

    root.querySelector('.cat-picker input')?.addEventListener('input', e => {
      const { payload } = ui.modal;
      payload.query = e.target.value;
      const list = root.querySelector('.pick-list');
      list.innerHTML = pickerRows(payload);
      list.scrollTop = 0;
    });

    // 绑定编辑页实时输入
    const titleIn = document.getElementById('composeTitleInput');
    if (titleIn) titleIn.addEventListener('input', (e) => { ui.compose.title = e.target.value; changed(false); });

    const bodyIn = document.getElementById('composeBodyInput');
    if (bodyIn) bodyIn.addEventListener('input', (e) => { ui.compose.body = e.target.value; changed(false); });

    root.querySelector('#weightKg')?.addEventListener('input', e => {
      ui.compose.weightKg = e.target.value;
      changed(false);
    });

    const dateIn = document.getElementById('composeDateInput');
    if (dateIn) {
      dateIn.addEventListener('change', (e) => {
        ui.compose.date = e.target.value || formatToday();
        ui.compose.zone = '';
        changed();
      });
    }

    document.getElementById('composeType')?.addEventListener('change', e => {
      const c = ui.compose;
      if (c.locked) return;
      c.milestone = e.target.value;
      if (medical(c)) {
        c.publish = false;
        c.catIds = c.catIds.length === 1 && getCat(c.catIds[0])?.ownership === 'owned' ? c.catIds : [];
      }
      changed();
    });

    const mintNameIn = document.getElementById('mintInlineName');
    if (mintNameIn) mintNameIn.addEventListener('input', e => {
      const ctx = ui.mintContext;
      ctx.name = e.target.value;
      root.querySelector('.reuse-cards').innerHTML = reuseCards(ctx);
    });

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
    const dailyVideo = document.getElementById('dailyVideo');
    if (dailyVideo && ui.live) {
      startLiveCamera(dailyVideo, ui.facing);
    } else if (liveVideo && topView() === 'cat-test' && ui.catTest.step === 'capture') {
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

    if (capture.busy() && !['shutter-snap','play-cat-call'].includes(target.dataset.action)) {
      return showToast('照片处理中');
    }
    if (target.dataset.jump) {
      const j = target.dataset.jump;
      saveDraft();
      ui.mode = 'interactive';
      if (j === 'dex-cards') { ui.dexSubTab = 'cards'; switchTab('dex'); return; }
      if (j === 'dex-breeds') { ui.dexSubTab = 'breeds'; switchTab('dex'); return; }
      if (j === 'passport') {
        ui.activeTab = 'dex';
        ui.viewStack = firstOwnedId() ? [{ name: 'cat-passport', params: { catId: firstOwnedId() } }] : [];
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
      if (target.dataset.tab === 'camera' && ui.activeTab === 'camera' && !topView()) return capture.action('menu');
      const cat = ui.activeTab === 'album' && target.dataset.tab === 'camera' && getCat(ui.albumCatId);
      if (target.dataset.tab === 'album') ui.albumView='photos';
      switchTab(target.dataset.tab);
      if (cat) { ui.shootCat = cat.id; render(); }
      return;
    }

    const action = target.dataset.action;
    if (action?.startsWith('cap-')) return capture.action(action.slice(4),target,e);
    if(action?.startsWith('v19-'))return connections.action(action.slice(4),target.dataset.v);
    if (action?.startsWith('en-')) return encounter.action(action.slice(3), target.dataset.v);
    if (action?.startsWith('al-')) {
      album.action(action.slice(3),target.dataset.v).catch(err => {
        console.error(err);
        showToast('操作未完成，请重试');
      });
      return;
    }
    if (ui.mintContext) {
      const name = document.getElementById('mintInlineName');
      if (name) ui.mintContext.name = name.value;
    }

    switch (action) {
      case 'back-interactive':
        ui.mode = 'interactive';
        render();
        break;
      case 'back':
        if (topView() === 'compose') {
          const c = ui.compose;
          if (ui.importing) break;
          if (c.publish && !c.recordId && !c.frames) {
            c.publish = false;
            changed();
            break;
          }
          if (!saveDraft()) break;
          const saved = dataState.drafts?.some(d => d.id === c.id);
          ui.compose = null;
          if (ui.capturedNow && ui.activeTab === 'camera') ui.live = ui.continueLive;
          popView();
          if (saved) showToast('已存草稿');
        } else popView();
        break;
      case 'close-modal':
      case 'close-modal-btn':
        ui.modal = null;
        render();
        break;
      case 'cycle-preset':
        ui.meet=null;
        ui.live = false;
        ui.presetIdx = (ui.presetIdx + 1) % window.CAT_DATA.cameraPresets.length;
        ui.shootCat = null;
        render();
        break;
      case 'extra-photo':
        if (ui.importing) break;
        saveDraft();
        ui.presetIdx = (ui.presetIdx + 1) % window.CAT_DATA.cameraPresets.length;
        ui.live = ui.continueLive;
        pushView('extra-camera');
        break;
      case 'leave-camera':
        ui.live = false;
        if (topView() === 'extra-camera') popView();
        else if (ui.directCard) switchTab('dex');
        else switchTab('camera');
        break;
      case 'pick-local-photo':
        if (!ui.importing) document.getElementById('realFileInput').click();
        break;
      case 'open-real-camera':
        ui.live = !ui.live;
        ui.facing = 'environment';
        render();
        break;
      case 'flip-camera':
        ui.facing = ui.facing === 'user' ? 'environment' : 'user';
        ui.live = true;
        render();
        break;
      case 'shutter-snap': {
        if (ui.importing) break;
        const video = document.getElementById('dailyVideo');
        if (ui.live && !video?.videoWidth) return showToast('镜头开启中');
        const sample = document.querySelector('#appRoot .cam-bg-img.sample')?.getAttribute('src');
        if (!ui.directCard && topView() !== 'extra-camera') {
          capture.snap(sample, ui.live ? video : null);
        } else {
          pickedPhotos([ui.live ? photoData(video, video.videoWidth, video.videoHeight, ui.facing === 'user') : sample]);
        }
        break;
      }
      case 'view-photo':
        ui.modal = { type: 'view-photo', payload: {} };
        render();
        break;
      case 'select-photo':
        ui.compose.index = Number(target.dataset.idx);
        render();
        break;
      case 'compose-del-img': {
        const c = ui.compose;
        c.images.splice(c.index, 1);
        const removed = c.frames?.splice(c.index, 1)[0];
        if (removed?.cat && !c.frames.some(f => f?.cat === removed.cat)) {
          c.catIds = c.catIds.filter(id => id !== removed.cat);
        }
        c.index = Math.max(0, Math.min(c.index, c.images.length - 1));
        changed();
        break;
      }
      case 'move-photo': {
        const c = ui.compose;
        c.images.unshift(...c.images.splice(c.index, 1));
        if (c.frames) c.frames.unshift(...c.frames.splice(c.index, 1));
        c.index = 0;
        changed();
        break;
      }
      case 'compose-toggle-topic':
      case 'compose-toggle-cat': {
        const value = target.dataset.catId || target.dataset.val;
        const c = ui.compose;
        const list = target.dataset.catId ? c.catIds : c.tags;
        const i = list.indexOf(value);
        if (i >= 0) list.splice(i, 1);
        else if (medical(c)) c.catIds = [value];
        else list.push(value);
        changed();
        break;
      }
      case 'recent-group': {
        const c = ui.compose;
        if (!medical(c)) {
          c.catIds = [...new Set([...c.catIds, ...catChoices(c).group])];
          changed();
        }
        break;
      }
      case 'choose-cats': {
        const c = ui.compose;
        ui.modal = { type: 'cat-picker', payload: {
          cats: catChoices(c).cats, selected: [...c.catIds], single: medical(c), query: ''
        }};
        render();
        break;
      }
      case 'clear-cats':
      case 'pick-cat': {
        const picker = ui.modal.payload;
        const id = target.dataset.catId;
        if (action === 'clear-cats') picker.selected = [];
        else if (picker.selected.includes(id)) picker.selected = picker.selected.filter(v => v !== id);
        else picker.selected = picker.single ? [id] : [...picker.selected, id];
        const sheet = target.closest('.cat-picker');
        sheet.querySelectorAll('.pick-row').forEach(row => {
          row.setAttribute('aria-pressed', String(picker.selected.includes(row.dataset.catId)));
        });
        sheet.querySelector('.pick-done').textContent = picker.selected.length ? `完成 · ${picker.selected.length}` : '完成';
        break;
      }
      case 'apply-cats':
        ui.compose.catIds = ui.modal.payload.selected;
        ui.modal = null;
        changed();
        document.querySelector('#appRoot .compose-cat-list')?.scrollIntoView({ block: 'nearest' });
        break;
      case 'health-type':
        ui.compose.healthType = target.dataset.val;
        changed();
        break;
      case 'begin-publish':
        if (!medical(ui.compose)) {
          ui.compose.publish = true;
          changed();
        }
        break;
      case 'save-private':
      case 'submit-record':
        submitRecord(action === 'submit-record');
        break;
      case 'open-mint-from-post': {
        const rec = getRecord(target.dataset.recordId);
        if (mine(rec) && !medical(rec)) {
          const i=topView()==='post-detail'?ui.postSlideIdx||0:0;
          const images=[...rec.images];
          if(i>0&&i<images.length)images.unshift(...images.splice(i,1));
          openMint(images,rec.id);
        }
        break;
      }
      case 'reuse-card':
        reuseCard(target.dataset.catId);
        break;
      case 'mint-link':{
        const ctx=ui.mintContext, i=+target.dataset.idx;
        if((ctx.coverIndex||0)===i)return showToast('已选为封面');
        ctx.manualLinks=true;
        ctx.indices=ctx.indices.includes(i)?ctx.indices.filter(x=>x!==i):[...ctx.indices,i];
        render();break;
      }
      case 'mint-photo':
        if(!ui.mintContext.manualLinks)ui.mintContext.indices=[];
        ui.mintContext.coverIndex=+target.dataset.idx;
        ui.mintContext.indices=[...new Set([...ui.mintContext.indices,+target.dataset.idx])];
        ui.mintContext.image = ui.mintContext.images[Number(target.dataset.idx)];
        ui.mintContext.breedId = window.CAT_DATA.cameraPresets.find(p => p.image === ui.mintContext.image)?.aiHintBreedId || (ui.mintContext.image.startsWith('./assets/encounter-') ? 'calico' : 'unknown');
        render();
        break;
      case 'close-mint':
      case 'close-mint-btn':
        ui.mintContext = null;
        render();
        break;
      case 'set-mint-own':
        ui.mintContext.ownership = target.dataset.val;
        render();
        break;
      case 'confirm-mint-card':
        confirmMint();
        break;
      case 'add-owned-cat':
        openMint([CardStore.blank],null,'unknown',{type:'owned'});
        break;
      case 'post-single': {
        const item=ui.viewStack.at(-1)?.params;
        if(item?.screen!=='viewer'||item.shared)break;
        const current=item.list[item.index];
        const rec=getRecord(current?.r.id);
        if(!mine(rec)||medical(rec)||!rec.images.includes(current.src))break;
        editRecord({images:[current.src],cats:current.cats.filter(id=>CardStore.local(dataState,id)),publish:true});
        if(rec.date)ui.compose.date=rec.date;
        render();
        break;
      }
      case 'new-card':
        ui.modal = { type: 'card-source', payload: {} };
        render();
        break;
      case 'card-source-camera':
        switchTab('camera');
        ui.directCard = {};
        render();
        break;
      case 'card-source-photo':
        document.getElementById('mintFileInput').click();
        break;
      case 'card-source-record':
        ui.modal = { type: 'card-source', payload: { list: true } };
        render();
        break;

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
        if (!publicRecord(getRecord(target.dataset.recordId))) break;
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
        if (aid === window.CAT_DATA.currentUser.id && !visiting()) {
          switchTab('profile');
        } else {
          ui.authorSubTab = 'posts';
          pushView('author-profile', { authorId: aid });
        }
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
        const mem = getDynamicMemories(getCat(ui.albumCatId)).find((m) => m.id === ui.activeMemoryId);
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
        {
          const cat = getCat(ui.albumCatId);
          switchTab('camera');
          if (cat) { ui.shootCat = cat.id; render(); }
        }
        break;
      case 'open-lightbox':
        ui.modal = { type: 'lightbox', payload: { recordId: target.dataset.recordId } };
        render();
        break;
      case 'open-edit-story':
      case 'publish-story': {
        const record = getRecord(target.dataset.recordId);
        const publish = action === 'publish-story';
        if (!mine(record) || (publish && medical(record))) break;
        const draft = dataState.drafts?.find(d => d.recordId === record.id);
        editRecord({ record, draft, publish });
        break;
      }
      case 'toggle-record-vis': {
        const rec = getRecord(target.dataset.recordId);
        if (!mine(rec) || !publicRecord(rec)) break;
        rec.visibility = 'private';
        if (!saveState()) {
          rec.visibility = 'public';
          return showToast('更改失败，请检查本地空间');
        }
        showSaved(rec);
        break;
      }
      case 'set-cover': {
        const rec = getRecord(target.dataset.recordId);
        const cat = rec && rec.catIds[0] ? getCat(rec.catIds[0]) : null;
        if (cat && CatAlbum.canName(cat) && mine(rec) && !medical(rec) && (!CatEncounter.shared(cat) || publicRecord(rec))) {
          cat.cover = rec.image;
          cat.seedCover=false;
          saveState();
          ui.modal = null;
          render();
          showToast(`已设为「${cat.name}」的猫卡封面`);
        }
        break;
      }
      case 'confirm-del-record':
      case 'confirm-discard':
        ui.modal = { type: action === 'confirm-discard' ? 'delete-draft' : 'delete-record', payload: { id: target.dataset.draftId || target.dataset.recordId } };
        render();
        break;
      case 'del-record': {
        const { drafts, records } = dataState;
        const deleting=getRecord(target.dataset.recordId);
        if (!mine(deleting)) break;
        if(!medical(deleting) && deleting.images?.length) {
          if(album.removeItems(album.photos([deleting]))) {
            ui.modal=null;render();showToast('已移至最近删除');
          }
          break;
        }
        dataState.drafts = dataState.drafts?.filter(d => d.recordId !== target.dataset.recordId) || [];
        dataState.records = dataState.records.filter((r) => r.id !== target.dataset.recordId);
        if (!saveState()) {
          Object.assign(dataState, { drafts, records });
          return showToast('删除失败，请重试');
        }
        ui.modal = null;
        render();
        showToast('记录已删除');
        break;
      }

      // 图鉴与档案
      case 'set-dex-sub':
        ui.dexSubTab = target.dataset.val;
        render();
        break;
      case 'set-card-f':
        ui.cardFilter = target.dataset.val;
        render();
        break;
      case 'open-cat':
        ui.modal = null;
        pushView('cat-detail', { catId: target.dataset.catId, visitorView: target.dataset.visitor === '1' });
        break;
      case 'open-passport':
        e.stopPropagation();
        if (!visiting() && getCat(target.dataset.catId)?.ownership === 'owned') pushView('cat-passport', { catId: target.dataset.catId });
        break;
      case 'edit-identity':
      case 'daily-care':
      case 'edit-care':
      case 'make-care-card':
      case 'health-history':
      case 'add-health':
      case 'growth-album': {
        const {catId, kind} = ui.viewStack.at(-1)?.params || {};
        const cat = archive.owned(catId);
        if (!cat) break;
        if (action === 'growth-album') {
          ui.albumCatId = catId;
          ui.albumView = 'story';
          switchTab('album');
        } else if (action === 'health-history') {
          pushView(action, { catId, kind: target.dataset.val });
        } else if (action === 'add-health') {
          editRecord({ cats: [catId], health: true, kind });
        } else if (action === 'make-care-card') {
          if (!archive.hasCare(cat)) {
            pushView('edit-care', { catId });
            showToast('请先填写照护信息');
          } else pushView('care-card', { catId });
        } else pushView(action, { catId });
        break;
      }
      case 'new-breed':
        ui.modal = null;
        pushView('breed-detail', { breedId: target.dataset.breedId });
        break;
      case 'open-breed':
        if (target.dataset.breedId === 'unknown') break;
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
        switchTab('camera');
        ui.shootCat = target.dataset.catId;
        render();
        break;
      case 'shoot-for-breed': {
        const breedId = target.dataset.breedId;
        const preset = window.CAT_DATA.cameraPresets.findIndex(p => p.aiHintBreedId === breedId);
        if (preset >= 0) ui.presetIdx = preset;
        switchTab('camera');
        ui.directCard = { breedId };
        render();
        break;
      }
      case 'send-wx-share':
        ui.modal = null;
        render();
        showToast('微信分享预览已关闭');
        break;
      case 'accept-gift': {
        const g = deepClone(window.CAT_DATA.incomingFriendGift);
        if (!CardStore.has(dataState,g.id)) {
          const litBefore = !!getLitBreedMap()[g.breedId];
          if(!CardStore.raw(dataState,g.id)) dataState.community.push({...g,ownership:'owned',publicEncounter:true,publicCover:g.cover,seedCover:true});
          dataState.collection.unshift({id:g.id,kind:'gift',date:formatToday()});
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
        showToast(`已回赠「${cname}」给 ${friend}`);
        break;
      }

      // 裂变彩蛋：测猫相 / 人猫匹配度（承接页 -> 拍摄 -> 扫描 -> 结果 -> 历史记录）
      case 'open-cat-test': {
        stopLiveCamera();
        const mode = target.dataset.mode || 'breed';
        ui.catTest.mode = mode;
        ui.catTest.step = 'landing';
        ui.catTest.result = null;
        const card=getCat(target.dataset.catId);
        ui.catTest.catId=card&&card.cover!==CardStore.blank?card.id:null;
        ui.catTest.catPhoto=ui.catTest.catId?card.cover:null;
        ui.catTest.humanPhoto=null;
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
          ui.catTest.bondActiveSide = ui.catTest.catPhoto?'human':'cat';
          ui.catTest.facing = ui.catTest.catPhoto?'user':'environment';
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
          ui.catTest.bondActiveSide = 'cat';
          ui.catTest.facing = 'environment';
        } else {
          ui.catTest.facing = 'user';
        }
        render();
        break;
      case 'ct-flip-facing':
        ui.catTest.facing = ui.catTest.facing === 'user' ? 'environment' : 'user';
        render();
        break;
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
        showToast(playCatCallSound() ? '已播放呼猫声' : '声音不可用');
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
        openMint([rec.catPhoto], null);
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
          if (CardStore.local(dataState,rec.catId)) catIds = [rec.catId];
        }
        ui.meet=null;
        editRecord({images,cats:catIds,publish:true});
        Object.assign(ui.compose,{title,body,tags:['猫系测试'],test:true});
        changed();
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
        const draft = dataState.drafts?.find(d => d.id === target.dataset.draftId);
        if (draft) editRecord({ draft, record: getRecord(draft.recordId) });
        break;
      }
      case 'discard-draft': {
        const previous = dataState.drafts;
        ui.modal = { type: 'drafts', payload: {} };
        dataState.drafts = dataState.drafts.filter(d => d.id !== target.dataset.draftId);
        if (!saveState()) dataState.drafts = previous;
        render();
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
        album.action('export');
        break;
      case 'mobile-sim-gift':
        ui.modal = { type: 'incoming-gift', payload: {} };
        render();
        break;
      case 'mobile-reset-demo':
        album.reset(); resetDemo();
        ui.presetIdx = 0;
        ui.albumCatId = 'all';
        ui.albumView = 'photos';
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

  // 原型只保留重编码后的照片，去除原始文件中的位置等附加信息。
  function photoCanvas(source, width, height, mirror = false) {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1280 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }
  function photoData(source, width, height, mirror = false) {
    return photoCanvas(source, width, height, mirror).toDataURL('image/jpeg', 0.84);
  }

  async function importPhotos(e) {
    const input = e.target;
    const files = Array.from(input.files);
    input.value = '';
    if (!files.length || ui.importing) return;
    const page = document.getElementById('appRoot').firstElementChild;
    ui.importing = true;
    try {
      if (input.id === 'realFileInput' && ui.activeTab === 'camera' && !topView() && !ui.directCard) {
        await capture.importFiles(files);
        return;
      }
      const images = [];
      for (const file of files.slice(0, 4)) {
        const img = new Image();
        const url = URL.createObjectURL(file);
        try {
          img.src = url;
          await img.decode();
          images.push(photoData(img, img.naturalWidth, img.naturalHeight));
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      if (!page.isConnected) return;
      if (input.id === 'mintFileInput') {
        const ctx=ui.mintContext;
        openMint(images,null,null,{type:ctx?.ownership});
        if(ctx){ui.mintContext.name=ctx.name;render();}
      }
      else pickedPhotos(images);
      if (files.length > 4) showToast('最多添加 4 张照片');
    } catch (_) {
      showToast('照片读取失败，请重新选择');
    } finally {
      ui.importing = false;
    }
  }
  document.getElementById('realFileInput').addEventListener('change', importPhotos);
  document.getElementById('mintFileInput').addEventListener('change', importPhotos);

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
    album.reset(); resetDemo();
    ui.presetIdx = 0;
    ui.albumCatId = 'all';
    ui.albumView = 'photos';
    ui.feedQuery = '';
    ui.searchOpen = false;
    ui.mode = 'interactive';
    switchTab('camera');
    showToast('已重置演示数据');
  });

  // 本机收集链接可能在第二个标签页打开。仅在收集页同步，避免覆盖编辑中的表单。
  window.addEventListener('storage', async event => {
    if (event.key !== STORAGE_KEY) return;
    const view = ui.viewStack.at(-1)?.params;
    if (view?.screen === 'requests' || view?.screen === 'guest') {
      await PhotoStore.refresh();
      dataState = CardStore.migrate(CatArchive.migrate(loadState(), originalUser));
      render();
    } else if(view?.request) {
      const req = JSON.parse(event.newValue || '{}').library?.requests?.find(r=>r.id===view.request);
      if (!req || req.closed) {
        album.clear();ui.modal=null;ui.viewStack.pop();
        dataState = CardStore.migrate(CatArchive.migrate(loadState(), originalUser));
        render();showToast('收集已关闭');
      }
    }
  });
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#collect/') || document.body.classList.contains('al-standalone')) location.reload();
  });
  if (!album.standalone()) { encounter.start(); render(); connections.start(); }
  window.addEventListener('hashchange',connections.start);
  if (!storeReady) showToast('本机照片库不可用');
})();
