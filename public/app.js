const $ = (id) => document.getElementById(id);

const WEBP_MAX_SECONDS = 10;
const PLATFORM_LABELS = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  threads: 'Threads',
  x: 'X'
};
const LINK_HINT_DEFAULT = 'YouTube, TikTok, Instagram, Threads and X links work.';
const THEME_KEY = 'sound-sticker-theme';
const STICKER_SIZE = 512;
const MAX_ASPECT = 4;
const RATIO_PRESETS = {
  '1:1': [1, 1],
  '4:3': [4, 3],
  '3:4': [3, 4],
  '16:9': [16, 9],
  '9:16': [9, 16]
};
// Horizontal room kept free on each side of a caption, in export pixels.
const CAPTION_SIDE_MARGIN = 16;

const DEFAULTS = {
  mode: 'direct', // 'direct' = clip's own sound, 'separate' = different audio
  videoSpeed: 1,
  loopVideo: true,
  audioOffset: 0,
  audioVolume: 100,
  directVolume: 100,
  originalAudioMix: 0,
  fadeIn: false,
  fadeOut: false,
  ratioPreset: '1:1', // a key of RATIO_PRESETS, or 'custom'
  aspectW: 1,
  aspectH: 1,
  fitMode: 'cover',
  bgMode: 'transparent',
  zoom: 1.0,
  cropX: 0.5,
  cropY: 0.5,
  topText: '',
  bottomText: '',
  textColor: '#ffffff',
  fontSize: 42
};

const state = {
  ...DEFAULTS,
  video: null,
  audio: null,
  videoStart: 0,
  videoEnd: 6,
  audioStart: 0,
  audioEnd: 6,
  fps: 15,
  autoLimit500kb: true,
  packName: 'My sound stickers',
  packAuthor: 'Sound Sticker Studio',
  muted: false,
  isPlaying: false,
  playhead: 0,
  rafId: null,
  lastTickMs: 0,
  wavePeaks: null,
  busy: false,
  rendering: false,
  lastJobId: null,
  lastHasAudio: false,
  waTargetMode: 'self',
  waPollTimer: null
};

const els = {
  // top bar
  resetProjectBtn: $('resetProjectBtn'),
  themeToggleBtn: $('themeToggleBtn'),

  // mat
  mat: $('mat'),
  matStatus: $('matStatus'),
  webpCapBadge: $('webpCapBadge'),
  toggleMuteBtn: $('toggleMuteBtn'),
  stageFrame: $('stageFrame'),
  stageBox: $('stageBox'),
  squareStage: $('squareStage'),
  stageEmpty: $('stageEmpty'),
  primaryVideoInput: $('primaryVideoInput'),
  previewVideo: $('previewVideo'),
  previewAudio: $('previewAudio'),
  cropGridOverlay: $('cropGridOverlay'),
  captionLayer: $('captionLayer'),
  captionTopPreview: $('captionTopPreview'),
  captionBottomPreview: $('captionBottomPreview'),
  stageLoading: $('stageLoading'),
  stageLoadingText: $('stageLoadingText'),
  playPauseBtn: $('playPauseBtn'),
  previewScrub: $('previewScrub'),
  currentTimeText: $('currentTimeText'),
  totalTimeText: $('totalTimeText'),
  frameTools: $('frameTools'),
  ratioGroup: $('ratioGroup'),
  ratioCustom: $('ratioCustom'),
  ratioCustomW: $('ratioCustomW'),
  ratioCustomH: $('ratioCustomH'),
  hudFitGroup: $('hudFitGroup'),
  zoomOutBtn: $('zoomOutBtn'),
  hudZoomRange: $('hudZoomRange'),
  zoomInBtn: $('zoomInBtn'),
  hudZoomVal: $('hudZoomVal'),
  hudResetCropBtn: $('hudResetCropBtn'),
  bgModeRow: $('bgModeRow'),
  bgModeGroup: $('bgModeGroup'),
  stageHint: $('stageHint'),

  // steps
  stepTrim: $('stepTrim'),
  stepSound: $('stepSound'),
  stepCaption: $('stepCaption'),

  // 1. clip
  videoSlot: $('videoSlot'),
  videoFileName: $('videoFileName'),
  videoFileMeta: $('videoFileMeta'),
  videoPickLabel: $('videoPickLabel'),
  videoUrlForm: $('videoUrlForm'),
  videoUrlInput: $('videoUrlInput'),
  videoUrlHint: $('videoUrlHint'),
  fetchVideoUrlBtn: $('fetchVideoUrlBtn'),
  clipError: $('clipError'),
  cookieDetails: $('cookieDetails'),
  cookieBrowserSelect: $('cookieBrowserSelect'),

  // 2. trim
  videoRangeReadout: $('videoRangeReadout'),
  videoTrimFill: $('videoTrimFill'),
  videoPlayhead: $('videoPlayhead'),
  videoStartRange: $('videoStartRange'),
  videoEndRange: $('videoEndRange'),
  videoStartInput: $('videoStartInput'),
  videoEndInput: $('videoEndInput'),
  durationPresets: $('durationPresets'),
  speedGroup: $('speedGroup'),

  // 3. sound
  modeDirectBtn: $('modeDirectBtn'),
  modeSeparateBtn: $('modeSeparateBtn'),
  soundNote: $('soundNote'),
  directAudioControls: $('directAudioControls'),
  directVolRange: $('directVolRange'),
  directVolVal: $('directVolVal'),
  audioSlot: $('audioSlot'),
  separateAudioInput: $('separateAudioInput'),
  audioFileName: $('audioFileName'),
  audioFileMeta: $('audioFileMeta'),
  audioPickLabel: $('audioPickLabel'),
  clearAudioBtn: $('clearAudioBtn'),
  audioUrlForm: $('audioUrlForm'),
  audioUrlInput: $('audioUrlInput'),
  audioUrlHint: $('audioUrlHint'),
  fetchAudioUrlBtn: $('fetchAudioUrlBtn'),
  audioError: $('audioError'),
  waveformBox: $('waveformBox'),
  waveformCanvas: $('waveformCanvas'),
  waveSelection: $('waveSelection'),
  wavePlayhead: $('wavePlayhead'),
  waveEmpty: $('waveEmpty'),
  audioEditBlock: $('audioEditBlock'),
  audioStartRange: $('audioStartRange'),
  audioEndRange: $('audioEndRange'),
  audioStartInput: $('audioStartInput'),
  audioEndInput: $('audioEndInput'),
  audioRangeReadout: $('audioRangeReadout'),
  audioOffsetRange: $('audioOffsetRange'),
  audioOffsetVal: $('audioOffsetVal'),
  audioVolRange: $('audioVolRange'),
  audioVolVal: $('audioVolVal'),
  origAudioMixWrap: $('origAudioMixWrap'),
  origMixRange: $('origMixRange'),
  origMixVal: $('origMixVal'),
  loopVideoCheck: $('loopVideoCheck'),
  fadeInCheck: $('fadeInCheck'),
  fadeOutCheck: $('fadeOutCheck'),

  // 4. caption
  topTextInput: $('topTextInput'),
  bottomTextInput: $('bottomTextInput'),
  textColorGroup: $('textColorGroup'),
  fontSizeRange: $('fontSizeRange'),
  fontSizeVal: $('fontSizeVal'),

  // 5. export
  renderBtn: $('renderBtn'),
  renderBtnLabel: $('renderBtnLabel'),
  exportHint: $('exportHint'),
  openLastResultBtn: $('openLastResultBtn'),
  fpsGroup: $('fpsGroup'),
  autoLimitCheck: $('autoLimitCheck'),
  packNameInput: $('packNameInput'),
  packAuthorInput: $('packAuthorInput'),

  // export dialog
  resultDialog: $('resultDialog'),
  closeResultModalBtn: $('closeResultModalBtn'),
  resultSizeBadge: $('resultSizeBadge'),
  sizeWarning: $('sizeWarning'),
  waStepSelect: $('waStepSelect'),
  waStepQr: $('waStepQr'),
  waStepSent: $('waStepSent'),
  waConnectedBar: $('waConnectedBar'),
  waConnectedLabel: $('waConnectedLabel'),
  waLogoutBtn: $('waLogoutBtn'),
  waOptVnRow: $('waOptVnRow'),
  waStickerOptTitle: $('waStickerOptTitle'),
  waStickerOptSub: $('waStickerOptSub'),
  waPickSticker: $('waPickSticker'),
  waPickVn: $('waPickVn'),
  waPickVideo: $('waPickVideo'),
  waPickHint: $('waPickHint'),
  waSzSticker: $('waSzSticker'),
  waSzVn: $('waSzVn'),
  waSzVideo: $('waSzVideo'),
  waVideoSub: $('waVideoSub'),
  waTargetGroup: $('waTargetGroup'),
  waPhoneWrap: $('waPhoneWrap'),
  waTargetPhoneInput: $('waTargetPhoneInput'),
  waPhoneError: $('waPhoneError'),
  waSendBtn: $('waSendBtn'),
  waSendBtnLabel: $('waSendBtnLabel'),
  waQueuedText: $('waQueuedText'),
  waQrLoading: $('waQrLoading'),
  waQrStatusText: $('waQrStatusText'),
  waQrImg: $('waQrImg'),
  waQrError: $('waQrError'),
  waBackToSelectBtn: $('waBackToSelectBtn'),
  waSentSummary: $('waSentSummary'),
  waSendAgainBtn: $('waSendAgainBtn'),
  waDoneBtn: $('waDoneBtn'),
  resultAudioTabBtn: $('resultAudioTabBtn'),
  resultPaneWebp: $('resultPaneWebp'),
  resultPaneMp4: $('resultPaneMp4'),
  resultPaneAudio: $('resultPaneAudio'),
  resultWebpImg: $('resultWebpImg'),
  resultWebpMeta: $('resultWebpMeta'),
  resultMp4Video: $('resultMp4Video'),
  resultOggAudio: $('resultOggAudio'),
  dlWebp: $('dlWebp'),
  dlOgg: $('dlOgg'),
  dlMp3: $('dlMp3'),
  dlMp4: $('dlMp4'),
  dlZip: $('dlZip'),
  szWebp: $('szWebp'),
  szOgg: $('szOgg'),
  szMp3: $('szMp3'),
  szMp4: $('szMp4'),
  szZip: $('szZip'),

  confirmResetDialog: $('confirmResetDialog'),
  toast: $('toast')
};

