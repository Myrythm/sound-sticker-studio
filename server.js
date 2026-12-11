import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { inspectAndPrepareMedia, renderStickerBundle } from './lib/media.js';
import { downloadFromUrl } from './lib/url-downloader.js';
import { getWhatsAppSender } from './lib/whatsapp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3456;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const TMP_ROOT = path.join(__dirname, '.tmp_studio');
const UPLOADS_DIR = path.join(TMP_ROOT, 'uploads');
const JOBS_DIR = path.join(TMP_ROOT, 'jobs');
const MAX_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB
const TEMP_MAX_AGE_MS = 2 * 60 * 60 * 1000; // uploads and exports are kept for 2 hours

// The WhatsApp login is kept in the user's own app-data folder, outside the project,
// so zipping, sharing or syncing the project folder can't leak it.
function defaultDataDir() {
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'SoundStickerStudio');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'SoundStickerStudio');
  }
  return path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'sound-sticker-studio');
}
const WA_AUTH_DIR = process.env.WA_AUTH_DIR ? path.resolve(process.env.WA_AUTH_DIR) : path.join(defaultDataDir(), 'wa_auth');
const LEGACY_WA_AUTH_DIR = path.join(TMP_ROOT, 'wa_auth');

const mediaStore = new Map();
const jobStore = new Map();
const waSender = getWhatsAppSender(WA_AUTH_DIR);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.zip': 'application/zip'
};

function getMime(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

/* ---------- Request safety ----------
 * The studio has no login, so it must only answer the page it serves itself.
 * - Host allowlist: stops DNS rebinding (another site's name pointed at 127.0.0.1).
 * - Same-origin check on POST: stops other sites from driving the API through the browser.
 * - JSON content type on POST: forces a CORS preflight, which this server never approves.
 */

function buildAllowedHostnames() {
  const names = new Set(['localhost', '127.0.0.1', '[::1]']);
  const bind = HOST.toLowerCase();
  if (bind === '0.0.0.0' || bind === '::' || bind === '[::]') {
    // Listening on every interface: accept this machine's own addresses.
    for (const list of Object.values(os.networkInterfaces())) {
      for (const addr of list || []) {
        names.add(addr.family === 'IPv6' ? `[${addr.address.toLowerCase()}]` : addr.address);
      }
    }
  } else {
    names.add(bind.includes(':') && !bind.startsWith('[') ? `[${bind}]` : bind);
  }
  // Extra names, e.g. ALLOWED_HOSTS=my-pc.local
  for (const extra of String(process.env.ALLOWED_HOSTS || '').split(',')) {
    const name = extra.trim().toLowerCase();
    if (name) names.add(name);
  }
  return names;
}

const ALLOWED_HOSTNAMES = buildAllowedHostnames();

function hostnameOf(hostHeader) {
  const value = String(hostHeader || '').trim().toLowerCase();
  if (value.startsWith('[')) {
    const end = value.indexOf(']');
    return end === -1 ? '' : value.slice(0, end + 1);
  }
  return value.split(':')[0];
}

function isAllowedHost(req) {
  return ALLOWED_HOSTNAMES.has(hostnameOf(req.headers.host));
}

function isSameOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = req.headers.origin;
  // Browsers always send Origin on POST. No Origin means a local tool such as curl.
  if (origin === undefined) return true;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === 'http:' && parsed.host === String(req.headers.host).toLowerCase();
  } catch {
    return false; // includes "null" from sandboxed frames and file:// pages
  }
}

function hasJsonContentType(req) {
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  return type === 'application/json';
}

const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "media-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; '),
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin'
};

function setSecurityHeaders(res) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }
}

/* ---------- Network access ----------
 * When HOST is not a loopback address, other devices can reach the studio.
 * They must then open it once with a secret link printed at startup.
 */
const LOOPBACK_BINDS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const NETWORK_KEY = LOOPBACK_BINDS.has(HOST.toLowerCase()) ? null : crypto.randomBytes(18).toString('base64url');
const KEY_COOKIE = 'studio_key';

