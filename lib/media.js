import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { buildWhatsAppStickerMeta, injectWhatsAppExif as injectSoundStickerExif } from 'wa-sound-sticker';
import { createZipArchive } from './zip.js';

const execFileAsync = promisify(execFile);

const FONT_CANDIDATES = {
  bold: [
    'C:\\Windows\\Fonts\\arialbd.ttf',
    'C:\\Windows\\Fonts\\segoeuib.ttf',
    'C:\\Windows\\Fonts\\calibrib.ttf'
  ],
  meme: [
    'C:\\Windows\\Fonts\\impact.ttf',
    'C:\\Windows\\Fonts\\arialbd.ttf'
  ]
};

async function resolveFontPath(style = 'meme') {
  const list = FONT_CANDIDATES[style] || FONT_CANDIDATES.meme;
  for (const p of list) {
    try {
      await fs.access(p);
      return p;
    } catch {
      // try next
    }
  }
  return null;
}

function escapeFilterPath(filePath) {
  return filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

// Demuxers FFmpeg may use on files people add or download. This leaves out
// playlist and script formats (hls, concat, dash, image2...) that can make
// FFmpeg open other files or network shares named inside a crafted file.
const USER_INPUT_FORMATS = [
  'mov,mp4,m4a,3gp,3g2,mj2', 'matroska,webm', 'avi', 'flv', 'mpegts', 'mpeg', 'asf',
  'gif', 'webp_anim', 'webp_pipe',
  'mp3', 'wav', 'w64', 'ogg', 'flac', 'aac', 'aiff', 'caf', 'amr'
].join(',');

function userInput(filePath) {
  return ['-format_whitelist', USER_INPUT_FORMATS, '-i', filePath];
}

export async function runFfmpeg(args, timeoutMs = 120000) {
  try {
    const { stdout, stderr } = await execFileAsync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], {
      maxBuffer: 10 * 1024 * 1024,
      timeout: timeoutMs
    });
    return { stdout, stderr };
  } catch (err) {
    const detail = (err.stderr || err.message || 'FFmpeg error').trim();
    throw new Error(`FFmpeg failed: ${detail}`);
  }
}

export async function runFfprobe(filePath, { untrusted = false } = {}) {
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-v', 'error',
      ...(untrusted ? ['-format_whitelist', USER_INPUT_FORMATS] : []),
      '-print_format', 'json', '-show_format', '-show_streams', filePath
    ],
    { maxBuffer: 5 * 1024 * 1024, timeout: 30000 }
  );
  return JSON.parse(stdout || '{}');
}

async function probeWebpDurationWithPython(filePath) {
  try {
    const script = [
      'import sys, json',
      'from PIL import Image',
      'im = Image.open(sys.argv[1])',
      'n = getattr(im, "n_frames", 1)',
      'total_ms = 0',
      'for i in range(n):',
      '    im.seek(i)',
      '    total_ms += im.info.get("duration", 100)',
      'print(json.dumps({"frames": n, "duration": total_ms / 1000.0, "width": im.width, "height": im.height}))'
    ].join('\n');
    const { stdout } = await execFileAsync('python', ['-c', script, filePath], { timeout: 15000 });
    return JSON.parse(stdout.trim());
  } catch {
    return null;
  }
}