/* ---------- SMALL HELPERS ---------- */
let toastTimer = null;
const supportsPopover = typeof els.toast.showPopover === 'function';
function hideToast() {
  els.toast.classList.add('hidden');
  if (supportsPopover && els.toast.matches(':popover-open')) els.toast.hidePopover();
}
// The toast is a popover so it shows above open dialogs (both live in the top layer).
function showToast(msg, type = 'ok') {
  clearTimeout(toastTimer);
  hideToast();
  els.toast.textContent = msg;
  els.toast.className = `toast ${type === 'error' ? 'is-error' : 'is-ok'}`;
  if (supportsPopover) els.toast.showPopover();
  toastTimer = setTimeout(hideToast, type === 'error' ? 6500 : 3800);
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatClock(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

function formatSeconds(sec) {
  return `${(Number(sec) || 0).toFixed(1)} s`;
}

// Accepts "1.5" and "1,5" so typed times work whatever the keyboard locale.
function parseDecimal(value) {
  return Number.parseFloat(String(value ?? '').trim().replace(',', '.'));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// ['a'] -> 'a', ['a','b'] -> 'a and b', ['a','b','c'] -> 'a, b and c'
function joinList(items) {
  const list = items.map((s, i) => (i === 0 ? s : s.charAt(0).toLowerCase() + s.slice(1)));
  if (list.length <= 1) return list[0] || '';
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

function setPressed(group, selector, isActive) {
  group.querySelectorAll(selector).forEach((btn) => {
    const on = isActive(btn);
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

function setFieldError(el, message) {
  el.textContent = message || '';
  el.classList.toggle('hidden', !message);
}

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function anyDialogOpen() {
  return els.resultDialog.open || els.confirmResetDialog.open;
}

/* ---------- TIMELINE MATH ---------- */
function usesSeparateAudio() {
  return state.mode === 'separate' && Boolean(state.audio);
}

function getEffectiveVideoDuration() {
  if (!state.video) return 0;
  const raw = Math.max(0.2, state.videoEnd - state.videoStart);
  return raw / state.videoSpeed;
}

function getOutputDuration() {
  if (!state.video) return 0;
  const vDur = getEffectiveVideoDuration();
  let out = vDur;
  if (usesSeparateAudio()) {
    const aSpan = Math.max(0.2, state.audioEnd - state.audioStart);
    const aTimeline = Math.max(0.2, aSpan + state.audioOffset);
    out = state.loopVideo ? aTimeline : vDur;
  }
  return clamp(out, 0.3, 15.0);
}

function setStageLoading(loading, text = 'Loading…') {
  state.busy = loading;
  els.stageLoadingText.textContent = text;
  els.stageLoading.classList.toggle('hidden', !loading);
  syncTimelineUI();
}

/* ---------- CROP GUIDE ---------- */
let cropGuideTimer = null;
function showCropGuide({ persist = false } = {}) {
  if (!state.video) return;
  clearTimeout(cropGuideTimer);
  els.cropGridOverlay.classList.add('is-visible');
  if (!persist) {
    cropGuideTimer = setTimeout(() => {
      els.cropGridOverlay.classList.remove('is-visible');
    }, 650);
  }
}

function hideCropGuide(delayMs = 260) {
  clearTimeout(cropGuideTimer);
  cropGuideTimer = setTimeout(() => {
    els.cropGridOverlay.classList.remove('is-visible');
  }, delayMs);
}

/* ---------- ASPECT RATIO (same rules as lib/media.js) ---------- */
// Whole numbers from 1 to 100, kept between 1:4 and 4:1.
function normalizeAspect(rawW, rawH) {
  let w = Math.round(clamp(Number(rawW) || 1, 1, 100));
  let h = Math.round(clamp(Number(rawH) || 1, 1, 100));
  if (w / h > MAX_ASPECT) h = Math.ceil(w / MAX_ASPECT);
  if (h / w > MAX_ASPECT) w = Math.ceil(h / MAX_ASPECT);
  return { w, h };
}

// The exported picture's size: long side 512, both sides even.
function frameSize(aspectW = state.aspectW, aspectH = state.aspectH) {
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  if (aspectW >= aspectH) {
    return { width: STICKER_SIZE, height: even((STICKER_SIZE * aspectH) / aspectW) };
  }
  return { width: even((STICKER_SIZE * aspectW) / aspectH), height: STICKER_SIZE };
}

// Shapes the preview like the exported picture, its long side as wide as the square slot.
function applyStageShape() {
  const { width, height } = frameSize();
  els.stageBox.style.aspectRatio = `${width} / ${height}`;
  els.stageBox.style.width = `${Math.min(1, width / height) * 100}%`;
}

function syncRatioControls({ writeFields = true } = {}) {
  setPressed(els.ratioGroup, '[data-ratio]', (b) => b.dataset.ratio === state.ratioPreset);
  els.ratioCustom.classList.toggle('hidden', state.ratioPreset !== 'custom');
  if (writeFields) {
    els.ratioCustomW.value = String(state.aspectW);
    els.ratioCustomH.value = String(state.aspectH);
  }
}

// writeFields: false while someone is still typing, so the fields don't change under them.
function setAspect(aspectW, aspectH, { writeFields = true } = {}) {
  const { w, h } = normalizeAspect(aspectW, aspectH);
  const changed = w !== state.aspectW || h !== state.aspectH;
  state.aspectW = w;
  state.aspectH = h;
  syncRatioControls({ writeFields });
  applyStageShape();
  if (changed) {
    resetCropAndZoom();
  } else {
    updateVisualPreview();
  }
}

function setRatioPreset(preset) {
  if (preset === 'custom') {
    // Start from the ratio already showing, so the picture doesn't jump.
    state.ratioPreset = 'custom';
    syncRatioControls();
    els.ratioCustomW.focus();
    els.ratioCustomW.select();
    return;
  }
  const pair = RATIO_PRESETS[preset];
  if (!pair) return;
  state.ratioPreset = preset;
  setAspect(pair[0], pair[1]);
}

// Previews the custom fields as they are typed; on "change" the fields are corrected to
// the ratio actually used. A value that can't be used yet (empty, 0) waits for "change".
function readCustomRatio({ commit = false } = {}) {
  const w = Number(els.ratioCustomW.value);
  const h = Number(els.ratioCustomH.value);
  const usable = Number.isFinite(w) && Number.isFinite(h) && w >= 1 && h >= 1;
  if (!usable && !commit) return;
  setAspect(usable ? w : state.aspectW, usable ? h : state.aspectH, { writeFields: commit });
}

/* ---------- FRAMING (pixel-matched to the export) ---------- */
function computeStageLayout() {
  const SW = els.squareStage.clientWidth || 420;
  const SH = els.squareStage.clientHeight || SW;
  const W = els.previewVideo.videoWidth || state.video?.width || 512;
  const H = els.previewVideo.videoHeight || state.video?.height || 512;
  const scale = state.fitMode === 'cover'
    ? Math.max(SW / W, SH / H) * state.zoom
    : Math.min(SW / W, SH / H) * state.zoom;
  const renderW = W * scale;
  const renderH = H * scale;
  const overflowX = Math.max(0, renderW - SW);
  const overflowY = Math.max(0, renderH - SH);
  const tx = overflowX > 0 ? -overflowX * state.cropX : (SW - renderW) / 2;
  const ty = overflowY > 0 ? -overflowY * state.cropY : (SH - renderH) / 2;
  return { SW, SH, W, H, scale, renderW, renderH, overflowX, overflowY, tx, ty };
}

// Largest font size, up to the chosen one, at which a caption fits the frame on one line.
// Measured with the preview's font; the export draws with the same face (Impact).
const captionMeasure = document.createElement('canvas').getContext('2d');
function fitCaptionSize(text, size, frameWidth) {
  const t = String(text || '').trim();
  if (!t) return size;
  const room = frameWidth - 2 * CAPTION_SIDE_MARGIN;
  captionMeasure.font = `800 ${size}px Impact, 'Arial Black', sans-serif`;
  const border = Math.max(2, Math.round(size * 0.1));
  const width = captionMeasure.measureText(t).width + 2 * border;
  if (width <= room) return size;
  return Math.max(8, Math.floor((size * room) / width));
}

function captionSizes() {
  const { width } = frameSize();
  return {
    top: fitCaptionSize(state.topText, state.fontSize, width),
    bottom: fitCaptionSize(state.bottomText, state.fontSize, width)
  };
}

function setFitMode(fit) {
  state.fitMode = fit === 'contain' ? 'contain' : 'cover';
  setPressed(els.hudFitGroup, '[data-fit]', (b) => b.dataset.fit === state.fitMode);
  updateVisualPreview();
}

function setBgMode(bg) {
  state.bgMode = ['transparent', 'black', 'white'].includes(bg) ? bg : 'transparent';
  setPressed(els.bgModeGroup, '[data-bg]', (b) => b.dataset.bg === state.bgMode);
  updateVisualPreview();
}

function setZoom(nextZoom, { flashGuide = false } = {}) {
  state.zoom = Number(clamp(nextZoom, 1.0, 3.0).toFixed(2));
  updateVisualPreview();
  if (flashGuide) showCropGuide({ persist: false });
}

function resetCropAndZoom({ flashGuide = false } = {}) {
  state.zoom = 1.0;
  state.cropX = 0.5;
  state.cropY = 0.5;
  updateVisualPreview();
  if (flashGuide && state.video) showCropGuide({ persist: false });
}

// Arrow keys move the picture the same way dragging does.
function nudgeCrop(dxImage, dyImage) {
  const layout = computeStageLayout();
  if (layout.overflowX > 1 && dxImage) state.cropX = clamp(state.cropX - dxImage, 0, 1);
  if (layout.overflowY > 1 && dyImage) state.cropY = clamp(state.cropY - dyImage, 0, 1);
  updateVisualPreview();
  showCropGuide({ persist: false });
}

function updateVisualPreview() {
  const hasVideo = Boolean(state.video);
  const isContain = state.fitMode === 'contain';
  const layout = computeStageLayout();

  els.previewVideo.style.position = 'absolute';
  els.previewVideo.style.left = '0';
  els.previewVideo.style.top = '0';
  els.previewVideo.style.width = `${layout.renderW}px`;
  els.previewVideo.style.height = `${layout.renderH}px`;
  els.previewVideo.style.maxWidth = 'none';
  els.previewVideo.style.maxHeight = 'none';
  els.previewVideo.style.transform = `translate3d(${layout.tx}px, ${layout.ty}px, 0)`;

  const canPan = hasVideo && (layout.overflowX > 1 || layout.overflowY > 1);
  els.stageHint.classList.toggle('hidden', !hasVideo || (isContain && !canPan));
  els.squareStage.classList.toggle('can-pan', canPan);
  els.squareStage.classList.toggle('is-empty', !hasVideo);

  els.bgModeRow.classList.toggle('hidden', !hasVideo || !isContain);
  if (hasVideo && isContain) els.stageHint.classList.add('hidden');
  els.squareStage.classList.remove('bg-checker', 'bg-black', 'bg-white');
  if (!isContain || state.bgMode === 'transparent') {
    els.squareStage.classList.add('bg-checker');
  } else if (state.bgMode === 'white') {
    els.squareStage.classList.add('bg-white');
  } else {
    els.squareStage.classList.add('bg-black');
  }

  els.hudZoomRange.value = String(state.zoom);
  els.hudZoomVal.textContent = `${state.zoom.toFixed(1)}×`;
  els.zoomOutBtn.disabled = !hasVideo || state.zoom <= 1.0;
  els.zoomInBtn.disabled = !hasVideo || state.zoom >= 3.0;

  const isCropModified = state.zoom > 1.001 || Math.abs(state.cropX - 0.5) > 0.005 || Math.abs(state.cropY - 0.5) > 0.005;
  els.hudResetCropBtn.disabled = !hasVideo || !isCropModified;

  // Caption preview scaled from the export frame (its long side is 512 px)
  const pxPerExportPx = layout.SW / frameSize().width;
  const sizes = captionSizes();
  const hasText = Boolean(state.topText.trim() || state.bottomText.trim());
  els.captionLayer.classList.toggle('hidden', !hasText || !hasVideo);
  els.captionTopPreview.textContent = state.topText;
  els.captionBottomPreview.textContent = state.bottomText;
  els.captionTopPreview.style.color = state.textColor;
  els.captionBottomPreview.style.color = state.textColor;
  els.captionTopPreview.style.fontSize = `${(sizes.top * pxPerExportPx).toFixed(1)}px`;
  els.captionBottomPreview.style.fontSize = `${(sizes.bottom * pxPerExportPx).toFixed(1)}px`;
  els.fontSizeVal.textContent = `${state.fontSize} px`;
}

/* ---------- STEP LOCKING & SOUND UI ---------- */
function updateLockState() {
  const locked = !state.video;
  [els.stepTrim, els.stepSound, els.stepCaption].forEach((step) => {
    step.inert = locked;
    step.classList.toggle('is-locked', locked);
  });
  els.frameTools.inert = locked;
  els.frameTools.classList.toggle('is-disabled', locked);
  els.squareStage.tabIndex = locked ? -1 : 0;
  els.resetProjectBtn.classList.toggle('hidden', !state.video && !state.audio);
}

function updateSoundUI() {
  const isSep = state.mode === 'separate';
  const clipHasSound = Boolean(state.video?.hasAudio);

  setPressed(els.stepSound, '[data-mode]', (b) => b.dataset.mode === state.mode);
  els.directAudioControls.classList.toggle('hidden', isSep);
  els.audioSlot.classList.toggle('hidden', !isSep);
  els.audioEditBlock.classList.toggle('hidden', !state.audio);
  els.origAudioMixWrap.classList.toggle('hidden', !clipHasSound);
  els.directVolRange.disabled = !clipHasSound;

  let note = '';
  if (state.video && !clipHasSound) {
    note = isSep
      ? (state.audio ? '' : 'This clip has no sound. Add audio from a file or a link, or export it silent.')
      : 'This clip has no sound, so the sticker will be silent. Choose "Different audio" to add some.';
  }
  els.soundNote.textContent = note;
  els.soundNote.classList.toggle('hidden', !note);

  if (isSep && state.wavePeaks) {
    requestAnimationFrame(() => renderWaveformBars());
  }
}

function setMode(mode) {
  state.mode = mode === 'separate' ? 'separate' : 'direct';
  updateSoundUI();
  syncTimelineUI();
  seekTimeline(0);
}

/* ---------- TIMELINE UI ---------- */
function syncTimelineUI() {
  const hasVideo = Boolean(state.video);
  const outDur = getOutputDuration();

  els.matStatus.textContent = hasVideo ? `Sticker length ${formatSeconds(outDur)}` : 'No clip yet';
  els.totalTimeText.textContent = formatClock(outDur);
  els.webpCapBadge.classList.toggle('hidden', !hasVideo || outDur <= WEBP_MAX_SECONDS + 0.05);

  if (hasVideo) {
    const dur = Math.max(0.2, state.video.duration);
    const leftPct = (state.videoStart / dur) * 100;
    const rightPct = 100 - (state.videoEnd / dur) * 100;
    els.videoTrimFill.style.left = `${clamp(leftPct, 0, 100)}%`;
    els.videoTrimFill.style.right = `${clamp(rightPct, 0, 100)}%`;
    const speedNote = state.videoSpeed !== 1 ? ` at ${state.videoSpeed}×` : '';
    els.videoRangeReadout.textContent = `${formatSeconds(getEffectiveVideoDuration())} selected${speedNote}`;

    els.videoStartRange.value = String(state.videoStart);
    els.videoEndRange.value = String(state.videoEnd);
    els.videoStartInput.value = state.videoStart.toFixed(1);
    els.videoEndInput.value = state.videoEnd.toFixed(1);
  } else {
    const max = Number(els.videoEndRange.max) || 10;
    els.videoTrimFill.style.left = `${clamp((Number(els.videoStartRange.value) / max) * 100, 0, 100)}%`;
    els.videoTrimFill.style.right = `${clamp(100 - (Number(els.videoEndRange.value) / max) * 100, 0, 100)}%`;
    els.videoRangeReadout.textContent = '';
  }

  const effLen = getEffectiveVideoDuration();
  els.durationPresets.querySelectorAll('[data-dur]').forEach((btn) => {
    const dur = Number(btn.dataset.dur);
    const on = hasVideo && Math.abs(dur - effLen) < 0.051;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.disabled = !hasVideo || dur * state.videoSpeed > state.video.duration + 0.05;
  });

  if (state.audio) {
    const aDur = Math.max(0.2, state.audio.duration);
    const leftPct = (state.audioStart / aDur) * 100;
    const widthPct = ((state.audioEnd - state.audioStart) / aDur) * 100;
    els.waveSelection.style.left = `${clamp(leftPct, 0, 100)}%`;
    els.waveSelection.style.width = `${clamp(widthPct, 0, 100 - leftPct)}%`;
    els.audioRangeReadout.textContent = `${formatSeconds(state.audioEnd - state.audioStart)} of audio selected`;

    els.audioStartRange.value = String(state.audioStart);
    els.audioEndRange.value = String(state.audioEnd);
    els.audioStartInput.value = state.audioStart.toFixed(1);
    els.audioEndInput.value = state.audioEnd.toFixed(1);
    if (state.wavePeaks) renderWaveformBars();
  } else {
    els.audioRangeReadout.textContent = '';
  }

  const off = state.audioOffset;
  els.audioOffsetVal.textContent = off === 0 ? '0.00 s' : `${off > 0 ? '+' : '-'}${Math.abs(off).toFixed(2)} s`;
  els.audioVolVal.textContent = `${state.audioVolume}%`;
  els.directVolVal.textContent = `${state.directVolume}%`;
  els.origMixVal.textContent = state.originalAudioMix === 0 ? 'Off' : `${state.originalAudioMix}%`;

  const canExport = hasVideo && !state.rendering && !state.busy;
  els.renderBtn.disabled = !canExport;
  els.exportHint.classList.toggle('hidden', hasVideo);
  els.playPauseBtn.disabled = !hasVideo;
  els.previewScrub.disabled = !hasVideo;
}

/* ---------- PREVIEW PLAYBACK ---------- */
function applyAudioVolumes(t, outDur) {
  const fadeFactor = (() => {
    let f = 1;
    if (state.fadeIn && outDur > 0.5 && t < 0.3) {
      f *= clamp(t / 0.3, 0, 1);
    }
    if (state.fadeOut && outDur > 0.5 && t > outDur - 0.4) {
      f *= clamp((outDur - t) / 0.4, 0, 1);
    }
    return f;
  })();

  if (state.muted) {
    els.previewVideo.muted = true;
    els.previewAudio.muted = true;
    return;
  }

  if (!usesSeparateAudio()) {
    els.previewVideo.muted = false;
    els.previewVideo.volume = clamp((state.directVolume / 100) * fadeFactor, 0, 1);
    els.previewAudio.muted = true;
  } else {
    const origGain = state.video?.hasAudio ? state.originalAudioMix / 100 : 0;
    els.previewVideo.muted = origGain <= 0;
    els.previewVideo.volume = clamp(origGain * fadeFactor, 0, 1);
    els.previewAudio.muted = false;
    els.previewAudio.volume = clamp((state.audioVolume / 100) * fadeFactor, 0, 1);
  }
}

function syncMediaToPlayhead(t, { forceSeek = false } = {}) {
  if (!state.video) return;
  const outDur = getOutputDuration();
  const clampedT = clamp(t, 0, outDur);
  state.playhead = clampedT;

  const speed = state.videoSpeed;
  const effVideoDur = getEffectiveVideoDuration();
  const loop = usesSeparateAudio() && state.loopVideo;
  const localVideoTimeline = loop && effVideoDur > 0 ? (clampedT % effVideoDur) : Math.min(clampedT, effVideoDur);
  const targetVideoTime = clamp(state.videoStart + localVideoTimeline * speed, state.videoStart, state.videoEnd);

  if (els.previewVideo.readyState >= 1) {
    if (els.previewVideo.playbackRate !== speed) {
      els.previewVideo.playbackRate = speed;
    }
    if (forceSeek || Math.abs(els.previewVideo.currentTime - targetVideoTime) > 0.22) {
      els.previewVideo.currentTime = targetVideoTime;
    }
  }

  if (usesSeparateAudio() && els.previewAudio.readyState >= 1) {
    const targetAudioTime = state.audioStart + (clampedT - state.audioOffset);
    const inAudioWindow = targetAudioTime >= state.audioStart - 0.01 && targetAudioTime <= state.audioEnd - 0.02;

    if (inAudioWindow) {
      if (forceSeek || Math.abs(els.previewAudio.currentTime - targetAudioTime) > 0.18) {
        els.previewAudio.currentTime = clamp(targetAudioTime, state.audioStart, state.audioEnd);
      }
      if (state.isPlaying && els.previewAudio.paused) {
        els.previewAudio.play().catch(() => {});
      }
    } else if (!els.previewAudio.paused) {
      els.previewAudio.pause();
    }

    const aPct = (clamp(targetAudioTime, 0, state.audio.duration) / Math.max(0.1, state.audio.duration)) * 100;
    els.wavePlayhead.style.left = `${clamp(aPct, 0, 100)}%`;
  } else if (!els.previewAudio.paused) {
    els.previewAudio.pause();
  }

  applyAudioVolumes(clampedT, outDur);

  els.previewScrub.value = String(Math.round((clampedT / Math.max(0.1, outDur)) * 1000));
  els.currentTimeText.textContent = formatClock(clampedT);
  const vPct = (targetVideoTime / Math.max(0.1, state.video.duration)) * 100;
  els.videoPlayhead.style.left = `${clamp(vPct, 0, 100)}%`;
}

function seekTimeline(t) {
  syncMediaToPlayhead(t, { forceSeek: true });
}

function updatePlayButton() {
  els.playPauseBtn.querySelector('.icon-play').classList.toggle('hidden', state.isPlaying);
  els.playPauseBtn.querySelector('.icon-pause').classList.toggle('hidden', !state.isPlaying);
  const label = state.isPlaying ? 'Pause preview' : 'Play preview';
  els.playPauseBtn.setAttribute('aria-label', label);
  els.playPauseBtn.title = `${state.isPlaying ? 'Pause' : 'Play'} (Space)`;
}

function pausePlayback() {
  state.isPlaying = false;
  if (state.rafId) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
  els.previewVideo.pause();
  els.previewAudio.pause();
  updatePlayButton();
}

function startPlayback() {
  if (!state.video) return;
  const outDur = getOutputDuration();
  if (state.playhead >= outDur - 0.05) {
    state.playhead = 0;
  }
  state.isPlaying = true;
  state.lastTickMs = performance.now();
  updatePlayButton();

  syncMediaToPlayhead(state.playhead, { forceSeek: true });
  els.previewVideo.play().catch(() => {});

  const tick = (now) => {
    if (!state.isPlaying) return;
    const dt = Math.min(0.1, (now - state.lastTickMs) / 1000);
    state.lastTickMs = now;
    const dur = getOutputDuration();
    let nextT = state.playhead + dt;
    let wrapped = false;
    if (nextT >= dur) {
      nextT = 0;
      wrapped = true;
    }
    syncMediaToPlayhead(nextT, { forceSeek: wrapped });
    if (wrapped) {
      els.previewVideo.play().catch(() => {});
    }
    state.rafId = requestAnimationFrame(tick);
  };
  state.rafId = requestAnimationFrame(tick);
}

function togglePlayback() {
  if (!state.video) return;
  if (state.isPlaying) pausePlayback();
  else startPlayback();
}

/* ---------- WAVEFORM ---------- */
async function drawWaveformFromUrl(url) {
  const rect = els.waveformBox.getBoundingClientRect();
  const w = Math.max(320, Math.round(rect.width || 540));

  try {
    const resp = await fetch(url);
    const arrayBuf = await resp.arrayBuffer();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const audioCtx = new AudioCtx();
    const decoded = await audioCtx.decodeAudioData(arrayBuf);
    audioCtx.close().catch(() => {});

    const channel = decoded.getChannelData(0);
    const barCount = Math.floor(w / 4);
    const blockSize = Math.max(1, Math.floor(channel.length / barCount));
    const peaks = [];
    let maxPeak = 0.01;
    for (let i = 0; i < barCount; i++) {
      const start = i * blockSize;
      let peak = 0;
      for (let j = 0; j < blockSize && start + j < channel.length; j += Math.max(1, Math.floor(blockSize / 48))) {
        const val = Math.abs(channel[start + j]);
        if (val > peak) peak = val;
      }
      peaks.push(peak);
      if (peak > maxPeak) maxPeak = peak;
    }
    state.wavePeaks = peaks.map((p) => p / maxPeak);
  } catch {
    state.wavePeaks = Array.from({ length: 120 }, (_, i) => 0.25 + 0.55 * Math.abs(Math.sin(i * 0.45)));
  }

  renderWaveformBars();
}

function renderWaveformBars() {
  const canvas = els.waveformCanvas;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = els.waveformBox.getBoundingClientRect();
  if (!rect.width) return; // hidden: draw again when shown
  const w = Math.max(200, Math.round(rect.width));
  const h = Math.max(64, Math.round(rect.height));

  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  if (!state.wavePeaks || !state.wavePeaks.length) {
    ctx.restore();
    return;
  }

  const bars = state.wavePeaks;
  const step = w / bars.length;
  const barW = Math.max(2, step - 1.6);
  const midY = h / 2;
  const css = getComputedStyle(document.documentElement);
  const waveColors = {
    active: css.getPropertyValue('--cobalt').trim() || '#2F54EB',
    idle: css.getPropertyValue('--wave-idle').trim() || 'rgba(26, 30, 39, 0.2)'
  };
  const aDur = Math.max(0.2, state.audio?.duration || 1);
  const selStart = state.audio ? state.audioStart / aDur : 0;
  const selEnd = state.audio ? state.audioEnd / aDur : 1;

  for (let i = 0; i < bars.length; i++) {
    const ratio = i / bars.length;
    const inRange = ratio >= selStart && ratio <= selEnd;
    const barH = Math.max(4, bars[i] * (h - 18));
    ctx.fillStyle = inRange ? waveColors.active : waveColors.idle;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(i * step, midY - barH / 2, barW, barH, 1.5);
    } else {
      ctx.rect(i * step, midY - barH / 2, barW, barH);
    }
    ctx.fill();
  }
  ctx.restore();
}

/* ---------- THEME ---------- */
// Starts from the system setting; once the person picks a mode, that choice is kept.
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

function readSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' || saved === 'light' ? saved : null;
  } catch {
    return null;
  }
}

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  els.themeToggleBtn.setAttribute('aria-label', label);
  els.themeToggleBtn.title = label;
  if (state.wavePeaks) renderWaveformBars();
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // storage unavailable: the choice lasts for this visit only
  }
  applyTheme(next);
}

/* ---------- PREVIEW SIZE ---------- */
// The preview's square slot fills whatever height the window leaves after the mat's other parts.
function updateMatChrome() {
  const chrome = els.mat.offsetHeight - els.stageFrame.offsetHeight;
  if (chrome > 0) document.documentElement.style.setProperty('--mat-chrome', `${chrome}px`);
}

/* ---------- LINKS ---------- */
function detectPlatformFromText(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('youtube.com') || s.includes('youtu.be')) return 'youtube';
  if (s.includes('tiktok.com')) return 'tiktok';
  if (s.includes('instagram.com') || s.includes('instagr.am')) return 'instagram';
  if (s.includes('threads.net') || s.includes('threads.com')) return 'threads';
  if (s.includes('x.com') || s.includes('twitter.com') || s.includes('t.co/')) return 'x';
  return '';
}

function updateLinkHint(input, hintEl) {
  const plat = detectPlatformFromText(input.value);
  hintEl.textContent = plat ? `${PLATFORM_LABELS[plat]} link` : LINK_HINT_DEFAULT;
  hintEl.classList.toggle('is-detected', Boolean(plat));
}

function looksLikeUrl(text) {
  return /^https?:\/\/\S+$/i.test(String(text || '').trim());
}

/* ---------- LOADING MEDIA ---------- */
function describeSource(data) {
  return data.platformLabel ? `From ${data.platformLabel}` : '';
}

async function applyLoadedMedia(data, kind) {
  if (kind === 'video') {
    state.video = data;
    state.videoStart = 0;
    state.videoEnd = Number(Math.min(data.duration, 6.0).toFixed(2));
    if (state.videoEnd <= state.videoStart + 0.2) {
      state.videoEnd = Number(data.duration.toFixed(2));
    }
    state.zoom = 1.0;
    state.cropX = 0.5;
    state.cropY = 0.5;

    [els.videoStartRange, els.videoEndRange].forEach((el) => {
      el.max = String(data.duration);
    });

    els.videoFileName.textContent = data.filename;
    const parts = [
      describeSource(data),
      formatSeconds(data.duration),
      `${data.width} × ${data.height}`,
      data.hasAudio ? 'has sound' : 'no sound'
    ].filter(Boolean);
    els.videoFileMeta.textContent = parts.join(', ');
    els.videoSlot.classList.add('is-filled');
    els.videoPickLabel.textContent = 'Replace';

    els.stageEmpty.classList.add('hidden');
    els.previewVideo.classList.remove('hidden');
    els.previewVideo.src = `${data.previewUrl}?t=${Date.now()}`;
    await new Promise((resolve) => {
      els.previewVideo.onloadedmetadata = resolve;
      els.previewVideo.onerror = resolve;
    });

    // A clip without sound points straight at adding audio.
    if (!data.hasAudio && state.mode === 'direct') {
      state.mode = 'separate';
      showToast('Clip added. It has no sound, so you can add audio in step 3.');
    } else {
      showToast('Clip added.');
    }

    updateLockState();
    updateSoundUI();
    updateVisualPreview();
    syncTimelineUI();
    seekTimeline(0);
  } else {
    state.audio = data;
    state.audioStart = 0;
    state.audioEnd = Number(Math.min(data.duration, 8.0).toFixed(2));
    if (state.audioEnd <= state.audioStart + 0.2) {
      state.audioEnd = Number(data.duration.toFixed(2));
    }
    state.audioOffset = 0;
    els.audioOffsetRange.value = '0';

    [els.audioStartRange, els.audioEndRange].forEach((el) => {
      el.max = String(data.duration);
    });

    els.audioFileName.textContent = data.filename;
    els.audioFileMeta.textContent = [describeSource(data), formatSeconds(data.duration)].filter(Boolean).join(', ');
    els.audioSlot.querySelector('.file-slot').classList.add('is-filled');
    els.audioPickLabel.textContent = 'Replace';
    els.clearAudioBtn.classList.remove('hidden');
    els.waveEmpty.classList.add('hidden');

    const previewUrl = `${data.previewUrl}?t=${Date.now()}`;
    els.previewAudio.src = previewUrl;
    await new Promise((resolve) => {
      els.previewAudio.onloadedmetadata = resolve;
      els.previewAudio.onerror = resolve;
    });

    updateLockState();
    updateSoundUI();
    await drawWaveformFromUrl(previewUrl);
    syncTimelineUI();
    seekTimeline(0);
    showToast('Audio added.');
  }
}

async function importFromUrl(rawUrl, kind) {
  const url = String(rawUrl || '').trim();
  const errorEl = kind === 'audio' ? els.audioError : els.clipError;
  const inputEl = kind === 'audio' ? els.audioUrlInput : els.videoUrlInput;
  setFieldError(errorEl, '');
  inputEl.removeAttribute('aria-invalid');

  if (!url) {
    setFieldError(errorEl, 'Paste a link first.');
    inputEl.setAttribute('aria-invalid', 'true');
    inputEl.focus();
    return;
  }
  if (state.busy) return;

  const plat = detectPlatformFromText(url);
  const from = plat ? PLATFORM_LABELS[plat] : 'the link';
  const btn = kind === 'audio' ? els.fetchAudioUrlBtn : els.fetchVideoUrlBtn;
  pausePlayback();
  btn.disabled = true;
  btn.classList.add('is-loading');
  setStageLoading(true, kind === 'audio' ? `Getting the audio from ${from}…` : `Downloading the clip from ${from}…`);

  try {
    const resp = await fetch('/api/import-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url,
        kind,
        cookiesFromBrowser: els.cookieBrowserSelect.value || ''
      })
    });
    const data = await resp.json();
    if (!resp.ok) {
      const err = new Error(data.error || "Couldn't import from this link.");
      err.code = data.code;
      throw err;
    }
    await applyLoadedMedia(data, kind);
    inputEl.value = '';
    updateLinkHint(inputEl, kind === 'audio' ? els.audioUrlHint : els.videoUrlHint);
  } catch (err) {
    setFieldError(errorEl, err.message || "Couldn't import from this link.");
    inputEl.setAttribute('aria-invalid', 'true');
    if (err.code === 'NEEDS_SIGN_IN' && kind === 'video') {
      els.cookieDetails.open = true;
    }
    showToast(err.message || "Couldn't import from this link.", 'error');
  } finally {
    btn.disabled = false;
    btn.classList.remove('is-loading');
    setStageLoading(false);
  }
}