function isLoopbackClient(req) {
  const addr = req.socket.remoteAddress || '';
  return addr === '::1' || addr.startsWith('127.') || addr.startsWith('::ffff:127.');
}

function keyMatches(value) {
  if (!value || !NETWORK_KEY) return false;
  const given = Buffer.from(String(value));
  const expected = Buffer.from(NETWORK_KEY);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

function readCookie(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

function rejectRequest(res, status, message) {
  res.setHeader('Connection', 'close');
  sendJson(res, status, { error: message });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

function sanitizeFilename(rawName, fallback = 'media.bin') {
  const decoded = (() => {
    try {
      return decodeURIComponent(rawName || '');
    } catch {
      return rawName || '';
    }
  })();
  const base = path.basename(decoded)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-120)
    // No ".", "..", hidden names, or trailing dots (Windows drops them).
    .replace(/^\.+|\.+$/g, '');
  if (!base) return fallback;
  // Names like CON or NUL.mp4 are devices on Windows, not files.
  return WINDOWS_RESERVED_NAME.test(base) ? `_${base}` : base;
}

async function readJsonBody(req, limitBytes = 2 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limitBytes) {
      throw new Error('Request is too large.');
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

async function streamFileWithRange(req, res, filePath, { downloadName = null } = {}) {
  let stat;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const total = stat.size;
  const contentType = getMime(filePath);
  const headers = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache'
  };
  if (downloadName) {
    headers['Content-Disposition'] = `attachment; filename="${sanitizeFilename(downloadName)}"`;
  }

  const range = req.headers.range;
  if (range && !downloadName) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
    if (start >= total || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    headers['Content-Range'] = `bytes ${start}-${end}/${total}`;
    headers['Content-Length'] = String(end - start + 1);
    res.writeHead(206, headers);
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  headers['Content-Length'] = String(total);
  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
}

async function handleUpload(req, res, urlObj) {
  const kind = urlObj.searchParams.get('kind') === 'audio' ? 'audio' : 'video';
  const rawName = req.headers['x-filename'] || (kind === 'audio' ? 'audio.mp3' : 'video.mp4');
  const safeName = sanitizeFilename(String(rawName), kind === 'audio' ? 'audio.mp3' : 'video.mp4');

  const id = crypto.randomBytes(8).toString('hex');
  const uploadDir = path.join(UPLOADS_DIR, id);
  await fsp.mkdir(uploadDir, { recursive: true });
  const savedPath = path.join(uploadDir, safeName);

  try {
    let bytesWritten = 0;
    await new Promise((resolve, reject) => {
      const ws = fs.createWriteStream(savedPath);
      req.on('data', (chunk) => {
        bytesWritten += chunk.length;
        if (bytesWritten > MAX_UPLOAD_BYTES) {
          req.destroy();
          ws.destroy();
          reject(new Error('This file is over the 250 MB limit. Choose a shorter or smaller file.'));
        }
      });
      req.on('error', reject);
      ws.on('error', reject);
      ws.on('finish', resolve);
      req.pipe(ws);
    });

    if (bytesWritten === 0) {
      throw new Error('This file is empty. Choose another file.');
    }

    const meta = await inspectAndPrepareMedia(savedPath, kind, uploadDir);
    if (kind === 'video' && !meta.hasVideo) {
      throw new Error('This file has no video or animation. Choose an MP4, MOV, WebM, GIF or WebP file.');
    }

    const record = {
      id,
      kind,
      filename: safeName,
      createdAt: Date.now(),
      ...meta
    };
    mediaStore.set(id, record);

    sendJson(res, 200, {
      id,
      kind,
      filename: safeName,
      size: record.size,
      duration: record.duration,
      width: record.width,
      height: record.height,
      hasVideo: record.hasVideo,
      hasAudio: record.hasAudio,
      isWebp: record.isWebp,
      isGif: record.isGif,
      previewUrl: `/api/media/${id}/preview`
    });
  } catch (err) {
    await fsp.rm(uploadDir, { recursive: true, force: true }).catch(() => {});
    sendJson(res, 400, { error: err.message || 'Couldn\'t read this file. Try another one.' });
  }
}

async function handleImportUrl(req, res) {
  let uploadDir = null;
  try {
    const body = await readJsonBody(req);
    const kind = body.kind === 'audio' ? 'audio' : 'video';
    const rawUrl = String(body.url || '').trim();
    const cookiesFromBrowser = String(body.cookiesFromBrowser || '').trim();

    const id = crypto.randomBytes(8).toString('hex');
    uploadDir = path.join(UPLOADS_DIR, id);
    await fsp.mkdir(uploadDir, { recursive: true });

    const dl = await downloadFromUrl(rawUrl, kind, uploadDir, { cookiesFromBrowser });
    const meta = await inspectAndPrepareMedia(dl.filePath, kind, uploadDir);

    if (kind === 'video' && !meta.hasVideo) {
      throw new Error('This link has no video in it. Check that the post contains a video, not only photos or text.');
    }

    const record = {
      id,
      kind,
      filename: dl.displayName,
      platform: dl.platform,
      platformLabel: dl.platformLabel,
      sourceUrl: dl.sourceUrl,
      createdAt: Date.now(),
      ...meta
    };
    mediaStore.set(id, record);

    sendJson(res, 200, {
      id,
      kind,
      filename: record.filename,
      platform: record.platform,
      platformLabel: record.platformLabel,
      size: record.size,
      duration: record.duration,
      width: record.width,
      height: record.height,
      hasVideo: record.hasVideo,
      hasAudio: record.hasAudio,
      isWebp: record.isWebp,
      isGif: record.isGif,
      previewUrl: `/api/media/${id}/preview`
    });
  } catch (err) {
    if (uploadDir) {
      await fsp.rm(uploadDir, { recursive: true, force: true }).catch(() => {});
    }
    sendJson(res, 400, { error: err.message || 'Couldn\'t import from this link.', code: err.code || null });
  }
}

async function handleWaSend(req, res) {
  try {
    const body = await readJsonBody(req);
    const job = jobStore.get(body.jobId);
    if (!job) {
      sendJson(res, 404, { error: 'This export has expired. Export the sticker again.' });
      return;
    }

    const items = {
      sticker: Boolean(body.items?.sticker),
      includeAudioInSticker: body.items?.includeAudioInSticker !== false && Boolean(job.result.hasOutputAudio),
      voiceNote: Boolean(body.items?.voiceNote) && Boolean(job.result.hasOutputAudio),
      video: Boolean(body.items?.video)
    };

    const files = {
      webpPath: job.result.files.webp ? path.join(job.dir, job.result.files.webp.filename) : null,
      oggPath: job.result.files.ogg ? path.join(job.dir, job.result.files.ogg.filename) : null,
      mp4Path: job.result.files.mp4 ? path.join(job.dir, job.result.files.mp4.filename) : null
    };

    const status = await waSender.queueAndSend({
      files,
      items,
      duration: job.result.duration,
      webpDuration: job.result.webpDuration,
      soundSha256: job.result.soundSha256 || null,
      targetPhone: body.targetPhone || 'self'
    });

    sendJson(res, 200, status);
  } catch (err) {
    sendJson(res, 400, { error: err.message || 'Couldn\'t start sending to WhatsApp.' });
  }
}

async function handleRender(req, res) {
  try {
    const body = await readJsonBody(req);
    const videoMeta = mediaStore.get(body.videoId);
    if (!videoMeta) {
      sendJson(res, 400, { error: 'The clip has expired. Add it again.' });
      return;
    }

    let audioMeta = null;
    if (body.mode === 'separate' && body.audioId) {
      audioMeta = mediaStore.get(body.audioId);
      if (!audioMeta) {
        sendJson(res, 400, { error: 'The audio has expired. Add it again.' });
        return;
      }
    }

    const jobId = crypto.randomBytes(8).toString('hex');
    const jobDir = path.join(JOBS_DIR, jobId);

    const result = await renderStickerBundle(jobDir, {
      ...body,
      videoMeta,
      audioMeta
    });

    jobStore.set(jobId, {
      id: jobId,
      dir: jobDir,
      createdAt: Date.now(),
      result
    });

    const withUrls = (item) =>
      item
        ? {
            ...item,
            url: `/api/jobs/${jobId}/${encodeURIComponent(item.filename)}`,
            downloadUrl: `/api/jobs/${jobId}/${encodeURIComponent(item.filename)}?download=1`
          }
        : null;

    sendJson(res, 200, {
      jobId,
      duration: result.duration,
      webpDuration: result.webpDuration,
      hasOutputAudio: result.hasOutputAudio,
      webpFps: result.webpFps,
      webpQuality: result.webpQuality,
      waCompliant: result.waCompliant,
      frameWidth: result.frameWidth,
      frameHeight: result.frameHeight,
      files: {
        webp: withUrls(result.files.webp),
        mp4: withUrls(result.files.mp4),
        ogg: withUrls(result.files.ogg),
        mp3: withUrls(result.files.mp3),
        zip: withUrls(result.files.zip)
      }
    });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Export failed. Try again.' });
  }
}

// Removes folders this run doesn't know about (left by earlier runs) once they're old.
async function sweepUnknownFolders(dir, store, now) {
  let names = [];
  try {
    names = await fsp.readdir(dir);
  } catch {
    return;
  }
  for (const name of names) {
    if (store.has(name)) continue;
    const full = path.join(dir, name);
    const stat = await fsp.stat(full).catch(() => null);
    if (stat && now - stat.mtimeMs > TEMP_MAX_AGE_MS) {
      await fsp.rm(full, { recursive: true, force: true }).catch(() => {});
    }
  }
}

async function cleanupOldTempFiles() {
  const now = Date.now();
  for (const [id, rec] of mediaStore.entries()) {
    if (now - rec.createdAt > TEMP_MAX_AGE_MS) {
      mediaStore.delete(id);
      await fsp.rm(path.join(UPLOADS_DIR, id), { recursive: true, force: true }).catch(() => {});
    }
  }
  for (const [id, rec] of jobStore.entries()) {
    if (now - rec.createdAt > TEMP_MAX_AGE_MS) {
      jobStore.delete(id);
      await fsp.rm(rec.dir, { recursive: true, force: true }).catch(() => {});
    }
  }
  await sweepUnknownFolders(UPLOADS_DIR, mediaStore, now);
  await sweepUnknownFolders(JOBS_DIR, jobStore, now);
}

async function initWorkspace() {
  await fsp.mkdir(UPLOADS_DIR, { recursive: true });
  await fsp.mkdir(JOBS_DIR, { recursive: true });
}

const server = http.createServer(async (req, res) => {
  try {
    setSecurityHeaders(res);

    if (!isAllowedHost(req)) {
      rejectRequest(res, 403, `Open the studio at http://localhost:${PORT} instead.`);
      return;
    }

    const urlObj = new URL(req.url || '/', 'http://localhost');
    const pathname = urlObj.pathname;

    if (NETWORK_KEY && !isLoopbackClient(req)) {
      if (req.method === 'GET' && keyMatches(urlObj.searchParams.get('key'))) {
        res.writeHead(303, {
          'Set-Cookie': `${KEY_COOKIE}=${NETWORK_KEY}; HttpOnly; SameSite=Strict; Path=/`,
          Location: '/',
          'Cache-Control': 'no-store'
        });
        res.end();
        return;
      }
      if (!keyMatches(readCookie(req, KEY_COOKIE))) {
        rejectRequest(res, 401, 'Open the studio with the link shown in the terminal where it is running.');
        return;
      }
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      if (!isSameOrigin(req)) {
        rejectRequest(res, 403, 'Blocked a request that came from another website.');
        return;
      }
      if (pathname === '/api/upload') {
        // A custom header also forces a preflight for cross-site uploads.
        if (!req.headers['x-filename']) {
          rejectRequest(res, 400, 'Missing the file name header.');
          return;
        }
      } else if (!hasJsonContentType(req)) {
        rejectRequest(res, 415, 'Send this request as JSON.');
        return;
      }
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { ok: true, name: 'wa-sticker-audio-studio' });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/upload') {
      await handleUpload(req, res, urlObj);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/import-url') {
      await handleImportUrl(req, res);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/render') {
      await handleRender(req, res);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/wa/status') {
      sendJson(res, 200, waSender.getStatus());
      return;
    }

    if (req.method === 'POST' && pathname === '/api/wa/send') {
      await handleWaSend(req, res);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/wa/cancel') {
      const status = await waSender.cancelPending();
      sendJson(res, 200, status);
      return;
    }

    if (req.method === 'POST' && pathname === '/api/wa/logout') {
      const status = await waSender.logout();
      sendJson(res, 200, status);
      return;
    }

    const mediaPreviewMatch = /^\/api\/media\/([a-f0-9]+)\/preview$/.exec(pathname);
    if (req.method === 'GET' && mediaPreviewMatch) {
      const rec = mediaStore.get(mediaPreviewMatch[1]);
      if (!rec) {
        sendJson(res, 404, { error: 'Media not found.' });
        return;
      }
      await streamFileWithRange(req, res, rec.previewPath);
      return;
    }

    const jobFileMatch = /^\/api\/jobs\/([a-f0-9]+)\/([^/]+)$/.exec(pathname);
    if (req.method === 'GET' && jobFileMatch) {
      const job = jobStore.get(jobFileMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: 'Export not found.' });
        return;
      }
      const safeFile = path.basename(decodeURIComponent(jobFileMatch[2]));
      const targetPath = path.join(job.dir, safeFile);
      const isDownload = urlObj.searchParams.get('download') === '1';
      await streamFileWithRange(req, res, targetPath, {
        downloadName: isDownload ? safeFile : null
      });
      return;
    }

    // Serve static frontend files
    if (req.method === 'GET') {
      const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const fullPath = path.resolve(PUBLIC_DIR, relPath);
      if (!fullPath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      await streamFileWithRange(req, res, fullPath);
      return;
    }

    res.writeHead(405);
    res.end('Method Not Allowed');
  } catch (err) {
    if (!res.headersSent) {
      sendJson(res, 500, { error: err.message || 'Internal server error' });
    }
  }
});

function printStartupInfo() {
  console.log(`Sound Sticker Studio is running at http://localhost:${PORT}`);
  if (!NETWORK_KEY) return;
  const lanHosts = [...ALLOWED_HOSTNAMES].filter(
    (h) => !LOOPBACK_BINDS.has(h) && !h.startsWith('[fe80') && !h.startsWith('[::ffff')
  );
  console.log('');
  console.log(`HOST is ${HOST}, so other devices on your network can reach the studio.`);
  console.log('They need this private link (it changes every time the studio starts):');
  for (const h of lanHosts) {
    console.log(`  http://${h}:${PORT}/?key=${NETWORK_KEY}`);
  }
  console.log('Anyone with the link can use the studio and send from your linked WhatsApp.');
  console.log('To keep it on this computer only, start without HOST.');
}

initWorkspace().then(() => {
  setInterval(cleanupOldTempFiles, 15 * 60 * 1000).unref();
  server.listen(PORT, HOST, () => {
    printStartupInfo();
    // Only after the port is ours, so a second copy that fails to start can't move files in use.
    waSender.moveLegacyAuth(LEGACY_WA_AUTH_DIR);
    cleanupOldTempFiles();
  });
});
