(function () {
  const STORAGE_KEY = 'mowo_cat_mvp_frozen_v3';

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

  function createInitialState() {
    return {
      cats: deepClone(window.CAT_DATA.initialCats),
      photos: deepClone(window.CAT_DATA.initialPhotos),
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
      return parsed && Array.isArray(parsed.cats) ? parsed : createInitialState();
    } catch (_) {
      return createInitialState();
    }
  }

  let dataState = loadState();

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(dataState)); } catch (_) {}
  }

  // ===== UI 状态（彻底移除公开社区字段） =====
  const ui = {
    mode: 'interactive', // 'interactive' | 'board'
    activeTab: 'camera', // 默认首屏：全屏拍猫！'camera' | 'album' | 'dex' | 'profile'
    viewStack: [], // { name, params }
    presetIdx: 0,
    cameraMode: 'photo', // 'photo' | 'video'
    // 拍后一屏预览状态
    previewImage: null,
    previewImages: [],
    previewMediaType: 'photo',
    previewCatIds: ['cat_1'],
    previewDate: formatToday(),
    previewCaption: '',
    previewMilestone: '普通日常',
    previewAi: null,
    // 原地拍立得铸卡浮层
    mintOpen: false,
    mintOwnership: 'owned',
    mintName: '',
    mintBreedId: 'orange',
    // 故事线相册状态
    albumCatId: 'all',
    albumView: 'story', // 'story' | 'grid'
    // 独立时光机 Tab 状态
    tmFilter: '全部',
    activeMemoryId: null,
    activeMemorySlide: 0,
    // 图鉴状态
    dexSubTab: 'cards', // 'cards' | 'breeds'
    cardFilter: 'all', // 'all' | 'owned' | 'encountered' | 'friend'
    // 弹层与提示
    modal: null,
    toastText: '',
    toastTimer: null
  };

  // 极简线框图标（5 栏居中对称：故事线 · 时光机 · [拍猫] · 图鉴 · 我的）
  const TAB_ICONS = {
    album: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M8 9h8M8 13h5M8 16.5h3"/></svg>',
    timemachine: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7.5v4.8l3.2 2"/></svg>',
    camera: '<svg viewBox="0 0 24 24"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.4-2h4.2l1.4 2h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.4"/></svg>',
    dex: '<svg viewBox="0 0 24 24"><rect x="4" y="3.5" width="16" height="17" rx="3"/><circle cx="12" cy="10.5" r="2.8"/><path d="M8 16.5h8"/></svg>',
    profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.6"/><path d="M5.5 19.5c1.5-3.2 3.9-4.7 6.5-4.7s5 1.5 6.5 4.7"/></svg>'
  };

  const CAT_SILHOUETTE_SVG = '<svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor"><path d="M7.5 11.2L9.8 5L14.1 8.5C15.3 8.1 16.7 8.1 17.9 8.5L22.2 5L24.5 11.2C26.2 13.1 27 15.6 26.5 18.4C25.8 22.9 21.6 26 16 26C10.4 26 6.2 22.9 5.5 18.4C5 15.6 5.8 13.1 7.5 11.2Z"/></svg>';

  function getCat(id) { return dataState.cats.find((c) => c.id === id) || null; }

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

  function photoBelongsToCat(ph, catId) {
    if (Array.isArray(ph.catIds) && ph.catIds.length > 0) return ph.catIds.includes(catId);
    return ph.catId === catId;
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
    const userMilestones = dataState.photos.filter(
      (ph) => ph.milestone && ph.milestone !== '普通日常' && ph.id.startsWith('ph_17')
    );
    if (userMilestones.length > 0) {
      const latest = userMilestones[0];
      const cat = getCat(latest.catId);
      base.unshift({
        id: 'mem_dynamic_latest',
        catId: latest.catId || 'all',
        triggerType: '刚刚珍藏 · 新回忆',
        badge: latest.milestone,
        title: latest.note.slice(0, 22) || `${cat ? cat.name : '猫咪'}的新里程碑`,
        subtitle: `${latest.date} · 已自动收入时光机`,
        cover: latest.image,
        slides: userMilestones.slice(0, 4).map((m) => ({
          image: m.image,
          date: m.date,
          tag: m.milestone,
          caption: m.note,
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
    ui.mintOpen = false;
    render();
  }

  function switchTab(tab) {
    ui.activeTab = tab;
    ui.viewStack = [];
    ui.modal = null;
    ui.mintOpen = false;
    ui.activeMemoryId = null;
    render();
  }

  function renderCapsule(dark = false) {
    return `<span class="wx-capsule ${dark ? 'dark' : ''}"><span>•••</span><span class="wx-capsule-div"></span><span>◎</span></span>`;
  }

  function renderMinTabbar(activeTab, darkOverlay = false) {
    return `
      <nav class="min-tabbar ${darkOverlay ? 'overlay-dark' : ''}" aria-label="底部导航">
        <button class="mt-item ${activeTab === 'album' ? 'active' : ''}" data-tab="album" type="button">
          ${TAB_ICONS.album}<span>故事线</span>
        </button>
        <button class="mt-item ${activeTab === 'timemachine' ? 'active' : ''}" data-tab="timemachine" type="button">
          ${TAB_ICONS.timemachine}<span>时光机</span>
        </button>
        <button class="mt-item center-slot ${activeTab === 'camera' ? 'active' : ''}" data-tab="camera" type="button" aria-label="拍猫">
          <span class="center-cam-pill">${TAB_ICONS.camera}</span>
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

  // ===== Tab 3（正中首屏）：全屏沉浸拍猫 =====
  function renderCameraFullScreen(forBoard = false) {
    const preset = getCurrentPreset();
    const breed = getBreed(preset.aiHintBreedId);
    const latestThumb = dataState.photos[0] ? dataState.photos[0].image : './assets/cat-ragdoll.jpg';

    return `
      <div class="camera-full-screen">
        <img class="cam-bg-img" src="${escapeHtml(preset.image)}" alt="全屏拍猫取景" />
        <div class="cam-vignette"></div>
        <div class="cam-fg">
          <div>
            <div class="wx-statusbar" style="color:#FFF;"><span>15:15</span><span>5G 100%</span></div>
            <div class="wx-top-row">
              <button style="padding:5px 11px;border-radius:99px;background:rgba(0,0,0,0.34);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.22);color:#FFF;font-size:11.5px;font-weight:700;" data-action="open-real-camera" type="button">📷 调真机镜头</button>
              ${renderCapsule(true)}
            </div>
          </div>

          <div class="cam-center-float">
            <button class="ai-live-capsule" data-action="shutter-snap" type="button">
              <span class="ai-live-dot"></span>
              <span>AI 识别：${escapeHtml(breed.name)}</span>
            </button>
          </div>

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
                <button class="cam-shutter-ring ${ui.cameraMode === 'video' ? 'video' : ''}" data-action="shutter-snap" type="button" aria-label="${ui.cameraMode === 'video' ? '拍短视频' : '拍照'}">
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

  // ===== 拍后一屏完结（纯净二选一：生成猫卡 | 存入故事线，零社区干扰） =====
  function renderCapturePreviewScreen(opts = {}) {
    const imgs = (opts.images && opts.images.length) ? opts.images : (ui.previewImages.length ? ui.previewImages : [opts.image || ui.previewImage || getCurrentPreset().image]);
    const img = imgs[0];
    const ai = opts.ai || ui.previewAi || buildAiForPhoto(false);
    const breed = getBreed(ai.breedId);
    const litMap = getLitBreedMap();
    const isNewBreed = !litMap[breed.id];
    const myCats = dataState.cats.filter((c) => c.ownership !== 'friend');
    const selectedIds = ui.previewCatIds || [];
    const showMint = opts.forceMintOverlay || ui.mintOpen;
    const todayStr = formatToday();
    const dateLabel = !ui.previewDate || ui.previewDate === todayStr ? '今天' : ui.previewDate.slice(5);

    return `
      <div class="preview-screen" style="position:relative;">
        <div class="wx-statusbar" style="color:#FFF;"><span>15:00</span><span>5G 100%</span></div>
        <div class="wx-top-row">
          <button class="icon-btn-min" data-action="back" type="button" style="color:#FFF;font-size:20px;">✕</button>
          ${renderCapsule(true)}
        </div>

        <div class="preview-photo-stage">
          <img src="${escapeHtml(img)}" alt="刚拍的猫片" />
          ${imgs.length > 1 ? `<span class="preview-multi-badge">已选 ${imgs.length} 张 · 自动拼分镜</span>` : ''}
          ${ui.previewMediaType === 'video' ? '<span class="video-dur-pill">▶ 0:12 呼噜短视频</span>' : ''}
          <button class="preview-ai-pill" data-action="open-mint-overlay" type="button">
            <span>✨ ${escapeHtml(breed.name)}</span>
            <span class="preview-ai-badge ${isNewBreed ? 'new' : ''}">${isNewBreed ? '点亮新品种 ›' : '收入猫卡 ›'}</span>
          </button>
        </div>

        <div class="preview-dock">
          <div class="preview-cat-bar">
            <label class="preview-date-chip" title="补录老照片可修改拍摄日期">
              <span>📅 ${escapeHtml(dateLabel)} ▾</span>
              <input id="previewDateInput" type="date" value="${escapeHtml(ui.previewDate || todayStr)}" />
            </label>
            ${myCats.map((c) => `
              <button class="pcat-chip ${selectedIds.includes(c.id) ? 'active' : ''}" data-action="toggle-preview-cat" data-cat-id="${c.id}" type="button">
                <img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" />
                <span>${escapeHtml(c.name)}</span>
              </button>
            `).join('')}
          </div>

          <div class="milestone-mini-row">
            ${window.CAT_DATA.milestonePresets.map((ms) => `
              <button class="ms-pill ${ui.previewMilestone === ms ? 'active' : ''}" data-action="set-preview-ms" data-val="${escapeHtml(ms)}" type="button">${escapeHtml(ms)}</button>
            `).join('')}
          </div>

          <div class="preview-input-pill">
            <input id="previewCaptionInput" type="text" value="${escapeHtml(ui.previewCaption)}" placeholder="写下这一刻的故事（支持多选同框猫）..." />
          </div>

          <div class="preview-btn-row">
            <button class="pbtn-ghost" data-action="open-mint-overlay" type="button">生成专属猫卡</button>
            <button class="pbtn-solid" data-action="preview-save-album" type="button">存入故事线</button>
          </div>
        </div>

        ${showMint ? renderMintOverlay(img, ai) : ''}
        ${!opts.forBoard && ui.toastText ? `<div class="toast-pill">${escapeHtml(ui.toastText)}</div>` : ''}
      </div>
    `;
  }

  function renderMintOverlay(img, ai) {
    const breedId = ui.mintBreedId || ai.breedId;
    const nameVal = ui.mintName || ai.suggestedName;
    const litMap = getLitBreedMap();
    const isNew = !litMap[breedId];
    const existingSameBreed = (litMap[breedId] || []).find((c) => c.ownership !== 'friend');

    return `
      <div class="mint-overlay" data-action="close-mint-overlay">
        <div style="font-size:11.5px;font-weight:700;color:${isNew ? '#FDE047' : '#86EFAC'};margin-bottom:8px;letter-spacing:0.6px;" data-stop="1">
          ${isNew ? '✨ 即将点亮新品种图鉴' : '✨ 原地铸造专属猫卡'} · #${String(dataState.nextSerial).padStart(4, '0')}
        </div>
        ${existingSameBreed ? `
          <button class="dup-cat-hint" data-action="merge-existing-cat" data-cat-id="${existingSameBreed.id}" type="button" data-stop="1">
            <span>是已有的「${escapeHtml(existingSameBreed.name)}」？防重复建卡</span>
            <span>直接归入它 ›</span>
          </button>
        ` : ''}
        <div class="polaroid-mint-card" data-stop="1">
          <img class="polaroid-mint-img" src="${escapeHtml(img)}" alt="新猫卡" />
          <div class="pm-inline-row">
            <input id="mintInlineName" class="pm-name-input" type="text" value="${escapeHtml(nameVal)}" placeholder="起个猫名" />
            <select id="mintInlineBreed" class="pm-breed-select">
              ${window.CAT_DATA.breeds.map((b) => `<option value="${b.id}" ${b.id === breedId ? 'selected' : ''}>${escapeHtml(b.name)}</option>`).join('')}
            </select>
          </div>
          <div class="pm-mix-line">${escapeHtml(ai.mixText)}</div>
          <div class="pm-owner-pills">
            <button class="pm-owner-btn ${ui.mintOwnership === 'owned' ? 'active' : ''}" data-action="set-mint-own" data-val="owned" type="button">我家主子</button>
            <button class="pm-owner-btn ${ui.mintOwnership === 'encountered' ? 'active' : ''}" data-action="set-mint-own" data-val="encountered" type="button">偶遇记录</button>
          </div>
        </div>
        <div style="width:100%;display:grid;grid-template-columns:1fr 1.5fr;gap:10px;margin-top:14px;" data-stop="1">
          <button class="pbtn-ghost" data-action="close-mint-btn" type="button">取消</button>
          <button class="pbtn-solid" data-action="confirm-mint-card" type="button">收下猫卡并入册</button>
        </div>
      </div>
    `;
  }

  // ===== Tab 2：故事线（时光机回忆胶片 + 1px 极简故事线 ↔ 3列照片网格） =====
  function renderAlbumScreen(forBoard = false, forceMemoryOverlay = false) {
    const myCats = dataState.cats.filter((c) => c.ownership !== 'friend');
    const selectedCat = ui.albumCatId === 'all' ? null : getCat(ui.albumCatId);

    const entries = (selectedCat
      ? dataState.photos.filter((p) => photoBelongsToCat(p, selectedCat.id))
      : dataState.photos.slice()
    ).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const memories = getDynamicMemories(selectedCat);

    const groups = [];
    const map = {};
    entries.forEach((ph) => {
      const ym = (ph.date || '2026-12').slice(0, 7).replace('-', '年') + '月';
      if (!map[ym]) {
        const age = selectedCat && selectedCat.birthDate ? calcCatAgeLabel(selectedCat.birthDate, ph.date) : '';
        const days = selectedCat && selectedCat.homeDate ? calcDaysTogether(selectedCat.homeDate) : null;
        const sub = selectedCat
          ? [selectedCat.name, age || (days ? `相伴第 ${days} 天` : '')].filter(Boolean).join(' · ')
          : `${entries.length} 段珍藏`;
        map[ym] = { title: ym, sub, items: [] };
        groups.push(map[ym]);
      }
      map[ym].items.push(ph);
    });

    function renderStoryMedia(ph) {
      const imgs = ph.images && ph.images.length ? ph.images : [ph.image];
      if (ph.mediaType === 'collage' && imgs.length >= 3) {
        return `
          <button class="story-collage-3" data-action="open-lightbox" data-photo-id="${ph.id}" type="button">
            <img src="${escapeHtml(imgs[0])}" alt="故事图1" />
            <img src="${escapeHtml(imgs[1])}" alt="故事图2" />
            <img src="${escapeHtml(imgs[2])}" alt="故事图3" />
          </button>
        `;
      }
      if (ph.mediaType === 'collage' && imgs.length === 2) {
        return `
          <button class="story-collage-2" data-action="open-lightbox" data-photo-id="${ph.id}" type="button">
            <img src="${escapeHtml(imgs[0])}" alt="故事图1" />
            <img src="${escapeHtml(imgs[1])}" alt="故事图2" />
          </button>
        `;
      }
      return `
        <button class="story-media-single" data-action="open-lightbox" data-photo-id="${ph.id}" type="button">
          <img src="${escapeHtml(ph.image)}" alt="猫咪故事" />
          ${ph.mediaType === 'video' ? `<span class="video-dur-pill">▶ ${escapeHtml(ph.duration || '0:12')}</span>` : ''}
        </button>
      `;
    }

    return `
      <div class="wx-statusbar"><span>15:00</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:18px;font-weight:800;">故事线</span>
          <div class="album-view-toggle">
            <button class="avt-btn ${ui.albumView === 'story' ? 'active' : ''}" data-action="set-album-view" data-val="story" type="button">时间轴</button>
            <button class="avt-btn ${ui.albumView === 'grid' ? 'active' : ''}" data-action="set-album-view" data-val="grid" type="button">网格</button>
          </div>
        </div>
        <div class="top-right-group">
          <button style="font-size:11.5px;font-weight:700;color:var(--ink-2);" data-action="open-family" type="button">共享 ${dataState.familyMembers.length}人</button>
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

      <div class="phone-body">
        ${entries.length === 0 ? '<div class="empty-min">还没有故事，点底部正中拍猫记录第一刻吧</div>' : ui.albumView === 'story' ? `
          <div class="storyline-wrap">
            ${entries.map((ph) => {
              const relatedCats = (Array.isArray(ph.catIds) && ph.catIds.length ? ph.catIds : [ph.catId]).map((id) => getCat(id)).filter(Boolean);
              const primaryCat = relatedCats[0] || null;
              const catLabel = relatedCats.map((c) => c.name).join(' & ');
              const age = primaryCat && primaryCat.birthDate ? calcCatAgeLabel(primaryCat.birthDate, ph.date) : '';
              const dateShort = (ph.date || '').slice(5).replace('-', '月') + '日';
              const isMs = !!(ph.milestone && ph.milestone !== '普通日常');
              const isVac = ph.milestone === '🏥 疫苗/体检';
              return `
                <article class="story-node">
                  <span class="story-dot ${isMs ? 'milestone' : ''}">${isMs ? '✦' : ''}</span>
                  <div class="story-head">
                    <span class="story-date">${escapeHtml(dateShort)}${catLabel ? ` · ${escapeHtml(catLabel)}` : ''}${age ? `（${escapeHtml(age)}）` : ''}</span>
                    ${isMs ? `<span class="story-ms-tag">${escapeHtml(ph.milestone)}</span>` : ''}
                  </div>
                  ${renderStoryMedia(ph)}
                  ${ph.note ? `<p class="story-text">${escapeHtml(ph.note)}</p>` : ''}
                  <div class="story-foot">
                    <span>by ${escapeHtml(ph.uploader || '我')}</span>
                    ${isVac && primaryCat
                      ? `<button class="story-sync-link" data-action="open-passport" data-cat-id="${primaryCat.id}" type="button">🛂 已自动同步至猫咪护照 ›</button>`
                      : `<button style="color:var(--ink-3);" data-action="open-edit-story" data-photo-id="${ph.id}" type="button">编辑</button>`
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
              ${g.items.map((ph) => `
                <button class="ios-cell" data-action="open-lightbox" data-photo-id="${ph.id}" type="button">
                  <img src="${escapeHtml(ph.image)}" alt="猫片" />
                  ${ph.mediaType === 'video' ? '<span style="position:absolute;right:5px;bottom:5px;font-size:9.5px;font-weight:800;color:#FFF;background:rgba(0,0,0,0.55);padding:1px 5px;border-radius:4px;">▶ ' + escapeHtml(ph.duration || '0:12') + '</span>' : ''}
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

  // ===== 独立 Tab 2：时光机（回忆胶片大卡 + 里程碑/节日/疫苗高光检索） =====
  function renderTimeMachineTabScreen(forBoard = false, forceMemoryOverlay = false) {
    const memories = getDynamicMemories(null);
    const milestoneEntries = dataState.photos
      .filter((p) => p.milestone && p.milestone !== '普通日常')
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const filteredMs = ui.tmFilter === '全部'
      ? milestoneEntries
      : milestoneEntries.filter((p) => (p.milestone || '').includes(ui.tmFilter));

    const filters = [
      { key: '全部', label: `全部高光 (${milestoneEntries.length})` },
      { key: '第一次', label: '✦ 第一次' },
      { key: '周年', label: '🎂 生日/周年' },
      { key: '疫苗', label: '🏥 疫苗/体检' },
      { key: '节', label: '🎄 节日/季节' }
    ];

    return `
      <div class="wx-statusbar"><span>15:15</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <span style="font-size:18px;font-weight:800;">时光机</span>
        <div class="top-right-group">
          <span style="font-size:11.5px;font-weight:700;color:var(--ink-3);">${memories.length} 组回忆</span>
          ${renderCapsule(false)}
        </div>
      </div>

      <div class="phone-body">
        <div class="tm-tab-wrap">
          <div class="tm-hero-stack">
            ${memories.map((mem) => `
              <button class="tm-big-card" data-action="open-memory" data-mem-id="${mem.id}" type="button">
                <img src="${escapeHtml(mem.cover)}" alt="${escapeHtml(mem.title)}" />
                <div class="memory-grad"></div>
                <div class="memory-content">
                  <div class="memory-top-row">
                    <span class="memory-badge">${escapeHtml(mem.badge)}</span>
                    <span class="memory-play-chip">▶ 回看故事</span>
                  </div>
                  <div>
                    <div class="memory-title">${escapeHtml(mem.title)}</div>
                    <div class="memory-sub">${escapeHtml(mem.subtitle)}</div>
                  </div>
                </div>
              </button>
            `).join('')}
          </div>

          <div class="cd-section-title" style="margin-top:4px;">
            <span>高光时刻与里程碑</span>
          </div>
          <div class="ms-filter-row">
            ${filters.map((f) => `
              <button class="ms-f-chip ${ui.tmFilter === f.key ? 'active' : ''}" data-action="set-tm-filter" data-val="${f.key}" type="button">${escapeHtml(f.label)}</button>
            `).join('')}
          </div>

          <div class="ms-highlight-list">
            ${filteredMs.length === 0 ? '<div class="empty-min" style="padding:24px;">该分类下暂无高光记录</div>' : filteredMs.map((ph) => {
              const cat = getCat(ph.catId);
              return `
                <button class="ms-hl-item" data-action="open-lightbox" data-photo-id="${ph.id}" type="button">
                  <img src="${escapeHtml(ph.image)}" alt="高光" />
                  <div class="ms-hl-meta">
                    <div class="ms-hl-top">
                      <span class="ms-hl-tag">${escapeHtml(ph.milestone)}${cat ? ` · ${escapeHtml(cat.name)}` : ''}</span>
                      <span class="ms-hl-date">${escapeHtml(ph.date)}</span>
                    </div>
                    <div class="ms-hl-note">${escapeHtml(ph.note)}</div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>
      ${renderMinTabbar('timemachine', false)}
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

  // ===== Tab 3：图鉴（留白拍立得猫卡画廊 + 终身猫籍护照 + 30 种纯猫圆徽章墙） =====
  function renderDexScreen(forBoard = false) {
    const litMap = getLitBreedMap();
    const litCount = Object.keys(litMap).length;
    const total = window.CAT_DATA.breeds.length;

    const cards = ui.cardFilter === 'all'
      ? dataState.cats
      : dataState.cats.filter((c) => c.ownership === ui.cardFilter);

    return `
      <div class="wx-statusbar"><span>15:00</span><span>5G 100%</span></div>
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
          <button class="${ui.cardFilter === 'all' ? 'active' : ''}" data-action="set-card-f" data-val="all" type="button">全部</button>
          <button class="${ui.cardFilter === 'owned' ? 'active' : ''}" data-action="set-card-f" data-val="owned" type="button">自家</button>
          <button class="${ui.cardFilter === 'encountered' ? 'active' : ''}" data-action="set-card-f" data-val="encountered" type="button">偶遇</button>
          <button class="${ui.cardFilter === 'friend' ? 'active' : ''}" data-action="set-card-f" data-val="friend" type="button">好友</button>
        </div>
        <div class="phone-body">
          <div class="card-gallery">
            ${cards.map((cat) => `
              <button class="polaroid-card" data-action="open-cat" data-cat-id="${cat.id}" type="button">
                <div class="pc-img">
                  <img src="${escapeHtml(cat.cover)}" alt="${escapeHtml(cat.name)}" />
                  <span class="pc-num">#${escapeHtml(cat.serialNo.replace('CAT-', ''))}</span>
                </div>
                <div class="pc-name-row">
                  <strong>${escapeHtml(cat.name)}</strong>
                  <span>${escapeHtml(cat.sourceLabel.slice(0, 2))}</span>
                </div>
                <div class="pc-breed">${escapeHtml(getBreed(cat.breedId).name)}</div>
              </button>
            `).join('')}
          </div>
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

  // ===== 猫卡详情页（核心串联：拍立得猫卡 + 终身猫籍护照 + 故事线 + 微信好友换卡） =====
  function renderCatDetailScreen(catId, forBoard = false) {
    const cat = getCat(catId) || dataState.cats[0];
    const breed = getBreed(cat.breedId);
    const photos = dataState.photos.filter((p) => photoBelongsToCat(p, cat.id));
    const age = cat.birthDate ? calcCatAgeLabel(cat.birthDate) : '';
    const pp = ensurePassport(cat);
    const vacCount = photos.filter((p) => p.milestone === '🏥 疫苗/体检').length + (pp.vaccines ? pp.vaccines.length : 0);

    return `
      <div class="wx-statusbar"><span>15:00</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <button class="icon-btn-min" data-action="back" type="button" style="font-size:20px;">‹</button>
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

            <button class="passport-entry-pill" data-action="open-passport" data-cat-id="${cat.id}" type="button">
              <div>
                <strong>🛂 终身猫籍护照 · CAT PASSPORT</strong>
                <span>${vacCount} 条疫苗/体检档案 · 上门喂猫与跨院转诊一键交接</span>
              </div>
              <span style="font-size:15px;opacity:0.8;">›</span>
            </button>
          </div>

          <div class="cd-section-title">
            <span>${escapeHtml(cat.name)}的故事线 (${photos.length})</span>
            <button style="font-size:12px;color:var(--ink-3);font-weight:600;" data-action="jump-cat-album" data-cat-id="${cat.id}" type="button">查看全部 ›</button>
          </div>
          ${photos.length === 0 ? '<div style="font-size:12px;color:var(--ink-3);padding:8px 0;">暂无更多照片，点下方拍新照片</div>' : `
            <div class="ios-grid-3" style="border-radius:12px;overflow:hidden;">
              ${photos.slice(0, 6).map((ph) => `
                <button class="ios-cell" data-action="open-lightbox" data-photo-id="${ph.id}" type="button">
                  <img src="${escapeHtml(ph.image)}" alt="猫片" />
                </button>
              `).join('')}
            </div>
          `}
        </div>
      </div>

      <div class="sticky-actions">
        <button class="btn-soft" data-action="share-cat" data-cat-id="${cat.id}" type="button">发给好友换卡</button>
        <button class="btn-black" data-action="shoot-for-cat" data-cat-id="${cat.id}" type="button">为它拍新故事</button>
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

    const storyVaccines = dataState.photos
      .filter((p) => photoBelongsToCat(p, cat.id) && p.milestone === '🏥 疫苗/体检')
      .map((p) => ({ date: p.date, title: '体检 / 疫苗影像留档', detail: p.note, photoId: p.id, thumb: p.image }));

    const allHealthLogs = [
      ...storyVaccines,
      ...(pp.vaccines || []).map((v) => ({ date: v.date, title: v.title, detail: v.detail, photoId: null, thumb: null }))
    ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    return `
      <div class="wx-statusbar"><span>15:00</span><span>5G 100%</span></div>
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
                <strong>🏥 跨院疫苗与体检档案 (${allHealthLogs.length})</strong>
                <button style="font-size:11px;font-weight:700;color:#111;" data-action="shoot-vaccine-for-cat" data-cat-id="${cat.id}" type="button">+ 拍单据</button>
              </div>
              ${allHealthLogs.length === 0 ? '<div style="font-size:12px;color:var(--ink-3);">拍一张疫苗本标为「🏥 疫苗/体检」即自动同步至此</div>' : allHealthLogs.map((v) => `
                <div class="pp-vac-row">
                  <div class="pp-vac-left">
                    <strong>${escapeHtml(v.title)}</strong>
                    <span>${escapeHtml(v.detail)}</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                    <span class="pp-vac-date">${escapeHtml(v.date)}</span>
                    ${v.thumb ? `<button data-action="open-lightbox" data-photo-id="${v.photoId}" type="button"><img class="pp-vac-thumb" src="${escapeHtml(v.thumb)}" alt="单据" /></button>` : ''}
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

  // ===== 品种百科详情 =====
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
      <div class="wx-statusbar"><span>15:00</span><span>5G 100%</span></div>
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

  // ===== Tab 4：我的（纯净资产中心：猫卡/故事/品种 + 快捷护照 + 家庭共创 + 换卡记录 + 云空间） =====
  function renderProfileScreen(forBoard = false) {
    const me = window.CAT_DATA.currentUser;
    const ownedCats = dataState.cats.filter((c) => c.ownership === 'owned');
    const litCount = Object.keys(getLitBreedMap()).length;
    const usedMb = (dataState.photos.length * 0.32 + 12.4).toFixed(1);
    const pct = Math.min(100, Math.max(5, Math.round((parseFloat(usedMb) / me.quotaMb) * 100)));

    return `
      <div class="wx-statusbar"><span>15:00</span><span>5G 100%</span></div>
      <div class="wx-top-row">
        <span style="font-size:18px;font-weight:800;">我的</span>
        ${renderCapsule(false)}
      </div>

      <div class="phone-body">
        <div class="profile-head-min">
          <div class="ph-row">
            <div class="ph-av">${escapeHtml(me.avatarText)}</div>
            <div class="ph-info">
              <h2>${escapeHtml(me.nickname)}</h2>
              <p>已记录 ${ownedCats.length} 只自家主子 · MOWO 纯猫档案</p>
            </div>
          </div>

          <div class="asset-trio">
            <button class="asset-box" data-jump="dex-cards" type="button">
              <strong>${dataState.cats.length}</strong>
              <span>收藏猫卡</span>
            </button>
            <button class="asset-box" data-jump="album" type="button">
              <strong>${dataState.photos.length}</strong>
              <span>故事线记录</span>
            </button>
            <button class="asset-box" data-jump="dex-breeds" type="button">
              <strong>${litCount}/30</strong>
              <span>点亮品种</span>
            </button>
          </div>
        </div>

        <!-- 快捷直达自家猫籍护照（出差/看病 1 秒打开） -->
        ${ownedCats.length > 0 ? `
          <div class="quick-pp-row">
            ${ownedCats.map((c) => `
              <button class="quick-pp-btn" data-action="open-passport" data-cat-id="${c.id}" type="button">
                <img src="${escapeHtml(c.cover)}" alt="${escapeHtml(c.name)}" />
                <span>🛂 ${escapeHtml(c.name)}的护照 ›</span>
              </button>
            `).join('')}
          </div>
        ` : ''}

        <div class="clean-menu-section">
          <button class="drawer-row" data-action="open-family" type="button">
            <span>👨‍👩‍👧 家庭共创相册</span>
            <small>${dataState.familyMembers.length} 人共同记录 ›</small>
          </button>
          <button class="drawer-row" data-action="open-exchange-logs" type="button">
            <span>🃏 好友猫卡互换记录</span>
            <small>${dataState.exchangeLogs.length} 条 ›</small>
          </button>
          <div class="drawer-row" style="flex-direction:column;align-items:stretch;gap:4px;">
            <div style="display:flex;justify-content:space-between;">
              <span>☁️ 云相册空间</span>
              <small>${usedMb} MB / ${me.quotaMb} MB</small>
            </div>
            <div class="clean-storage-bar"><div class="clean-storage-fill" style="width:${pct}%;"></div></div>
          </div>
          <button class="drawer-row" data-action="export-all" type="button">
            <span>📦 批量导出全部原图与护照</span>
            <small>数据永不绑架 ›</small>
          </button>
          <button class="drawer-row" data-action="mobile-sim-gift" type="button">
            <span>🎁 体验：模拟收到群友猫卡</span>
            <small>测试换卡接龙 ›</small>
          </button>
          <button class="drawer-row" data-action="mobile-reset-demo" type="button">
            <span>🔄 重置全部演示数据</span>
            <small>恢复初始状态 ›</small>
          </button>
          <div class="drawer-row" style="flex-direction:column;align-items:flex-start;gap:4px;">
            <span>🛡️ 猫咪隐私安全原则</span>
            <small style="line-height:1.5;">上传照片自动抹除 EXIF 经纬度；无公开广场与定位泄露风险，所有记忆仅属于你与亲友。</small>
          </div>
        </div>
      </div>
      ${renderMinTabbar('profile', false)}
      ${!forBoard ? renderGlobalOverlays() : ''}
    `;
  }

  // ===== 全局轻弹层（照片灯箱 / 编辑故事 / 猫咪护照编辑与交接 / 今昔回忆长图 / 好友换卡双向接龙） =====
  function renderGlobalOverlays() {
    let html = '';

    if (ui.activeMemoryId) {
      const mem = getDynamicMemories(null).find((m) => m.id === ui.activeMemoryId);
      if (mem) html += renderTimeMachinePlayer(mem, ui.activeMemorySlide);
    }

    if (ui.modal) {
      const { type, payload } = ui.modal;

      if (type === 'lightbox') {
        const ph = dataState.photos.find((p) => p.id === payload.photoId);
        if (ph) {
          const cat = getCat(ph.catId);
          const age = cat && cat.birthDate ? calcCatAgeLabel(cat.birthDate, ph.date) : '';
          html += `
            <div class="overlay-mask lightbox" data-action="close-modal">
              <div style="display:flex;justify-content:space-between;align-items:center;" data-stop="1">
                <button style="color:#FFF;font-size:20px;padding:4px 8px;" data-action="close-modal-btn" type="button">✕</button>
                <span style="font-size:12.5px;font-weight:700;">${cat ? escapeHtml(cat.name) : ''} ${age ? `· ${escapeHtml(age)}` : ''}</span>
                <span style="font-size:11.5px;opacity:0.65;">${escapeHtml(ph.date)}</span>
              </div>
              <img src="${escapeHtml(ph.image)}" style="width:100%;max-height:62%;object-fit:contain;border-radius:12px;" data-stop="1" alt="原图" />
              <div data-stop="1">
                ${ph.milestone ? `<span class="tm-slide-tag" style="margin-bottom:6px;">${escapeHtml(ph.milestone)}</span>` : ''}
                <p style="margin:0 0 12px;font-size:13px;color:rgba(255,255,255,0.88);line-height:1.5;">${escapeHtml(ph.note || '记录了一张珍贵猫片')}</p>
                <div style="display:flex;gap:8px;">
                  <button class="pbtn-solid" data-action="open-edit-story" data-photo-id="${ph.id}" type="button" style="flex:1;height:38px;font-size:12.5px;">编辑故事 / 标里程碑</button>
                  ${cat ? `<button class="pbtn-ghost" data-action="set-cover" data-photo-id="${ph.id}" type="button" style="padding:0 14px;height:38px;font-size:12px;">设封面</button>` : ''}
                  <button class="pbtn-ghost" data-action="del-photo" data-photo-id="${ph.id}" type="button" style="padding:0 12px;height:38px;font-size:12px;color:#FCA5A5;">删</button>
                </div>
              </div>
            </div>
          `;
        }
      }

      if (type === 'edit-story') {
        const ph = dataState.photos.find((p) => p.id === payload.photoId);
        if (ph) {
          html += `
            <div class="overlay-mask" data-action="close-modal">
              <form class="sheet-white" data-action="save-edit-story" data-photo-id="${ph.id}" data-stop="1">
                <div class="sheet-bar"></div>
                <strong style="font-size:15px;display:block;margin-bottom:12px;">编辑故事与里程碑</strong>
                <div class="sheet-field">
                  <label>拍摄日期</label>
                  <input class="sheet-input" name="date" type="date" value="${escapeHtml(ph.date)}" />
                </div>
                <div class="sheet-field">
                  <label>时刻印记（选「🏥 疫苗/体检」自动同步进猫咪护照）</label>
                  <select class="sheet-input" name="milestone">
                    ${window.CAT_DATA.milestonePresets.map((m) => `<option value="${escapeHtml(m === '普通日常' ? '' : m)}" ${(ph.milestone || '') === (m === '普通日常' ? '' : m) ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('')}
                  </select>
                </div>
                <div class="sheet-field">
                  <label>故事文字</label>
                  <textarea class="sheet-input" name="note" rows="3">${escapeHtml(ph.note || '')}</textarea>
                </div>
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
                <div class="sheet-field"><label>饮食习惯（上门喂猫重点）</label><input class="sheet-input" name="diet" value="${escapeHtml(pp.diet)}" /></div>
                <div class="sheet-field"><label>性格与禁忌</label><input class="sheet-input" name="personality" value="${escapeHtml(pp.personality)}" /></div>
                <div class="sheet-field"><label>日常照护说明</label><input class="sheet-input" name="careNote" value="${escapeHtml(pp.careNote)}" /></div>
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
                <button class="btn-black" data-action="save-memory-poster-toast" type="button">保存到手机发朋友圈</button>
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
                <p style="font-size:12px;color:var(--ink-3);margin:4px 0 0;">对方点开即可收藏副本并点亮对应品种图鉴（不含任何位置坐标）</p>
                <div class="wx-card-mock">
                  <div style="font-size:11px;color:var(--ink-3);">MOWO 纯猫图鉴</div>
                  <div style="font-size:13.5px;font-weight:700;margin-top:4px;">送你一张「${escapeHtml(cat.name)}」的专属猫卡（${escapeHtml(cat.serialNo)}），来和我换卡点亮图鉴！</div>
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
                  <div style="font-size:11.5px;font-weight:700;color:#111;">礼尚往来：选一张我的猫卡回赠给「${escapeHtml(fromFriend)}」</div>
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
      if (top.name === 'capture-preview') return renderCapturePreviewScreen();
      if (top.name === 'cat-detail') return renderCatDetailScreen(top.params.catId);
      if (top.name === 'cat-passport') return renderCatPassportScreen(top.params.catId);
      if (top.name === 'breed-detail') return renderBreedDetailScreen(top.params.breedId);
    }
    if (ui.activeTab === 'album') return renderAlbumScreen();
    if (ui.activeTab === 'timemachine') return renderTimeMachineTabScreen();
    if (ui.activeTab === 'dex') return renderDexScreen();
    if (ui.activeTab === 'profile') return renderProfileScreen();
    return renderCameraFullScreen();
  }

  // ===== 8 屏定稿 MVP 施工蓝图总画板 =====
  function renderBoardView() {
    const snap = { albumCatId: ui.albumCatId, albumView: ui.albumView, dexSubTab: ui.dexSubTab };
    const screens = [
      { label: '1. 居中首屏 · 全屏拍猫', html: renderCameraFullScreen(true) },
      { label: '2. 拍后一屏（AI胶囊 + 多猫 + 日期）', html: renderCapturePreviewScreen({ forBoard: true, image: './assets/cat-calico.jpg', ai: buildAiForPhoto(false, 'calico') }) },
      { label: '3. 故事线 · 1px 极简时间轴', html: (() => { ui.albumCatId = 'all'; ui.albumView = 'story'; return renderAlbumScreen(true, false); })() },
      { label: '4. 独立时光机 · 回忆与高光库', html: renderTimeMachineTabScreen(true, false) },
      { label: '5. 时光机 · 全屏回忆故事回放', html: renderTimeMachineTabScreen(true, true) },
      { label: '6. 图鉴 · 留白拍立得猫卡画廊', html: (() => { ui.dexSubTab = 'cards'; return renderDexScreen(true); })() },
      { label: '7. 终身猫籍护照（疫苗与交接）', html: renderCatPassportScreen('cat_1', true) },
      { label: '8. 图鉴 · 30 种纯猫圆徽章墙', html: (() => { ui.dexSubTab = 'breeds'; return renderDexScreen(true); })() }
    ];
    Object.assign(ui, snap);

    return `
      <div class="board-intro">
        <div>
          <h2>MOWO 纯猫 MVP 施工蓝图（5 栏居中拍猫 · 8 屏总画板）</h2>
          <p>底部 5 栏对称结构：故事线 · 时光机 · [拍猫] · 图鉴 · 我的；手机端打开自动全屏适配真机手感。</p>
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

    const capInput = document.getElementById('previewCaptionInput');
    if (capInput) capInput.addEventListener('input', (e) => { ui.previewCaption = e.target.value; });

    const dateInput = document.getElementById('previewDateInput');
    if (dateInput) {
      dateInput.addEventListener('change', (e) => {
        ui.previewDate = e.target.value || formatToday();
        render();
      });
    }

    const mintNameInput = document.getElementById('mintInlineName');
    if (mintNameInput) mintNameInput.addEventListener('input', (e) => { ui.mintName = e.target.value; });

    const mintBreedSel = document.getElementById('mintInlineBreed');
    if (mintBreedSel) {
      mintBreedSel.addEventListener('change', (e) => {
        ui.mintBreedId = e.target.value;
        render();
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
        document.getElementById('realFileInput').click();
        break;
      case 'open-real-camera':
        document.getElementById('realCameraInput').click();
        break;
      case 'set-tm-filter':
        ui.tmFilter = target.dataset.val;
        render();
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
        ui.tmFilter = '全部';
        ui.activeMemoryId = null;
        switchTab('camera');
        showToast('已重置全部演示数据');
        break;
      case 'shutter-snap': {
        const p = getCurrentPreset();
        ui.previewImage = p.image;
        ui.previewImages = [p.image];
        ui.previewMediaType = ui.cameraMode;
        ui.previewDate = formatToday();
        ui.previewAi = buildAiForPhoto(false);
        ui.previewCaption = '';
        ui.previewMilestone = '普通日常';
        ui.mintName = ui.previewAi.suggestedName;
        ui.mintBreedId = ui.previewAi.breedId;
        ui.mintOpen = false;
        pushView('capture-preview');
        break;
      }
      case 'set-preview-ms':
        ui.previewMilestone = target.dataset.val;
        render();
        break;
      case 'toggle-preview-cat': {
        const cid = target.dataset.catId;
        const idx = ui.previewCatIds.indexOf(cid);
        if (idx >= 0) ui.previewCatIds.splice(idx, 1);
        else ui.previewCatIds.push(cid);
        render();
        break;
      }
      case 'merge-existing-cat': {
        const cid = target.dataset.catId;
        ui.mintOpen = false;
        ui.previewCatIds = [cid];
        render();
        const cat = getCat(cid);
        showToast(`已归入「${cat ? cat.name : '已有猫咪'}」，避免重复建卡`);
        break;
      }
      case 'open-mint-overlay':
        ui.mintOpen = true;
        if (!ui.mintName && ui.previewAi) ui.mintName = ui.previewAi.suggestedName;
        if (!ui.mintBreedId && ui.previewAi) ui.mintBreedId = ui.previewAi.breedId;
        render();
        break;
      case 'close-mint-overlay':
      case 'close-mint-btn':
        ui.mintOpen = false;
        render();
        break;
      case 'set-mint-own':
        ui.mintOwnership = target.dataset.val;
        render();
        break;
      case 'confirm-mint-card': {
        const name = (ui.mintName || '').trim() || '新认识的小猫';
        const breedId = ui.mintBreedId || (ui.previewAi ? ui.previewAi.breedId : 'orange');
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
          ownership: ui.mintOwnership,
          sourceLabel: ui.mintOwnership === 'owned' ? '我家主子' : '偶遇记录',
          birthDate: '',
          homeDate: formatToday(),
          gender: ui.mintOwnership === 'owned' ? '家养主子' : '偶遇小猫',
          feature: ui.previewCaption || breed.tagline,
          cover: ui.previewImage,
          firstRecorder: me.nickname,
          firstRecordDate: formatToday(),
          fromFriend: null,
          status: 'alive',
          aiMix: ui.previewAi ? ui.previewAi.mix : []
        };
        dataState.cats.unshift(newCat);
        dataState.photos.unshift({
          id: 'ph_' + Date.now(),
          catId: newCat.id,
          catIds: [newCat.id],
          mediaType: 'photo',
          image: ui.previewImage,
          images: [ui.previewImage],
          date: ui.previewDate || formatToday(),
          note: `首次记录 ${name}（${serialNo}），铸造专属猫卡`,
          milestone: '✦ 第一次',
          tags: ['里程碑'],
          uploader: me.nickname
        });
        saveState();
        ui.mintOpen = false;
        ui.previewCatIds = [newCat.id];
        ui.activeTab = 'dex';
        ui.dexSubTab = 'cards';
        ui.viewStack = [{ name: 'cat-detail', params: { catId: newCat.id } }];
        if (!litBefore) {
          ui.modal = { type: 'unlocked', payload: { breed, cat: newCat, fromFriend: null } };
        }
        render();
        if (litBefore) showToast(`已收下「${name}」猫卡并入册`);
        break;
      }
      case 'preview-save-album': {
        const selectedCats = (ui.previewCatIds || []).map((id) => getCat(id)).filter(Boolean);
        const primaryCat = selectedCats[0] || dataState.cats[0];
        const catIds = selectedCats.length ? selectedCats.map((c) => c.id) : [primaryCat.id];
        const imgs = ui.previewImages.length ? ui.previewImages.slice(0, 4) : [ui.previewImage];
        const ms = ui.previewMilestone === '普通日常' ? '' : ui.previewMilestone;
        const mType = imgs.length > 1 ? 'collage' : (ui.previewMediaType || 'photo');
        dataState.photos.unshift({
          id: 'ph_' + Date.now(),
          catId: primaryCat.id,
          catIds,
          mediaType: mType,
          duration: mType === 'video' ? '0:12' : '',
          image: imgs[0],
          images: imgs,
          date: ui.previewDate || formatToday(),
          note: ui.previewCaption.trim() || `定格了${selectedCats.map((c) => c.name).join(' & ') || primaryCat.name}的一段新故事`,
          milestone: ms,
          tags: [ms ? '里程碑' : '日常'],
          uploader: window.CAT_DATA.currentUser.nickname
        });
        saveState();
        ui.albumCatId = catIds.length === 1 ? primaryCat.id : 'all';
        ui.albumView = 'story';
        switchTab('album');
        showToast(ms === '🏥 疫苗/体检' ? '已存故事线，并同步至猫咪护照 🛂' : ms ? `已作为「${ms}」汇入故事线与时光机` : '已存入猫咪故事线');
        break;
      }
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
        showToast('今昔对比回忆长图已存至相册，可发朋友圈/小红书 ✨');
        break;
      case 'tm-letter':
        ui.activeMemoryId = null;
        render();
        showToast('已为在喵星的它留下一封温柔手记 ✨');
        break;
      case 'tm-shoot-now': {
        const cid = target.dataset.catId;
        ui.activeMemoryId = null;
        if (cid && cid !== 'all') ui.previewCatIds = [cid];
        switchTab('camera');
        showToast('拍一张此刻的它，续写故事线 📸');
        break;
      }
      case 'open-lightbox':
        ui.modal = { type: 'lightbox', payload: { photoId: target.dataset.photoId } };
        render();
        break;
      case 'open-edit-story':
        ui.modal = { type: 'edit-story', payload: { photoId: target.dataset.photoId } };
        render();
        break;
      case 'set-cover': {
        const ph = dataState.photos.find((p) => p.id === target.dataset.photoId);
        const cat = ph ? getCat(ph.catId) : null;
        if (cat && ph) {
          cat.cover = ph.image;
          saveState();
          ui.modal = null;
          render();
          showToast(`已设为「${cat.name}」的猫卡封面`);
        }
        break;
      }
      case 'del-photo':
        dataState.photos = dataState.photos.filter((p) => p.id !== target.dataset.photoId);
        saveState();
        ui.modal = null;
        render();
        showToast('故事记录已删除');
        break;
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
      case 'shoot-vaccine-for-cat': {
        const cid = target.dataset.catId;
        const p = getCurrentPreset();
        ui.previewImage = p.image;
        ui.previewImages = [p.image];
        ui.previewMediaType = 'photo';
        ui.previewCatIds = [cid];
        ui.previewDate = formatToday();
        ui.previewMilestone = '🏥 疫苗/体检';
        ui.previewCaption = '拍照留档新的疫苗/体检单据';
        ui.previewAi = buildAiForPhoto(false);
        ui.mintOpen = false;
        pushView('capture-preview');
        break;
      }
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
        ui.previewCatIds = [target.dataset.catId];
        switchTab('camera');
        break;
      case 'shoot-for-breed': {
        const bid = target.dataset.breedId;
        ui.previewImage = getCurrentPreset().image;
        ui.previewImages = [ui.previewImage];
        ui.previewAi = buildAiForPhoto(false, bid);
        ui.mintName = ui.previewAi.suggestedName;
        ui.mintBreedId = bid;
        ui.mintOpen = true;
        ui.activeTab = 'camera';
        ui.viewStack = [{ name: 'capture-preview', params: {} }];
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
        showToast('已呼起微信转发，等待群友领取换卡');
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
        showToast('已开始打包全部原图与猫咪护照 PDF');
        break;
    }
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (form.dataset.action === 'save-edit-story') {
      e.preventDefault();
      const ph = dataState.photos.find((p) => p.id === form.dataset.photoId);
      if (!ph) return;
      const fd = new FormData(form);
      ph.date = fd.get('date') || ph.date;
      ph.milestone = fd.get('milestone') || '';
      ph.note = (fd.get('note') || '').trim();
      saveState();
      ui.modal = null;
      render();
      showToast(ph.milestone === '🏥 疫苗/体检' ? '故事已更新并同步至猫咪护照 🛂' : '故事已更新');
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
      ui.previewImages = results;
      ui.previewImage = results[0];
      ui.previewMediaType = results.length > 1 ? 'collage' : 'photo';
      ui.previewDate = formatToday();
      ui.previewAi = buildAiForPhoto(true);
      ui.previewCaption = '';
      ui.previewMilestone = '普通日常';
      ui.mintName = ui.previewAi.suggestedName;
      ui.mintBreedId = ui.previewAi.breedId;
      ui.mintOpen = false;
      ui.activeTab = 'camera';
      ui.viewStack = [{ name: 'capture-preview', params: {} }];
      render();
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
    ui.activeMemoryId = null;
    ui.mode = 'interactive';
    switchTab('camera');
    showToast('已重置演示数据');
  });

  render();
})();