async function convertWebpToMp4WithPython(webpPath, mp4Path, tempDir) {
  const framesDir = path.join(tempDir, 'webp_frames');
  await fs.mkdir(framesDir, { recursive: true });
  const script = [
    'import sys, os, json',
    'from PIL import Image',
    'im = Image.open(sys.argv[1])',
    'out_dir = sys.argv[2]',
    'n = getattr(im, "n_frames", 1)',
    'durations = []',
    'for i in range(n):',
    '    im.seek(i)',
    '    frame = im.convert("RGBA")',
    '    frame.save(os.path.join(out_dir, f"frame_{i:05d}.png"))',
    '    durations.append(max(20, int(im.info.get("duration", 80))))',
    'avg_ms = sum(durations) / len(durations) if durations else 80',
    'fps = max(1.0, min(60.0, 1000.0 / avg_ms))',
    'print(json.dumps({"frames": n, "fps": fps, "duration": sum(durations) / 1000.0}))'
  ].join('\n');
  const { stdout } = await execFileAsync('python', ['-c', script, webpPath, framesDir], { timeout: 30000 });
  const meta = JSON.parse(stdout.trim());
  const fps = meta.fps || 15;
  await runFfmpeg([
    '-y',
    '-framerate', String(fps.toFixed(3)),
    '-i', path.join(framesDir, 'frame_%05d.png'),
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '18',
    '-pix_fmt', 'yuv420p',
    '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    '-movflags', '+faststart',
    mp4Path
  ]);
  return meta;
}

/**
 * Probes an uploaded media file and generates browser-playable previews when needed
 * (for example, animated .webp stickers or non-browser containers like .mkv/.avi).
 */
export async function inspectAndPrepareMedia(filePath, kind, workDir) {
  const ext = path.extname(filePath).toLowerCase();
  const stat = await fs.stat(filePath);
  let data = {};
  try {
    data = await runFfprobe(filePath, { untrusted: true });
  } catch (err) {
    if (/not on whitelist/i.test(err.stderr || '')) {
      throw new Error('This file type isn\'t supported. Choose a video (MP4, MOV, WebM, MKV, GIF, WebP) or an audio file (MP3, M4A, WAV, OGG).');
    }
    data = {};
  }

  const streams = Array.isArray(data.streams) ? data.streams : [];
  const videoStream = streams.find((s) => s.codec_type === 'video' && (!s.disposition || !s.disposition.attached_pic));
  const audioStream = streams.find((s) => s.codec_type === 'audio');

  let duration = Number.parseFloat(data.format?.duration);
  if (!Number.isFinite(duration) || duration <= 0) {
    duration = Number.parseFloat(videoStream?.duration || audioStream?.duration);
  }

  let width = videoStream?.width || 0;
  let height = videoStream?.height || 0;
  let previewPath = filePath;
  let normalizedVideoSource = filePath;
  const isWebp = ext === '.webp' || videoStream?.codec_name === 'webp' || videoStream?.codec_name === 'webp_anim';
  const isGif = ext === '.gif' || videoStream?.codec_name === 'gif';

  if (kind === 'video') {
    if (isWebp) {
      const pyMeta = await probeWebpDurationWithPython(filePath);
      if (pyMeta) {
        if (!Number.isFinite(duration) || duration <= 0) duration = pyMeta.duration || 3;
        width = width || pyMeta.width;
        height = height || pyMeta.height;
      }

      const mp4Preview = path.join(workDir, 'preview_video.mp4');
      try {
        await runFfmpeg([
          '-y',
          ...userInput(filePath),
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-crf', '18',
          '-pix_fmt', 'yuv420p',
          '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-movflags', '+faststart',
          mp4Preview
        ]);
      } catch {
        await convertWebpToMp4WithPython(filePath, mp4Preview, workDir);
      }

      const probedPreview = await runFfprobe(mp4Preview);
      const pDur = Number.parseFloat(probedPreview.format?.duration);
      if (Number.isFinite(pDur) && pDur > 0) duration = pDur;
      const pVid = (probedPreview.streams || []).find((s) => s.codec_type === 'video');
      if (pVid) {
        width = pVid.width || width;
        height = pVid.height || height;
      }
      previewPath = mp4Preview;
      // Use normalized MP4 as reliable FFmpeg video source for WebP if native webp_anim lacks timestamps
      normalizedVideoSource = mp4Preview;
    } else if (isGif || !['.mp4', '.webm', '.mov', '.m4v'].includes(ext)) {
      const mp4Preview = path.join(workDir, 'preview_video.mp4');
      await runFfmpeg([
        '-y',
        ...userInput(filePath),
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '21',
        '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
        ...(audioStream ? ['-c:a', 'aac', '-b:a', '128k'] : ['-an']),
        '-movflags', '+faststart',
        mp4Preview
      ]);
      const probedPreview = await runFfprobe(mp4Preview);
      const pDur = Number.parseFloat(probedPreview.format?.duration);
      if (Number.isFinite(pDur) && pDur > 0) duration = pDur;
      previewPath = mp4Preview;
    }
  } else if (kind === 'audio') {
    if (!audioStream) {
      throw new Error('This file has no sound. Choose an audio file or a video with sound.');
    }
    // Extract or normalize audio preview if container isn't natively browser-friendly (or is a video file)
    if (!['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.opus'].includes(ext) || Boolean(videoStream)) {
      const mp3Preview = path.join(workDir, 'preview_audio.mp3');
      await runFfmpeg([
        '-y',
        ...userInput(filePath),
        '-vn',
        '-c:a', 'libmp3lame',
        '-b:a', '128k',
        mp3Preview
      ]);
      previewPath = mp3Preview;
    }
  }

  if (!Number.isFinite(duration) || duration <= 0) {
    duration = 3.0;
  }

  return {
    filePath,
    normalizedVideoSource,
    previewPath,
    size: stat.size,
    duration: Number(duration.toFixed(3)),
    width,
    height,
    hasVideo: Boolean(videoStream) || isWebp || isGif,
    hasAudio: Boolean(audioStream),
    isWebp,
    isGif,
    codecVideo: videoStream?.codec_name || (isWebp ? 'webp' : null),
    codecAudio: audioStream?.codec_name || null
  };
}

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

