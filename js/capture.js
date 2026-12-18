// 待选照片属于当前体验身份。只有保存或发布成功，才将对应帧从本次拍摄移入 records。
const CatCapture = (() => {
  function remaining(roll, frames) {
    const used = new Set(frames.filter(Boolean).map(f => f.id));
    return roll.filter(f => !used.has(f.id)).map(f => ({ ...f, on: true }));
  }

  // 同一张示例图可以拍多次，逐图关联和移除都按帧 ID，不用图片 URL 去重。
  function assignPhotos(record, frames, initialCats, newKey) {
    const extra = record.catIds.filter(id => !initialCats.includes(id));
    // 草稿也可能引用已私密归档的帧。新帖必须有独立的相册键。
    record.photoKeys = record.images.map(() => newKey());
    record.photoCats = Object.fromEntries(record.photoKeys.map((key, i) => {
      const cat = frames[i]?.cat;
      const ids = frames[i] ? [...(cat ? [cat] : []), ...extra] : record.catIds;
      return [key, [...new Set(ids.filter(id => record.catIds.includes(id)))]];
    }));
    record.catIds = [...new Set(Object.values(record.photoCats).flat())];
  }

  function create(api) {
    const { ui, state, album, encounter, ico, escapeHtml: h, render, renderCapsule, pushView,
      popView, switchTab, getCat, formatToday, editRecord, showToast: toast } = api;
    const roll = () => state().roll || [];
    const selected = () => roll().filter(f => f.on);
    const local = id => CardStore.local(state(), id);
    const page = () => ui.viewStack.at(-1);
    const current = () => roll()[ui.frameIndex] || roll().at(-1);
    const mode = () => ui.captureMode;
    const button = (key, label, cls = '', attrs = '') =>
      `<button type="button" data-action="cap-${key}" class="${cls}" ${attrs}>${label}</button>`;
    const img = src => `<img alt="" src="${h(src)}">`;
    const check = on => `<span class="cap-check">${on ? ico('check', 15) : ''}</span>`;
    const frame = (src, date) => ({
      id: PhotoStore.id(), src, date: date || (ui.meet?.past
        ? new Date(Date.parse(formatToday()) - 7 * 86400000).toISOString().slice(0, 10) : formatToday()),
      on: true, cat: local(ui.shootCat)?.id, zone: ui.meet?.zone || ''
    });

    // 拍摄不重建 video，也不替换快门节点。编码时继续接收快门，按拍摄顺序入库。
    let pending = 0, queue = Promise.resolve();
    const busy = () => pending || ui.importing;
    function append(frames) {
      const next = [...roll(), ...frames];
      if (!album.save({ roll: next })) return false;
      ui.frameIndex = next.length - 1;
      return true;
    }
    function feedback() {
      const dock = document.querySelector('#appRoot .cap-dock');
      if (!dock) return;
      dock.querySelector('.cam-quick-row').innerHTML = quick();
      dock.querySelector('.cap-recent').innerHTML = recent();
    }
    function snap(sample, video) {
      const dock = document.querySelector('#appRoot .cap-dock');
      if (!dock) return;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        dock.querySelector('.cam-shutter-ring span').animate(
          [{ transform:'scale(.82)' }, { transform:'scale(1)' }], {duration:160});
      }
      if (!video) {
        if (!append([frame(sample)])) return;
        const preview = document.querySelector('#appRoot .cam-bg-img.sample');
        if (ui.meet && ui.meet.shot < 3 && sample === encounter.sample()) {
          ui.meet.shot = (ui.meet.shot + 1) % 3;
          preview.src = encounter.sample();
        } else if (!ui.shootCat && !ui.meet) {
          ui.presetIdx = (ui.presetIdx + 1) % window.CAT_DATA.cameraPresets.length;
          preview.src = window.CAT_DATA.cameraPresets[ui.presetIdx].image;
        }
        return feedback();
      }
      const owner = state().active, f = frame(''), canvas = api.photoCanvas(video, video.videoWidth, video.videoHeight, ui.facing === 'user');
      const encoded = new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      pending++;
      queue = queue.then(async () => {
        const preview = await encoded;
        if (!preview) throw Error();
        const urls = await PhotoStore.put([{ preview }], '高清');
        f.src = urls[0];
        if (owner !== state().active || !append([f])) await PhotoStore.remove(urls);
      }).catch(() => toast('照片未保存，请检查本机空间')).finally(() => {
        pending--;
        feedback();
      });
    }
    async function importFiles(files) {
      const items = [], owner = state().active;
      try {
        for (const file of files) items.push(await PhotoStore.prepare(file));
        const urls = await PhotoStore.put(items, '高清');
        const frames = urls.map((src, i) => frame(src, items[i].date));
        if (owner !== state().active || !append(frames)) {
          await PhotoStore.remove(urls);
          return;
        }
        if (mode() === '发猫记') return compose(frames, true);
        review(mode() === '识猫卡');
      } finally {
        items.forEach(item => URL.revokeObjectURL(item.url));
      }
    }
    function review(scan = false) {
      if (!roll().length) return;
      ui.frameIndex = roll().length - 1;
      pushView('capture');
      if (scan) encounter.scan(current());
    }
    function link(id, cat) {
      if ((cat && !local(cat)) || current()?.id !== id || page()?.name !== 'capture') return;
      if (!album.save({roll: roll().map(f => f.id === id ? {...f, cat} : f)})) return;
      ui.modal = null;
      render();
      toast(cat ? '已关联' + getCat(cat).name : '已解除关联');
    }
    function save() {
      const frames = selected();
      if (!frames.length) return toast('请选择照片');
      const records = frames.map(f => {
        const rec = album.record(f.src, f.date, local(f.cat) ? [f.cat] : [], state().active);
        if (f.zone) rec.zone = f.zone;
        return rec;
      });
      if (!album.save({ records: [...records, ...state().records], roll: remaining(roll(), frames) })) return;
      ui.albumCatId = 'all';
      ui.albumView = 'photos';
      switchTab('album');
      toast('已私密保存 · ' + frames.length + ' 张');
    }
    function compose(frames, publish) {
      if (!frames.length) return toast('请选择照片');
      if (frames.length > 4) return pushView('shortlist', { ids: frames.map(f => f.id), chosen: [], publish });
      const cats = [...new Set(frames.map(f => f.cat).filter(local))];
      editRecord({ images: frames.map(f => f.src), cats, captured: true, publish, frames });
    }
    function recent(thumb) {
      const n = roll().length;
      return n ? button('review', img(roll().at(-1).src) + `<b>${n}</b>`, 'cam-album-thumb cap-count',
        `aria-label="本次拍摄 ${n} 张"`)
        : button('import', thumb ? img(thumb) : ico('album'), 'cam-album-thumb', 'aria-label="从相册选图"');
    }
    function quick() {
      const n = roll().length;
      const next = mode() === '识猫卡' ? '去识别' : mode() === '发猫记' ? '去选片' : '下一步';
      return `${!n && !ui.live && !ui.shootCat ? encounter.launcher() : ''}
        <button class="cam-glass-pill call" data-action="play-cat-call">${ico('call', 17)}呼猫声</button>
        ${n ? button('next',next + ico('right',16),'cap-next') : ''}`;
    }
    function modes() {
      return button('menu', ico(mode() === '识猫卡' ? 'scan' : mode() === '发猫记' ? 'pen' : 'camera',16)
        + mode() + ico('down',14), 'cam-glass-pill', 'aria-label="切换用途"');
    }
    function sheet() {
      const row = (action, icon, label) => button(action, ico(icon,21)+label+ico('right',15),'cap-row');
      const remove = ui.modal.type === 'cap-remove';
      const linked = ui.modal.type === 'cap-linked';
      return `<div class="overlay-mask" data-action="close-modal">
        <section class="sheet-white cap-sheet" data-stop="1" role="dialog" aria-label="${remove?'移除照片':linked?'关联猫咪':'选择用途'}">
          <div class="sheet-bar"></div>
          ${remove ? `<h3>移除第 ${ui.frameIndex + 1} 张照片？</h3>${button('remove','移除','cap-solid')}`
            : linked ? row('recognize','scan','重新识别') + row('unlink','close','解除关联')
            : row('camera','camera',roll().length ? '继续拍摄 · ' + roll().length : '拍照') +
              row('import','album','选照片') + row('identify','scan','识猫卡') + row('social','pen','发猫记')}
          <button class="cap-cancel" data-action="close-modal-btn">取消</button>
        </section></div>`;
    }
    function header(title, extra = '') {
      return `<div class="wx-statusbar"><span>18:08</span><span>5G 100%</span></div>
        <div class="wx-top-row cap-head">${button('back',ico('back',22),'icon-btn-min','aria-label="返回"')}
        <strong>${title}</strong>${extra}${renderCapsule(false)}</div>`;
    }
    function screen() {
      if (page().name === 'shortlist') {
        const {ids, chosen, publish} = page().params;
        const byId = new Map(roll().map(f => [f.id,f]));
        return `<div class="cap-page">${header(publish?'选片发猫记':'选片写记录')}
          <div class="cap-grid">${ids.map((id,i) => button('pick',img(byId.get(id).src)+check(chosen.includes(id)),'',
            `data-id="${id}" aria-label="第 ${i+1} 张" aria-pressed="${chosen.includes(id)}"`)).join('')}</div>
          <div class="cap-bar">${button('back','返回')}${button('compose','下一步 · '+chosen.length+' / 4','cap-solid',chosen.length?'':'disabled')}</div></div>`;
      }
      const f = current(), n = roll().length, count = selected().length;
      const cat = local(f.cat);
      return `<div class="cap-page">${header('本次拍摄 · ' + n, button('discard','移除','','aria-label="移除当前照片"'))}
        <div class="cap-hero">${img(f.src)}<span>${ui.frameIndex+1} / ${n}</span>
          ${button('scan', ico('scan',18)+h(cat?.name || '识猫卡'),'cap-scan')}
          ${button('toggle',ico(f.on?'check':'plus',17)+(f.on?'已选':'选中'),'','aria-pressed="'+f.on+'"')}
        </div>
        <div class="cap-line">${button('back',ico('camera',18)+'继续拍摄')}${button('all', count===n?'取消全选':'全选')}</div>
        <div class="cap-strip">${roll().map((item,i) => button('frame',img(item.src)+check(item.on),
          item===f?'focused':'',`data-i="${i}" aria-label="第 ${i+1} 张" aria-pressed="${item.on}"`)).join('')}</div>
        <div class="cap-line">${button('note',ico('pen',18)+'写记录')}<small>已选 ${count} 张</small></div>
        <div class="cap-bar">${button('save',ico('lock',17)+'私密保存',mode()==='发猫记'?'':'cap-solid')}
          ${button('post',ico('send',17)+'发猫记',mode()==='发猫记'?'cap-solid':'')}</div>
      </div>`;
    }

    function bind(root) {
      const strip = root.querySelector('.cap-strip');
      if (strip) {
        const focus = strip.querySelector('.focused');
        strip.scrollLeft = focus.offsetLeft - strip.offsetLeft - (strip.clientWidth - focus.clientWidth) / 2;
        const hero = root.querySelector('.cap-hero');
        let start;
        hero.ontouchstart = e => { start = e.touches[0].clientX; };
        hero.ontouchend = e => {
          const delta = e.changedTouches[0].clientX - start;
          if (Math.abs(delta) < 45) return;
          ui.frameIndex = Math.max(0, Math.min(roll().length - 1, ui.frameIndex - Math.sign(delta)));
          render();
        };
      }
    }
    function action(a, target, event) {
      if (busy()) return toast('照片处理中');
      const f = current();
      const menu = ui.modal?.type === 'cap-menu';
      ui.modal = null;
      switch (a) {
        case 'menu': ui.modal = {type:'cap-menu'}; break;
        case 'camera': ui.captureMode = '拍照'; break;
        case 'identify':
          ui.captureMode = '识猫卡';
          if (f) return review(true);
          break;
        case 'social':
          ui.captureMode = '发猫记';
          if (f) return selected().length > 4 ? compose(selected(), true) : review();
          render();
          document.getElementById('realFileInput').click();
          return;
        case 'import':
          if (menu) {
            ui.captureMode = '拍照';
            render();
          }
          document.getElementById('realFileInput').click();
          return;
        case 'next':
          if (mode() === '发猫记' && selected().length > 4) return compose(selected(), true);
          return review(mode() === '识猫卡');
        case 'review': return review();
        case 'back': return popView();
        case 'scan':
          if (!local(f.cat)) return encounter.scan(f);
          ui.modal = {type:'cap-linked'};
          break;
        case 'unlink': return link(f.id, null);
        case 'recognize': return encounter.scan(f);
        case 'toggle': f.on = !f.on; break;
        case 'all': {
          const on = selected().length < roll().length;
          roll().forEach(item => item.on = on);
          break;
        }
        case 'frame': {
          const i = Number(target.dataset.i);
          const item = roll()[i];
          if (event.target.closest('.cap-check') || item === f || !item.on) item.on = !item.on;
          ui.frameIndex = i;
          break;
        }
        case 'discard': ui.modal = {type:'cap-remove'}; break;
        case 'remove': {
          const next = roll().filter(item => item.id !== f.id);
          if (!album.save({roll: next})) return;
          if (PhotoStore.meta(f.src) && !JSON.stringify(state()).includes(f.src)) {
            PhotoStore.remove([f.src]).catch(() => toast('本机照片清理失败'));
          }
          ui.frameIndex = Math.max(0, Math.min(ui.frameIndex, next.length - 1));
          if (!next.length) return popView();
          break;
        }
        case 'save': return save();
        case 'note':
        case 'post': return compose(selected(), a === 'post');
        case 'pick': {
          const { chosen } = page().params;
          const id = target.dataset.id;
          if (chosen.includes(id)) chosen.splice(chosen.indexOf(id),1);
          else if (chosen.length === 4) return toast('最多选 4 张');
          else chosen.push(id);
          const y = target.parentNode.scrollTop;
          render();
          document.querySelector('#appRoot .cap-grid').scrollTop = y;
          return;
        }
        case 'compose': {
          const { chosen, publish } = page().params;
          return compose(chosen.map(id => roll().find(item => item.id === id)),publish);
        }
      }
      render();
      if (['toggle','frame','all'].includes(a) && !api.saveSelection()) toast('选择未保存，请检查本机空间');
    }
    return { roll, snap, link, screen, bind, quick, recent, modes, sheet, action, busy, importFiles };
  }
  return {create, remaining, assignPhotos};
})();
