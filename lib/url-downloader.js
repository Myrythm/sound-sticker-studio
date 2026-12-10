import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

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
  const resp = await fetch(apiUrl, {
    headers: { 'User-Agent': 'StikerWAAudioStudio/1.0' }
  });
  if (!resp.ok) return null;

  const json = await resp.json();
  const videos = json?.tweet?.media?.videos || [];
  if (!videos.length || !videos[0].url) return null;

  const videoUrl = videos[0].url;
  const mediaResp = await fetch(videoUrl);
  if (!mediaResp.ok) return null;

  const outPath = path.join(outDir, 'imported.mp4');
  const buf = Buffer.from(await mediaResp.arrayBuffer());
  await fs.writeFile(outPath, buf);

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
      const resp = await fetch(pageUrl, { headers, redirect: 'follow' });
      if (!resp.ok) continue;
      html = await resp.text();
    } catch {
      continue;
    }

    const titleMatch = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(html);
    const candidates = extractVideoUrlsFromHtml(html);

    for (const mediaUrl of candidates) {
      try {
        const r = await fetch(mediaUrl, {
          headers: { 'User-Agent': headers['User-Agent'], Referer: 'https://www.threads.net/' }
        });
        if (!r.ok) continue;
        const ctype = (r.headers.get('content-type') || '').toLowerCase();
        if (ctype.includes('text/html')) continue;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length < 8192) continue;
        const outPath = path.join(outDir, 'imported.mp4');
        await fs.writeFile(outPath, buf);
        return {
          filePath: outPath,
          title: titleMatch?.[1]?.slice(0, 48) || 'threads_video'
        };
      } catch {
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
    const fb = await fallbackDownloadThreads(info.url, outDir).catch(() => null);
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
    const fb = await fallbackDownloadX(info.url, kind, outDir).catch(() => null);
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
