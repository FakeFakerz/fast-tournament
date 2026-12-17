#!/usr/bin/env node
/*
 * server.js — Fast Tournament yerel sunucusu.
 *
 *   node server.js                  (varsayılan port 3000)
 *   PORT=8080 node server.js        (Windows: set PORT=8080 && node server.js)
 *   PIN=1234 node server.js         (sabit PIN; verilmezse her açılışta rastgele)
 *
 * Yalnızca Node.js'in kendi modüllerini kullanır; internet ve ek paket gerekmez.
 *
 * - Statik dosyalar (videolar için Range desteğiyle).
 * - GET  /api/info              sunucu bilgisi (PIN yalnızca bu bilgisayardan sorulursa döner)
 * - GET  /api/events            Server-Sent Events: durum, görsel ayarı ve komut mesajları
 * - POST /api/msg               mesaj gönder; başka cihazlardan gelenler PIN ister (X-Pin başlığı)
 * - GET  /api/oylama            online oylama bilgisi
 * Düzenleme sayfası (duzenle.html) için — bu bilgisayardan ya da PIN ile:
 * - GET  /api/admin/tournament  turnuva dosyası
 * - POST /api/admin/tournament  turnuva dosyasını kaydet { data, reset }
 * - POST /api/admin/upload?name=dosya.jpg   ham dosya gövdesi → media/ klasörüne
 * - GET  /api/admin/media       media/ klasöründeki dosyalar
 * - POST /api/admin/art         panelden yapılan kadraj ayarlarını turnuva dosyasına yaz
 *
 * Son durum data/.canli-durum.json dosyasına yazılır; sunucu yeniden açılınca kaldığı yerden devam eder.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const Bracket = require('./js/bracket.js');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const PIN = String(process.env.PIN || crypto.randomInt(1000, 10000));
const DATA_DIR = path.join(ROOT, 'data');
const MEDIA_DIR = path.join(ROOT, 'media');
const DATA_FILE = path.join(DATA_DIR, 'tournament.json');
const EXAMPLE_FILE = path.join(DATA_DIR, 'ornek-turnuva.json');
const BACKUP_FILE = path.join(DATA_DIR, 'tournament.yedek.json');
const LIVE_FILE = path.join(DATA_DIR, '.canli-durum.json');
const VOTE_FILE = path.join(DATA_DIR, '.oylama.json'); // online oylama ayarı (gizli; dışarıya verilmez)
const MAX_BODY = 4 * 1024 * 1024;
const MAX_UPLOAD = 2 * 1024 * 1024 * 1024; // 2 GB

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};
const UPLOAD_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.svg', '.mp4', '.m4v', '.webm', '.mov']);

// ---------- Turnuva dosyası ----------
function readTournament() {
  for (const file of [DATA_FILE, EXAMPLE_FILE]) {
    try {
      return { file, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch (err) {
      if (err.code !== 'ENOENT') throw new Error(`${path.relative(ROOT, file)} okunamadı: ${err.message}`);
    }
  }
  return { file: null, data: null };
}

let T = null; // geçerli turnuva (Bracket.create)
function loadTournament() {
  try {
    const { data } = readTournament();
    T = data ? Bracket.create(data, { lang: data.lang || 'tr' }) : null;
  } catch (err) {
    console.error('  Turnuva dosyası hatalı:', err.message);
    T = null;
  }
}
loadTournament();

function writeTournament(data) {
  if (fs.existsSync(DATA_FILE)) fs.copyFileSync(DATA_FILE, BACKUP_FILE);
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(tmp, DATA_FILE);
  loadTournament();
}

// ---------- Canlı durum ----------
let live = { state: null, rev: 0, art: {} };
try {
  const saved = JSON.parse(fs.readFileSync(LIVE_FILE, 'utf8'));
  if (saved && typeof saved === 'object') live = { state: saved.state || null, rev: saved.rev || 0, art: saved.art || {} };
} catch {
  /* ilk açılış */
}
let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.writeFile(LIVE_FILE, JSON.stringify(live), (err) => err && console.error('Durum kaydedilemedi:', err.message));
  }, 300);
}

