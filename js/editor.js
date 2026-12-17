/*
 * editor.js — turnuva düzenleme sayfası (duzenle.html).
 *
 * Adayları ekler, siler, sıralar; her adaya görsel, video ve logo yükler.
 * Dosyalar sunucu üzerinden media/ klasörüne kaydedilir, turnuva
 * data/tournament.json dosyasına yazılır. Kaydedince açık sahne, panel ve
 * kumanda sayfaları kendiliğinden yenilenir.
 *
 * Sunucu yoksa (ör. statik barındırma) düzenleme yine yapılır; "JSON indir" ile
 * dosya alınır ve elle data/tournament.json olarak kaydedilir.
 */
(async function () {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const PIN_KEY = 'kapisma:pin';
  const MEDIA_FIELDS = [
    { key: 'image', label: 'Görsel', accept: 'image/*', kind: 'image' },
    { key: 'video', label: 'Video', accept: 'video/mp4,video/webm,video/*', kind: 'video' },
    { key: 'logo', label: 'Logo', accept: 'image/png,image/webp,image/svg+xml,image/*', kind: 'image' },
  ];
  const UI_FIELDS = [
    { key: 'logo', label: 'Etkinlik logosu', hint: 'sahnenin sol üstünde', accept: 'image/*', kind: 'image' },
    { key: 'vs', label: 'VS görseli', hint: '"VS" yazısının yerine', accept: 'image/*', kind: 'image' },
    { key: 'qr', label: 'Oylama QR kodu', hint: 'seyirci oylaması ekranında', accept: 'image/*', kind: 'image' },
  ];

  let doc = null; // düzenlenen turnuva
  let savedIds = new Set(); // dosyada kayıtlı adaylar (id'leri sabit kalır)
  let server = { ok: false, local: false };
  let dirty = false;
  let hasResults = false;
  let savedOrder = '';

  // ---------- Yardımcılar ----------
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k);
    return e;
  }

  function slugify(name) {
    const map = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
    return (
      String(name || '')
        .toLocaleLowerCase('tr')
        .replace(/[çğıöşüâîû]/g, (c) => map[c])
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48)
    );
  }

  function uniqueId(base, self) {
    base = base || 'aday';
    const taken = new Set(doc.items.filter((x) => x !== self).map((x) => x.id));
    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }

  /** Dosya adından okunaklı aday adı: "the-last_of us.jpg" → "The last of us" */
  function nameFromFile(file) {
    const s = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : 'Yeni aday';
  }

  const isVideoFile = (f) => /^video\//.test(f.type) || /\.(mp4|m4v|webm|mov)$/i.test(f.name);
  const isImageFile = (f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(f.name);
  const shortName = (p) => (p ? decodeURIComponent(String(p).split('/').pop()) : '');

  let toastTimer = 0;
  function toast(text, isErr) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.toggle('err', !!isErr);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), isErr ? 5000 : 2600);
  }

  function setDirty(v = true) {
    dirty = v;
    $('#btnSave').classList.toggle('pulse', dirty);
    $('#btnSave').textContent = dirty ? 'Kaydet •' : 'Kaydet';
  }

  function headers(extra) {
    const hd = { ...(extra || {}) };
    try {
      const pin = localStorage.getItem(PIN_KEY);
      if (pin) hd['X-Pin'] = pin;
    } catch {
      /* yok say */
    }
    return hd;
  }

  async function api(pathname, opts = {}) {
    const r = await fetch(pathname, { cache: 'no-store', ...opts, headers: headers(opts.headers) });
    if (r.status === 403) {
      const pin = window.prompt('Bu bilgisayar sunucunun çalıştığı bilgisayar değil. Kumanda PIN\'ini girin:');
      if (pin) {
        try {
          localStorage.setItem(PIN_KEY, pin.trim());
        } catch {
          /* yok say */
        }
        return api(pathname, opts);
      }
      throw new Error('PIN gerekli');
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) throw new Error(d.error || `HTTP ${r.status}`);
    return d;
  }

  /** Dosyayı media/ klasörüne yükler; ilerlemeyi onProgress(0..1) ile bildirir. Dönüş: "media/ad.jpg". */
  function upload(file, onProgress) {
    return new Promise((resolve, reject) => {
      if (!server.ok) return reject(new Error('Dosya yüklemek için sunucu gerekli (node server.js).'));
      const xhr = new XMLHttpRequest();
      xhr.open('POST', 'api/admin/upload?name=' + encodeURIComponent(file.name));
      for (const [k, v] of Object.entries(headers())) xhr.setRequestHeader(k, v);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
      xhr.onload = () => {
        let d = {};
        try {
          d = JSON.parse(xhr.responseText);
        } catch {
          /* yok say */
        }
        if (xhr.status === 403) return reject(new Error('PIN gerekli: sayfayı yenileyip PIN girin.'));
        if (xhr.status !== 200 || !d.ok) return reject(new Error(d.error || `HTTP ${xhr.status}`));
        resolve(d.path);
      };
      xhr.onerror = () => reject(new Error('Bağlantı hatası'));
      xhr.send(file);
    });
  }

  // ---------- Yükleme ----------
  function normalizeDoc(data) {
    const d = data && typeof data === 'object' ? JSON.parse(JSON.stringify(data)) : {};
    let items = Array.isArray(d.items) ? d.items : Array.isArray(d.games) ? d.games : [];
    items = items.filter((x) => x && typeof x === 'object').map((x) => ({ ...x, id: String(x.id || ''), name: String(x.name || x.id || '') }));
    // Elle yazılmış eşleşmeler varsa adayları o sıraya diz (editör sıraya göre eşleştirir)
    let notice = '';
    if (Array.isArray(d.matches) && d.matches.length) {
      const byId = new Map(items.map((x) => [x.id, x]));
      const ordered = [];
      for (const m of d.matches) for (const id of [m && m.a, m && m.b]) if (id && byId.has(id)) ordered.push(byId.get(id)), byId.delete(id);
      items = ordered.concat([...byId.values()]);
      const pairs = d.matches.length;
      const auto = Bracket.autoPairs(items).length;
      if (d.matches.some((m) => !m.b || !m.a) || pairs !== auto) {
        notice = 'Dosyada elle yazılmış eşleşmeler vardı. Düzenleme sayfası eşleşmeleri aday sırasından kurar; kaydederseniz baylar yeniden dağıtılır.';
      }
      // İlk tur temaları maç sırasıyla taşınır
      d.themes = { ...(d.themes || {}) };
      d.matches.forEach((m, i) => m && m.theme && !d.themes[i + 1] && (d.themes[i + 1] = m.theme));
    }
    for (const it of items) if (!it.id) it.id = slugify(it.name) || 'aday';
    return {
      notice,
      doc: {
        ...d,
        title: d.title || '',
        items,
        themes: d.themes && typeof d.themes === 'object' ? d.themes : {},
        roundNames: Array.isArray(d.roundNames) ? d.roundNames : [],
        ui: d.ui && typeof d.ui === 'object' ? d.ui : {},
      },
    };
  }

  function useDoc(data, info) {
    const { doc: d, notice } = normalizeDoc(data);
    doc = d;
    delete doc.games;
    delete doc.matches;
    savedIds = new Set(doc.items.map((x) => x.id));
    savedOrder = doc.items.map((x) => x.id).join('|');
    $('#title').value = doc.title;
    $('#votingUrl').value = doc.ui.votingUrl || '';
    $('#roundNames').value = doc.roundNames.join(', ');
    $('#fileInfo').textContent = info || '';
    renderAll();
    renderUiSlots();
    setDirty(false);
    if (notice) banner(notice);
  }

  function banner(text, kind) {
    const b = $('#banner');
    b.textContent = text;
    b.className = 'banner' + (kind ? ' ' + kind : '');
    b.classList.toggle('hidden', !text);
  }

  async function init() {
    try {
      const r = await fetch('api/info', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        server = { ok: !!d.ok, local: !!d.local };
      }
    } catch {
      server = { ok: false };
    }
    if (server.ok) {
      try {
        const d = await api('api/admin/tournament');
        hasResults = !!d.hasResults;
        useDoc(d.data || { title: '', items: [] }, d.example ? 'Örnek turnuva açık · kaydedince data/tournament.json oluşur' : d.file || 'yeni turnuva');
        if (d.example) banner('Bu, depoyla gelen örnek turnuva. Adayları değiştirip Kaydet\'e basın: kendi turnuvanız data/tournament.json olarak kaydedilir, örnek dosyaya dokunulmaz.', 'info');
        return;
      } catch (err) {
        banner('Turnuva dosyası okunamadı: ' + err.message, 'err');
      }
    }
    // Sunucu yok: statik dosyadan oku
    banner(
      'Sunucu bulunamadı: dosya yükleme ve doğrudan kaydetme kapalı. Düzenleyip "JSON indir" ile data/tournament.json olarak kaydedin; görselleri media/ klasörüne elle koyup adreslerini yazın. Tam özellik için: node server.js',
      'warn'
    );
    for (const f of ['data/tournament.json', 'data/ornek-turnuva.json']) {
      try {
        const r = await fetch(f, { cache: 'no-store' });
        if (r.ok) return useDoc(await r.json(), f);
      } catch {
        /* sıradaki */
      }
    }
    useDoc({ title: '', items: [] }, 'yeni turnuva');
  }

  // ---------- Aday kartları ----------
  const itemsEl = $('#items');
  const tpl = $('#itemTpl');

  function renderAll() {
    itemsEl.replaceChildren(...doc.items.map((it, i) => card(it, i)));
    $('#empty').classList.toggle('hidden', doc.items.length > 0);
    $('#count').textContent = doc.items.length ? `· ${doc.items.length}` : '';
    renderPairs();
  }

  function card(it, index) {
    const el = tpl.content.firstElementChild.cloneNode(true);
    el.dataset.id = it.id;
    $('.n', el).textContent = index + 1;
    const name = $('.name', el);
    name.value = it.name || '';
    name.addEventListener('input', () => {
      it.name = name.value;
      // Hiç kaydedilmemiş adayın id'si adını takip eder
      if (!savedIds.has(it.id)) {
        it.id = uniqueId(slugify(it.name), it);
        el.dataset.id = it.id;
      }
      $('.id', el).textContent = it.id;
      setDirty();
      renderPairs();
    });
    $('.id', el).textContent = it.id;
    $('.up', el).disabled = index === 0;
    $('.down', el).disabled = index === doc.items.length - 1;
    $('.up', el).addEventListener('click', () => move(index, index - 1));
    $('.down', el).addEventListener('click', () => move(index, index + 1));
    $('.del', el).addEventListener('click', () => {
      if (!window.confirm(`"${it.name || it.id}" silinsin mi?\n(Yüklenen dosyalar media/ klasöründe kalır.)`)) return;
      doc.items.splice(index, 1);
      setDirty();
      renderAll();
    });

    const fit = $('.fit', el);
    fit.checked = it.fit === 'contain';
    fit.addEventListener('change', () => {
      if (fit.checked) it.fit = 'contain';
      else delete it.fit;
      setDirty();
      renderPreview(el, it);
    });
    const outline = $('.outline', el);
    outline.checked = !!it.logoOutline;
    outline.addEventListener('change', () => {
      if (outline.checked) it.logoOutline = true;
      else delete it.logoOutline;
      setDirty();
      renderPreview(el, it);
    });
    const focus = $('.focus', el);
    focus.value = Number.isFinite(it.focus) ? it.focus : 50;
    focus.addEventListener('input', () => {
      it.focus = Number(focus.value);
      setDirty();
      renderPreview(el, it);
    });

    const slots = $('.slots', el);
    for (const f of MEDIA_FIELDS) slots.append(slot(it, f, () => renderPreview(el, it)));
    renderPreview(el, it);

    // Dosyayı doğrudan karta bırakmak: görsel → görsel, video → video
    el.addEventListener('dragover', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      el.classList.add('drop-target');
    });
    el.addEventListener('dragleave', () => el.classList.remove('drop-target'));
    el.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove('drop-target');
      hideDrop();
      const files = [...e.dataTransfer.files];
      for (const file of files) {
        const key = isVideoFile(file) ? 'video' : isImageFile(file) ? 'image' : null;
        if (!key) {
          toast(`${file.name}: desteklenmeyen dosya`, true);
          continue;
        }
        const s = slots.querySelector(`[data-key="${key}"]`);
        s && s.uploadFile(file);
      }
    });

    // Kartı sürükleyerek sıralama
    el.addEventListener('dragstart', (e) => {
      if (e.target !== el) return;
      dragIndex = index;
      el.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(index));
    });
    el.addEventListener('dragend', () => {
      el.classList.remove('dragging');
      dragIndex = null;
      for (const c of itemsEl.children) c.classList.remove('drop-before', 'drop-after');
    });
    el.addEventListener('dragover', (e) => {
      if (dragIndex === null || hasFiles(e)) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      el.classList.toggle('drop-after', after);
      el.classList.toggle('drop-before', !after);
    });
    el.addEventListener('drop', (e) => {
      if (dragIndex === null || hasFiles(e)) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const after = e.clientX > r.left + r.width / 2;
      let to = index + (after ? 1 : 0);
      if (dragIndex < to) to -= 1;
      move(dragIndex, to);
    });
    // Yazı alanlarında sürükleme başlamasın (metin seçilebilsin)
    for (const inp of el.querySelectorAll('input')) {
      inp.addEventListener('mousedown', () => (el.draggable = false));
      inp.addEventListener('mouseup', () => (el.draggable = true));
      inp.addEventListener('blur', () => (el.draggable = true));
    }
    return el;
  }
  let dragIndex = null;

  function move(from, to) {
    if (to < 0 || to >= doc.items.length || from === to) return;
    const [x] = doc.items.splice(from, 1);
    doc.items.splice(to, 0, x);
    setDirty();
    renderAll();
  }

  function renderPreview(el, it) {
    const pv = $('.preview', el);
    const img = $('.pv-img', pv);
    const vid = $('.pv-video', pv);
    const logo = $('.pv-logo', pv);
    pv.classList.toggle('contain', it.fit === 'contain');
    if (it.image) {
      if (img.getAttribute('src') !== it.image) img.src = it.image;
      img.style.objectPosition = `${Number.isFinite(it.focus) ? it.focus : 50}% 50%`;
    } else img.removeAttribute('src');
    pv.classList.toggle('has-img', !!it.image);
    if (it.video && !it.image) {
      if (vid.getAttribute('src') !== it.video) vid.src = it.video;
    } else if (vid.getAttribute('src')) {
      vid.removeAttribute('src');
      vid.load();
    }
    pv.classList.toggle('has-video', !!(it.video && !it.image));
    if (it.logo) {
      if (logo.getAttribute('src') !== it.logo) logo.src = it.logo;
    } else logo.removeAttribute('src');
    pv.classList.toggle('has-logo', !!it.logo);
    logo.classList.toggle('logo-outline', !!it.logoOutline);
    $('.pv-empty', pv).textContent = it.video && it.image ? '' : 'Görsel yok';
    pv.title = it.video ? 'Videosu var: sahnede görselin üstünde oynar' : '';
    pv.classList.toggle('video-badge', !!(it.video && it.image));
  }

  /**
   * Medya alanı: dosya yükle, kütüphaneden seç, adres yaz, kaldır.
   * target: değerin yazılacağı nesne (aday ya da ui), f: alan tanımı.
   */
  function slot(target, f, onChange) {
    const input = h('input', { type: 'file', accept: f.accept, hidden: true });
    const value = h('span', { class: 'slot-val' });
    const bar = h('i');
    const progress = h('span', { class: 'slot-progress hidden' }, bar);
    const btnUp = h('button', { type: 'button', class: 'small', title: 'Bilgisayardan dosya seç', onclick: () => input.click() }, 'Yükle');
    const btnLib = h('button', { type: 'button', class: 'small', title: 'Daha önce yüklenenlerden seç', onclick: () => openLibrary(f.kind, (p) => set(p)) }, 'Kütüphane');
    const btnUrl = h(
      'button',
      {
        type: 'button',
        class: 'small',
        title: 'Adres yaz (https://... ya da media/dosya.jpg)',
        onclick: () => {
          const v = window.prompt(`${f.label} adresi (https://... ya da media/dosya.jpg):`, target[f.key] || '');
          if (v === null) return;
          set(v.trim() || null);
        },
      },
      'Adres'
    );
    const btnDel = h('button', { type: 'button', class: 'small danger-outline', title: 'Kaldır', onclick: () => set(null) }, '✕');
    const el = h(
      'div',
      { class: 'slot', 'data-key': f.key },
      h('span', { class: 'slot-label' }, f.label, f.hint ? h('small', { class: 'muted' }, ' · ' + f.hint) : null),
      value,
      progress,
      h('span', { class: 'slot-btns' }, btnUp, btnLib, btnUrl, btnDel),
      input
    );
    if (!server.ok) {
      btnUp.disabled = true;
      btnLib.disabled = true;
      btnUp.title = btnLib.title = 'Sunucu gerekli (node server.js)';
    }

    function show() {
      const v = target[f.key];
      value.textContent = v ? shortName(v) : 'yok';
      value.title = v || '';
      value.classList.toggle('none', !v);
      btnDel.disabled = !v;
    }
    function set(v) {
      if (v) target[f.key] = v;
      else delete target[f.key];
      show();
      setDirty();
      onChange && onChange();
    }
    el.uploadFile = async (file) => {
      progress.classList.remove('hidden');
      bar.style.width = '0%';
      value.textContent = file.name;
      try {
        const p = await upload(file, (x) => (bar.style.width = Math.round(x * 100) + '%'));
        set(p);
        toast(`${file.name} yüklendi`);
      } catch (err) {
        toast(`${file.name}: ${err.message}`, true);
        show();
      } finally {
        progress.classList.add('hidden');
      }
    };
    input.addEventListener('change', () => {
      const file = input.files[0];
      input.value = '';
      if (file) el.uploadFile(file);
    });
    show();
    return el;
  }

  function renderUiSlots() {
    const box = $('#uiSlots');
    box.replaceChildren(...UI_FIELDS.map((f) => slot(doc.ui, f)));
  }

  // ---------- Eşleşme önizlemesi ----------
  function renderPairs() {
    const list = $('#pairs');
    const sum = $('#summary');
    const n = doc.items.length;
    if (n < 2) {
      sum.textContent = 'Turnuva için en az 2 aday gerekli.';
      list.replaceChildren();
      return;
    }
    const size = Bracket.nextPow2(n);
    const rounds = Math.log2(size);
    const byes = size - n;
    sum.replaceChildren(
      h('b', { text: `${n} aday` }),
      ` · ${n - 1} maç · ${rounds} tur`,
      byes ? h('span', { class: 'muted' }, ` · ${byes} aday ilk turu bay geçer (rakipsiz, doğrudan ikinci tura)`) : ''
    );
    let T = null;
    try {
      T = Bracket.create({ items: doc.items });
    } catch {
      /* geçersizse yine de listele */
    }
    const pairs = Bracket.autoPairs(doc.items);
    const name = (id) => {
      const it = doc.items.find((x) => x.id === id);
      return (it && (it.name || it.id)) || '?';
    };
    list.replaceChildren(
      ...pairs.map((p, i) => {
        const id = i + 1;
        const label = p.b ? (T ? T.label(id) : `Maç ${id}`) : 'Bay';
        const theme = h('input', {
          type: 'text',
          class: 'theme',
          placeholder: 'ortak nokta (isteğe bağlı)',
          value: doc.themes[id] || '',
          oninput: (e) => {
            const v = e.target.value.trim();
            if (v) doc.themes[id] = v;
            else delete doc.themes[id];
            setDirty();
          },
        });
        return h(
          'li',
          { class: p.b ? '' : 'bye' },
          h('span', { class: 'pn' }, label),
          h('span', { class: 'pa' }, name(p.a)),
          h('span', { class: 'pv' }, p.b ? 'vs' : '→'),
          h('span', { class: 'pb' }, p.b ? name(p.b) : 'sonraki tur'),
          p.b ? theme : null
        );
      })
    );
  }

  // ---------- Araç çubuğu ----------
  function addItem(props = {}) {
    // props.name === '' → boş adla eklenir (kullanıcı yazar); id geçici olarak aday-N
    const name = props.name === undefined ? `Aday ${doc.items.length + 1}` : props.name;
    const it = { ...props, id: uniqueId(slugify(name) || `aday-${doc.items.length + 1}`), name };
    doc.items.push(it);
    setDirty();
    renderAll();
    return it;
  }

  $('#btnAdd').addEventListener('click', () => {
    addItem({ name: '' });
    const last = itemsEl.lastElementChild;
    if (last) {
      last.scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('.name', last).focus();
    }
  });
  $('#btnShuffle').addEventListener('click', () => {
    for (let i = doc.items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [doc.items[i], doc.items[j]] = [doc.items[j], doc.items[i]];
    }
    setDirty();
    renderAll();
    toast('Sıra karıştırıldı');
  });
  $('#btnSort').addEventListener('click', () => {
    doc.items.sort((a, b) => (a.name || a.id).localeCompare(b.name || b.id, 'tr'));
    setDirty();
    renderAll();
  });
  $('#btnBulk').addEventListener('click', () => {
    if (!server.ok) return toast('Toplu ekleme için sunucu gerekli (node server.js).', true);
    $('#bulkFiles').click();
  });
  $('#bulkFiles').addEventListener('change', (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    bulkAdd(files);
  });

  /** Her dosya yeni bir aday: görsel → image, video → video. Aynı adlı görsel+video tek adayda birleşir. */
  async function bulkAdd(files) {
    files = files.filter((f) => isImageFile(f) || isVideoFile(f));
    if (!files.length) return toast('Görsel ya da video dosyası seçin.', true);
    if (!server.ok) return toast('Dosya eklemek için sunucu gerekli (node server.js).', true);
    const groups = new Map();
    for (const f of files) {
      const key = nameFromFile(f).toLocaleLowerCase('tr');
      if (!groups.has(key)) groups.set(key, { name: nameFromFile(f), files: [] });
      groups.get(key).files.push(f);
    }
    toast(`${groups.size} aday ekleniyor…`);
    let done = 0;
    for (const g of groups.values()) {
      const it = addItem({ name: g.name });
      const el = itemsEl.querySelector(`[data-id="${CSS.escape(it.id)}"]`);
      for (const f of g.files) {
        const key = isVideoFile(f) ? 'video' : 'image';
        const s = el && el.querySelector(`.slot[data-key="${key}"]`);
        if (s) await s.uploadFile(f);
      }
      done++;
    }
    toast(`${done} aday eklendi`);
  }

  // Sayfaya dosya bırakma
  const drop = $('#dropZone');
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  let dropTimer = 0;
  const hideDrop = () => drop.classList.add('hidden');
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    drop.classList.remove('hidden');
    clearTimeout(dropTimer);
    dropTimer = setTimeout(hideDrop, 300);
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    hideDrop();
    bulkAdd([...e.dataTransfer.files]);
  });

  // Başlık ve görünüm ayarları
  $('#title').addEventListener('input', (e) => {
    doc.title = e.target.value;
    setDirty();
  });
  $('#votingUrl').addEventListener('input', (e) => {
    const v = e.target.value.trim();
    if (v) doc.ui.votingUrl = v;
    else delete doc.ui.votingUrl;
    setDirty();
  });
  $('#roundNames').addEventListener('input', (e) => {
    doc.roundNames = e.target.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setDirty();
  });

  // ---------- Medya kütüphanesi ----------
  async function openLibrary(kind, onPick) {
    const back = $('#library');
    const list = $('#libList');
    list.replaceChildren(h('p', { class: 'muted', text: 'Yükleniyor…' }));
    back.classList.remove('hidden');
    let files = [];
    try {
      files = (await api('api/admin/media')).files || [];
    } catch (err) {
      list.replaceChildren(h('p', { class: 'err', text: err.message }));
      return;
    }
    const video = (p) => /\.(mp4|m4v|webm|mov)$/i.test(p);
    files = files.filter((f) => (kind === 'video' ? video(f.path) : !video(f.path)));
    if (!files.length) {
      list.replaceChildren(h('p', { class: 'muted', text: 'media/ klasöründe uygun dosya yok. Önce "Yükle" ile dosya ekleyin.' }));
      return;
    }
    list.replaceChildren(
      ...files.map((f) =>
        h(
          'button',
          {
            type: 'button',
            class: 'lib-item',
            title: f.path,
            onclick: () => {
              back.classList.add('hidden');
              onPick(f.path);
            },
          },
          video(f.path) ? h('video', { src: f.path, muted: true, preload: 'metadata' }) : h('img', { src: f.path, alt: '', loading: 'lazy' }),
          h('span', { text: shortName(f.path) })
        )
      )
    );
  }
  $('#libClose').addEventListener('click', () => $('#library').classList.add('hidden'));
  $('#library').addEventListener('click', (e) => e.target === e.currentTarget && e.currentTarget.classList.add('hidden'));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && $('#library').classList.add('hidden'));

  // ---------- Kaydet / içe-dışa aktar ----------
  function buildData() {
    const clean = (o) => {
      const out = {};
      for (const [k, v] of Object.entries(o)) {
        if (v === '' || v === null || v === undefined) continue;
        out[k] = v;
      }
      return out;
    };
    const data = { ...doc, title: (doc.title || '').trim(), items: doc.items.map((it) => clean({ ...it, name: (it.name || '').trim() || it.id })) };
    data.themes = clean(doc.themes);
    if (!Object.keys(data.themes).length) delete data.themes;
    if (!doc.roundNames.length) delete data.roundNames;
    data.ui = clean(doc.ui);
    if (!Object.keys(data.ui).length) delete data.ui;
    // Alan sırası okunaklı olsun
    const { title, items, themes, roundNames, ui, ...rest } = data;
    return { title, ...rest, items, ...(themes ? { themes } : {}), ...(roundNames ? { roundNames } : {}), ...(ui ? { ui } : {}) };
  }

  function check(data) {
    const errs = Bracket.validate(data);
    const unnamed = data.items.filter((x) => !x.name).length;
    if (unnamed) errs.push(`${unnamed} adayın adı boş.`);
    return errs;
  }

  $('#btnSave').addEventListener('click', async () => {
    const data = buildData();
    const errs = check(data);
    if (errs.length) return toast(errs.join(' '), true);
    if (!server.ok) {
      download('tournament.json', JSON.stringify(data, null, 2) + '\n');
      return toast('Sunucu yok: dosya indirildi. data/tournament.json olarak kaydedin.');
    }
    let reset = $('#chkReset').checked;
    const orderChanged = data.items.map((x) => x.id).join('|') !== savedOrder;
    if (hasResults && orderChanged && !reset) {
      reset = window.confirm(
        'Adaylar ya da sıraları değişti ve devam eden turnuvanın sonuçları var.\n\n' +
          'Tamam: sonuçları sıfırla ve baştan başla\nİptal: sonuçları koru (artık tutmayan sonuçlar kendiliğinden düşer)'
      );
    }
    const btn = $('#btnSave');
    btn.disabled = true;
    try {
      await api('api/admin/tournament', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, reset }),
      });
      savedIds = new Set(data.items.map((x) => x.id));
      savedOrder = data.items.map((x) => x.id).join('|');
      if (reset) hasResults = false;
      $('#chkReset').checked = false;
      $('#fileInfo').textContent = 'data/tournament.json';
      banner('');
      setDirty(false);
      toast(reset ? 'Kaydedildi, turnuva sıfırlandı. Açık sahne ve panel yenilendi.' : 'Kaydedildi. Açık sahne ve panel yenilendi.');
    } catch (err) {
      toast('Kaydedilemedi: ' + err.message, true);
    } finally {
      btn.disabled = false;
    }
  });

  function download(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $('#btnExport').addEventListener('click', () => download('tournament.json', JSON.stringify(buildData(), null, 2) + '\n'));
  $('#btnImport').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Bracket.itemsOf(data)) throw new Error('"items" dizisi yok');
      useDoc(data, `${f.name} (kaydedilmedi)`);
      setDirty(true);
      toast(`${f.name} açıldı. Kaydet ile turnuva olarak kaydedin.`);
    } catch (err) {
      toast(`${f.name} açılamadı: ${err.message}`, true);
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (!dirty) return;
    e.preventDefault();
    e.returnValue = '';
  });

  await init();
  window.Editor = { doc: () => doc, buildData };
})();
