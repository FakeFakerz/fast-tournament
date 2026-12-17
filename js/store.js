/*
 * store.js — turnuva durumunu localStorage'da tutar ve senkronlar.
 *
 *  - Aynı bilgisayardaki pencereler: BroadcastChannel (her zaman).
 *  - Telefon / başka cihaz: site `node server.js` ile açıldıysa sunucu üzerinden
 *    (Server-Sent Events + POST). `npx serve` ile açıldıysa bu kısım devre dışı kalır.
 *
 * Sahne (index.html), kontrol paneli (control.html) ve telefon kumandası (kumanda.html)
 * aynı Store'u kullanır.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'fast-tournament:state:v1';
  // Görsel ayarları (konum/yakınlaştırma) turnuvadan ayrı tutulur: sıfırlama bunları silmez.
  const ART_KEY = 'fast-tournament:art:v1';
  const PIN_KEY = 'fast-tournament:pin';
  const CHANNEL = 'fast-tournament';
  // Turnuva dosyası: önce kendi turnuvanız, yoksa depodaki örnek
  const DATA_FILES = ['data/tournament.json', 'data/ornek-turnuva.json'];
  const instanceId = Math.random().toString(36).slice(2);

  const stateListeners = [];
  const commandListeners = [];
  const artListeners = [];
  const netListeners = [];
  let artLocal = {}; // panelden yapılan (henüz turnuva dosyasına yazılmamış) ayarlar
  let channel = null;
  const seen = new Set(); // aynı mesaj hem BroadcastChannel hem sunucudan gelebilir
  let lastRev = 0; // sunucunun durum sırası; eski durum mesajları yok sayılır
  let sendQueue = Promise.resolve();

  const net = {
    enabled: false, // sunucu var mı
    connected: false,
    local: false, // bu sayfa sunucunun çalıştığı bilgisayarda mı
    pin: null, // yalnızca yerel sayfalara gelir
    urls: [],
    pinError: false,
  };

  const Store = {
    T: null,
    data: null,
    state: null,
    instanceId,
    net,
    poll: null, // son canlı oylama sonucu (sunucudan)

    /**
     * opts.seed: sunucuda henüz durum yoksa bu sayfanın durumu sunucuya yüklensin mi
     * (laptoptaki sahne/panel: evet; telefon: hayır — eski bir telefon kaydı turnuvayı ezmesin).
     */
    async init(opts = {}) {
      const seed = opts.seed !== false;
      const data = await loadData();
      this.data = data.json;
      this.dataFile = data.file;
      // Dil: kullanıcının seçimi > turnuva dosyasındaki "lang" > tarayıcı dili
      if (window.I18n) I18n.init(data.json && data.json.lang);
      try {
        this.T = Bracket.create(data.json);
      } catch (err) {
        throw new Error(I18n.t('store.badFile', { file: data.file, err: err.message }));
      }
      if (window.Media) Media.setLookup((id) => this.T.item(id));
      this.state = this.T.normalize(readStorage());
      artLocal = readArt();

      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(CHANNEL);
        channel.onmessage = (e) => handleMessage(e.data);
      }
      // Yedek yol: BroadcastChannel yoksa ya da bir mesaj kaçarsa localStorage olayından da güncellen.
      window.addEventListener('storage', (e) => {
        if (e.key === ART_KEY) {
          artLocal = readArt();
          emitArt(null);
          return;
        }
        if (e.key !== STORAGE_KEY) return;
        const next = this.T.normalize(safeParse(e.newValue));
        if (JSON.stringify(next) === JSON.stringify(this.state)) return;
        applyRemote(next);
      });

      await initNet(seed);
      return this;
    },

    /** Yeni durumu kaydeder, diğer pencerelere/cihazlara yollar ve dinleyicileri çağırır. */
    set(next, meta = {}) {
      if (next === this.state) return;
      const prev = this.state;
      this.state = next;
      writeStorage(next);
      post({ type: 'state', state: next, meta });
      emitState(prev, next, { ...meta, local: true });
    },

    onChange(fn) {
      stateListeners.push(fn);
    },

    /** Durum dışı komutlar (ör. ses aç/kapat, ping). */
    send(cmd, payload = {}) {
      post({ type: 'cmd', cmd, payload });
    },

    onCommand(fn) {
      commandListeners.push(fn);
    },

    /**
     * Bir adayın görsel ayarı: x, y (0–100, görselin hangi kısmı görünsün)
     * ve zoom (100 = normal). Öncelik: panelden yapılan ayar > tournament.json
     * içindeki focus / focusY / zoom > orta.
     */
    artFor(id) {
      const g = (this.T && this.T.item(id)) || {};
      const base = {
        x: Number.isFinite(g.focus) ? g.focus : 50,
        y: Number.isFinite(g.focusY) ? g.focusY : 50,
        zoom: Number.isFinite(g.zoom) ? g.zoom : 100,
      };
      return { ...base, ...(artLocal[id] || {}) };
    },

    /** Ayarı kaydet ve diğer pencerelere gönder. value=null panel ayarını siler. */
    setArt(id, value) {
      if (value) artLocal[id] = { x: +value.x, y: +value.y, zoom: +value.zoom };
      else delete artLocal[id];
      writeArt();
      post({ type: 'art', id, value: artLocal[id] || null });
      emitArt(id);
    },

    hasLocalArt(id) {
      return !!artLocal[id];
    },

    /** Panelde yapılmış, turnuva dosyasına henüz yazılmamış ayarlar: { id: {x, y, zoom} }. */
    pendingArt() {
      return { ...artLocal };
    },

    /** Ayarları turnuva dosyasına yazdıktan sonra yerel kaydı temizle. */
    clearLocalArt() {
      artLocal = {};
      writeArt();
    },

    onArt(fn) {
      artListeners.push(fn);
    },

    onNet(fn) {
      netListeners.push(fn);
    },

    /** Telefon kumandası: PIN'i kaydet ve sunucuda doğrula. */
    async checkPin(pin) {
      if (pin !== undefined) {
        try {
          localStorage.setItem(PIN_KEY, String(pin));
        } catch {
          /* yok say */
        }
      }
      try {
        const r = await fetch('api/msg', {
          method: 'POST',
          headers: pinHeaders(),
          body: JSON.stringify({ type: 'cmd', cmd: 'ping', payload: {}, from: instanceId, id: newId() }),
        });
        net.pinError = r.status === 403;
      } catch {
        net.pinError = false;
        net.connected = false;
      }
      emitNet();
      return !net.pinError;
    },

    /** Kaydı tamamen sil (sıfırlama). */
    reset() {
      this.set(this.T.initialState(), { action: 'reset' });
    },
  };

  // ---------- Sunucu üzerinden senkron ----------
  async function initNet(seed) {
    if (!/^https?:$/.test(location.protocol) || !('EventSource' in window)) return;
    let info;
    try {
      const r = await fetch('api/info', { cache: 'no-store' });
      if (!r.ok) return;
      info = await r.json();
      if (!info || !info.ok) return;
    } catch {
      return;
    }
    net.enabled = true;
    net.local = !!info.local;
    net.pin = info.pin || null;
    net.urls = info.urls || [];

    const es = new EventSource('api/events');
    es.addEventListener('hello', (e) => {
      const d = safeParse(e.data) || {};
      net.connected = true;
      // Turnuva durumu: sunucuda varsa o geçerli; yoksa laptoptaki durum sunucuya yüklenir.
      if (d.state) {
        lastRev = d.rev || 0;
        const next = Store.T.normalize(d.state);
        if (JSON.stringify(next) !== JSON.stringify(Store.state)) {
          writeStorage(next);
          applyRemote(next, { action: 'sync' });
        }
      } else if (seed) {
        netSend(stamp({ type: 'state', state: Store.state, meta: { action: 'sync' } }));
      }
      // Görsel ayarları: aynı kural
      const serverArt = d.art || {};
      if (Object.keys(serverArt).length) {
        if (JSON.stringify(serverArt) !== JSON.stringify(artLocal)) {
          artLocal = { ...serverArt };
          writeArt();
          emitArt(null);
        }
      } else if (seed) {
        for (const [id, value] of Object.entries(artLocal)) netSend(stamp({ type: 'art', id, value }));
      }
      emitNet();
    });
    es.onmessage = (e) => {
      const msg = safeParse(e.data);
      if (msg) handleMessage(msg);
    };
    es.onerror = () => {
      if (net.connected) {
        net.connected = false;
        emitNet();
      }
    };
    emitNet();
  }

  function pinHeaders() {
    const h = { 'Content-Type': 'application/json' };
    let pin = null;
    try {
      pin = localStorage.getItem(PIN_KEY);
    } catch {
      /* yok say */
    }
    if (pin) h['X-Pin'] = pin;
    return h;
  }

  /** Mesajları sırayla gönder (durumların sırası karışmasın). */
  function netSend(msg) {
    if (!net.enabled) return;
    sendQueue = sendQueue.then(() =>
      fetch('api/msg', { method: 'POST', headers: pinHeaders(), body: JSON.stringify(msg) })
        .then((r) => {
          const pinError = r.status === 403;
          if (pinError !== net.pinError) {
            net.pinError = pinError;
            emitNet();
          }
        })
        .catch(() => {
          if (net.connected) {
            net.connected = false;
            emitNet();
          }
        })
    );
  }

  function emitNet() {
    for (const fn of netListeners) {
      try {
        fn(net);
      } catch (err) {
        console.error(err);
      }
    }
  }

  // ---------- Mesajlar ----------
  function newId() {
    return instanceId + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function stamp(msg) {
    return { ...msg, from: instanceId, id: newId() };
  }

  function post(msg) {
    const m = stamp(msg);
    seen.add(m.id);
    if (channel) {
      try {
        channel.postMessage(m);
      } catch (err) {
        console.error('BroadcastChannel hatası', err);
      }
    }
    netSend(m);
  }

  function handleMessage(msg) {
    if (!msg || msg.from === instanceId) return;
    if (msg.id) {
      if (seen.has(msg.id)) return;
      seen.add(msg.id);
      if (seen.size > 500) seen.delete(seen.values().next().value);
    }
    if (msg.type === 'state') {
      if (msg.rev) {
        if (msg.rev < lastRev) return; // sıra dışı gelen eski durum
        lastRev = msg.rev;
      }
      const next = Store.T.normalize(msg.state);
      // storage olayı aynı değişikliği önce getirmiş olabilir: iki kez uygulama.
      if (JSON.stringify(next) === JSON.stringify(Store.state)) return;
      writeStorage(next);
      applyRemote(next, msg.meta);
    } else if (msg.type === 'art') {
      if (msg.value) artLocal[msg.id] = msg.value;
      else delete artLocal[msg.id];
      writeArt();
      emitArt(msg.id);
    } else if (msg.type === 'cmd') {
      if (msg.cmd === 'poll' && msg.payload) Store.poll = msg.payload;
      // Turnuva dosyası değişti (düzenleme sayfası kaydetti): sayfayı yenile
      if (msg.cmd === 'reload') {
        const p = msg.payload || {};
        try {
          if (p.reset) localStorage.removeItem(STORAGE_KEY);
          if (p.art) localStorage.removeItem(ART_KEY);
        } catch {
          /* yok say */
        }
        setTimeout(() => location.reload(), 150);
        return;
      }
      for (const fn of commandListeners) fn(msg.cmd, msg.payload || {}, msg.from);
    }
  }

  async function loadData() {
    let lastErr = null;
    for (const file of DATA_FILES) {
      let res;
      try {
        res = await fetch(file, { cache: 'no-store' });
      } catch (err) {
        throw new Error(
          I18n.t('store.fileProtocol', { file })
        );
      }
      if (res.status === 404) {
        lastErr = I18n.t('store.notFound', { file });
        continue;
      }
      if (!res.ok) throw new Error(I18n.t('store.httpError', { file, status: res.status }));
      try {
        return { file, json: await res.json() };
      } catch (err) {
        throw new Error(I18n.t('store.badJson', { file, err: err.message }));
      }
    }
    throw new Error(lastErr || I18n.t('store.noData'));
  }

  function emitArt(id) {
    for (const fn of artListeners) {
      try {
        fn(id);
      } catch (err) {
        console.error(err);
      }
    }
  }

  function readArt() {
    try {
      return safeParse(localStorage.getItem(ART_KEY)) || {};
    } catch {
      return {};
    }
  }

  function writeArt() {
    try {
      localStorage.setItem(ART_KEY, JSON.stringify(artLocal));
    } catch (err) {
      console.error('Görsel ayarı kaydedilemedi', err);
    }
  }

  function applyRemote(next, meta = {}) {
    const prev = Store.state;
    Store.state = next;
    emitState(prev, next, { ...meta, local: false });
  }

  function emitState(prev, next, meta) {
    for (const fn of stateListeners) {
      try {
        fn(next, prev, meta);
      } catch (err) {
        console.error(err);
      }
    }
  }

  function safeParse(text) {
    try {
      return text ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  }

  function readStorage() {
    try {
      return safeParse(localStorage.getItem(STORAGE_KEY));
    } catch {
      return null;
    }
  }

  function writeStorage(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Durum kaydedilemedi', err);
      window.dispatchEvent(new CustomEvent('store-error', { detail: err }));
    }
  }

  window.Store = Store;
})();