const clients = new Set();
function broadcast(msg, event) {
  const data = (event ? `event: ${event}\n` : '') + `data: ${JSON.stringify(msg)}\n\n`;
  for (const res of clients) res.write(data);
}
function command(cmd, payload = {}) {
  broadcast({ type: 'cmd', cmd, from: 'server', id: `${cmd}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, payload });
}

function isLocal(req) {
  const a = req.socket.remoteAddress || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}
const authorized = (req) => isLocal(req) || req.headers['x-pin'] === PIN;

/** Telefonun ulaşabileceği adresler: Wi-Fi/Ethernet önce, sanal bağdaştırıcılar (VMware, Hyper-V…) sona. */
function lanUrls() {
  const VIRTUAL = /vmware|virtualbox|vbox|vethernet|hyper-v|docker|wsl|loopback|tailscale|zerotier|bluetooth/i;
  const PREFERRED = /wi-?fi|wlan|wireless|kablosuz|ethernet|en0|eth0/i;
  const list = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const i of addrs || []) {
      if (i.family !== 'IPv4' || i.internal) continue;
      const rank = VIRTUAL.test(name) ? 2 : PREFERRED.test(name) ? 0 : 1;
      list.push({ rank, url: `http://${i.address}:${PORT}` });
    }
  }
  return list.sort((a, b) => a.rank - b.rank).map((x) => x.url);
}

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req, res, cb) {
  let body = '';
  let tooBig = false;
  req.setEncoding('utf8');
  req.on('data', (c) => {
    body += c;
    if (body.length > MAX_BODY) {
      tooBig = true;
      sendJson(res, 413, { ok: false, error: 'çok büyük' });
      req.destroy();
    }
  });
  req.on('end', () => {
    if (tooBig) return;
    let json;
    try {
      json = JSON.parse(body);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'json' });
    }
    cb(json);
  });
}

/** Dosya adını güvenli hale getirir: küçük harf, Türkçe harfler sadeleşir, yalnızca a-z0-9-. */
function slugify(name) {
  const map = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
  return (
    String(name)
      .toLocaleLowerCase('tr')
      .replace(/[çğıöşüâîû]/g, (c) => map[c])
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'dosya'
  );
}

// ---------- API ----------
function handleApi(req, res, url) {
  const pathname = url.pathname;
  if (pathname === '/api/info' && req.method === 'GET') {
    const local = isLocal(req);
    return sendJson(res, 200, {
      ok: true,
      local,
      pin: local ? PIN : undefined,
      urls: lanUrls(),
      remote: '/kumanda.html',
      clients: clients.size,
    });
  }

  if (pathname === '/api/oylama' && req.method === 'GET') {
    const cfg = Voting.cfg;
    if (!cfg) return sendJson(res, 200, { enabled: false });
    const local = isLocal(req);
    return sendJson(res, 200, {
      enabled: true,
      page: cfg.page,
      juryLink: local && cfg.juryCode ? `${cfg.page}?juri=${cfg.juryCode}` : undefined,
      online: Voting.online,
    });
  }

  if (pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 1500\n\n');
    res.write(`event: hello\ndata: ${JSON.stringify(live)}\n\n`);
    clients.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 15000);
    req.on('close', () => {
      clearInterval(ping);
      clients.delete(res);
    });
    return;
  }

  if (pathname === '/api/msg' && req.method === 'POST') {
    if (!authorized(req)) return sendJson(res, 403, { ok: false, error: 'pin' });
    return readBody(req, res, (msg) => {
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return sendJson(res, 400, { ok: false });
      if (msg.type === 'state') {
        if (!msg.state || typeof msg.state !== 'object') return sendJson(res, 400, { ok: false });
        live.state = msg.state;
        live.rev += 1;
        msg.rev = live.rev;
        persist();
        Voting.onState(msg.state, msg.meta || {});
      } else if (msg.type === 'art') {
        if (typeof msg.id !== 'string') return sendJson(res, 400, { ok: false });
        if (msg.value) live.art[msg.id] = msg.value;
        else delete live.art[msg.id];
        persist();
      } else if (msg.type !== 'cmd') {
        return sendJson(res, 400, { ok: false });
      }
      broadcast(msg);
      sendJson(res, 200, { ok: true, rev: live.rev });
    });
  }

  if (pathname.startsWith('/api/admin/')) {
    if (!authorized(req)) return sendJson(res, 403, { ok: false, error: 'pin' });
    return handleAdmin(req, res, url);
  }

  sendJson(res, 404, { ok: false });
}