async function uploadFile(file, kind) {
  if (state.busy) return;
  const errorEl = kind === 'audio' ? els.audioError : els.clipError;
  setFieldError(errorEl, '');
  pausePlayback();
  setStageLoading(true, kind === 'audio' ? 'Reading the audio…' : 'Reading the clip…');

  try {
    const resp = await fetch(`/api/upload?kind=${kind}`, {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'x-filename': encodeURIComponent(file.name)
      },
      body: file
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || "Couldn't read this file. Try another one.");
    }
    await applyLoadedMedia(data, kind);
  } catch (err) {
    setFieldError(errorEl, err.message || "Couldn't read this file. Try another one.");
    showToast(err.message || "Couldn't read this file. Try another one.", 'error');
  } finally {
    setStageLoading(false);
  }
}

function clearSeparateAudio({ silent = false } = {}) {
  pausePlayback();
  state.audio = null;
  state.wavePeaks = null;
  state.audioOffset = 0;
  els.previewAudio.removeAttribute('src');
  els.previewAudio.load();
  els.audioFileName.textContent = 'No audio yet';
  els.audioFileMeta.textContent = 'MP3, OGG, WAV, M4A, or a video with sound';
  els.audioSlot.querySelector('.file-slot').classList.remove('is-filled');
  els.audioPickLabel.textContent = 'Choose file';
  els.clearAudioBtn.classList.add('hidden');
  els.waveEmpty.classList.remove('hidden');
  els.audioOffsetRange.value = '0';
  setFieldError(els.audioError, '');
  renderWaveformBars();
  updateLockState();
  updateSoundUI();
  syncTimelineUI();
  seekTimeline(0);
  if (!silent) showToast('Audio removed.');
}

