/*
 * media.js — adayların görselleri, logoları ve videoları.
 *
 * Her adayın medyası data/tournament.json içinde kendi alanlarında yazar
 * (düzenleme sayfası bunları otomatik doldurur):
 *   image  geniş görsel (sahnede yarım ekranı kaplar; "focus" ile kadrajlanır)
 *   fit    "contain" → görsel kırpılmaz, bulanık arka planla ortalanır (dikey görseller için)
 *   logo   şeffaf PNG; varsa sahnede adın yerine görünür
 *   video  mp4/webm; varsa görselin üstünde sessiz döngüde oynar
 * Değerler göreli yol (media/elma.jpg) ya da tam adres (https://...) olabilir.
 *
 * Dosya yoksa ya da açılamazsa hata yutulur: görsel gizlenir, video kaldırılır,
 * sayfa çalışmaya devam eder. Video öğeleri önbellekte tutulur; sonraki maçın
 * videoları önceden yüklenir ve sahneye geçerken aynı öğe taşınır (siyah ekran olmaz).
 */
(function () {
  'use strict';

  const videos = new Map(); // id → <video>
  const videoFailed = new Set();
  const imageFailed = new Set();
  let muted = true;
  let holder = null;
  let lookup = () => null;

  function preloadHolder() {
    if (!holder) {
      holder = document.createElement('div');
      holder.setAttribute('aria-hidden', 'true');
      holder.style.cssText = 'position:fixed;left:-10px;top:-10px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;';
      document.body.appendChild(holder);
    }
    return holder;
  }

  function field(id, name) {
    const it = id ? lookup(id) : null;
    const v = it && it[name];
    return typeof v === 'string' && v.trim() ? v.trim() : null;
  }

  function loadInto(img, url, key, onFail, onOk) {
    img.onload = img.onerror = null;
    if (!url || imageFailed.has(key)) {
      img.removeAttribute('src');
      onFail && onFail();
      return;
    }
    img.onerror = () => {
      imageFailed.add(key);
      img.onload = img.onerror = null;
      img.removeAttribute('src');
      onFail && onFail();
    };
    img.onload = () => onOk && onOk();
    img.src = url;
  }

  const Media = {
    /** Adayları bulmak için: id → aday nesnesi (Store.T.item). */
    setLookup(fn) {
      lookup = fn;
      imageFailed.clear();
      videoFailed.clear();
    },

    imageUrl(id) {
      return field(id, 'image');
    },
    logoUrl(id) {
      return field(id, 'logo');
    },
    videoUrl(id) {
      return field(id, 'video');
    },
    /** Görsel kırpılmadan mı gösterilecek? */
    isContain(id) {
      const it = id ? lookup(id) : null;
      return !!(it && it.fit === 'contain');
    },

    /** Geniş (tam kaplayan) görsel. Aday "fit: contain" ise ya da görsel yoksa onFail(). */
    applyBackground(img, id, onFail, onOk) {
      const url = this.isContain(id) ? null : this.imageUrl(id);
      loadInto(img, url, 'bg:' + id, onFail, onOk);
    },

    /** Kırpılmadan gösterilecek görsel (fit: contain). Yoksa onFail(). */
    applyCover(img, id, onFail, onOk) {
      const url = this.isContain(id) ? this.imageUrl(id) : null;
      loadInto(img, url, 'cv:' + id, onFail, onOk);
    },

    preloadImage(id) {
      const url = this.imageUrl(id);
      if (url) new Image().src = url;
      const logo = this.logoUrl(id);
      if (logo) new Image().src = logo;
    },

    hasVideo(id) {
      return !!this.videoUrl(id) && !videoFailed.has(id);
    },

    /** Adayın video öğesini döndürür (yoksa null). Öğe sessiz, döngülü, playsinline. */
    video(id) {
      const url = this.videoUrl(id);
      if (!id || !url || videoFailed.has(id)) return null;
      let v = videos.get(id);
      if (v && v.dataset.src === url) return v;
      if (v) this.drop(id);
      v = document.createElement('video');
      v.muted = muted;
      v.defaultMuted = true;
      v.loop = true;
      v.playsInline = true;
      v.setAttribute('muted', '');
      v.setAttribute('loop', '');
      v.setAttribute('playsinline', '');
      v.preload = 'auto';
      v.disablePictureInPicture = true;
      v.className = 'bg-video';
      v.dataset.game = id;
      v.dataset.src = url;
      v.addEventListener('error', () => {
        videoFailed.add(id);
        videos.delete(id);
        v.remove();
        v.dispatchEvent(new CustomEvent('mediafail'));
      });
      v.src = url;
      videos.set(id, v);
      preloadHolder().appendChild(v);
      return v;
    },

    /** Videoyu bir kapsayıcıya yerleştirip oynatır. */
    attach(container, id) {
      const v = this.video(id);
      container.replaceChildren();
      if (!v) return null;
      container.appendChild(v);
      v.muted = muted;
      this.play(v);
      return v;
    },

    play(v) {
      if (!v) return;
      v.muted = muted;
      const p = v.play();
      if (p && p.catch) {
        p.catch(() => {
          // Sesli oynatma tarayıcı tarafından engellendiyse sessiz devam et.
          if (!v.muted) {
            v.muted = true;
            v.play().catch(() => {});
          }
        });
      }
    },

    pause(v) {
      if (v && !v.paused) v.pause();
    },

    /** Sonraki maçın görsel ve videolarını önceden yükler (oynatmaz). */
    preload(ids) {
      for (const id of ids) {
        if (!id) continue;
        this.preloadImage(id);
        const v = this.video(id);
        if (v && !v.isConnected) preloadHolder().appendChild(v);
      }
    },

    drop(id) {
      const v = videos.get(id);
      if (!v) return;
      v.pause();
      v.removeAttribute('src');
      v.load();
      v.remove();
      videos.delete(id);
    },

    /** keep listesinde olmayan videoları durdurup bellekten atar. */
    prune(keep) {
      const keepSet = new Set(keep.filter(Boolean));
      for (const id of [...videos.keys()]) if (!keepSet.has(id)) this.drop(id);
    },

    /** Görünmeyen videoları duraklatır; ekranda en fazla iki video oynar. */
    pauseAllExcept(list) {
      const keep = new Set(list.filter(Boolean));
      for (const v of videos.values()) if (!keep.has(v)) v.pause();
    },

    /** Önceden yükleme alanına geri taşı (oynatma durur). */
    park(v) {
      if (!v) return;
      v.pause();
      preloadHolder().appendChild(v);
    },

    playingCount() {
      let n = 0;
      for (const v of videos.values()) if (!v.paused) n++;
      return n;
    },

    get muted() {
      return muted;
    },

    setMuted(value) {
      muted = !!value;
      for (const v of videos.values()) {
        v.muted = muted;
        if (!muted && v.isConnected && v.parentElement !== holder && v.paused === false) this.play(v);
      }
      return muted;
    },

    /** Test/teşhis için: hangi dosyalar açılamadı. */
    missing() {
      return { images: [...imageFailed], videos: [...videoFailed] };
    },
  };

  window.Media = Media;
})();