function handleAdmin(req, res, url) {
  const pathname = url.pathname;

  if (pathname === '/api/admin/tournament' && req.method === 'GET') {
    try {
      const { file, data } = readTournament();
      return sendJson(res, 200, {
        ok: true,
        file: file ? path.relative(ROOT, file).replace(/\\/g, '/') : null,
        example: file === EXAMPLE_FILE,
        data,
        hasResults: !!(live.state && live.state.results && Object.keys(live.state.results).length),
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/admin/tournament' && req.method === 'POST') {
    return readBody(req, res, (body) => {
      const data = body && body.data;
      const errors = Bracket.validate(data);
      if (errors.length) return sendJson(res, 400, { ok: false, error: errors.join('\n'), errors });
      try {
        writeTournament(data);
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: err.message });
      }
      if (body.reset) {
        live.state = null;
        live.rev += 1;
      }
      live.art = {};
      persist();
      Voting.reset(!!body.reset);
      command('reload', { reset: !!body.reset, art: true });
      console.log(`  Turnuva kaydedildi (${Bracket.itemsOf(data).length} aday${body.reset ? ', sıfırlandı' : ''})`);
      sendJson(res, 200, { ok: true });
    });
  }

  if (pathname === '/api/admin/art' && req.method === 'POST') {
    return readBody(req, res, (body) => {
      const art = (body && body.art) || {};
      let read;
      try {
        read = readTournament();
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: err.message });
      }
      if (!read.data) return sendJson(res, 400, { ok: false, error: 'turnuva dosyası yok' });
      const items = Bracket.itemsOf(read.data) || [];
      const pct = (v) => Math.max(0, Math.min(100, Math.round(Number(v))));
      for (const it of items) {
        const a = art[it.id];
        if (!a) continue;
        if (Number.isFinite(+a.x)) it.focus = pct(a.x);
        if (Number.isFinite(+a.y)) it.focusY = pct(a.y);
        if (Number.isFinite(+a.zoom)) it.zoom = Math.max(100, Math.min(400, Math.round(+a.zoom)));
        if (it.focusY === 50) delete it.focusY;
        if (it.zoom === 100) delete it.zoom;
      }
      try {
        writeTournament(read.data);
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: err.message });
      }
      live.art = {};
      persist();
      command('reload', { art: true });
      sendJson(res, 200, { ok: true });
    });
  }

  if (pathname === '/api/admin/upload' && req.method === 'POST') {
    const original = url.searchParams.get('name') || 'dosya';
    const ext = path.extname(original).toLowerCase();
    if (!UPLOAD_EXT.has(ext)) {
      req.resume();
      return sendJson(res, 400, { ok: false, error: `Bu dosya türü desteklenmiyor (${ext || 'uzantısız'}). Görsel: jpg, png, webp, gif, svg · Video: mp4, webm` });
    }
    const len = Number(req.headers['content-length'] || 0);
    if (len > MAX_UPLOAD) {
      req.resume();
      return sendJson(res, 413, { ok: false, error: 'Dosya 2 GB sınırından büyük.' });
    }
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
    const base = slugify(path.basename(original, path.extname(original)));
    const name = `${base}-${crypto.randomBytes(3).toString('hex')}${ext === '.jpeg' ? '.jpg' : ext}`;
    const file = path.join(MEDIA_DIR, name);
    const out = fs.createWriteStream(file);
    let size = 0;
    let failed = false;
    const fail = (code, error) => {
      if (failed) return;
      failed = true;
      out.destroy();
      fs.unlink(file, () => {});
      sendJson(res, code, { ok: false, error });
    };
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_UPLOAD) {
        fail(413, 'Dosya 2 GB sınırından büyük.');
        req.destroy();
      }
    });
    req.on('aborted', () => fail(400, 'Yükleme yarıda kesildi.'));
    out.on('error', (err) => fail(500, err.message));
    out.on('finish', () => {
      if (failed) return;
      console.log(`  Yüklendi: media/${name} (${Math.round(size / 1024)} KB)`);
      sendJson(res, 200, { ok: true, path: `media/${name}`, size });
    });
    req.pipe(out);
    return;
  }

  if (pathname === '/api/admin/media' && req.method === 'GET') {
    const list = [];
    const walk = (dir, rel) => {
      let entries = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        if (e.name.startsWith('.')) continue;
        const r = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) walk(path.join(dir, e.name), r);
        else if (UPLOAD_EXT.has(path.extname(e.name).toLowerCase())) {
          const st = fs.statSync(path.join(dir, e.name));
          list.push({ path: `media/${r}`, size: st.size, mtime: st.mtimeMs });
        }
      }
    };
    walk(MEDIA_DIR, '');
    list.sort((a, b) => b.mtime - a.mtime);
    return sendJson(res, 200, { ok: true, files: list });
  }

  sendJson(res, 404, { ok: false });
}