// Push every control back in line with state (used on start and after "Start over").
function syncControlsFromState() {
  syncRatioControls();
  applyStageShape();
  setPressed(els.speedGroup, '[data-speed]', (b) => Number(b.dataset.speed) === state.videoSpeed);
  setPressed(els.hudFitGroup, '[data-fit]', (b) => b.dataset.fit === state.fitMode);
  setPressed(els.bgModeGroup, '[data-bg]', (b) => b.dataset.bg === state.bgMode);
  setPressed(els.textColorGroup, '[data-color]', (b) => b.dataset.color === state.textColor);
  setPressed(els.fpsGroup, '[data-fps]', (b) => Number(b.dataset.fps) === state.fps);
  els.loopVideoCheck.checked = state.loopVideo;
  els.fadeInCheck.checked = state.fadeIn;
  els.fadeOutCheck.checked = state.fadeOut;
  els.directVolRange.value = String(state.directVolume);
  els.audioVolRange.value = String(state.audioVolume);
  els.origMixRange.value = String(state.originalAudioMix);
  els.audioOffsetRange.value = String(state.audioOffset);
  els.topTextInput.value = state.topText;
  els.bottomTextInput.value = state.bottomText;
  els.fontSizeRange.value = String(state.fontSize);
  els.autoLimitCheck.checked = state.autoLimit500kb;
  els.packNameInput.value = state.packName;
  els.packAuthorInput.value = state.packAuthor;
}

