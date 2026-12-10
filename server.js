import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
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

const mediaStore = new Map();
const jobStore = new Map();
const waSender = getWhatsAppSender(TMP_ROOT);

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

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function sanitizeFilename(rawName, fallback = 'media.bin') {
  const decoded = (() => {
    try {
      return decodeURIComponent(rawName || '');
    } catch {
      return rawName || '';
    }
  })();
  const base = path.basename(decoded || fallback).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || fallback;
}

async function readJsonBody(req, limitBytes = 2 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limitBytes) {
      throw new Error('Request payload terlalu besar.');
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
          reject(new Error('Ukuran file melebihi batas maksimal 250 MB.'));
        }
      });
      req.on('error', reject);
      ws.on('error', reject);
      ws.on('finish', resolve);
      req.pipe(ws);
    });

    if (bytesWritten === 0) {
      throw new Error('File kosong tidak dapat diproses.');
    }

    const meta = await inspectAndPrepareMedia(savedPath, kind, uploadDir);
    if (kind === 'video' && !meta.hasVideo) {
      throw new Error('File tidak memiliki stream video/animasi yang valid.');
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
    sendJson(res, 400, { error: err.message || 'Gagal memproses file upload.' });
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
      throw new Error('Link tersebut tidak menghasilkan stream video yang valid.');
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
    sendJson(res, 400, { error: err.message || 'Gagal mengambil media dari link.' });
  }
}

async function handleWaSend(req, res) {
  try {
    const body = await readJsonBody(req);
    const job = jobStore.get(body.jobId);
    if (!job) {
      sendJson(res, 404, { error: 'Hasil ekspor tidak ditemukan. Silakan render ulang terlebih dahulu.' });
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
    sendJson(res, 400, { error: err.message || 'Gagal memproses pengiriman ke WhatsApp.' });
  }
}

async function handleRender(req, res) {
  try {
    const body = await readJsonBody(req);
    const videoMeta = mediaStore.get(body.videoId);
    if (!videoMeta) {
      sendJson(res, 400, { error: 'File video/stiker tidak ditemukan. Silakan unggah ulang.' });
      return;
    }

    let audioMeta = null;
    if (body.mode === 'separate' && body.audioId) {
      audioMeta = mediaStore.get(body.audioId);
      if (!audioMeta) {
        sendJson(res, 400, { error: 'File audio terpisah tidak ditemukan. Silakan unggah ulang.' });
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
      files: {
        webp: withUrls(result.files.webp),
        mp4: withUrls(result.files.mp4),
        ogg: withUrls(result.files.ogg),
        mp3: withUrls(result.files.mp3),
        zip: withUrls(result.files.zip)
      }
    });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Gagal merender stiker dan audio.' });
  }
}

async function cleanupOldTempFiles() {
  const maxAgeMs = 2 * 60 * 60 * 1000;
  const now = Date.now();
  for (const [id, rec] of mediaStore.entries()) {
    if (now - rec.createdAt > maxAgeMs) {
      mediaStore.delete(id);
      await fsp.rm(path.join(UPLOADS_DIR, id), { recursive: true, force: true }).catch(() => {});
    }
  }
  for (const [id, rec] of jobStore.entries()) {
    if (now - rec.createdAt > maxAgeMs) {
      jobStore.delete(id);
      await fsp.rm(rec.dir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

async function initWorkspace() {
  await fsp.mkdir(UPLOADS_DIR, { recursive: true });
  await fsp.mkdir(JOBS_DIR, { recursive: true });
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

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
        sendJson(res, 404, { error: 'Media tidak ditemukan.' });
        return;
      }
      await streamFileWithRange(req, res, rec.previewPath);
      return;
    }

    const jobFileMatch = /^\/api\/jobs\/([a-f0-9]+)\/([^/]+)$/.exec(pathname);
    if (req.method === 'GET' && jobFileMatch) {
      const job = jobStore.get(jobFileMatch[1]);
      if (!job) {
        sendJson(res, 404, { error: 'Hasil render tidak ditemukan.' });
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

initWorkspace().then(() => {
  setInterval(cleanupOldTempFiles, 15 * 60 * 1000).unref();
  server.listen(PORT, HOST, () => {
    console.log(`WA Sticker Audio Studio aktif di http://localhost:${PORT}`);
  });
});
