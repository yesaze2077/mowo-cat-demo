// 猫咪档案只读取主人的 records。旧版手填的照护资料仍留在猫咪名下。
const CatArchive = (() => {
  const kinds = ['体重', '疫苗', '驱虫', '就医'];
  const careFields = [
    ['diet', '饮食习惯'], ['personality', '性格喜好'], ['avoid', '禁忌事项'],
    ['careNote', '日常清洁'], ['vetHospital', '常去医院'], ['contact', '紧急联系']
  ];
  // 仅允许这四项输出，私有字段即使调整排列顺序也不会进入图片。
  const sharedFields = careFields.filter(([key]) => ['diet','personality','avoid','careNote'].includes(key));
  const isHealth = value => /健康记录|体重|疫苗|驱虫|就医|体检/.test(value || '');
  function kindOf(record) {
    if (kinds.includes(record.healthType)) return record.healthType;
    const text = record.milestone || record.title || '';
    if (/体检|就医/.test(text)) return '就医';
    if (/驱虫/.test(text)) return '驱虫';
    if (/体重/.test(text)) return '体重';
    return /疫苗|猫三联|狂犬/.test(text) ? '疫苗' : '就医';
  }

  // 仅在下次正常保存时写回本地。历史体重没有测量日期，不能当作今天的新测量。
  function migrate(state, me) {
    for (const r of state.records) {
      if (!isHealth(r.milestone) && !isHealth(r.healthType)) continue;
      r.visibility = 'private';
      r.healthType = kindOf(r);
      if (r.id === 'ph_vac_1' && r.title === '🏥 疫苗/体检记录') r.title = '年度体检';
      r.milestone = r.healthType;
    }
    for (const cat of state.cats) {
      const pp = cat.passport;
      if (cat.ownership !== 'owned' || !pp) continue;
      const append = (suffix, type, date, title, body, weightKg = null) => {
        const id = `legacy_${cat.id}_${suffix}`;
        if (state.records.some(r => r.id === id || (r.authorId === me.id &&
          r.catIds.includes(cat.id) && r.healthType === type && r.date === date &&
          r.title === title && r.body === body && (r.weightKg ?? null) === weightKg))) return;
        state.records.push({
          id, authorId: me.id, authorName: me.nickname, authorAvatar: me.avatarText,
          catIds: [cat.id], title, body, date, milestone: type, healthType: type, weightKg,
          visibility: 'private', image: '', images: [], mediaType: 'photo', tags: [],
          comments: [], likes: 0, collects: 0, liked: false, collected: false
        });
      };
      (pp.vaccines || []).forEach((v, index) => {
        const type = /驱虫/.test(v.title) ? '驱虫' : /就医|体检/.test(v.title) ? '就医' : '疫苗';
        append('event_' + index, type, v.date || '', v.title || type, v.detail || '');
      });
      delete pp.vaccines;
      const text = String(pp.weight || '').trim();
      const match = text.match(/^(\d+(?:\.\d+)?)\s*(?:kg|公斤|千克)?$/i);
      if (match && +match[1] > 0) append('weight', '体重', '', '', '', Number(match[1]));
      else if (text && !['待补充', '未填写', '未知'].includes(text)) append('weight', '体重', '', '', text);
      delete pp.weight;
    }
    return state;
  }

  const weightText = r => r?.weightKg ? `${r.weightKg} kg` : '';
  const shortDate = d => d ? d.slice(5).replace('-', '.') : '日期未记';
  const fullDate = d => d ? d.replaceAll('-', '.') : '未填写';
  const photoX = cat => cat.portrait?.x ?? (cat.cover === './assets/cat-orange.jpg' ? 18 : 50);
  const serial = cat => 'NO.' + cat.serialNo.replace('CAT-', '');
  const icons = { 体重: 'scale', 疫苗: 'syringe', 驱虫: 'shield', 就医: 'health' };

  function create({ getCat, getBreed, records, mine, visiting, escapeHtml: esc, ico, renderCapsule,
    calcDaysTogether, calcCatAgeLabel, formatToday, photoData, showToast, saveState, popView }) {
    const owned = id => {
      const cat = getCat(id);
      return !visiting() && cat?.ownership === 'owned' ? cat : null;
    };
    const events = cat => records().filter(r => mine(r) && r.catIds.includes(cat.id) && kinds.includes(r.healthType))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const arrow = ico('right', 15);
    function head(title, action = '') {
      return `<div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
        <div class="wx-top-row archive-head">
          <button class="icon-btn-min" data-action="back" aria-label="返回">${ico('back',22)}</button>
          <strong>${esc(title)}</strong><div>${action}${renderCapsule()}</div>
        </div>`;
    }
    function row(action, label, icon, value = '', type = '') {
      return `<button class="archive-row" data-action="${action}" data-val="${type}">
        ${ico(icon,20)}<span>${label}</span><small>${esc(value)}</small>${arrow}
      </button>`;
    }
    function portrait(cat) {
      const pic = cat.portrait || {};
      return `<span class="id-portrait"><img src="${esc(pic.src || cat.cover)}" alt="${esc(cat.name)}"
        style="object-position:${photoX(cat)}% ${pic.y ?? 50}%; transform-origin:${photoX(cat)}% ${pic.y ?? 50}%; transform:scale(${pic.zoom || 1})"/></span>`;
    }
    function identity(cat) {
      const breed = getBreed(cat.breedId);
      const lines = Array.from({length:32}, (_,i) => `<ellipse rx="39" ry="79" transform="rotate(${i*5.625})"/>`).join('');
      return `<section class="identity-card" aria-label="猫咪身份证" style="--coat:${breed.coatColor || '#b7ab97'}">
        <svg aria-hidden="true" class="id-print" viewBox="-85 -85 170 170" fill="none" stroke="currentColor" stroke-width=".6">${lines}</svg>
        <header><b>${ico('catface',19)} MOWO</b><span>${esc(serial(cat))}</span></header>
        <div class="id-main">${portrait(cat)}
          <div><strong>${esc(cat.name)}</strong><span>${esc(breed.name.replace(/（.*?）/g,''))}</span>
            <span>${esc(cat.gender || '')}</span></div>
        </div>
        <footer><div>出生日期<b>${fullDate(cat.birthDate)}</b></div>
          <div>到家日期<b>${fullDate(cat.homeDate)}</b></div></footer>
      </section>`;
    }

    function home(cat) {
      const logs = events(cat);
      const days = calcDaysTogether(cat.homeDate);
      const age = calcCatAgeLabel(cat.birthDate);
      const metrics = cat.status === 'rainbow' ? ['在喵星'] : [age, days ? `相伴 ${days} 天` : ''];
      if(cat.adopted&&cat.firstRecordDate)metrics.unshift('初遇 '+fullDate(cat.firstRecordDate));
      const categories = kinds.map(kind => {
        const r = logs.find(item => item.healthType === kind);
        const summary = !r ? '未记录' : kind === '体重' ? weightText(r) || r.body : r.date ? fullDate(r.date) : '日期未记';
        return row('health-history', kind, icons[kind], summary, kind);
      }).join('');
      return head(`${cat.name}的档案`, '<button data-action="edit-identity">编辑</button>') +
        `<div class="phone-body archive-page" data-scroll-key="archive-${cat.id}">
          ${identity(cat)}
          <div class="id-stats">${metrics.filter(Boolean).map(m => `<span>${esc(m)}</span>`).join('')}</div>
          <section class="archive-section"><h3>健康管理</h3>${categories}</section>
          <section class="archive-section archive-links">
            ${row('daily-care', '日常照护', 'heart')}
            ${row('growth-album', '成长记录', 'album')}
          </section>
        </div>`;
    }

    function history(cat, type) {
      const list = events(cat).filter(r => r.healthType === type);
      const [latest, ...older] = list;
      const title = latest && (weightText(latest) || latest.title || type);
      let year = null;
      return head(type, `<button data-action="add-health" aria-label="添加${type}">${ico('plus',22)}</button>`) +
        `<div class="phone-body archive-page" data-scroll-key="history-${cat.id}-${type}">
          <div class="archive-who">${portrait(cat)}${esc(cat.name)}</div>
          ${!list.length ? `<div class="archive-empty">${ico(icons[type],38)}<strong>暂无${type}记录</strong>
            <button data-action="add-health">记录${type}</button></div>` : `
          <button class="health-summary" data-action="open-lightbox" data-record-id="${latest.id}">
            <span>${latest.date ? '最近一次' : type}</span>
            <strong>${esc(title)}</strong>
            <small>${latest.date ? fullDate(latest.date) : '日期未记'}</small>
            ${latest.body && latest.body !== title ? `<p>${esc(latest.body)}</p>` : ''}
            ${arrow}
          </button>
          ${older.length ? `<section class="archive-section history-list"><h3>历史记录</h3>
          ${older.map(r => {
            const y = r.date?.slice(0,4) || '';
            const group = y !== year && y ? `<h4>${esc(y)} 年</h4>` : '';
            year = y;
            const label = weightText(r) || r.title || r.body || type;
            return `${group}<button data-action="open-lightbox" class="history-event" data-record-id="${r.id}">
              <time>${shortDate(r.date)}</time><span>${esc(label)}</span>
              ${r.image ? `<img src="${esc(r.image)}" alt="" />` : ''}${arrow}</button>`;
          }).join('')}</section>` : ''}`}
        </div>`;
    }

    function detail(r) {
      const cat = owned(r.catIds[0]);
      if (!cat || !mine(r)) return '';
      return `<div class="overlay-mask" data-action="close-modal">
        <section class="sheet-white event-detail" role="dialog" aria-label="健康记录" data-stop="1">
          <div class="sheet-bar"></div>
          <header><span>${esc(cat.name)} · ${esc(r.healthType)}</span><button data-action="close-modal-btn" aria-label="关闭">${ico('close',21)}</button></header>
          <h2>${esc(weightText(r) || r.title || r.healthType)}</h2>
          <time>${r.date ? fullDate(r.date) : '日期未记'}</time>
          ${r.body ? `<p>${esc(r.body)}</p>` : ''}
          ${r.images.map(src => `<img src="${esc(src)}" alt="记录照片" />`).join('')}
          <footer><button data-action="open-edit-story" data-record-id="${r.id}">${ico('pen')}编辑记录</button>
          <button data-action="confirm-del-record" data-record-id="${r.id}">${ico('bin')}删除</button></footer>
        </section></div>`;
    }

    function field(label, input) {
      return `<label class="archive-field"><span>${label}</span>${input}</label>`;
    }
    const select = (key, value, items) => `<select name="${key}">${items.map(([v,label]) =>
      `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
    function editIdentity(cat) {
      const pic = cat.portrait || {};
      const sex = cat.gender?.match(/公|母/)?.[0];
      const sterilized = cat.gender?.match(/已绝育|未绝育/)?.[0];
      const range = (name, label, min, max, step, value) => `<label>${label}<input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}"/></label>`;
      const date = key => `<input type="date" name="${key}" max="${formatToday()}" value="${esc(cat[key] || '')}"/>`;
      const options = names => [['','未填写'], ...names.map(n => [n,n])];
      return head('编辑身份信息', '<button form="identityForm">保存</button>') + `
        <form class="phone-body archive-page archive-form" id="identityForm">
          <div class="portrait-editor"><div>${portrait(cat)}
            <label>更换照片<input type="file" accept="image/*" name="photo" aria-label="更换照片"/></label></div>
            <div>${range('zoom','缩放',1,3,0.01,pic.zoom || 1)}
              ${range('x','水平',0,100,1,photoX(cat))}
              ${range('y','垂直',0,100,1,pic.y ?? 50)}</div></div>
          ${field('名字', `<input name="name" ${CatAlbum.canName(cat)?'':'readonly'} value="${esc(cat.name)}" maxlength="16" required/>`)}
          ${field('品种', select('breedId', cat.breedId, [getBreed('unknown'), ...window.CAT_DATA.breeds].map(b => [b.id,b.name.replace(/（.*?）/g,'')])))}
          ${field('性别', select('sex', sex, options(['公','母'])))}
          ${field('绝育', select('sterilized', sterilized, options(['已绝育','未绝育'])))}
          ${field('出生日期', date('birthDate'))}
          ${field('到家日期', date('homeDate'))}
          ${field('状态', select('status', cat.status, [['alive','在身边'],['rainbow','在喵星']]))}
        </form>`;
    }

    function care(cat, editing) {
      const values = cat.passport || {};
      return head('日常照护', editing ? '<button form="careForm">保存</button>' : '<button data-action="edit-care">编辑</button>') +
        `<form class="phone-body archive-page care-page" id="careForm">
          <div class="archive-who">${portrait(cat)}${esc(cat.name)}</div>
          ${careFields.map(([key, label]) => editing
            ? `<label><strong>${label}</strong><textarea name="${key}" rows="2" maxlength="180" placeholder="未填写">${esc(values[key])}</textarea></label>`
            : `<div class="care-line"><strong>${label}</strong><p>${esc(values[key] || '未填写')}</p></div>`).join('')}
        </form>
        ${editing ? '' : `<div class="sticky-actions"><button class="btn-black" data-action="make-care-card">生成照护卡</button></div>`}`;
    }
    function handoff(cat) {
      const values = cat.passport || {};
      return head('照护卡') + `<div class="phone-body archive-page handoff-page">
        <div class="care-checks">${sharedFields.filter(([key]) => values[key]).map(([key,label]) =>
          `<label><input type="checkbox" name="${key}" checked/>${label}</label>`).join('')}</div>
        <img class="handoff-preview" alt="${esc(cat.name)}的照护卡"/>
        </div><div class="sticky-actions"><a class="btn-black save-care" download="MOWO-照护卡.png">保存图片</a></div>`;
    }

    // 预览与下载共用一张本地生成的图片。只接收名字及主人勾选的照护文字。
    function careImage(name, rows) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const font = (size, weight = 400) => { ctx.font = `${weight} ${size}px -apple-system, "PingFang SC", sans-serif`; };
      const wrap = (text, size) => {
        font(size);
        const lines = [];
        let line = '';
        for (const char of text.replace(/\s*\n\s*/g, ' ')) {
          if (ctx.measureText(line + char).width > 890) {
            lines.push(line);
            line = '';
          }
          line += char;
        }
        return [...lines, line];
      };
      const blocks = rows.map(([label,text]) => [label, wrap(text, 46)]);
      canvas.width = 1080;
      canvas.height = 388 + blocks.reduce((h,[,lines]) => h + 150 + 72 * lines.length, 0);
      ctx.fillStyle = '#fffdf9'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = '#786958'; font(36,700); ctx.fillText('MOWO',90,112);
      ctx.fillText('照护卡',865,112);
      ctx.fillStyle = '#211f1d'; font(84,700); ctx.fillText(name,90,244,895);
      let y = 315;
      for (const [label,lines] of blocks) {
        ctx.fillStyle = '#e1dacf'; ctx.fillRect(90,y,900,2);
        ctx.fillStyle = '#786958'; font(38,600); ctx.fillText(label,90,y+82);
        ctx.fillStyle = '#211f1d'; font(46);
        for (const line of lines) { y += 72; ctx.fillText(line,90,y+82,900); }
        y += 150;
      }
      return canvas.toDataURL('image/png');
    }

    function bind(root, page) {
      const cat = owned(page.params.catId);
      if (!cat) return;
      const form = root.querySelector('.archive-form, .care-page');
      function commit(patch) {
        const before = {...cat};
        Object.assign(cat,patch);
        if (!saveState()) {
          for (const key of Object.keys(patch)) if (!(key in before)) delete cat[key];
          Object.assign(cat,before);
          return showToast('保存失败，请检查本地空间');
        }
        popView();
        showToast('已保存');
      }
      if (page.name === 'edit-care') {
        form.onsubmit = e => {
          e.preventDefault();
          const pp = {...cat.passport};
          for (const [key] of careFields) pp[key] = form.elements[key].value.trim();
          commit({passport:pp});
        };
      }
      if (page.name === 'edit-identity') {
        const img = form.querySelector('img');
        const inputs = form.elements;
        let src = cat.portrait?.src || '';
        const adjust = () => {
          const position = `${inputs.x.value}% ${inputs.y.value}%`;
          img.style.objectPosition = img.style.transformOrigin = position;
          img.style.transform = `scale(${inputs.zoom.value})`;
        };
        form.querySelectorAll('input[type=range]').forEach(input => { input.oninput = adjust; });
        inputs.photo.onchange = async () => {
          const file = inputs.photo.files[0];
          if (!file) return;
          const url = URL.createObjectURL(file);
          const save = root.querySelector('[form=identityForm]');
          inputs.photo.disabled = save.disabled = true;
          try {
            const photo = new Image();
            photo.src = url;
            await photo.decode();
            if (!form.isConnected) return;
            src = photoData(photo, photo.width, photo.height);
            img.src = src;
            inputs.x.value = inputs.y.value = 50;
            inputs.zoom.value = 1;
            adjust();
          } catch (_) {
            if (form.isConnected) showToast('照片读取失败');
          } finally {
            URL.revokeObjectURL(url);
            inputs.photo.disabled = save.disabled = false;
            inputs.photo.value = '';
          }
        };
        form.onsubmit = e => {
          e.preventDefault();
          if (inputs.photo.disabled) return;
          const name = CatAlbum.canName(cat) ? inputs.namedItem('name').value.trim() : cat.name;
          if (!name) return showToast('请填写名字');
          const birthDate = inputs.birthDate.value, homeDate = inputs.homeDate.value;
          if (birthDate && homeDate && homeDate < birthDate) return showToast('到家日期不能早于出生日期');
          const gender = [inputs.sex.value, inputs.sterilized.value].filter(Boolean).join(' · ');
          commit({name, birthDate, homeDate, gender, breedId: inputs.breedId.value,
            status: inputs.status.value, portrait: {src, x:+inputs.x.value, y:+inputs.y.value, zoom:+inputs.zoom.value}});
        };
      }
      if (page.name === 'care-card') {
        const preview = root.querySelector('.handoff-preview');
        const save = root.querySelector('.save-care');
        const sync = () => {
          const rows = sharedFields.filter(([key]) => root.querySelector(`.care-checks [name="${key}"]`)?.checked)
            .map(([key,label]) => [label, cat.passport[key]]);
          preview.hidden = !rows.length;
          if (rows.length) {
            preview.src = careImage(cat.name, rows);
            save.href = preview.src;
          } else {
            preview.removeAttribute('src');
            save.removeAttribute('href');
          }
        };
        root.querySelector('.care-checks').onchange = sync;
        sync();
      }
    }
    const pages = {
      'cat-passport': home, 'health-history': history, 'edit-identity': editIdentity,
      'daily-care': cat => care(cat,false), 'edit-care': cat => care(cat,true), 'care-card': handoff
    };
    function renderPage({name, params}, board = false) {
      const cat = board ? getCat(params.catId) : owned(params.catId);
      if (cat?.ownership !== 'owned') return '<button class="empty-min" data-action="back">暂无猫咪档案</button>';
      return pages[name](cat,params.kind);
    }
    return { owned, detail, renderPage, bind, isPage: name => Object.hasOwn(pages,name),
      hasCare: cat => sharedFields.some(([key]) => cat.passport?.[key]?.trim()) };
  }
  return { migrate, create, isHealth, kinds, weightText };
})();