function resetAllMedia() {
  pausePlayback();
  if (els.resultDialog.open) els.resultDialog.close();

  Object.assign(state, DEFAULTS);
  state.video = null;
  state.lastJobId = null;
  state.videoStart = 0;
  state.videoEnd = 6;
  [els.videoStartRange, els.videoEndRange].forEach((el) => { el.max = '10'; });
  els.videoStartRange.value = '0';
  els.videoEndRange.value = '6';
  els.videoStartInput.value = '0';
  els.videoEndInput.value = '6';

  els.previewVideo.removeAttribute('src');
  els.previewVideo.load();
  els.previewVideo.classList.add('hidden');
  els.cropGridOverlay.classList.remove('is-visible');
  els.stageEmpty.classList.remove('hidden');
  els.videoFileName.textContent = 'No clip yet';
  els.videoFileMeta.textContent = 'MP4, MOV, WebM, GIF or WebP';
  els.videoSlot.classList.remove('is-filled');
  els.videoPickLabel.textContent = 'Choose file';
  els.primaryVideoInput.value = '';
  els.separateAudioInput.value = '';
  els.videoUrlInput.value = '';
  els.audioUrlInput.value = '';
  updateLinkHint(els.videoUrlInput, els.videoUrlHint);
  updateLinkHint(els.audioUrlInput, els.audioUrlHint);
  setFieldError(els.clipError, '');
  els.openLastResultBtn.classList.add('hidden');

  clearSeparateAudio({ silent: true });
  syncControlsFromState();
  updateLockState();
  updateSoundUI();
  updateVisualPreview();
  syncTimelineUI();
  showToast('Started over.');
}

/* ---------- WHATSAPP ---------- */
function stopWaPolling() {
  if (state.waPollTimer) {
    clearInterval(state.waPollTimer);
    state.waPollTimer = null;
  }
}

