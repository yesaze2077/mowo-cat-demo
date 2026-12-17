// Web 演示的本机照片库。记录中只持久化稳定键，原文件不用于显示、分享或猫卡。
const PhotoStore = (() => {
  let db;
  const byUrl = new Map(),
    byKey = new Map();
  const id = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  function register(item) {
    const { key, preview, size, quality, hash } = item;
    const url = URL.createObjectURL(preview);
    byKey.set(key, url);
    byUrl.set(url, { key, size, quality, hash });
    return url;
  }
  function transact(mode, fn) {
    return new Promise((resolve, reject) => {
      if (!db) return reject(Error('本机存储不可用'));
      const tx = db.transaction('media', mode);
      tx.oncomplete = () => resolve(result?.result);
      tx.onabort = () => reject(tx.error);
      const result = fn(tx.objectStore('media'));
    });
  }
  async function open() {
    if (!indexedDB) return;
    db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('mowo_photo_library', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('media', { keyPath: 'key' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await refresh();
  }
  async function refresh() {
    if (!db) return;
    await transact('readonly', (store) => {
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (!byKey.has(cursor.key)) register(cursor.value);
          cursor.continue();
        }
      };
    });
  }
  const restore = (_, value) => byKey.get(value) || value;
  const persist = (_, value) => byUrl.get(value)?.key || value;
  const meta = (src) => byUrl.get(src);
  async function put(items, quality) {
    const files = items.map(({ file, preview, hash }) => ({
      key: 'mowo:photo:' + id(),
      hash,
      preview,
      quality,
      original: quality === '原图' ? file : null,
      size: (quality === '原图' ? file : preview).size
    }));
    await transact('readwrite', (store) => {
      files.forEach((f) => store.put(f));
    });
    return files.map(register);
  }
  async function remove(urls) {
    if (!urls.length || !db) return;
    await transact('readwrite', (store) => {
      urls.forEach((url) => {
        if (meta(url)) store.delete(meta(url).key);
      });
    });
    for (const url of urls) {
      byKey.delete(meta(url)?.key);
      byUrl.delete(url);
      URL.revokeObjectURL(url);
    }
  }
  // 只取 JPEG Exif 的 DateTimeOriginal，不能把文件修改日或转发日当成拍摄日。
  function taken(bytes) {
    try {
      const v = new DataView(bytes);
      if (v.getUint16(0) !== 0xffd8) return '';
      for (let p = 2; p + 12 < v.byteLength && v.getUint8(p) === 255; ) {
        const tag = v.getUint16(p),
          len = v.getUint16(p + 2);
        if (len < 2 || tag === 0xffda) break;
        if (tag === 0xffe1 && v.getUint32(p + 4) === 0x45786966) {
          const t = p + 10,
            little = v.getUint16(t) === 0x4949;
          const u16 = (i) => v.getUint16(t + i, little),
            u32 = (i) => v.getUint32(t + i, little);
          const find = (at, key) => {
            const end = at + 2 + 12 * u16(at);
            for (let i = at + 2; i < end; i += 12) if (u16(i) === key) return u32(i + 8);
          };
          const exif = find(u32(4), 0x8769),
            at = exif && find(exif, 0x9003);
          if (!at) break;
          const date = new TextDecoder().decode(new Uint8Array(bytes, t + at, 10)).replaceAll(':', '-');
          if (/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).toISOString().startsWith(date)) return date;
        }
        p += 2 + len;
      }
    } catch (_) {
      /* 缺失或损坏的日期交给用户补录。 */
    }
    return '';
  }
  async function prepare(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1920 / Math.max(img.naturalHeight, img.naturalWidth));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const preview = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (!preview) throw Error();
      const bytes = await file.arrayBuffer();
      const hash = crypto.subtle
        ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (n) =>
            n.toString(16).padStart(2, '0')
          ).join('')
        : '';
      return { file, hash, preview, date: taken(bytes), url: URL.createObjectURL(preview) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function read(src) {
    if (meta(src)) {
      const item = await transact('readonly', (store) => store.get(meta(src).key));
      return item.original || item.preview;
    }
    const response = await fetch(src);
    if (!response.ok) throw Error('图片不可用');
    return response.blob();
  }
  const download = (blob, name) => {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  // 无依赖的 ZIP Store。图片不二次压缩，清单与原件放在同一个包中。
  const table = Uint32Array.from({ length: 256 }, (_, i) => {
    for (let k = 0; k < 8; k++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
    return i;
  });
  async function zip(files) {
    const parts = [],
      dir = [];
    let offset = 0;
    const bytes = (...args) => {
      const b = [];
      for (const [n, len] of args) for (let i = 0; i < len; i++) b.push((n >>> (i * 8)) & 255);
      return new Uint8Array(b);
    };
    for (const { name, blob } of files) {
      if (offset + blob.size >= 0xffffffff || files.length >= 65535) throw Error('请分批导出');
      let crc = -1;
      for (const x of new Uint8Array(await blob.arrayBuffer())) crc = (crc >>> 8) ^ table[(crc ^ x) & 255];
      const path = new TextEncoder().encode(name);
      const info = bytes(
        [20, 2],
        [2048, 2],
        [0, 4],
        [33, 2],
        [~crc, 4],
        [blob.size, 4],
        [blob.size, 4],
        [path.length, 2],
        [0, 2]
      );
      parts.push(bytes([0x04034b50, 4]), info, path, blob);
      dir.push(bytes([0x02014b50, 4], [20, 2]), info, new Uint8Array(10), bytes([offset, 4]), path);
      offset += 30 + path.length + blob.size;
    }
    const size = dir.reduce((sum, b) => sum + b.length, 0);
    const end = bytes(
      [0x06054b50, 4],
      [0, 4],
      [files.length, 2],
      [files.length, 2],
      [size, 4],
      [offset, 4],
      [0, 2]
    );
    return new Blob([...parts, ...dir, end], { type: 'application/zip' });
  }
  return {
    id,
    open,
    refresh,
    restore,
    persist,
    meta,
    prepare,
    put,
    read,
    remove,
    download,
    zip,
    clear: () => remove([...byUrl.keys()])
  };
})();
