import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const MAX_DOWNLOAD_BYTES = 200 * 1024 * 1024; // same limit as yt-dlp's --max-filesize
const MAX_PAGE_BYTES = 5 * 1024 * 1024;

// Where the fallback downloaders may connect. Media links come from third-party
// pages and APIs, so they are only followed to the platforms' own video CDNs.
const THREADS_PAGE_HOSTS = ['threads.net', 'threads.com', 'instagram.com'];
const THREADS_MEDIA_HOSTS = ['cdninstagram.com', 'fbcdn.net'];
const FXTWITTER_API_HOSTS = ['api.fxtwitter.com'];
const X_MEDIA_HOSTS = ['twimg.com'];

const ALLOWED_BROWSERS = new Set(['chrome', 'edge', 'firefox', 'brave', 'opera']);

const PLATFORM_RULES = [
  {
    id: 'youtube',
    label: 'YouTube',
    hosts: ['youtube.com', 'youtu.be', 'youtube-nocookie.com']
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    hosts: ['tiktok.com']
  },
  {
    id: 'instagram',
    label: 'Instagram',
    hosts: ['instagram.com', 'instagr.am']
  },
  {
    id: 'threads',
    label: 'Threads',
    hosts: ['threads.net', 'threads.com']
  },
  {
    id: 'x',
    label: 'X / Twitter',
    hosts: ['x.com', 'twitter.com', 't.co', 'fxtwitter.com', 'vxtwitter.com']
  }
];

function hostMatches(hostname, allowedRoot) {
  return hostname === allowedRoot || hostname.endsWith(`.${allowedRoot}`);
}

function isHttpsOnHosts(urlStr, roots) {
  try {
    const u = new URL(urlStr);
    const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && roots.some((r) => hostMatches(host, r));
  } catch {
    return false;
  }
}

/**
 * fetch() that only ever connects to the given hosts, redirects included.
 * Returns null when the URL or any redirect points elsewhere.
 */
async function fetchWithinHosts(urlStr, roots, { headers = {}, timeoutMs = 25000 } = {}) {
  let current = urlStr;
  const signal = AbortSignal.timeout(timeoutMs);
  for (let hop = 0; hop < 5; hop += 1) {
    if (!isHttpsOnHosts(current, roots)) return null;
    const resp = await fetch(current, { headers, redirect: 'manual', signal });
    if (resp.status >= 300 && resp.status < 400 && resp.headers.get('location')) {
      await resp.body?.cancel().catch(() => {});
      current = new URL(resp.headers.get('location'), current).toString();
      continue;
    }
    return resp;
  }
  return null;
}