// Aspect ratio of the picture, as whole numbers from 1 to 100, kept between 1:4 and 4:1.
const STICKER_SIZE = 512;
const MAX_ASPECT = 4;

export function normalizeAspect(rawW, rawH) {
  let w = Math.round(clamp(rawW, 1, 100, 1));
  let h = Math.round(clamp(rawH, 1, 100, 1));
  if (w / h > MAX_ASPECT) h = Math.ceil(w / MAX_ASPECT);
  if (h / w > MAX_ASPECT) w = Math.ceil(h / MAX_ASPECT);
  return { w, h };
}

// The picture's size in pixels: the long side is 512, both sides even (H.264 needs that).
export function frameSize(aspectW, aspectH) {
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  if (aspectW >= aspectH) {
    return { width: STICKER_SIZE, height: even((STICKER_SIZE * aspectH) / aspectW) };
  }
  return { width: even((STICKER_SIZE * aspectW) / aspectH), height: STICKER_SIZE };
}

function sanitizeHexColor(c, fallback = '#ffffff') {
  if (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.trim())) {
    return c.trim();
  }
  return fallback;
}

/**
 * Renders:
 * 1) sticker.webp        (512x512 animated WhatsApp sticker, auto <= 500KB, WA EXIF injected).
 *                        A picture that isn't square sits in the middle with clear space around it.
 * 2) sticker_video.mp4   (H.264 + AAC video with audio, in the chosen aspect ratio, long side 512)
 * 3) audio_vn.ogg        (48kHz Opus OGG Voice Note format for WhatsApp)
 * 4) audio.mp3           (Universal MP3 audio clip)
 * 5) stiker_wa_bundle.zip (All generated files packaged together)
 */