function setWaModalStep(step) {
  els.waStepSelect.classList.toggle('hidden', step !== 'select');
  els.waStepQr.classList.toggle('hidden', step !== 'qr');
  els.waStepSent.classList.toggle('hidden', step !== 'sent');
  if (step !== 'select') {
    els.resultMp4Video.pause();
    els.resultOggAudio.pause();
  }
  const titles = { select: 'Your sticker is ready', qr: 'Link WhatsApp', sent: 'All done' };
  els.resultDialog.querySelector('.modal-title').textContent = titles[step] || titles.select;
  els.resultSizeBadge.classList.toggle('hidden', step !== 'select');
}

function applyWaStatus(status) {
  if (!status) return;
  const isConnected = Boolean(status.connected);
  els.waConnectedBar.classList.toggle('hidden', !isConnected);
  if (isConnected) {
    const phone = status.user?.phone ? `+${status.user.phone}` : 'your account';
    els.waConnectedLabel.textContent = `WhatsApp linked to ${phone}`;
    els.waSendBtnLabel.textContent = 'Send to WhatsApp';
  } else {
    els.waSendBtnLabel.textContent = 'Link WhatsApp and send';
  }

  if (status.state === 'sent' && status.lastResult) {
    stopWaPolling();
    const itemsText = joinList(status.lastResult.sentItems || []);
    els.waSentSummary.textContent = `${itemsText} sent to ${status.lastResult.targetLabel}.`;
    setWaModalStep('sent');
    return;
  }

  if (status.state === 'qr' && status.qrDataUrl) {
    els.waQrError.classList.add('hidden');
    els.waQrLoading.classList.add('hidden');
    els.waQrImg.src = status.qrDataUrl;
    els.waQrImg.classList.remove('hidden');
    return;
  }

  if (status.state === 'connecting' || status.state === 'sending') {
    els.waQrError.classList.add('hidden');
    els.waQrImg.classList.add('hidden');
    els.waQrLoading.classList.remove('hidden');
    els.waQrStatusText.textContent = status.state === 'sending'
      ? 'Linked. Sending now…'
      : 'Connecting to WhatsApp…';
    return;
  }

  if (status.state === 'error' && status.error) {
    stopWaPolling();
    els.waQrLoading.classList.add('hidden');
    els.waQrError.textContent = status.error;
    els.waQrError.classList.remove('hidden');
  }
}

// The server only accepts JSON POSTs (it blocks requests sent from other sites).
function postAction(url) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
}

async function refreshWaStatus() {
  try {
    const resp = await fetch('/api/wa/status');
    if (!resp.ok) return;
    applyWaStatus(await resp.json());
  } catch {
    // ignore transient poll errors
  }
}

function startWaPolling() {
  stopWaPolling();
  state.waPollTimer = setInterval(refreshWaStatus, 1300);
}

function getChosenItems() {
  const items = {
    sticker: els.waPickSticker.checked,
    includeAudioInSticker: state.lastHasAudio && els.waPickSticker.checked,
    voiceNote: state.lastHasAudio && els.waPickVn.checked,
    video: els.waPickVideo.checked
  };
  const labels = [];
  if (items.sticker) labels.push(items.includeAudioInSticker ? 'Sticker with sound' : 'Sticker');
  if (items.voiceNote) labels.push('Voice note');
  if (items.video) labels.push('Video');
  return { items, labels };
}

function updateSendAvailability() {
  const { labels } = getChosenItems();
  const none = labels.length === 0;
  els.waSendBtn.disabled = none;
  els.waPickHint.classList.toggle('hidden', !none);
}

function validatePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return 'Enter the phone number to send to.';
  if (digits.length < 8 || digits.length > 15) return 'Enter a number with 8 to 15 digits, for example 081234567890.';
  return '';
}

async function handleWaSend() {
  if (!state.lastJobId) {
    showToast('Export the sticker first.', 'error');
    return;
  }

  const { items, labels } = getChosenItems();
  if (labels.length === 0) {
    updateSendAvailability();
    return;
  }

  let targetPhone = 'self';
  if (state.waTargetMode === 'other') {
    targetPhone = els.waTargetPhoneInput.value.trim();
    const phoneError = validatePhone(targetPhone);
    setFieldError(els.waPhoneError, phoneError);
    if (phoneError) {
      els.waTargetPhoneInput.setAttribute('aria-invalid', 'true');
      els.waTargetPhoneInput.focus();
      return;
    }
  }

  els.waSendBtn.disabled = true;
  els.waSendBtn.classList.add('is-loading');
  els.waQueuedText.textContent = `Scan the code to link WhatsApp. The ${joinList(labels).toLowerCase()} will send as soon as it links.`;
  els.waQrError.classList.add('hidden');
  els.waQrImg.classList.add('hidden');
  els.waQrLoading.classList.remove('hidden');
  els.waQrStatusText.textContent = 'Connecting to WhatsApp…';
  setWaModalStep('qr');

  try {
    const resp = await fetch('/api/wa/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId: state.lastJobId, items, targetPhone })
    });
    const status = await resp.json();
    if (!resp.ok) {
      throw new Error(status.error || "Couldn't start sending to WhatsApp.");
    }
    applyWaStatus(status);
    if (status.state !== 'sent' && status.state !== 'error') {
      startWaPolling();
    }
  } catch (err) {
    stopWaPolling();
    els.waQrLoading.classList.add('hidden');
    els.waQrError.textContent = err.message || "Couldn't send to WhatsApp.";
    els.waQrError.classList.remove('hidden');
  } finally {
    els.waSendBtn.classList.remove('is-loading');
    updateSendAvailability();
  }
}

/* ---------- EXPORT DIALOG ---------- */
async function openResultModal() {
  setWaModalStep('select');
  updateSendAvailability();
  if (!els.resultDialog.open) els.resultDialog.showModal();
  await refreshWaStatus();
}

function closeResultModal() {
  if (els.resultDialog.open) els.resultDialog.close();
}

function onResultDialogClosed() {
  stopWaPolling();
  if (!els.waStepQr.classList.contains('hidden')) {
    postAction('/api/wa/cancel').catch(() => {});
  }
  els.resultMp4Video.pause();
  els.resultOggAudio.pause();
  // The Export button was disabled while rendering, so send focus to the nearest related control.
  if (!els.openLastResultBtn.classList.contains('hidden')) els.openLastResultBtn.focus();
}

function setResultTab(tab) {
  document.querySelectorAll('[data-result-tab]').forEach((btn) => {
    const on = btn.dataset.resultTab === tab;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', String(on));
  });
  els.resultPaneWebp.classList.toggle('hidden', tab !== 'webp');
  els.resultPaneMp4.classList.toggle('hidden', tab !== 'mp4');
  els.resultPaneAudio.classList.toggle('hidden', tab !== 'audio');
  if (tab !== 'mp4') els.resultMp4Video.pause();
  if (tab !== 'audio') els.resultOggAudio.pause();
}

async function handleRender() {
  if (!state.video || state.rendering || state.busy) return;
  pausePlayback();
  state.rendering = true;
  els.renderBtn.classList.add('is-loading');
  els.renderBtnLabel.textContent = 'Exporting…';
  setStageLoading(true, 'Exporting the sticker, voice note and video…');

  try {
    const sep = usesSeparateAudio();
    const fitted = captionSizes();
    const payload = {
      mode: state.mode,
      videoId: state.video.id,
      audioId: sep ? state.audio.id : null,
      videoStart: state.videoStart,
      videoEnd: state.videoEnd,
      videoSpeed: state.videoSpeed,
      loopVideo: sep ? state.loopVideo : false,
      audioStart: state.audioStart,
      audioEnd: state.audioEnd,
      audioOffset: sep ? state.audioOffset : 0,
      audioVolume: (sep ? state.audioVolume : state.directVolume) / 100,
      originalAudioMix: (sep ? state.originalAudioMix : state.directVolume) / 100,
      fadeIn: state.fadeIn,
      fadeOut: state.fadeOut,
      aspectW: state.aspectW,
      aspectH: state.aspectH,
      fitMode: state.fitMode,
      bgMode: state.bgMode,
      zoom: Number(state.zoom.toFixed(3)),
      cropX: Number(state.cropX.toFixed(4)),
      cropY: Number(state.cropY.toFixed(4)),
      topText: state.topText,
      bottomText: state.bottomText,
      textColor: state.textColor,
      fontSize: state.fontSize,
      topFontSize: fitted.top,
      bottomFontSize: fitted.bottom,
      fontStyle: 'meme',
      fps: state.fps,
      autoLimit500kb: state.autoLimit500kb,
      packName: state.packName,
      packAuthor: state.packAuthor
    };

    const resp = await fetch('/api/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Export failed. Try again.');
    }

    const bust = `?t=${Date.now()}`;
    els.resultWebpImg.src = data.files.webp.url + bust;
    els.resultWebpMeta.textContent = `512 × 512, ${data.webpFps} fps, ${formatSeconds(data.webpDuration)}, quality ${data.webpQuality}`;
    els.resultMp4Video.src = data.files.mp4.url + bust;
    if (data.frameWidth && data.frameHeight) {
      els.waVideoSub.textContent = `${data.frameWidth} × ${data.frameHeight} video with sound`;
    }

    const size = formatBytes(data.files.webp.size);
    els.resultSizeBadge.textContent = data.waCompliant ? size : `${size}, over 500 KB`;
    els.resultSizeBadge.className = `pill tabular-nums ${data.waCompliant ? 'pill-ok' : 'pill-warn'}`;
    els.resultSizeBadge.title = data.waCompliant ? "Within WhatsApp's 500 KB sticker limit" : "Over WhatsApp's 500 KB sticker limit";
    els.sizeWarning.classList.toggle('hidden', Boolean(data.waCompliant));

    state.lastJobId = data.jobId;
    state.lastHasAudio = Boolean(data.hasOutputAudio && data.files.ogg);

    els.dlWebp.href = data.files.webp.downloadUrl;
    els.szWebp.textContent = formatBytes(data.files.webp.size);
    els.waSzSticker.textContent = formatBytes(data.files.webp.size);

    els.dlMp4.href = data.files.mp4.downloadUrl;
    els.szMp4.textContent = formatBytes(data.files.mp4.size);
    els.waSzVideo.textContent = formatBytes(data.files.mp4.size);

    els.dlZip.href = data.files.zip.downloadUrl;
    els.szZip.textContent = formatBytes(data.files.zip.size);

    if (state.lastHasAudio && data.files.mp3) {
      els.resultOggAudio.src = data.files.ogg.url + bust;
      els.resultAudioTabBtn.classList.remove('hidden');
      els.waStickerOptTitle.textContent = 'Sticker with sound';
      els.waStickerOptSub.textContent = 'Plays its sound when tapped in WhatsApp';
      els.waOptVnRow.classList.remove('hidden');
      els.waPickVn.checked = false;
      els.waSzVn.textContent = formatBytes(data.files.ogg.size);
      els.dlOgg.classList.remove('hidden');
      els.dlMp3.classList.remove('hidden');
      els.dlOgg.href = data.files.ogg.downloadUrl;
      els.szOgg.textContent = formatBytes(data.files.ogg.size);
      els.dlMp3.href = data.files.mp3.downloadUrl;
      els.szMp3.textContent = formatBytes(data.files.mp3.size);
    } else {
      els.resultAudioTabBtn.classList.add('hidden');
      els.waStickerOptTitle.textContent = 'Animated sticker';
      els.waStickerOptSub.textContent = 'This export has no sound';
      els.waOptVnRow.classList.add('hidden');
      els.waPickVn.checked = false;
      els.dlOgg.classList.add('hidden');
      els.dlMp3.classList.add('hidden');
    }

    setResultTab('webp');
    els.openLastResultBtn.classList.remove('hidden');
    setStageLoading(false);
    await openResultModal();
  } catch (err) {
    showToast(err.message || 'Export failed. Try again.', 'error');
  } finally {
    state.rendering = false;
    els.renderBtn.classList.remove('is-loading');
    els.renderBtnLabel.textContent = 'Export sticker';
    setStageLoading(false);
  }
}