// ---------- Online oylama (Supabase) ----------
// Sahnedeki maç değişince o maçın oylamasını açar, kazanan seçilince kapatır,
// canlı oy sayılarını bütün pencerelere 'poll' komutuyla yollar.
const Voting = (() => {
  let cfg = null;
  try {
    cfg = JSON.parse(fs.readFileSync(VOTE_FILE, 'utf8'));
    if (!cfg.url || !cfg.key || !cfg.secret) {
      console.error('  data/.oylama.json eksik: "url", "key" ve "secret" alanları gerekli.');
      cfg = null;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('  data/.oylama.json okunamadı:', err.message);
    cfg = null;
  }
  const api = { cfg, online: null, onState: () => {}, reset: () => {} };
  if (!cfg) return api;

  let openKey = null; // açık oylamanın kimliği + seçenekleri
  let target = null; // sonuçları izlenen oylama { id, matchId, a, b, open }
  let busy = Promise.resolve();
  let lastState = null;

  async function rpc(fn, body) {
    const r = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6000),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`${fn}: HTTP ${r.status} ${text.slice(0, 120)}`);
    return text ? JSON.parse(text) : null;
  }

  function setOnline(v, err) {
    if (api.online !== v) {
      api.online = v;
      if (!v) console.error('  Online oylamaya ulaşılamıyor' + (err ? `: ${err.message}` : '') + ' (internet bağlantısını kontrol edin)');
      else console.log('  Online oylama bağlı');
    }
  }

  /** Seyirci sayfasında gösterilecek görsel: yalnızca tam adres (https://) olanlar; yerel dosyalar oradan açılamaz. */
  function publicImage(id) {
    const it = T && T.item(id);
    const url = it && (it.logo || it.image);
    return typeof url === 'string' && /^https?:\/\//.test(url) ? url : undefined;
  }

  function desired(state) {
    if (!state || !T) return null;
    let m;
    try {
      m = T.match(T.normalize(state), state.current);
    } catch {
      return null;
    }
    if (m.status !== 'ready' || m.winner) return { matchId: m.id, poll: null, a: m.a, b: m.b };
    return {
      matchId: m.id,
      a: m.a,
      b: m.b,
      poll: {
        id: 'm' + m.id,
        title: `${T.label(m.id)} · ${m.roundName}`,
        options: [m.a, m.b].map((id) => ({ id, name: T.itemName(id), image: publicImage(id) })),
      },
    };
  }

  function sync(state, meta) {
    lastState = state;
    busy = busy
      .then(async () => {
        if (meta && meta.action === 'reset') {
          await rpc('eleme_reset', { p_secret: cfg.secret });
          openKey = null;
        }
        const d = desired(lastState);
        if (!d) return;
        if (d.poll) {
          const key = JSON.stringify(d.poll);
          if (key !== openKey) {
            await rpc('eleme_open_poll', { p_secret: cfg.secret, p_id: d.poll.id, p_title: d.poll.title, p_options: d.poll.options });
            openKey = key;
          }
          target = { id: d.poll.id, matchId: d.matchId, a: d.a, b: d.b, open: true };
        } else {
          if (openKey) {
            await rpc('eleme_close_polls', { p_secret: cfg.secret });
            openKey = null;
          }
          // Kapanan maçın son sonucunu bir kez daha oku (oylar silinmez)
          target = d.a && d.b ? { id: 'm' + d.matchId, matchId: d.matchId, a: d.a, b: d.b, open: false, final: true } : null;
        }
        setOnline(true);
      })
      .catch((err) => setOnline(false, err));
  }

  async function pollResults() {
    const t = target;
    if (!t) return;
    try {
      const r = await rpc('eleme_results', { p_secret: cfg.secret, p_id: t.id });
      setOnline(true);
      const aud = (r && r.audience) || {};
      const jury = (r && r.jury) || {};
      command('poll', {
        matchId: t.matchId,
        open: !!(r && r.status === 'open'),
        audience: { a: aud[t.a] || 0, b: aud[t.b] || 0 },
        jury: { a: jury[t.a] || 0, b: jury[t.b] || 0 },
      });
      if (t.final && target === t) target = null;
    } catch (err) {
      setOnline(false, err);
      command('poll', { matchId: t.matchId, offline: true });
    }
  }

  setInterval(pollResults, 1500);
  api.onState = sync;
  // Turnuva dosyası değişti: oylamaları baştan kur
  api.reset = (wipe) => {
    openKey = null;
    target = null;
    if (wipe) sync(null, { action: 'reset' });
    else if (live.state) sync(live.state, {});
  };
  // Sunucu açılırken kayıtlı durumla eşitle
  setTimeout(() => live.state && sync(live.state, {}), 500);
  return api;
})();