export async function renderStickerBundle(jobDir, opts) {
  await fs.mkdir(jobDir, { recursive: true });

  const mode = opts.mode === 'separate' ? 'separate' : 'direct';
  const videoMeta = opts.videoMeta;
  const audioMeta = opts.audioMeta || null;
  const videoSrc = videoMeta.normalizedVideoSource || videoMeta.filePath;

  const videoSpeed = clamp(opts.videoSpeed, 0.5, 2.0, 1.0);
  const videoStart = clamp(opts.videoStart, 0, Math.max(0, videoMeta.duration - 0.1), 0);
  const defaultVideoEnd = Math.min(videoMeta.duration, videoStart + 6);
  const videoEnd = clamp(opts.videoEnd, videoStart + 0.2, videoMeta.duration, defaultVideoEnd);
  const rawVideoSpan = Math.max(0.2, videoEnd - videoStart);
  const effectiveVideoDuration = rawVideoSpan / videoSpeed;

  const loopVideo = mode === 'separate' ? Boolean(opts.loopVideo) : false;

  const hasSeparateAudio = mode === 'separate' && Boolean(audioMeta);
  const audioStart = hasSeparateAudio
    ? clamp(opts.audioStart, 0, Math.max(0, audioMeta.duration - 0.1), 0)
    : 0;
  const audioEnd = hasSeparateAudio
    ? clamp(opts.audioEnd, audioStart + 0.2, audioMeta.duration, Math.min(audioMeta.duration, audioStart + 10))
    : 0;
  const audioOffset = hasSeparateAudio ? clamp(opts.audioOffset, -5, 5, 0) : 0;
  const audioVolume = clamp(opts.audioVolume, 0, 2.0, 1.0);
  const originalAudioMix = mode === 'direct'
    ? clamp(opts.audioVolume, 0, 2.0, 1.0)
    : clamp(opts.originalAudioMix, 0, 1.5, hasSeparateAudio ? 0 : 1.0);
  const fadeIn = Boolean(opts.fadeIn);
  const fadeOut = Boolean(opts.fadeOut);

  let outputDuration = effectiveVideoDuration;
  if (hasSeparateAudio) {
    const audioSpan = Math.max(0.2, audioEnd - audioStart);
    const desiredAudioTimeline = Math.max(0.2, audioSpan + audioOffset);
    if (loopVideo) {
      outputDuration = desiredAudioTimeline;
    } else {
      outputDuration = effectiveVideoDuration;
    }
  }
  // Cap total render duration to 15s (and WebP animated sticker strictly <= 10s per WhatsApp spec)
  outputDuration = clamp(outputDuration, 0.3, 15.0, 5.0);
  const webpDuration = Math.min(outputDuration, 10.0);

  const fitMode = opts.fitMode === 'contain' ? 'contain' : 'cover';
  const bgMode = ['transparent', 'black', 'white'].includes(opts.bgMode) ? opts.bgMode : 'transparent';
  const zoom = clamp(opts.zoom, 1.0, 3.0, 1.0);
  const cropX = clamp(opts.cropX, 0, 1, 0.5);
  const cropY = clamp(opts.cropY, 0, 1, 0.5);
  const fps = clamp(opts.fps, 6, 24, 15);
  const aspect = normalizeAspect(opts.aspectW, opts.aspectH);
  const { width: FW, height: FH } = frameSize(aspect.w, aspect.h);
  const isSquareFrame = FW === STICKER_SIZE && FH === STICKER_SIZE;
  const autoLimit500kb = opts.autoLimit500kb !== false;
  const topText = String(opts.topText || '').trim().slice(0, 80);
  const bottomText = String(opts.bottomText || '').trim().slice(0, 80);
  const textColor = sanitizeHexColor(opts.textColor, '#ffffff');
  const fontSize = Math.round(clamp(opts.fontSize, 20, 68, 42));
  // The app shrinks a line that is too wide for the frame and sends the size it fits at.
  const topFontSize = Math.round(clamp(opts.topFontSize, 8, fontSize, fontSize));
  const bottomFontSize = Math.round(clamp(opts.bottomFontSize, 8, fontSize, fontSize));
  const fontStyle = opts.fontStyle === 'bold' ? 'bold' : 'meme';
  const packName = String(opts.packName || 'My sound stickers').trim().slice(0, 60) || 'My sound stickers';
  const packAuthor = String(opts.packAuthor || 'Sound Sticker Studio').trim().slice(0, 60) || 'Sound Sticker Studio';

  // Prepare text overlay files if provided
  const drawtextFilters = [];
  const fontPath = await resolveFontPath(fontStyle);
  const fontArg = fontPath ? `fontfile='${escapeFilterPath(fontPath)}':` : '';
  const borderFor = (size) => Math.max(2, Math.round(size * 0.1));

  if (topText) {
    const topFile = path.join(jobDir, 'top_text.txt');
    await fs.writeFile(topFile, topText, 'utf8');
    drawtextFilters.push(
      `drawtext=${fontArg}textfile='${escapeFilterPath(topFile)}':fontcolor=${textColor}:fontsize=${topFontSize}:borderw=${borderFor(topFontSize)}:bordercolor=black:x=(w-text_w)/2:y=24`
    );
  }
  if (bottomText) {
    const bottomFile = path.join(jobDir, 'bottom_text.txt');
    await fs.writeFile(bottomFile, bottomText, 'utf8');
    drawtextFilters.push(
      `drawtext=${fontArg}textfile='${escapeFilterPath(bottomFile)}':fontcolor=${textColor}:fontsize=${bottomFontSize}:borderw=${borderFor(bottomFontSize)}:bordercolor=black:x=(w-text_w)/2:y=h-text_h-28`
    );
  }

  const preserveAlpha = fitMode === 'contain' && bgMode === 'transparent';

  // Frames the clip into the FW x FH picture. Zoom and crop work the same way as in the app's preview.
  function buildFrameFilter(forAlpha) {
    const parts = [];
    if (videoSpeed !== 1.0) {
      parts.push(`setpts=PTS/${videoSpeed.toFixed(4)}`);
    }
    const targetW = Math.max(FW, Math.round((FW * zoom) / 2) * 2);
    const targetH = Math.max(FH, Math.round((FH * zoom) / 2) * 2);
    if (fitMode === 'cover') {
      parts.push(
        `scale=${targetW}:${targetH}:force_original_aspect_ratio=increase:flags=lanczos`,
        `crop=${FW}:${FH}:(iw-${FW})*${cropX.toFixed(4)}:(ih-${FH})*${cropY.toFixed(4)}`
      );
    } else {
      const padColor = forAlpha
        ? '0x00000000'
        : (bgMode === 'white' ? 'white' : 'black');
      if (forAlpha) {
        parts.push('format=rgba');
      }
      if (zoom <= 1.001) {
        parts.push(
          `scale=${FW}:${FH}:force_original_aspect_ratio=decrease:flags=lanczos`,
          `pad=${FW}:${FH}:(ow-iw)/2:(oh-ih)/2:color=${padColor}`
        );
      } else {
        parts.push(
          `scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease:flags=lanczos`,
          `pad=max(${FW}\\,ceil(iw/2)*2):max(${FH}\\,ceil(ih/2)*2):(ow-iw)/2:(oh-ih)/2:color=${padColor}`,
          `crop=${FW}:${FH}:(iw-${FW})*${cropX.toFixed(4)}:(ih-${FH})*${cropY.toFixed(4)}`
        );
      }
    }
    if (drawtextFilters.length > 0) {
      parts.push(...drawtextFilters);
    }
    parts.push(`fps=${fps}`);
    return parts.join(',');
  }

  // Step 1: Render the FW x FH master visual intermediate (handles looping cleanly + fast multi-pass WebP)
  const masterVisualPath = path.join(jobDir, 'master_visual.mkv');
  const needsLoop = loopVideo && outputDuration > effectiveVideoDuration + 0.08;

  if (needsLoop) {
    const loopUnitPath = path.join(jobDir, 'loop_unit.mkv');
    await runFfmpeg([
      '-y',
      '-ss', videoStart.toFixed(3),
      '-t', rawVideoSpan.toFixed(3),
      ...userInput(videoSrc),
      '-an',
      '-vf', buildFrameFilter(preserveAlpha),
      '-c:v', 'ffv1',
      '-level', '3',
      '-pix_fmt', preserveAlpha ? 'rgba' : 'yuv420p',
      loopUnitPath
    ]);
    await runFfmpeg([
      '-y',
      '-stream_loop', '-1',
      '-i', loopUnitPath,
      '-t', outputDuration.toFixed(3),
      '-c:v', 'copy',
      masterVisualPath
    ]);
  } else {
    await runFfmpeg([
      '-y',
      '-ss', videoStart.toFixed(3),
      '-t', rawVideoSpan.toFixed(3),
      ...userInput(videoSrc),
      '-an',
      '-vf', buildFrameFilter(preserveAlpha),
      '-t', outputDuration.toFixed(3),
      '-c:v', 'ffv1',
      '-level', '3',
      '-pix_fmt', preserveAlpha ? 'rgba' : 'yuv420p',
      masterVisualPath
    ]);
  }

  // Step 2: Render Master Audio (48kHz stereo WAV)
  const masterAudioPath = path.join(jobDir, 'master_audio.wav');
  const useOriginalAudio = videoMeta.hasAudio && originalAudioMix > 0.001;
  const useSeparateAudio = hasSeparateAudio && audioVolume > 0.001;
  let hasOutputAudio = false;

  const fadeFilters = [];
  if (fadeIn && outputDuration > 0.5) {
    fadeFilters.push(`afade=t=in:st=0:d=${Math.min(0.3, outputDuration * 0.25).toFixed(3)}`);
  }
  if (fadeOut && outputDuration > 0.5) {
    const fadeDur = Math.min(0.4, outputDuration * 0.25);
    fadeFilters.push(`afade=t=out:st=${Math.max(0, outputDuration - fadeDur).toFixed(3)}:d=${fadeDur.toFixed(3)}`);
  }
  const fadeChain = fadeFilters.length ? `,${fadeFilters.join(',')}` : '';

  if (useOriginalAudio || useSeparateAudio) {
    const audioInputs = [];
    const filterChains = [];
    const mixLabels = [];

    if (useOriginalAudio) {
      const origIdx = audioInputs.length / 2; // track input index properly below
      void origIdx;
    }

    let inputIdx = 0;
    const ffmpegAudioArgs = ['-y'];

    if (useOriginalAudio) {
      if (needsLoop) {
        const origLoopWav = path.join(jobDir, 'orig_audio_unit.wav');
        await runFfmpeg([
          '-y',
          '-ss', videoStart.toFixed(3),
          '-t', rawVideoSpan.toFixed(3),
          ...userInput(videoMeta.filePath),
          '-vn',
          '-af', `atempo=${videoSpeed.toFixed(4)}`,
          '-ar', '48000',
          '-ac', '2',
          origLoopWav
        ]);
        ffmpegAudioArgs.push('-stream_loop', '-1', '-i', origLoopWav);
        filterChains.push(
          `[${inputIdx}:a]volume=${originalAudioMix.toFixed(3)},apad,atrim=0:${outputDuration.toFixed(3)},asetpts=PTS-STARTPTS[aorig]`
        );
      } else {
        ffmpegAudioArgs.push('-ss', videoStart.toFixed(3), '-t', rawVideoSpan.toFixed(3), ...userInput(videoMeta.filePath));
        filterChains.push(
          `[${inputIdx}:a]atempo=${videoSpeed.toFixed(4)},volume=${originalAudioMix.toFixed(3)},apad,atrim=0:${outputDuration.toFixed(3)},asetpts=PTS-STARTPTS[aorig]`
        );
      }
      mixLabels.push('[aorig]');
      inputIdx += 1;
    }

    if (useSeparateAudio) {
      const effectiveStart = audioOffset < 0
        ? Math.min(audioEnd - 0.1, audioStart + Math.abs(audioOffset))
        : audioStart;
      const effectiveSpan = Math.max(0.1, audioEnd - effectiveStart);
      ffmpegAudioArgs.push('-ss', effectiveStart.toFixed(3), '-t', effectiveSpan.toFixed(3), ...userInput(audioMeta.filePath));

      const sepFilters = [`volume=${audioVolume.toFixed(3)}`];
      if (audioOffset > 0.005) {
        const delayMs = Math.round(audioOffset * 1000);
        sepFilters.push(`adelay=${delayMs}:all=1`);
      }
      sepFilters.push('apad', `atrim=0:${outputDuration.toFixed(3)}`, 'asetpts=PTS-STARTPTS');
      filterChains.push(`[${inputIdx}:a]${sepFilters.join(',')}[asep]`);
      mixLabels.push('[asep]');
      inputIdx += 1;
    }

    if (mixLabels.length === 2) {
      filterChains.push(
        `${mixLabels.join('')}amix=inputs=2:duration=first:dropout_transition=0:normalize=0${fadeChain},alimiter=limit=0.95[aout]`
      );
    } else {
      const single = mixLabels[0];
      filterChains.push(`${single}anull${fadeChain},alimiter=limit=0.95[aout]`);
    }

    ffmpegAudioArgs.push(
      '-filter_complex', filterChains.join(';'),
      '-map', '[aout]',
      '-t', outputDuration.toFixed(3),
      '-ar', '48000',
      '-ac', '2',
      masterAudioPath
    );

    await runFfmpeg(ffmpegAudioArgs);
    hasOutputAudio = true;
  }

  // Step 3: Export Audio files (Mono 48kHz Opus OGG for native WA Sound Sticker & Voice Note, plus MP3)
  const oggPath = path.join(jobDir, 'audio_vn_wa.ogg');
  const mp3Path = path.join(jobDir, 'audio_stiker.mp3');
  let soundSha256 = null;
  if (hasOutputAudio) {
    await runFfmpeg([
      '-y',
      '-i', masterAudioPath,
      '-t', webpDuration.toFixed(3),
      '-vn',
      '-af', 'afade=t=in:st=0:d=0.008',
      '-ar', '48000',
      '-ac', '1',
      '-c:a', 'libopus',
      '-b:a', '32k',
      '-vbr', 'on',
      '-f', 'ogg',
      oggPath
    ]);
    const oggBuf = await fs.readFile(oggPath);
    soundSha256 = crypto.createHash('sha256').update(oggBuf).digest('base64');

    await runFfmpeg([
      '-y',
      '-i', masterAudioPath,
      '-c:a', 'libmp3lame',
      '-b:a', '128k',
      '-ar', '44100',
      mp3Path
    ]);
  }

  // Step 4: Export the video with audio (sticker_video.mp4) at the frame's own size
  const mp4Path = path.join(jobDir, 'stiker_video_audio.mp4');
  const mp4BgColor = bgMode === 'white' ? 'white' : 'black';
  const mp4VideoFilter = preserveAlpha
    ? `color=c=${mp4BgColor}:s=${FW}x${FH}[bg];[bg][0:v]overlay=shortest=1:format=auto,format=yuv420p[vout]`
    : null;

  const mp4Args = ['-y', '-i', masterVisualPath];
  if (hasOutputAudio) {
    mp4Args.push('-i', masterAudioPath);
  }

  if (mp4VideoFilter) {
    mp4Args.push('-filter_complex', mp4VideoFilter, '-map', '[vout]');
  } else {
    mp4Args.push('-map', '0:v', '-pix_fmt', 'yuv420p');
  }

  if (hasOutputAudio) {
    mp4Args.push('-map', '1:a', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-shortest');
  } else {
    mp4Args.push('-an');
  }

  mp4Args.push(
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '22',
    '-movflags', '+faststart',
    mp4Path
  );
  await runFfmpeg(mp4Args);

  // Step 5: Export Animated WhatsApp WebP Sticker with smart <= 500 KB optimizer
  const webpPath = path.join(jobDir, 'stiker_wa.webp');
  const MAX_WA_BYTES = 496 * 1024; // Leave ~4KB safety margin for EXIF metadata

  const profiles = autoLimit500kb
    ? [
        { q: 75, targetFps: fps, method: 5 },
        { q: 58, targetFps: Math.min(fps, 15), method: 6 },
        { q: 45, targetFps: Math.min(fps, 12), method: 6 },
        { q: 32, targetFps: Math.min(fps, 10), method: 6 },
        { q: 22, targetFps: Math.min(fps, 8), method: 6 },
        { q: 14, targetFps: Math.min(fps, 6), method: 6 }
      ]
    : [{ q: 78, targetFps: fps, method: 5 }];

  // WhatsApp stickers must be 512x512, so a picture that isn't square is centred on a clear canvas.
  const stickerCanvas = isSquareFrame
    ? ''
    : `,format=rgba,pad=${STICKER_SIZE}:${STICKER_SIZE}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`;

  let chosenProfile = profiles[0];
  let webpSize = 0;

  for (const prof of profiles) {
    chosenProfile = prof;
    await runFfmpeg([
      '-y',
      '-i', masterVisualPath,
      '-t', webpDuration.toFixed(3),
      '-vf', `fps=${prof.targetFps}${stickerCanvas}`,
      '-c:v', 'libwebp_anim',
      '-lossless', '0',
      '-compression_level', String(prof.method),
      '-q:v', String(prof.q),
      '-loop', '0',
      '-preset', 'default',
      '-an',
      webpPath
    ]);
    const st = await fs.stat(webpPath);
    webpSize = st.size;
    if (!autoLimit500kb || webpSize <= MAX_WA_BYTES) {
      break;
    }
  }

  // Inject official WhatsApp Sticker EXIF metadata (including sound-sha256 for native Sound Stickers)
  const rawWebpBuf = await fs.readFile(webpPath);
  const stickerExifMeta = buildWhatsAppStickerMeta({
    packName,
    publisher: packAuthor,
    emojis: [hasOutputAudio ? '🔊' : '✨'],
    soundSha256
  });
  const webpWithExif = injectSoundStickerExif(rawWebpBuf, stickerExifMeta, {
    forceAnimatedDurationMs: hasOutputAudio ? Math.round(webpDuration * 1000) : 0
  });
  await fs.writeFile(webpPath, webpWithExif);

  const finalWebpStat = await fs.stat(webpPath);
  const finalMp4Stat = await fs.stat(mp4Path);
  const finalOggStat = hasOutputAudio ? await fs.stat(oggPath) : null;
  const finalMp3Stat = hasOutputAudio ? await fs.stat(mp3Path) : null;

  // Step 6: Package ZIP bundle
  const zipPath = path.join(jobDir, 'stiker_wa_paket.zip');
  const zipEntries = [
    { name: 'stiker_wa.webp', path: webpPath },
    { name: 'stiker_video_audio.mp4', path: mp4Path }
  ];
  if (hasOutputAudio) {
    zipEntries.push(
      { name: 'audio_vn_wa.ogg', path: oggPath },
      { name: 'audio_stiker.mp3', path: mp3Path }
    );
  }
  await createZipArchive(zipEntries, zipPath);
  const zipStat = await fs.stat(zipPath);

  return {
    duration: Number(outputDuration.toFixed(2)),
    webpDuration: Number(webpDuration.toFixed(2)),
    hasOutputAudio,
    soundSha256,
    webpFps: chosenProfile.targetFps,
    webpQuality: chosenProfile.q,
    waCompliant: finalWebpStat.size <= 500 * 1024 && webpDuration <= 10.05,
    zoom: Number(zoom.toFixed(3)),
    cropX: Number(cropX.toFixed(4)),
    cropY: Number(cropY.toFixed(4)),
    frameWidth: FW,
    frameHeight: FH,
    files: {
      webp: { filename: 'stiker_wa.webp', size: finalWebpStat.size },
      mp4: { filename: 'stiker_video_audio.mp4', size: finalMp4Stat.size },
      ogg: hasOutputAudio ? { filename: 'audio_vn_wa.ogg', size: finalOggStat.size } : null,
      mp3: hasOutputAudio ? { filename: 'audio_stiker.mp3', size: finalMp3Stat.size } : null,
      zip: { filename: 'stiker_wa_paket.zip', size: zipStat.size }
    }
  };
}