/* ---------- DIRECT MANIPULATION ON THE STAGE ---------- */
let panSession = null;

els.squareStage.addEventListener('pointerdown', (e) => {
  if (!state.video || e.button !== 0) return;
  if (e.target.closest('#stageEmpty') || e.target.closest('#stageLoading')) return;

  const layout = computeStageLayout();
  if (layout.overflowX <= 1 && layout.overflowY <= 1) return;

  e.preventDefault();
  els.squareStage.focus({ preventScroll: true });
  els.squareStage.setPointerCapture(e.pointerId);
  els.squareStage.classList.add('is-panning');
  showCropGuide({ persist: true });

  panSession = {
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    startCropX: state.cropX,
    startCropY: state.cropY
  };
});

els.squareStage.addEventListener('pointermove', (e) => {
  if (!panSession || e.pointerId !== panSession.pointerId) return;
  const dx = e.clientX - panSession.startX;
  const dy = e.clientY - panSession.startY;
  const layout = computeStageLayout();
  if (layout.overflowX > 1) state.cropX = clamp(panSession.startCropX - dx / layout.overflowX, 0, 1);
  if (layout.overflowY > 1) state.cropY = clamp(panSession.startCropY - dy / layout.overflowY, 0, 1);
  updateVisualPreview();
});

function endPanSession(e) {
  if (!panSession || (e && e.pointerId !== panSession.pointerId)) return;
  if (els.squareStage.hasPointerCapture(panSession.pointerId)) {
    els.squareStage.releasePointerCapture(panSession.pointerId);
  }
  panSession = null;
  els.squareStage.classList.remove('is-panning');
  hideCropGuide(300);
}

els.squareStage.addEventListener('pointerup', endPanSession);
els.squareStage.addEventListener('pointercancel', endPanSession);

els.squareStage.addEventListener('wheel', (e) => {
  if (!state.video) return;
  e.preventDefault();
  setZoom(state.zoom + (e.deltaY < 0 ? 0.1 : -0.1), { flashGuide: true });
}, { passive: false });

els.squareStage.addEventListener('keydown', (e) => {
  if (!state.video) return;
  const step = e.shiftKey ? 0.1 : 0.02;
  switch (e.key) {
    case 'ArrowLeft': nudgeCrop(-step, 0); break;
    case 'ArrowRight': nudgeCrop(step, 0); break;
    case 'ArrowUp': nudgeCrop(0, -step); break;
    case 'ArrowDown': nudgeCrop(0, step); break;
    case '+':
    case '=': setZoom(state.zoom + 0.1, { flashGuide: true }); break;
    case '-':
    case '_': setZoom(state.zoom - 0.1, { flashGuide: true }); break;
    case '0': resetCropAndZoom({ flashGuide: true }); break;
    default: return;
  }
  e.preventDefault();
});

/* ---------- EVENT WIRING ---------- */
// Top bar
els.themeToggleBtn.addEventListener('click', toggleTheme);
systemDark.addEventListener('change', (e) => {
  if (!readSavedTheme()) applyTheme(e.matches ? 'dark' : 'light');
});
els.renderBtn.addEventListener('click', handleRender);
els.openLastResultBtn.addEventListener('click', openResultModal);
els.resetProjectBtn.addEventListener('click', () => {
  els.confirmResetDialog.returnValue = '';
  els.confirmResetDialog.showModal();
});
els.confirmResetDialog.addEventListener('close', () => {
  if (els.confirmResetDialog.returnValue === 'confirm') resetAllMedia();
});

// Export dialog
els.closeResultModalBtn.addEventListener('click', closeResultModal);
els.waDoneBtn.addEventListener('click', closeResultModal);
els.waSendAgainBtn.addEventListener('click', () => {
  setWaModalStep('select');
  refreshWaStatus();
});
els.waSendBtn.addEventListener('click', handleWaSend);
[els.waPickSticker, els.waPickVn, els.waPickVideo].forEach((el) => el.addEventListener('change', updateSendAvailability));
els.waBackToSelectBtn.addEventListener('click', async () => {
  stopWaPolling();
  await postAction('/api/wa/cancel').catch(() => {});
  setWaModalStep('select');
  await refreshWaStatus();
});
els.waLogoutBtn.addEventListener('click', async () => {
  stopWaPolling();
  try {
    const resp = await postAction('/api/wa/logout');
    if (resp.ok) {
      applyWaStatus(await resp.json());
      showToast('WhatsApp unlinked.');
    }
  } catch {
    showToast("Couldn't unlink WhatsApp. Try again.", 'error');
  }
});
els.waTargetGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-wa-target]');
  if (!btn) return;
  state.waTargetMode = btn.dataset.waTarget;
  setPressed(els.waTargetGroup, '[data-wa-target]', (b) => b === btn);
  els.waPhoneWrap.classList.toggle('hidden', state.waTargetMode !== 'other');
  setFieldError(els.waPhoneError, '');
  els.waTargetPhoneInput.removeAttribute('aria-invalid');
  if (state.waTargetMode === 'other') els.waTargetPhoneInput.focus();
});
els.waTargetPhoneInput.addEventListener('input', () => {
  if (!els.waPhoneError.classList.contains('hidden')) {
    setFieldError(els.waPhoneError, '');
    els.waTargetPhoneInput.removeAttribute('aria-invalid');
  }
});
els.waTargetPhoneInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleWaSend();
});

// Close on backdrop click (only when the press also started on the backdrop)
let dialogPressTarget = null;
els.resultDialog.addEventListener('pointerdown', (e) => { dialogPressTarget = e.target; });
els.resultDialog.addEventListener('click', (e) => {
  if (e.target === els.resultDialog && dialogPressTarget === els.resultDialog) closeResultModal();
});
els.resultDialog.addEventListener('close', onResultDialogClosed);

document.querySelectorAll('[data-result-tab]').forEach((btn) => {
  btn.addEventListener('click', () => setResultTab(btn.dataset.resultTab));
});

// Files: visible buttons open the hidden pickers, and a click anywhere on the empty stage does too.
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-pick]');
  if (!btn) return;
  (btn.dataset.pick === 'audio' ? els.separateAudioInput : els.primaryVideoInput).click();
});
$('stageDropzone').addEventListener('click', (e) => {
  if (e.target.closest('[data-pick]') || state.busy) return;
  els.primaryVideoInput.click();
});

els.primaryVideoInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) uploadFile(file, 'video');
  e.target.value = '';
});

els.separateAudioInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) uploadFile(file, 'audio');
  e.target.value = '';
});

// Links
els.videoUrlInput.addEventListener('input', () => {
  updateLinkHint(els.videoUrlInput, els.videoUrlHint);
  els.videoUrlInput.removeAttribute('aria-invalid');
});
els.audioUrlInput.addEventListener('input', () => {
  updateLinkHint(els.audioUrlInput, els.audioUrlHint);
  els.audioUrlInput.removeAttribute('aria-invalid');
});
els.videoUrlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  importFromUrl(els.videoUrlInput.value, 'video');
});
els.audioUrlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  importFromUrl(els.audioUrlInput.value, 'audio');
});

// Paste a link anywhere (outside text fields) to import it as the clip.
document.addEventListener('paste', (e) => {
  if (isTypingTarget(e.target) || anyDialogOpen()) return;
  const text = e.clipboardData?.getData('text') || '';
  if (!looksLikeUrl(text)) return;
  e.preventDefault();
  els.videoUrlInput.value = text.trim();
  updateLinkHint(els.videoUrlInput, els.videoUrlHint);
  importFromUrl(text, 'video');
});