// ---------- Statik dosyalar ----------
function serveStatic(req, res, pathname) {
  if (pathname === '/') pathname = '/index.html';
  let file;
  try {
    file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
  } catch {
    res.writeHead(400);
    return res.end();
  }
  const rel = path.relative(ROOT, file);
  const parts = rel.split(path.sep);
  // Kök dışına, gizli dosyalara (.canli-durum.json, .oylama.json, .git ...) ve node_modules'a erişim yok
  if (rel.startsWith('..') || path.isAbsolute(rel) || parts.some((p) => p.startsWith('.')) || parts[0] === 'node_modules') {
    res.writeHead(404);
    return res.end('Bulunamadı');
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // control → control.html gibi uzantısız adresler
      if (!path.extname(file) && !pathname.endsWith('/')) return serveStatic(req, res, pathname + '.html');
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Bulunamadı');
    }
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const isMedia = /^(image|video|font)\//.test(type);
    const headers = {
      'Content-Type': type,
      'Accept-Ranges': 'bytes',
      // Kod ve veri her seferinde tazelensin; görseller/videolar kısa süre önbellekte kalsın
      'Cache-Control': isMedia ? 'public, max-age=300' : 'no-cache',
      'Last-Modified': st.mtime.toUTCString(),
      'X-Content-Type-Options': 'nosniff',
    };
    // Yüklenen SVG'ler içindeki betikler çalışmasın
    if (ext === '.svg') headers['Content-Security-Policy'] = "script-src 'none'";
    const range = req.headers.range && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (range) {
      let start = range[1] === '' ? st.size - Number(range[2]) : Number(range[1]);
      let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : st.size - 1;
      if (range[1] === '') end = st.size - 1;
      if (start < 0) start = 0;
      if (start >= st.size || end < start) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` });
        return res.end();
      }
      end = Math.min(end, st.size - 1);
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    if (req.headers['if-modified-since'] && new Date(req.headers['if-modified-since']) >= new Date(st.mtime.toUTCString())) {
      res.writeHead(304, headers);
      return res.end();
    }
    res.writeHead(200, { ...headers, 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end();
  }
  serveStatic(req, res, url.pathname);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  ${PORT} numaralı port kullanımda: başka bir sunucu penceresi açık kalmış.`);
    console.error('  Diğer sunucu pencerelerini kapatıp yeniden deneyin ya da başka port seçin (PORT=3001).\n');
  } else console.error(err);
  process.exit(1);
});

// '::' hem IPv6 hem IPv4 bağlantılarını dinler. Böylece aynı portta başka bir sunucu
// varsa sessizce yan yana çalışmaz, açık hata verir.
server.listen({ port: PORT, host: '::', ipv6Only: false }, () => {
  const lan = lanUrls();
  const { file } = (() => {
    try {
      return readTournament();
    } catch {
      return { file: null };
    }
  })();
  console.log('\n  Fast Tournament · eleme oylama sunucusu çalışıyor\n');
  console.log(`  Sahne          http://localhost:${PORT}/`);
  console.log(`  Kontrol paneli http://localhost:${PORT}/control.html`);
  console.log(`  Düzenleme      http://localhost:${PORT}/duzenle.html`);
  if (file === EXAMPLE_FILE) console.log('\n  Şu an örnek turnuva açık. Kendi adaylarınızı düzenleme sayfasından ekleyin.');
  if (T) console.log(`\n  Turnuva        ${T.title || '(adsız)'} · ${T.items.length} aday · ${T.playableCount} maç`);
  if (lan.length) {
    console.log('\n  Telefondan kumanda (aynı Wi-Fi):');
    for (const u of lan) console.log(`                 ${u}/kumanda.html`);
  } else {
    console.log("\n  Ağ bağlantısı bulunamadı: telefon kumandası için bilgisayarı Wi-Fi'ye bağlayın.");
  }
  console.log(`\n  Kumanda PIN    ${PIN}`);
  if (Voting.cfg) {
    console.log(`\n  Seyirci oylama ${Voting.cfg.page}`);
    if (Voting.cfg.juryCode) console.log(`  Jüri bağlantısı ${Voting.cfg.page}?juri=${Voting.cfg.juryCode}`);
  } else {
    console.log('\n  Online oylama kapalı (kurulum: README → Online seyirci oylaması)');
  }
  console.log('');
  console.log('  Kapatmak için bu pencereyi kapatın ya da Ctrl+C.\n');
});