async function readTextLimited(resp, maxBytes = MAX_PAGE_BYTES) {
  const declared = Number(resp.headers.get('content-length'));
  if (declared > maxBytes) {
    await resp.body?.cancel().catch(() => {});
    return null;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of resp.body) {
    total += chunk.length;
    if (total > maxBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function tooLargeError() {
  const err = new Error('The video at this link is over the 200 MB limit.');
  err.code = 'TOO_LARGE';
  return err;
}

/**
 * Streams a media file to disk, stopping at MAX_DOWNLOAD_BYTES.
 * Returns false when the link is unusable (wrong host, error page, too small).
 */
async function downloadMediaWithinHosts(urlStr, roots, outPath, { headers = {}, minBytes = 1 } = {}) {
  const resp = await fetchWithinHosts(urlStr, roots, { headers, timeoutMs: 180000 });
  if (!resp) return false;
  const ctype = (resp.headers.get('content-type') || '').toLowerCase();
  if (!resp.ok || !resp.body || ctype.includes('text/html')) {
    await resp.body?.cancel().catch(() => {});
    return false;
  }
  if (Number(resp.headers.get('content-length')) > MAX_DOWNLOAD_BYTES) {
    await resp.body.cancel().catch(() => {});
    throw tooLargeError();
  }

  let total = 0;
  const limiter = new Transform({
    transform(chunk, _enc, done) {
      total += chunk.length;
      done(total > MAX_DOWNLOAD_BYTES ? tooLargeError() : null, chunk);
    }
  });
  try {
    await pipeline(Readable.fromWeb(resp.body), limiter, createWriteStream(outPath));
  } catch (err) {
    await fs.rm(outPath, { force: true }).catch(() => {});
    throw err;
  }
  if (total < minBytes) {
    await fs.rm(outPath, { force: true }).catch(() => {});
    return false;
  }
  return true;
}

export function parseSupportedUrl(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    throw new Error('Paste a link first.');
  }

  let parsed;
  try {
    parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    throw new Error('This doesn\'t look like a link. Copy the full address from the app or browser.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https links work.');
  }

  const host = parsed.hostname.toLowerCase();
  for (const p of PLATFORM_RULES) {
    if (p.hosts.some((h) => hostMatches(host, h))) {
      return {
        url: parsed.toString(),
        platform: p.id,
        platformLabel: p.label
      };
    }
  }

  throw new Error('Links from this site aren\'t supported. Use a YouTube, TikTok, Instagram, Threads or X link.');
}

let cachedRunner = null;

export async function resolveYtDlp() {
  if (cachedRunner) return cachedRunner;

  const candidates = [
    { cmd: 'yt-dlp', baseArgs: [] },
    { cmd: 'python', baseArgs: ['-m', 'yt_dlp'] }
  ];

  for (const cand of candidates) {
    try {
      const { stdout } = await execFileAsync(cand.cmd, [...cand.baseArgs, '--version'], { timeout: 10000 });
      if (stdout && stdout.trim()) {
        cachedRunner = { ...cand, version: stdout.trim() };
        return cachedRunner;
      }
    } catch {
      // try next
    }
  }

  throw new Error('Link import needs yt-dlp. Install it with "python -m pip install -U yt-dlp", then try again.');
}

async function runYtDlp(args, timeoutMs = 150000) {
  const runner = await resolveYtDlp();
  try {
    const { stdout, stderr } = await execFileAsync(runner.cmd, [...runner.baseArgs, ...args], {
      maxBuffer: 15 * 1024 * 1024,
      timeout: timeoutMs
    });
    return { stdout, stderr };
  } catch (err) {
    const msg = (err.stderr || err.stdout || err.message || 'Download failed').trim();
    throw new Error(msg);
  }
}

async function findDownloadedMedia(outDir) {
  const entries = await fs.readdir(outDir);
  const ignoredExt = new Set(['.json', '.part', '.ytdl', '.txt', '.jpg', '.jpeg', '.png', '.webp']);
  const mediaFiles = [];

  for (const name of entries) {
    const ext = path.extname(name).toLowerCase();
    if (!name.startsWith('imported')) continue;
    if (name.endsWith('.info.json') || ignoredExt.has(ext)) continue;
    const full = path.join(outDir, name);
    const st = await fs.stat(full);
    if (st.isFile() && st.size > 0) {
      mediaFiles.push({ name, path: full, size: st.size });
    }
  }

  if (mediaFiles.length === 0) return null;
  mediaFiles.sort((a, b) => b.size - a.size);
  return mediaFiles[0];
}

async function readTitleFromInfoJson(outDir) {
  try {
    const entries = await fs.readdir(outDir);
    const infoFile = entries.find((n) => n.endsWith('.info.json'));
    if (!infoFile) return null;
    const raw = JSON.parse(await fs.readFile(path.join(outDir, infoFile), 'utf8'));
    return raw.title || raw.fulltitle || raw.id || null;
  } catch {
    return null;
  }
}

function buildSafeDisplayName(title, platform, ext) {
  const clean = String(title || platform || 'video')
    .replace(/[^\p{L}\p{N}\s._-]/gu, '')
    .replace(/\s+/g, '_')
    .slice(0, 48)
    .replace(/^_+|_+$/g, '');
  return `${clean || platform}${ext}`;
}

/**
 * Fallback for public X/Twitter posts via FxTwitter API when yt-dlp guest token is throttled.
 */
async function fallbackDownloadX(urlStr, kind, outDir) {
  const match = /(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com)\/([^/]+)\/status\/(\d+)/i.exec(urlStr);
  if (!match) return null;

  const [, user, statusId] = match;
  const apiUrl = `https://api.fxtwitter.com/${encodeURIComponent(user)}/status/${statusId}`;
  const resp = await fetchWithinHosts(apiUrl, FXTWITTER_API_HOSTS, {
    headers: { 'User-Agent': 'StikerWAAudioStudio/1.0' }
  });
  if (!resp || !resp.ok) return null;

  const text = await readTextLimited(resp);
  if (!text) return null;
  const json = JSON.parse(text);
  const videos = json?.tweet?.media?.videos || [];
  if (!videos.length || !videos[0].url) return null;

  const outPath = path.join(outDir, 'imported.mp4');
  const saved = await downloadMediaWithinHosts(videos[0].url, X_MEDIA_HOSTS, outPath);
  if (!saved) return null;

  return {
    filePath: outPath,
    title: json?.tweet?.text?.slice(0, 48) || `x_${statusId}`,
    kind
  };
}

function decodeExtractedUrl(raw) {
  return String(raw || '')
    .replace(/\\u0026/gi, '&')
    .replace(/\\\//g, '/')
    .replace(/&amp;/gi, '&')
    .trim();
}

function extractVideoUrlsFromHtml(html) {
  const found = [];
  const seen = new Set();
  const add = (u) => {
    const clean = decodeExtractedUrl(u);
    if (!clean || !/^https?:\/\//i.test(clean) || seen.has(clean)) return;
    seen.add(clean);
    found.push(clean);
  };

  // 1) Direct <video src> / <source src> (common on /embed pages)
  for (const m of html.matchAll(/<(?:video|source)\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
    add(m[1]);
  }

  // 2) og:video meta tags
  for (const m of html.matchAll(/<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["']([^"']+)["']/gi)) {
    add(m[1]);
  }

  // 3) video_versions JSON embedded inside Threads/Instagram script payloads
  for (const m of html.matchAll(/"video_versions"\s*:\s*\[\s*\{[^[\]]*?"url"\s*:\s*"([^"]+)"/g)) {
    add(m[1]);
  }

  // 4) Direct Meta CDN mp4 URLs inside script JSON
  for (const m of html.matchAll(/https:(?:\\\/\\\/|\/\/)[^"'\s<>\\]*cdninstagram\.com[^"'\s<>]*?\.mp4[^"'\s<>]*/gi)) {
    add(m[0]);
  }

  return found;
}

/**
 * Dedicated extractor for public Threads posts (threads.com & threads.net).
 * Tries the lightweight /embed page first, then the regular post page.
 */
async function fallbackDownloadThreads(urlStr, outDir) {
  const parsed = new URL(urlStr);
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  const embedPath = cleanPath.endsWith('/embed') ? cleanPath : `${cleanPath}/embed`;
  const altHost = parsed.hostname.includes('threads.com')
    ? parsed.hostname.replace('threads.com', 'threads.net')
    : parsed.hostname.replace('threads.net', 'threads.com');

  const pageUrls = [
    `https://${parsed.hostname}${embedPath}`,
    `https://${altHost}${embedPath}`,
    `https://${parsed.hostname}${cleanPath}`,
    `https://${altHost}${cleanPath}`
  ];

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9,id;q=0.8'
  };

  for (const pageUrl of pageUrls) {
    let html = '';
    try {
      const resp = await fetchWithinHosts(pageUrl, THREADS_PAGE_HOSTS, { headers });
      if (!resp || !resp.ok) continue;
      html = (await readTextLimited(resp)) || '';
    } catch {
      continue;
    }
    if (!html) continue;

    const titleMatch = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(html);
    const candidates = extractVideoUrlsFromHtml(html).filter((u) => isHttpsOnHosts(u, THREADS_MEDIA_HOSTS));

    for (const mediaUrl of candidates) {
      const outPath = path.join(outDir, 'imported.mp4');
      try {
        const saved = await downloadMediaWithinHosts(mediaUrl, THREADS_MEDIA_HOSTS, outPath, {
          headers: { 'User-Agent': headers['User-Agent'], Referer: 'https://www.threads.net/' },
          minBytes: 8192
        });
        if (!saved) continue;
        return {
          filePath: outPath,
          title: titleMatch?.[1]?.slice(0, 48) || 'threads_video'
        };
      } catch (err) {
        if (err.code === 'TOO_LARGE') throw err;
        // try next candidate
      }
    }
  }
  return null;
}

function needsSignIn(rawMessage) {
  const lower = String(rawMessage || '').toLowerCase();
  return lower.includes('login required') || lower.includes('sign in') || lower.includes('cookies') || lower.includes('private') || lower.includes('age-restricted');
}

function formatFriendlyError(rawMessage, platformLabel, usedCookies) {
  const lower = String(rawMessage || '').toLowerCase();
  if (needsSignIn(rawMessage)) {
    return usedCookies
      ? `Couldn't open this ${platformLabel} post with your browser's sign-in. The post may be private, or the browser is still open. Close the browser and try again.`
      : `This ${platformLabel} post needs a sign-in. Choose your browser under "Link needs a sign-in?" and import again.`;
  }
  if (lower.includes('no video') || lower.includes('there is no video') || lower.includes('unsupported url')) {
    return `No video found in this ${platformLabel} link. Check that the post contains a video, not only photos or text.`;
  }
  if (lower.includes('file is larger than max-filesize')) {
    return 'The video at this link is over the 200 MB limit.';
  }
  const firstLine = String(rawMessage || '').split('\n').find((l) => l.includes('ERROR:')) || String(rawMessage || '').split('\n')[0];
  return `Couldn't download from ${platformLabel}: ${firstLine.replace(/^ERROR:\s*/i, '').slice(0, 180)}`;
}

/**
 * Downloads a video or audio track from YouTube, TikTok, Instagram, Threads, or X.
 */
export async function downloadFromUrl(rawUrl, kind, outDir, { cookiesFromBrowser = '' } = {}) {
  const info = parseSupportedUrl(rawUrl);
  await fs.mkdir(outDir, { recursive: true });

  const browser = ALLOWED_BROWSERS.has(String(cookiesFromBrowser || '').toLowerCase())
    ? String(cookiesFromBrowser).toLowerCase()
    : '';

  const buildArgs = (targetUrl) => {
    const args = [
      '--no-playlist',
      '--no-warnings',
      '--restrict-filenames',
      '--write-info-json',
      '--max-filesize', '200M',
      '--socket-timeout', '25',
      '--retries', '3',
      // YouTube needs a JavaScript runtime. yt-dlp always prefers Deno (sandboxed: no
      // file or network access) when it is installed; Node is only the fallback.
      '--js-runtimes', 'node',
      '-o', path.join(outDir, 'imported.%(ext)s')
    ];

    if (kind === 'audio') {
      args.push('-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '192K');
    } else {
      args.push(
        '-f', 'bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b',
        '--merge-output-format', 'mp4'
      );
    }

    if (browser) {
      args.push('--cookies-from-browser', browser);
    }

    args.push(targetUrl);
    return args;
  };

  let lastError = null;
  let downloaded = null;
  let title = null;

  // For Threads: try fast native /embed + HTML extractor first (yt-dlp has no dedicated Threads extractor)
  if (info.platform === 'threads') {
    const fb = await fallbackDownloadThreads(info.url, outDir).catch((err) => {
      if (err.code === 'TOO_LARGE') throw err;
      return null;
    });
    if (fb) {
      downloaded = { path: fb.filePath, name: path.basename(fb.filePath) };
      title = fb.title;
    }
  }

  // Primary yt-dlp run (YouTube, TikTok, Instagram, X, or Threads fallback with cookies)
  if (!downloaded) {
    try {
      await runYtDlp(buildArgs(info.url));
    } catch (err) {
      lastError = err;

      if (info.platform === 'threads') {
        const altUrl = info.url.includes('threads.com')
          ? info.url.replace(/threads\.com/i, 'threads.net')
          : info.url.replace(/threads\.net/i, 'threads.com');
        if (altUrl !== info.url) {
          try {
            await runYtDlp(buildArgs(altUrl));
            lastError = null;
          } catch (err2) {
            lastError = err2;
          }
        }
      }
    }

    downloaded = await findDownloadedMedia(outDir);
    title = await readTitleFromInfoJson(outDir);
  }

  // Fallback for X/Twitter via FxTwitter API if yt-dlp guest token is rate-limited
  if (!downloaded && info.platform === 'x') {
    const fb = await fallbackDownloadX(info.url, kind, outDir).catch((err) => {
      if (err.code === 'TOO_LARGE') throw err;
      return null;
    });
    if (fb) {
      downloaded = { path: fb.filePath, name: path.basename(fb.filePath) };
      title = fb.title;
      lastError = null;
    }
  }

  if (!downloaded) {
    const friendly = new Error(formatFriendlyError(lastError?.message || 'Nothing was downloaded.', info.platformLabel, Boolean(browser)));
    if (needsSignIn(lastError?.message)) friendly.code = 'NEEDS_SIGN_IN';
    throw friendly;
  }

  const ext = path.extname(downloaded.path).toLowerCase() || (kind === 'audio' ? '.mp3' : '.mp4');
  return {
    filePath: downloaded.path,
    displayName: buildSafeDisplayName(title, info.platform, ext),
    platform: info.platform,
    platformLabel: info.platformLabel,
    sourceUrl: info.url
  };
}