els.clearAudioBtn.addEventListener('click', () => clearSeparateAudio());

// Drag and drop onto the stage: video goes to the clip, audio goes to step 3.
function isAudioFile(file) {
  return file.type.startsWith('audio/') || /\.(mp3|ogg|opus|wav|m4a|aac)$/i.test(file.name);
}

['dragenter', 'dragover'].forEach((ev) => {
  els.squareStage.addEventListener(ev, (e) => {
    e.preventDefault();
    els.squareStage.classList.add('is-dragover');
  });
});
['dragleave', 'drop'].forEach((ev) => {
  els.squareStage.addEventListener(ev, (e) => {
    e.preventDefault();
    els.squareStage.classList.remove('is-dragover');
  });
});
els.squareStage.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  if (isAudioFile(file)) {
    if (!state.video) {
      showToast('Add a clip first, then add audio in step 3.', 'error');
      return;
    }
    if (state.mode !== 'separate') setMode('separate');
    uploadFile(file, 'audio');
  } else {
    uploadFile(file, 'video');
  }
});

['dragenter', 'dragover'].forEach((ev) => {
  els.waveformBox.addEventListener(ev, (e) => {
    e.preventDefault();
    els.waveformBox.classList.add('is-dragover');
  });
});
['dragleave', 'drop'].forEach((ev) => {
  els.waveformBox.addEventListener(ev, (e) => {
    e.preventDefault();
    els.waveformBox.classList.remove('is-dragover');
  });
});
els.waveformBox.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) uploadFile(file, 'audio');
});

// Playback
els.playPauseBtn.addEventListener('click', togglePlayback);
els.previewScrub.addEventListener('input', () => {
  const target = (Number(els.previewScrub.value) / 1000) * getOutputDuration();
  seekTimeline(target);
});

window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || anyDialogOpen()) return;
  if (isTypingTarget(e.target) || e.target.closest('button, summary, a, [role="tab"]')) return;
  if (!state.video) return;
  e.preventDefault();
  togglePlayback();
});

els.toggleMuteBtn.addEventListener('click', () => {
  state.muted = !state.muted;
  els.toggleMuteBtn.querySelector('.icon-sound-on').classList.toggle('hidden', state.muted);
  els.toggleMuteBtn.querySelector('.icon-sound-off').classList.toggle('hidden', !state.muted);
  els.toggleMuteBtn.setAttribute('aria-pressed', String(state.muted));
  const label = state.muted ? 'Unmute preview' : 'Mute preview';
  els.toggleMuteBtn.setAttribute('aria-label', label);
  els.toggleMuteBtn.title = label;
  applyAudioVolumes(state.playhead, getOutputDuration());
});

// Framing
els.ratioGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-ratio]');
  if (btn) setRatioPreset(btn.dataset.ratio);
});
[els.ratioCustomW, els.ratioCustomH].forEach((input) => {
  input.addEventListener('input', () => readCustomRatio());
  input.addEventListener('change', () => readCustomRatio({ commit: true }));
});
els.zoomOutBtn.addEventListener('click', () => setZoom(state.zoom - 0.1, { flashGuide: true }));
els.zoomInBtn.addEventListener('click', () => setZoom(state.zoom + 0.1, { flashGuide: true }));
els.hudZoomRange.addEventListener('input', () => setZoom(Number(els.hudZoomRange.value), { flashGuide: true }));
els.hudFitGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-fit]');
  if (btn) setFitMode(btn.dataset.fit);
});
els.bgModeGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-bg]');
  if (btn) setBgMode(btn.dataset.bg);
});
els.hudResetCropBtn.addEventListener('click', () => resetCropAndZoom({ flashGuide: true }));

// Trim
function setVideoTrim(startVal, endVal) {
  if (!state.video) return;
  const maxD = state.video.duration;
  const s = clamp(parseDecimal(startVal) || 0, 0, Math.max(0, maxD - 0.2));
  const e = clamp(parseDecimal(endVal) || maxD, s + 0.2, maxD);
  state.videoStart = Number(s.toFixed(2));
  state.videoEnd = Number(e.toFixed(2));
  syncTimelineUI();
  seekTimeline(0);
}

els.videoStartRange.addEventListener('input', () => {
  setVideoTrim(Math.min(Number(els.videoStartRange.value), state.videoEnd - 0.2), state.videoEnd);
});
els.videoEndRange.addEventListener('input', () => {
  setVideoTrim(state.videoStart, Math.max(Number(els.videoEndRange.value), state.videoStart + 0.2));
});
els.videoStartInput.addEventListener('change', () => setVideoTrim(els.videoStartInput.value, state.videoEnd));
els.videoEndInput.addEventListener('change', () => setVideoTrim(state.videoStart, els.videoEndInput.value));
// Enter commits a typed time right away.
[els.videoStartInput, els.videoEndInput, els.audioStartInput, els.audioEndInput].forEach((el) => {
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.dispatchEvent(new Event('change'));
  });
});

els.durationPresets.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-dur]');
  if (!btn || !state.video) return;
  const span = Number(btn.dataset.dur) * state.videoSpeed;
  let start = state.videoStart;
  // Slide the start back when the chosen length runs past the end of the clip.
  if (start + span > state.video.duration) start = Math.max(0, state.video.duration - span);
  setVideoTrim(start, Math.min(state.video.duration, start + span));
});

els.speedGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-speed]');
  if (!btn) return;
  state.videoSpeed = Number(btn.dataset.speed);
  setPressed(els.speedGroup, '[data-speed]', (b) => b === btn);
  syncTimelineUI();
  seekTimeline(0);
});

// Sound
els.modeDirectBtn.addEventListener('click', () => setMode('direct'));
els.modeSeparateBtn.addEventListener('click', () => setMode('separate'));

els.loopVideoCheck.addEventListener('change', () => {
  state.loopVideo = els.loopVideoCheck.checked;
  syncTimelineUI();
  seekTimeline(0);
});

function setAudioTrim(startVal, endVal) {
  if (!state.audio) return;
  const maxD = state.audio.duration;
  const s = clamp(parseDecimal(startVal) || 0, 0, Math.max(0, maxD - 0.2));
  const e = clamp(parseDecimal(endVal) || maxD, s + 0.2, maxD);
  state.audioStart = Number(s.toFixed(2));
  state.audioEnd = Number(e.toFixed(2));
  syncTimelineUI();
  seekTimeline(0);
}

els.audioStartRange.addEventListener('input', () => {
  setAudioTrim(Math.min(Number(els.audioStartRange.value), state.audioEnd - 0.2), state.audioEnd);
});
els.audioEndRange.addEventListener('input', () => {
  setAudioTrim(state.audioStart, Math.max(Number(els.audioEndRange.value), state.audioStart + 0.2));
});
els.audioStartInput.addEventListener('change', () => setAudioTrim(els.audioStartInput.value, state.audioEnd));
els.audioEndInput.addEventListener('change', () => setAudioTrim(state.audioStart, els.audioEndInput.value));

els.audioOffsetRange.addEventListener('input', () => {
  state.audioOffset = Number(els.audioOffsetRange.value);
  syncTimelineUI();
  seekTimeline(0);
});

els.audioVolRange.addEventListener('input', () => {
  state.audioVolume = Number(els.audioVolRange.value);
  syncTimelineUI();
  applyAudioVolumes(state.playhead, getOutputDuration());
});

els.origMixRange.addEventListener('input', () => {
  state.originalAudioMix = Number(els.origMixRange.value);
  syncTimelineUI();
  applyAudioVolumes(state.playhead, getOutputDuration());
});

els.directVolRange.addEventListener('input', () => {
  state.directVolume = Number(els.directVolRange.value);
  syncTimelineUI();
  applyAudioVolumes(state.playhead, getOutputDuration());
});

els.fadeInCheck.addEventListener('change', () => { state.fadeIn = els.fadeInCheck.checked; });
els.fadeOutCheck.addEventListener('change', () => { state.fadeOut = els.fadeOutCheck.checked; });

// Caption
els.topTextInput.addEventListener('input', () => {
  state.topText = els.topTextInput.value;
  updateVisualPreview();
});
els.bottomTextInput.addEventListener('input', () => {
  state.bottomText = els.bottomTextInput.value;
  updateVisualPreview();
});
els.textColorGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-color]');
  if (!btn) return;
  state.textColor = btn.dataset.color;
  setPressed(els.textColorGroup, '[data-color]', (b) => b === btn);
  updateVisualPreview();
});
els.fontSizeRange.addEventListener('input', () => {
  state.fontSize = Number(els.fontSizeRange.value);
  updateVisualPreview();
});

// Sticker details
els.fpsGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-fps]');
  if (!btn) return;
  state.fps = Number(btn.dataset.fps);
  setPressed(els.fpsGroup, '[data-fps]', (b) => b === btn);
});
els.autoLimitCheck.addEventListener('change', () => {
  state.autoLimit500kb = els.autoLimitCheck.checked;
});
els.packNameInput.addEventListener('input', () => {
  state.packName = els.packNameInput.value;
});
els.packAuthorInput.addEventListener('input', () => {
  state.packAuthor = els.packAuthorInput.value;
});

// Keep the preview pixel-exact when the layout changes size
if (typeof ResizeObserver === 'function') {
  new ResizeObserver(() => updateVisualPreview()).observe(els.squareStage);
  new ResizeObserver(() => { if (state.wavePeaks) renderWaveformBars(); }).observe(els.waveformBox);
}
window.addEventListener('resize', updateMatChrome);

// Initial state
applyTheme(readSavedTheme() || (systemDark.matches ? 'dark' : 'light'));
updateMatChrome();
document.fonts?.ready.then(updateMatChrome);
syncControlsFromState();
updateLockState();
updateSoundUI();
updateVisualPreview();
syncTimelineUI();
updatePlayButton();
