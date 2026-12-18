// V19 本地演示：只存一份原卡和记录。切换身份时交换个人设置，收藏只引用原卡。
// 真实权限需要云端校验。本地演示身份不能作为登录凭证。
const CardStore = (() => {
  const base = 'u_me';
  const blank = './assets/card-default.svg';
  const fields = [
    'profile',
    'privacy',
    'familyMembers',
    'drafts',
    'roll',
    'testHistory',
    'library',
    'exchangeLogs',
    'followedAuthorIds',
    'followedCatIds',
    'collection',
    'interactions'
  ];
  const all = (s) => s.cats.concat(s.community);
  const raw = (s, id) => s.cats.find((c) => c.id === id) || s.community.find((c) => c.id === id);
  const owner = (s, c) => !!c && c.creatorId === s.active && s.cats.some((x) => x.id === c.id);
  const visible = (c) => !!c && c.publicEncounter === true;
  const eligible = (c) => visible(c) && c.ownership === 'encountered';
  const local = (s, id) => s.cats.find((c) => c.id === id);
  const has = (s, id) => s.collection.find((entry) => entry.id === id);
  const publicRecord = (r) =>
    !!r && r.visibility === 'public' && !CatArchive.isHealth(r.milestone) && !CatArchive.isHealth(r.healthType);
  const photoKey = (r, i) => r.photoKeys?.[i] || r.id + '_' + i;
  const photoIds = (r, i) => r.photoCats?.[photoKey(r, i)] || r.catIds;
  function allowedCover(s, c, src) {
    return (
      src === blank ||
      s.records.some(
        (r) =>
          publicRecord(r) &&
          !r.sourceName &&
          r.origin !== 'test' &&
          r.authorId === c.creatorId &&
          r.images?.some((url, i) => url === src && photoIds(r, i).includes(c.id))
      )
    );
  }
  const seedPhoto = (c, src) =>
    [...window.CAT_DATA.initialCats, window.CAT_DATA.incomingFriendGift].some(
      (a) => a.id === c.id && a.cover === src
    ) ||
    (c.id === 'community_calico' && src === './assets/encounter-3.jpg');
  function projected(s, c) {
    if (!visible(c)) return null;
    const { id, creatorId, firstRecorder, serialNo, name, breedId, publicEncounter } = c;
    const source = has(s, id)?.kind;
    let cover = c.publicCover || blank;
    if (!seedPhoto(c, cover) && !allowedCover(s, c, cover)) cover = blank;
    return {
      id,
      creatorId,
      firstRecorder,
      serialNo,
      name,
      breedId,
      publicEncounter,
      cover,
      ownership: 'friend',
      encounter: c.ownership === 'encountered',
      sourceLabel: { gift: '获赠', exchange: '交换', saved: '收藏' }[source] || '公开',
      aiMix: []
    };
  }
  const get = (s, id) => local(s, id) || projected(s, raw(s, id));
  const deck = (s) => [...s.cats, ...s.collection.map((a) => projected(s, raw(s, a.id))).filter(Boolean)];
  const serial = (n) => 'CAT-' + String(n).padStart(4, '0');
  function next(s) {
    const used = new Set(all(s).map((c) => c.serialNo));
    used.add(window.CAT_DATA.incomingFriendGift.serialNo);
    let n = s.nextSerial;
    while (used.has(serial(n))) n++;
    return n;
  }
  function migrate(s) {
    if (s.version === 19) return s;
    const seeds = [...window.CAT_DATA.initialCats, window.CAT_DATA.incomingFriendGift];
    const collection = [],
      originals = [],
      previous = s.cats;
    for (const original of [...previous, ...CatEncounter.community(s)]) {
      const c = { ...original };
      if (originals.some((x) => x.id === c.id)) continue;
      const seed = seeds.find((x) => x.id === c.id);
      const known = !!seed || c.id === 'community_calico';
      if (!c.creatorId)
        c.creatorId =
          seed?.creatorId ||
          (/^cat_\d{13}$/.test(c.id) &&
          c.ownership !== 'friend' &&
          c.firstRecorder === window.CAT_DATA.currentUser.nickname
            ? base
            : '');
      if (c.ownership === 'friend' && previous.includes(original)) {
        const log = s.exchangeLogs?.find((l) => l.serialNo === c.serialNo);
        collection.push({
          id: c.id,
          kind: log?.direction === '互换完成' ? 'exchange' : 'gift',
          date: log?.date || c.firstRecordDate
        });
      }
      if (c.ownership === 'friend' && known) {
        c.ownership = c.id === 'community_calico' ? 'encountered' : 'owned';
        c.fromFriend = null;
      }
      c.publicEncounter = !!c.creatorId && (c.publicEncounter ?? known);
      c.seedCover = !!known && (seed ? c.cover === seed.cover : c.cover === './assets/encounter-3.jpg');
      const preferred = c.publicCover || c.cover;
      c.publicCover =
        c.publicEncounter && (seedPhoto(c, preferred) || allowedCover(s, c, preferred)) ? preferred : blank;
      originals.push(c);
    }
    Object.assign(s, {
      version: 19,
      active: base,
      accounts: {},
      links: [],
      collection,
      interactions: {},
      cats: originals.filter((c) => c.creatorId === base),
      community: originals.filter((c) => c.creatorId !== base)
    });
    return s;
  }
  function select(s, id, profile) {
    if (id === s.active) return;
    const cards = all(s);
    s.interactions = Object.fromEntries(
      s.records
        .filter((r) => r.collected || r.liked)
        .map((r) => [r.id, { liked: !!r.liked, collected: !!r.collected }])
    );
    s.accounts[s.active] = Object.fromEntries(fields.map((k) => [k, s[k]]));
    const next = s.accounts[id] || {
      profile: { nickname: profile.nickname, city: profile.city, bio: profile.bio || '', catBadge: '' },
      privacy: { publicCards: true, stripExif: true },
      familyMembers: [],
      drafts: [],
      testHistory: [],
      exchangeLogs: [],
      followedAuthorIds: [],
      followedCatIds: [],
      collection: [],
      interactions: {}
    };
    for (const key of fields) s[key] = next[key];
    delete s.accounts[id];
    s.active = id;
    s.cats = cards.filter((c) => c.creatorId === id);
    s.community = cards.filter((c) => c.creatorId !== id);
    s.records = s.records.map((r) => ({ ...r, liked: false, collected: false, ...s.interactions[r.id] }));
  }

  // 每条关系只代表两个创作者确认的两张卡，绝不经由第三张卡自动传播。
  const involves = (l, id) => l.from === id || l.to === id;
  const other = (l, id) => (l.from === id ? l.to : l.from);
  const pair = (s, a, b) => s.links.find((l) => involves(l, a) && other(l, a) === b);
  const confirmed = (s, id) => s.links.filter((l) => l.status === 'confirmed' && involves(l, id));
  const accessible = (s, l) => [l.from, l.to].some((id) => local(s, id));
  const pending = (s) => s.links.filter((l) => l.status === 'waiting' && local(s, l.to));
  const token = (r, i) => JSON.stringify([r.id, photoKey(r, i)]);
  function allowed(s, card) {
    const photos = new Map();
    if (!visible(card)) return photos;
    for (const r of s.records) {
      if (!publicRecord(r) || r.sourceName || r.origin === 'test' || r.authorId !== card.creatorId) continue;
      r.images?.forEach((src, i) => {
        if (src && photoIds(r, i).includes(card.id))
          photos.set(token(r, i), { src, r, i, key: token(r, i), cat: card.id });
      });
    }
    return photos;
  }
  function clean(s) {
    const pool = new Map();
    const choices = (c) => {
      if (!pool.has(c.id)) pool.set(c.id, allowed(s, c));
      return pool.get(c.id);
    };
    return s.links.flatMap((l) => {
      const a = raw(s, l.from),
        b = raw(s, l.to);
      if (l.status === 'hidden' && a && b) return [l];
      if (!visible(a) || !visible(b) || a.creatorId === b.creatorId) return [];
      if (l.status !== 'confirmed') return eligible(a) && eligible(b) ? [l] : [];
      const picks = {};
      for (const c of [a, b]) picks[c.id] = [...new Set(l.picks[c.id] || [])].filter((k) => choices(c).has(k));
      return [{ ...l, picks }];
    });
  }
  function stories(s, id) {
    const found = new Map();
    for (const l of confirmed(s, id)) {
      for (const key of [id, other(l, id)]) {
        const list = allowed(s, raw(s, key));
        for (const t of l.picks[key] || []) if (list.has(t)) found.set(t, list.get(t));
      }
    }
    return [...found.values()].sort((a, b) => (b.r.date || '').localeCompare(a.r.date || ''));
  }
  // 返回下一组关系，调用方和其他状态一起原子保存。无效动作保留原值。
  function transition(s, a, b, action, keys = []) {
    const mine = local(s, a),
      peer = raw(s, b),
      existing = pair(s, a, b);
    if (!mine || !peer || mine.creatorId === peer.creatorId || !visible(peer)) return null;
    if (action === 'hide' && !existing && mine.ownership === 'encountered' && eligible(peer))
      return [...s.links, { from: a, to: b, status: 'hidden', picks: {} }];
    if (!visible(mine)) return null;
    if (!existing) {
      if (!eligible(mine) || !eligible(peer) || !['send', 'hide'].includes(action)) return null;
      return [...s.links, { from: a, to: b, status: action === 'send' ? 'waiting' : 'hidden', picks: {} }];
    }
    const rest = s.links.filter((l) => l !== existing);
    if (existing.status === 'waiting') {
      if (action === 'cancel' && existing.from === a) return rest;
      if (existing.to === a && ['accept', 'decline'].includes(action))
        return [...rest, { ...existing, status: action === 'accept' ? 'confirmed' : 'hidden' }];
    }
    if (existing.status === 'confirmed') {
      if (action === 'separate') return rest;
      if (action === 'choose') {
        const list = allowed(s, mine);
        if (keys.some((k) => !list.has(k))) return null;
        return [...rest, { ...existing, picks: { ...existing.picks, [a]: [...new Set(keys)] } }];
      }
    }
    return null;
  }
  function updatePhotoLinks(s, keys, id, remove = false) {
    const c = raw(s, id);
    if (!remove && !owner(s, c)) return null;
    const chosen = new Set(keys);
    let hits = 0;
    const records = s.records.map((r) => {
      if (
        r.authorId !== s.active ||
        CatArchive.isHealth(r.milestone) ||
        CatArchive.isHealth(r.healthType) ||
        !r.images?.length
      )
        return r;
      const links = {};
      let touched = false;
      r.images.forEach((src, i) => {
        const current = photoIds(r, i);
        const on = chosen.has(token(r, i));
        if (on) {
          hits++;
          touched = true;
        }
        links[photoKey(r, i)] = on
          ? remove
            ? current.filter((x) => x !== id)
            : [...new Set([...current, id])]
          : current;
      });
      if (!touched) return r;
      return { ...r, photoCats: links, catIds: [...new Set(Object.values(links).flat())] };
    });
    if (!hits || hits !== chosen.size) return null;
    const drafts = s.drafts.map((d) => {
      const r = records.find((r) => r.id === d.recordId);
      if (!r || s.records.includes(r)) return d;
      return { ...d, catIds: r.catIds };
    });
    return { records, drafts };
  }
  return {
    seedPhoto,
    publicRecord,
    blank,
    raw,
    owner,
    visible,
    eligible,
    local,
    has,
    get,
    projected,
    deck,
    serial,
    next,
    migrate,
    select,
    token,
    allowedCover,
    allowed,
    clean,
    stories,
    transition,
    updatePhotoLinks,
    involves,
    other,
    pair,
    confirmed,
    accessible,
    pending
  };
})();
