const $ = (id) => document.getElementById(id);

const state = {
  mode: 'direct', // 'direct' | 'separate'
  inspectorTab: 'source', // 'source' | 'frame'
  video: null,
  audio: null,
  videoStart: 0,
  videoEnd: 6,
  videoSpeed: 1,
  loopVideo: true,
  audioStart: 0,
  audioEnd: 6,
  audioOffset: 0,
  audioVolume: 100,
  directVolume: 100,
  originalAudioMix: 0,
  fadeIn: false,
  fadeOut: false,
  fitMode: 'cover',
  bgMode: 'transparent',
  zoom: 1.0,
  cropX: 0.5, // normalized 0..1
  cropY: 0.5, // normalized 0..1
  topText: '',
  bottomText: '',
  textColor: '#ffffff',
  fontSize: 42,
  fps: 15,
  autoLimit500kb: true,
  packName: 'WA Sticker Audio',
  packAuthor: 'Sticker Studio',
  muted: false,
  isPlaying: false,
  playhead: 0,
  rafId: null,
  lastTickMs: 0,
  wavePeaks: null,
  rendering: false,
  lastJobId: null,
  lastHasAudio: false,
  waTargetMode: 'self',
  waPollTimer: null
};

const els = {
  modeDirectBtn: $('modeDirectBtn'),
  modeSeparateBtn: $('modeSeparateBtn'),
  openLastResultBtn: $('openLastResultBtn'),
  renderBtn: $('renderBtn'),
  renderBtnLabel: $('renderBtnLabel'),
  stageModeBadge: $('stageModeBadge'),
  outputDurationPill: $('outputDurationPill'),
  webpCapBadge: $('webpCapBadge'),
  toggleMuteBtn: $('toggleMuteBtn'),
  resetProjectBtn: $('resetProjectBtn'),
  squareStage: $('squareStage'),
  stageEmpty: $('stageEmpty'),
  stageDropzone: $('stageDropzone'),
  dropTitle: $('dropTitle'),
  primaryVideoInput: $('primaryVideoInput'),
  separateAudioInput: $('separateAudioInput'),
  previewVideo: $('previewVideo'),
  previewAudio: $('previewAudio'),
  cropGridOverlay: $('cropGridOverlay'),
  cropHudReadout: $('cropHudReadout'),
  captionLayer: $('captionLayer'),
  captionTopPreview: $('captionTopPreview'),
  captionBottomPreview: $('captionBottomPreview'),
  stageLoading: $('stageLoading'),
  stageLoadingText: $('stageLoadingText'),
  playPauseBtn: $('playPauseBtn'),
  previewScrub: $('previewScrub'),
  currentTimeText: $('currentTimeText'),
  totalTimeText: $('totalTimeText'),

  zoomOutBtn: $('zoomOutBtn'),
  hudZoomRange: $('hudZoomRange'),
  zoomInBtn: $('zoomInBtn'),
  hudZoomVal: $('hudZoomVal'),
  hudFitGroup: $('hudFitGroup'),
  hudResetCropBtn: $('hudResetCropBtn'),

  tabSourceBtn: $('tabSourceBtn'),
  tabFrameBtn: $('tabFrameBtn'),
  inspectorPaneSource: $('inspectorPaneSource'),
  inspectorPaneFrame: $('inspectorPaneFrame'),

  videoFileName: $('videoFileName'),
  videoUrlForm: $('videoUrlForm'),
  videoUrlInput: $('videoUrlInput'),
  fetchVideoUrlBtn: $('fetchVideoUrlBtn'),
  audioSlot: $('audioSlot'),
  audioFileName: $('audioFileName'),
  audioUrlForm: $('audioUrlForm'),
  audioUrlInput: $('audioUrlInput'),
  fetchAudioUrlBtn: $('fetchAudioUrlBtn'),
  cookieBrowserSelect: $('cookieBrowserSelect'),
  clearAudioBtn: $('clearAudioBtn'),

  videoTrackTitle: $('videoTrackTitle'),
  videoRangeReadout: $('videoRangeReadout'),
  videoTrimFill: $('videoTrimFill'),
  videoPlayhead: $('videoPlayhead'),
  videoStartRange: $('videoStartRange'),
  videoEndRange: $('videoEndRange'),
  videoStartInput: $('videoStartInput'),
  videoEndInput: $('videoEndInput'),
  durationPresets: $('durationPresets'),
  videoSeparateControls: $('videoSeparateControls'),
  speedGroup: $('speedGroup'),
  loopVideoCheck: $('loopVideoCheck'),

  audioTrackPanel: $('audioTrackPanel'),
  audioRangeReadout: $('audioRangeReadout'),
  waveformBox: $('waveformBox'),
  waveformCanvas: $('waveformCanvas'),
  waveSelection: $('waveSelection'),
  wavePlayhead: $('wavePlayhead'),
  waveEmpty: $('waveEmpty'),
  audioStartRange: $('audioStartRange'),
  audioEndRange: $('audioEndRange'),
  audioStartInput: $('audioStartInput'),
  audioEndInput: $('audioEndInput'),
  audioOffsetRange: $('audioOffsetRange'),
  audioOffsetVal: $('audioOffsetVal'),
  audioVolRange: $('audioVolRange'),
  audioVolVal: $('audioVolVal'),
  origAudioMixWrap: $('origAudioMixWrap'),
  origMixRange: $('origMixRange'),
  origMixVal: $('origMixVal'),
  fadeInCheck: $('fadeInCheck'),
  fadeOutCheck: $('fadeOutCheck'),

  inspectorResetCropBtn: $('inspectorResetCropBtn'),
  fitModeGroup: $('fitModeGroup'),
  bgModeRow: $('bgModeRow'),
  bgModeGroup: $('bgModeGroup'),
  inspectorZoomRange: $('inspectorZoomRange'),
  inspectorZoomVal: $('inspectorZoomVal'),
  cropPosRow: $('cropPosRow'),
  cropXRange: $('cropXRange'),
  cropYRange: $('cropYRange'),
  cropXVal: $('cropXVal'),
  cropYVal: $('cropYVal'),
  topTextInput: $('topTextInput'),
  bottomTextInput: $('bottomTextInput'),
  textColorGroup: $('textColorGroup'),
  fontSizeRange: $('fontSizeRange'),
  fontSizeVal: $('fontSizeVal'),

  directAudioControls: $('directAudioControls'),
  directVolRange: $('directVolRange'),
  directVolVal: $('directVolVal'),
  fpsGroup: $('fpsGroup'),
  autoLimitCheck: $('autoLimitCheck'),
  packNameInput: $('packNameInput'),
  packAuthorInput: $('packAuthorInput'),

  resultCard: $('resultCard'),
  closeResultModalBtn: $('closeResultModalBtn'),
  resultSizeBadge: $('resultSizeBadge'),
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
  waSzSticker: $('waSzSticker'),
  waSzVn: $('waSzVn'),
  waSzVideo: $('waSzVideo'),
  waTargetGroup: $('waTargetGroup'),
  waPhoneWrap: $('waPhoneWrap'),
  waTargetPhoneInput: $('waTargetPhoneInput'),
  waSendBtn: $('waSendBtn'),
  waSendBtnLabel: $('waSendBtnLabel'),
  waQueuedPill: $('waQueuedPill'),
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
  resultAudioHint: $('resultAudioHint'),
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

  toast: $('toast')
};

let toastTimer = null;
function showToast(msg, type = 'ok') {
  els.toast.textContent = msg;
  els.toast.className = `toast ${type === 'error' ? 'is-error' : 'is-ok'}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 4200);
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatClock(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function getEffectiveVideoDuration() {
  if (!state.video) return 0;
  const raw = Math.max(0.2, state.videoEnd - state.videoStart);
  const speed = state.mode === 'separate' ? state.videoSpeed : 1;
  return raw / speed;
}

function getOutputDuration() {
  if (!state.video) return 0;
  const vDur = getEffectiveVideoDuration();
  let out = vDur;
  if (state.mode === 'separate' && state.audio) {
    const aSpan = Math.max(0.2, state.audioEnd - state.audioStart);
    const aTimeline = Math.max(0.2, aSpan + state.audioOffset);
    out = state.loopVideo ? aTimeline : vDur;
  }
  return clamp(out, 0.3, 15.0);
}

function setStageLoading(loading, text = 'Memproses media...') {
  els.stageLoadingText.textContent = text;
  els.stageLoading.classList.toggle('hidden', !loading);
}

/* INSPECTOR TABS */
function setInspectorTab(tab) {
  state.inspectorTab = tab === 'frame' ? 'frame' : 'source';
  const isSource = state.inspectorTab === 'source';
  els.tabSourceBtn.classList.toggle('is-active', isSource);
  els.tabSourceBtn.setAttribute('aria-selected', String(isSource));
  els.tabFrameBtn.classList.toggle('is-active', !isSource);
  els.tabFrameBtn.setAttribute('aria-selected', String(!isSource));
  els.inspectorPaneSource.classList.toggle('hidden', !isSource);
  els.inspectorPaneFrame.classList.toggle('hidden', isSource);

  if (isSource && state.wavePeaks) {
    requestAnimationFrame(() => renderWaveformBars());
  }
}

/* CROP GUIDE OVERLAY HELPERS */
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

/* PIXEL-MATCHED VIDEO CROP & ZOOM LAYOUT */
function computeStageLayout() {
  const S = els.squareStage.clientWidth || 420;
  const W = els.previewVideo.videoWidth || state.video?.width || 512;
  const H = els.previewVideo.videoHeight || state.video?.height || 512;
  const scale = state.fitMode === 'cover'
    ? Math.max(S / W, S / H) * state.zoom
    : Math.min(S / W, S / H) * state.zoom;
  const renderW = W * scale;
  const renderH = H * scale;
  const overflowX = Math.max(0, renderW - S);
  const overflowY = Math.max(0, renderH - S);
  const tx = overflowX > 0 ? -overflowX * state.cropX : (S - renderW) / 2;
  const ty = overflowY > 0 ? -overflowY * state.cropY : (S - renderH) / 2;
  return { S, W, H, scale, renderW, renderH, overflowX, overflowY, tx, ty };
}

function setFitMode(fit) {
  state.fitMode = fit === 'contain' ? 'contain' : 'cover';
  els.hudFitGroup.querySelectorAll('[data-fit]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.fit === state.fitMode);
  });
  els.fitModeGroup.querySelectorAll('[data-fit]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.fit === state.fitMode);
  });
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

function updateModeUI() {
  const isSep = state.mode === 'separate';
  els.modeDirectBtn.classList.toggle('is-active', !isSep);
  els.modeDirectBtn.setAttribute('aria-selected', String(!isSep));
  els.modeSeparateBtn.classList.toggle('is-active', isSep);
  els.modeSeparateBtn.setAttribute('aria-selected', String(isSep));

  els.stageModeBadge.textContent = isSep ? 'Edit Terpisah' : 'Langsung';
  els.videoTrackTitle.textContent = isSep ? 'Track 1 · Video / Stiker' : 'Potong Klip';
  els.dropTitle.textContent = isSep
    ? 'Pilih video atau stiker WA (.MP4 / .WebP / .GIF)'
    : 'Pilih video atau seret ke sini';

  els.audioSlot.classList.toggle('hidden', !isSep);
  els.videoSeparateControls.classList.toggle('hidden', !isSep);
  els.audioTrackPanel.classList.toggle('hidden', !isSep);
  els.directAudioControls.classList.toggle('hidden', isSep);

  syncTimelineUI();
  seekTimeline(0);
}

function updateVisualPreview() {
  const hasVideo = Boolean(state.video);
  const isContain = state.fitMode === 'contain';
  const layout = computeStageLayout();

  // Apply exact backend-matched pixel dimensions and translation
  els.previewVideo.style.position = 'absolute';
  els.previewVideo.style.left = '0';
  els.previewVideo.style.top = '0';
  els.previewVideo.style.width = `${layout.renderW}px`;
  els.previewVideo.style.height = `${layout.renderH}px`;
  els.previewVideo.style.maxWidth = 'none';
  els.previewVideo.style.maxHeight = 'none';
  els.previewVideo.style.transform = `translate3d(${layout.tx}px, ${layout.ty}px, 0)`;

  const canPanX = hasVideo && layout.overflowX > 1;
  const canPanY = hasVideo && layout.overflowY > 1;
  els.squareStage.classList.toggle('can-pan', canPanX || canPanY);

  // Stage background (shown when Fit mode leaves margins)
  els.bgModeRow.classList.toggle('hidden', !isContain);
  els.squareStage.classList.remove('bg-checker', 'bg-black', 'bg-white');
  if (!isContain || state.bgMode === 'transparent') {
    els.squareStage.classList.add('bg-checker');
  } else if (state.bgMode === 'white') {
    els.squareStage.classList.add('bg-white');
  } else {
    els.squareStage.classList.add('bg-black');
  }

  // Sync Zoom HUD & Inspector controls
  const zoomStr = `${state.zoom.toFixed(2)}×`;
  const cropXPct = Math.round(state.cropX * 100);
  const cropYPct = Math.round(state.cropY * 100);

  els.hudZoomRange.value = String(state.zoom);
  els.inspectorZoomRange.value = String(state.zoom);
  els.hudZoomVal.textContent = zoomStr;
  els.inspectorZoomVal.textContent = zoomStr;
  els.cropHudReadout.textContent = `${zoomStr} · ${cropXPct}%, ${cropYPct}%`;

  els.hudZoomRange.disabled = !hasVideo;
  els.inspectorZoomRange.disabled = !hasVideo;
  els.zoomOutBtn.disabled = !hasVideo || state.zoom <= 1.0;
  els.zoomInBtn.disabled = !hasVideo || state.zoom >= 3.0;

  els.cropXRange.value = String(cropXPct);
  els.cropYRange.value = String(cropYPct);
  els.cropXRange.disabled = !canPanX;
  els.cropYRange.disabled = !canPanY;
  els.cropXVal.textContent = `${cropXPct}%`;
  els.cropYVal.textContent = `${cropYPct}%`;

  const isCropModified = state.zoom > 1.001 || Math.abs(state.cropX - 0.5) > 0.005 || Math.abs(state.cropY - 0.5) > 0.005;
  els.hudResetCropBtn.disabled = !hasVideo || !isCropModified;
  els.inspectorResetCropBtn.disabled = !hasVideo || !isCropModified;

  // Scale caption preview proportionally to stage box width vs 512px export canvas
  const stageWidth = layout.S;
  const scaledFont = Math.max(14, Math.round((state.fontSize / 512) * stageWidth));
  const hasText = Boolean(state.topText.trim() || state.bottomText.trim());
  els.captionLayer.classList.toggle('hidden', !hasText || !hasVideo);
  els.captionTopPreview.textContent = state.topText;
  els.captionBottomPreview.textContent = state.bottomText;
  els.captionTopPreview.style.color = state.textColor;
  els.captionBottomPreview.style.color = state.textColor;
  els.captionTopPreview.style.fontSize = `${scaledFont}px`;
  els.captionBottomPreview.style.fontSize = `${scaledFont}px`;
  els.fontSizeVal.textContent = `${state.fontSize}px`;
}

function syncTimelineUI() {
  const outDur = getOutputDuration();
  els.outputDurationPill.textContent = `${outDur.toFixed(1)}s`;
  els.totalTimeText.textContent = formatClock(outDur);
  els.webpCapBadge.classList.toggle('hidden', outDur <= 10.05);

  if (state.video) {
    const dur = Math.max(0.2, state.video.duration);
    const leftPct = (state.videoStart / dur) * 100;
    const rightPct = 100 - (state.videoEnd / dur) * 100;
    els.videoTrimFill.style.left = `${clamp(leftPct, 0, 100)}%`;
    els.videoTrimFill.style.right = `${clamp(rightPct, 0, 100)}%`;
    els.videoRangeReadout.textContent = `${state.videoStart.toFixed(1)}s – ${state.videoEnd.toFixed(1)}s (${getEffectiveVideoDuration().toFixed(1)}s)`;

    els.videoStartRange.value = String(state.videoStart);
    els.videoEndRange.value = String(state.videoEnd);
    els.videoStartInput.value = state.videoStart.toFixed(2);
    els.videoEndInput.value = state.videoEnd.toFixed(2);
  } else {
    els.videoTrimFill.style.left = '0%';
    els.videoTrimFill.style.right = '0%';
    els.videoRangeReadout.textContent = '0.0s – 0.0s';
  }

  if (state.audio) {
    const aDur = Math.max(0.2, state.audio.duration);
    const leftPct = (state.audioStart / aDur) * 100;
    const widthPct = ((state.audioEnd - state.audioStart) / aDur) * 100;
    els.waveSelection.style.left = `${clamp(leftPct, 0, 100)}%`;
    els.waveSelection.style.width = `${clamp(widthPct, 0, 100 - leftPct)}%`;
    els.audioRangeReadout.textContent = `${state.audioStart.toFixed(1)}s – ${state.audioEnd.toFixed(1)}s (${(state.audioEnd - state.audioStart).toFixed(1)}s)`;

    els.audioStartRange.value = String(state.audioStart);
    els.audioEndRange.value = String(state.audioEnd);
    els.audioStartInput.value = state.audioStart.toFixed(2);
    els.audioEndInput.value = state.audioEnd.toFixed(2);
    if (state.wavePeaks) renderWaveformBars();
  } else {
    els.audioRangeReadout.textContent = 'Belum ada audio';
  }

  els.audioOffsetVal.textContent = `${state.audioOffset >= 0 ? '+' : ''}${state.audioOffset.toFixed(2)}s`;
  els.audioVolVal.textContent = `${state.audioVolume}%`;
  els.directVolVal.textContent = `${state.directVolume}%`;
  els.origMixVal.textContent = state.originalAudioMix === 0
    ? '0% (Ganti Total)'
    : `${state.originalAudioMix}%`;

  els.renderBtn.disabled = !state.video || state.rendering;
  els.playPauseBtn.disabled = !state.video;
  els.previewScrub.disabled = !state.video;
}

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

  if (state.mode === 'direct') {
    els.previewVideo.muted = false;
    els.previewVideo.volume = clamp((state.directVolume / 100) * fadeFactor, 0, 1);
    els.previewAudio.muted = true;
  } else {
    const useOrig = state.video?.hasAudio && (state.audio ? state.originalAudioMix > 0 : true);
    const origGain = state.audio ? state.originalAudioMix / 100 : state.audioVolume / 100;
    els.previewVideo.muted = !useOrig;
    els.previewVideo.volume = useOrig ? clamp(origGain * fadeFactor, 0, 1) : 0;

    els.previewAudio.muted = !state.audio;
    els.previewAudio.volume = state.audio ? clamp((state.audioVolume / 100) * fadeFactor, 0, 1) : 0;
  }
}

function syncMediaToPlayhead(t, { forceSeek = false } = {}) {
  if (!state.video) return;
  const outDur = getOutputDuration();
  const clampedT = clamp(t, 0, outDur);
  state.playhead = clampedT;

  // Video position
  const speed = state.mode === 'separate' ? state.videoSpeed : 1;
  const effVideoDur = getEffectiveVideoDuration();
  const loop = state.mode === 'separate' && state.loopVideo;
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

  // Separate Audio position
  if (state.mode === 'separate' && state.audio && els.previewAudio.readyState >= 1) {
    const audioTimelinePos = clampedT - state.audioOffset;
    const targetAudioTime = state.audioStart + audioTimelinePos;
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
  }

  applyAudioVolumes(clampedT, outDur);

  // Update scrub & playhead markers
  els.previewScrub.value = String(Math.round((clampedT / Math.max(0.1, outDur)) * 1000));
  els.currentTimeText.textContent = formatClock(clampedT);
  const vPct = (targetVideoTime / Math.max(0.1, state.video.duration)) * 100;
  els.videoPlayhead.style.left = `${clamp(vPct, 0, 100)}%`;
}

function seekTimeline(t) {
  syncMediaToPlayhead(t, { forceSeek: true });
}

function updatePlayButtonIcon() {
  els.playPauseBtn.querySelector('.icon-play').classList.toggle('hidden', state.isPlaying);
  els.playPauseBtn.querySelector('.icon-pause').classList.toggle('hidden', !state.isPlaying);
}

function pausePlayback() {
  state.isPlaying = false;
  if (state.rafId) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
  els.previewVideo.pause();
  els.previewAudio.pause();
  updatePlayButtonIcon();
}

function startPlayback() {
  if (!state.video) return;
  const outDur = getOutputDuration();
  if (state.playhead >= outDur - 0.05) {
    state.playhead = 0;
  }
  state.isPlaying = true;
  state.lastTickMs = performance.now();
  updatePlayButtonIcon();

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

async function drawWaveformFromUrl(url) {
  const canvas = els.waveformCanvas;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const rect = els.waveformBox.getBoundingClientRect();
  const w = Math.max(320, Math.round(rect.width || 540));
  const h = Math.max(64, Math.round(rect.height || 76));
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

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
  const targetW = Math.max(320, Math.round(rect.width || canvas.width / dpr || 540));
  const targetH = Math.max(64, Math.round(rect.height || canvas.height / dpr || 76));

  if (canvas.width !== targetW * dpr || canvas.height !== targetH * dpr) {
    canvas.width = targetW * dpr;
    canvas.height = targetH * dpr;
  }

  const w = targetW;
  const h = targetH;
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

  const aDur = Math.max(0.2, state.audio?.duration || 1);
  const selStart = state.audio ? state.audioStart / aDur : 0;
  const selEnd = state.audio ? state.audioEnd / aDur : 1;

  for (let i = 0; i < bars.length; i++) {
    const ratio = i / bars.length;
    const inRange = ratio >= selStart && ratio <= selEnd;
    const barH = Math.max(4, bars[i] * (h - 16));
    ctx.fillStyle = inRange ? '#16A34A' : 'rgba(20, 20, 18, 0.22)';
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

function detectPlatformFromText(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('youtube.com') || s.includes('youtu.be')) return 'youtube';
  if (s.includes('tiktok.com')) return 'tiktok';
  if (s.includes('instagram.com') || s.includes('instagr.am')) return 'instagram';
  if (s.includes('threads.net') || s.includes('threads.com')) return 'threads';
  if (s.includes('x.com') || s.includes('twitter.com') || s.includes('t.co/')) return 'x';
  return '';
}

function highlightDetectedPlatform(raw) {
  const plat = detectPlatformFromText(raw);
  document.querySelectorAll('.plat-pill').forEach((el) => {
    el.classList.toggle('is-detected', Boolean(plat) && el.dataset.plat === plat);
  });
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

    els.videoStartRange.max = String(data.duration);
    els.videoEndRange.max = String(data.duration);
    els.videoStartInput.max = String(data.duration);
    els.videoEndInput.max = String(data.duration);
    els.videoStartRange.disabled = false;
    els.videoEndRange.disabled = false;
    els.videoStartInput.disabled = false;
    els.videoEndInput.disabled = false;

    const audioTag = data.hasAudio ? 'dengan audio' : 'tanpa audio';
    const platPrefix = data.platformLabel ? `[${data.platformLabel}] ` : '';
    els.videoFileName.textContent = `${platPrefix}${data.filename} (${data.duration.toFixed(1)}s · ${audioTag})`;

    els.stageEmpty.classList.add('hidden');
    els.previewVideo.classList.remove('hidden');
    els.previewVideo.src = `${data.previewUrl}?t=${Date.now()}`;
    await new Promise((resolve) => {
      els.previewVideo.onloadedmetadata = resolve;
      els.previewVideo.onerror = resolve;
    });

    if (state.mode === 'direct' && !data.hasAudio) {
      showToast('Video ini tanpa audio. Pindah ke "Edit Terpisah" untuk menambahkan audio.', 'ok');
    } else {
      showToast(`Video siap diedit (${data.width}×${data.height}, ${data.duration.toFixed(1)}s).`);
    }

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

    els.audioStartRange.max = String(data.duration);
    els.audioEndRange.max = String(data.duration);
    els.audioStartInput.max = String(data.duration);
    els.audioEndInput.max = String(data.duration);
    els.audioStartRange.disabled = false;
    els.audioEndRange.disabled = false;
    els.audioStartInput.disabled = false;
    els.audioEndInput.disabled = false;
    els.audioOffsetRange.disabled = false;
    els.audioOffsetRange.value = '0';

    const platPrefix = data.platformLabel ? `[${data.platformLabel}] ` : '';
    els.audioFileName.textContent = `${platPrefix}${data.filename} (${data.duration.toFixed(1)}s)`;
    els.clearAudioBtn.classList.remove('hidden');
    els.waveEmpty.classList.add('hidden');

    const previewUrl = `${data.previewUrl}?t=${Date.now()}`;
    els.previewAudio.src = previewUrl;
    await new Promise((resolve) => {
      els.previewAudio.onloadedmetadata = resolve;
      els.previewAudio.onerror = resolve;
    });

    await drawWaveformFromUrl(previewUrl);
    syncTimelineUI();
    seekTimeline(0);
    showToast(`Audio terpisah siap (${data.duration.toFixed(1)}s).`);
  }
}

async function importFromUrl(rawUrl, kind) {
  const url = String(rawUrl || '').trim();
  if (!url) {
    showToast('Tempel link YouTube, TikTok, Instagram, Threads, atau X terlebih dahulu.', 'error');
    return;
  }

  const btn = kind === 'audio' ? els.fetchAudioUrlBtn : els.fetchVideoUrlBtn;
  pausePlayback();
  btn.disabled = true;
  btn.classList.add('is-loading');
  setStageLoading(
    true,
    kind === 'audio' ? 'Mengambil audio dari link...' : 'Mengunduh video dari link...'
  );

  try {
    const resp = await fetch('/api/import-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url,
        kind,
        cookiesFromBrowser: els.cookieBrowserSelect?.value || ''
      })
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Gagal mengunduh dari link.');
    }
    await applyLoadedMedia(data, kind);
  } catch (err) {
    showToast(err.message || 'Gagal mengunduh dari link.', 'error');
  } finally {
    btn.disabled = false;
    btn.classList.remove('is-loading');
    setStageLoading(false);
  }
}

async function uploadFile(file, kind) {
  pausePlayback();
  setStageLoading(true, kind === 'audio' ? 'Memuat & menganalisis audio...' : 'Memuat & menganalisis video...');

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
      throw new Error(data.error || 'Upload gagal.');
    }
    await applyLoadedMedia(data, kind);
  } catch (err) {
    showToast(err.message || 'Gagal mengunggah file.', 'error');
  } finally {
    setStageLoading(false);
  }
}

function clearSeparateAudio() {
  pausePlayback();
  state.audio = null;
  state.wavePeaks = null;
  els.previewAudio.removeAttribute('src');
  els.previewAudio.load();
  els.audioFileName.textContent = 'Belum ada audio (MP3/OGG/WAV/Link)';
  els.clearAudioBtn.classList.add('hidden');
  els.waveEmpty.classList.remove('hidden');
  els.audioStartRange.disabled = true;
  els.audioEndRange.disabled = true;
  els.audioStartInput.disabled = true;
  els.audioEndInput.disabled = true;
  els.audioOffsetRange.disabled = true;
  renderWaveformBars();
  syncTimelineUI();
  seekTimeline(0);
}

function resetAllMedia() {
  pausePlayback();
  state.video = null;
  state.zoom = 1.0;
  state.cropX = 0.5;
  state.cropY = 0.5;
  els.previewVideo.removeAttribute('src');
  els.previewVideo.load();
  els.previewVideo.classList.add('hidden');
  els.cropGridOverlay.classList.remove('is-visible');
  els.stageEmpty.classList.remove('hidden');
  els.captionLayer.classList.add('hidden');
  els.videoFileName.textContent = 'Belum ada file';
  els.videoStartRange.disabled = true;
  els.videoEndRange.disabled = true;
  els.videoStartInput.disabled = true;
  els.videoEndInput.disabled = true;
  els.primaryVideoInput.value = '';
  els.separateAudioInput.value = '';
  els.resultCard.classList.add('hidden');
  els.openLastResultBtn.classList.add('hidden');
  clearSeparateAudio();
  updateVisualPreview();
  syncTimelineUI();
}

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
}

function applyWaStatus(status) {
  if (!status) return;
  const isConnected = Boolean(status.connected);
  els.waConnectedBar.classList.toggle('hidden', !isConnected);
  if (isConnected) {
    const phone = status.user?.phone ? `+${status.user.phone}` : 'Akun WA';
    els.waConnectedLabel.textContent = `Terhubung: ${phone}`;
    els.waSendBtnLabel.textContent = 'Kirim Sekarang ke WhatsApp';
  } else {
    els.waSendBtnLabel.textContent = 'Lanjut & Scan QR WhatsApp';
  }

  if (status.state === 'sent' && status.lastResult) {
    stopWaPolling();
    const itemsText = (status.lastResult.sentItems || []).join(' + ');
    els.waSentSummary.textContent = `${itemsText} berhasil dikirim ke ${status.lastResult.targetLabel}.`;
    setWaModalStep('sent');
    showToast('Berhasil dikirim ke WhatsApp!');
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
      ? 'Terhubung! Mengirim ke WhatsApp...'
      : 'Menghubungkan & menyiapkan kode QR...';
    return;
  }

  if (status.state === 'error' && status.error) {
    stopWaPolling();
    els.waQrLoading.classList.add('hidden');
    els.waQrError.textContent = status.error;
    els.waQrError.classList.remove('hidden');
  }
}

async function refreshWaStatus() {
  try {
    const resp = await fetch('/api/wa/status');
    if (!resp.ok) return;
    const status = await resp.json();
    applyWaStatus(status);
  } catch {
    // ignore transient poll errors
  }
}

function startWaPolling() {
  stopWaPolling();
  state.waPollTimer = setInterval(refreshWaStatus, 1300);
}

async function handleWaSend() {
  if (!state.lastJobId) {
    showToast('Belum ada hasil ekspor untuk dikirim.', 'error');
    return;
  }

  const items = {
    sticker: els.waPickSticker.checked,
    includeAudioInSticker: state.lastHasAudio && els.waPickSticker.checked,
    voiceNote: state.lastHasAudio && els.waPickVn.checked,
    video: els.waPickVideo.checked
  };

  const chosenLabels = [];
  if (items.sticker) {
    chosenLabels.push(items.includeAudioInSticker ? 'Stiker WA Bersuara' : 'Stiker WA');
  }
  if (items.voiceNote) chosenLabels.push('Voice Note');
  if (items.video) chosenLabels.push('Video MP4');

  if (chosenLabels.length === 0) {
    showToast('Pilih minimal satu item untuk dikirim ke WhatsApp.', 'error');
    return;
  }

  const targetPhone = state.waTargetMode === 'other'
    ? els.waTargetPhoneInput.value.trim()
    : 'self';

  if (state.waTargetMode === 'other' && !targetPhone) {
    showToast('Masukkan nomor WhatsApp tujuan terlebih dahulu.', 'error');
    els.waTargetPhoneInput.focus();
    return;
  }

  els.waSendBtn.disabled = true;
  els.waSendBtn.classList.add('is-loading');
  els.waQueuedPill.textContent = `Siap kirim: ${chosenLabels.join(' · ')}`;
  els.waQrError.classList.add('hidden');
  els.waQrImg.classList.add('hidden');
  els.waQrLoading.classList.remove('hidden');
  els.waQrStatusText.textContent = 'Menyiapkan koneksi WhatsApp...';

  // Show QR / connecting view immediately right after user submits their selection
  setWaModalStep('qr');

  try {
    const resp = await fetch('/api/wa/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: state.lastJobId,
        items,
        targetPhone
      })
    });
    const status = await resp.json();
    if (!resp.ok) {
      throw new Error(status.error || 'Gagal memulai pengiriman ke WhatsApp.');
    }
    applyWaStatus(status);
    if (status.state !== 'sent' && status.state !== 'error') {
      startWaPolling();
    }
  } catch (err) {
    stopWaPolling();
    els.waQrLoading.classList.add('hidden');
    els.waQrError.textContent = err.message || 'Gagal mengirim ke WhatsApp.';
    els.waQrError.classList.remove('hidden');
    showToast(err.message || 'Gagal mengirim ke WhatsApp.', 'error');
  } finally {
    els.waSendBtn.disabled = false;
    els.waSendBtn.classList.remove('is-loading');
  }
}

async function openResultModal() {
  setWaModalStep('select');
  els.resultCard.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  await refreshWaStatus();
}

function closeResultModal() {
  stopWaPolling();
  if (!els.waStepQr.classList.contains('hidden')) {
    fetch('/api/wa/cancel', { method: 'POST' }).catch(() => {});
  }
  els.resultCard.classList.add('hidden');
  document.body.style.overflow = '';
  els.resultMp4Video.pause();
  els.resultOggAudio.pause();
}

function setResultTab(tab) {
  document.querySelectorAll('[data-result-tab]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.resultTab === tab);
  });
  els.resultPaneWebp.classList.toggle('hidden', tab !== 'webp');
  els.resultPaneMp4.classList.toggle('hidden', tab !== 'mp4');
  els.resultPaneAudio.classList.toggle('hidden', tab !== 'audio');
}

async function handleRender() {
  if (!state.video || state.rendering) return;
  pausePlayback();
  state.rendering = true;
  els.renderBtn.disabled = true;
  els.renderBtn.classList.add('is-loading');
  els.renderBtnLabel.textContent = 'Merender...';
  setStageLoading(true, 'Merender stiker WebP, Audio VN, dan MP4...');

  try {
    const payload = {
      mode: state.mode,
      videoId: state.video.id,
      audioId: state.mode === 'separate' && state.audio ? state.audio.id : null,
      videoStart: state.videoStart,
      videoEnd: state.videoEnd,
      videoSpeed: state.mode === 'separate' ? state.videoSpeed : 1,
      loopVideo: state.mode === 'separate' ? state.loopVideo : false,
      audioStart: state.audioStart,
      audioEnd: state.audioEnd,
      audioOffset: state.audioOffset,
      audioVolume: (state.mode === 'direct' ? state.directVolume : state.audioVolume) / 100,
      originalAudioMix: state.mode === 'separate'
        ? (state.audio ? state.originalAudioMix / 100 : state.audioVolume / 100)
        : state.directVolume / 100,
      fadeIn: state.mode === 'separate' ? state.fadeIn : false,
      fadeOut: state.mode === 'separate' ? state.fadeOut : false,
      fitMode: state.fitMode,
      bgMode: state.bgMode,
      zoom: Number(state.zoom.toFixed(3)),
      cropX: Number(state.cropX.toFixed(4)),
      cropY: Number(state.cropY.toFixed(4)),
      topText: state.topText,
      bottomText: state.bottomText,
      textColor: state.textColor,
      fontSize: state.fontSize,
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
      throw new Error(data.error || 'Gagal merender.');
    }

    const bust = `?t=${Date.now()}`;
    els.resultWebpImg.src = data.files.webp.url + bust;
    els.resultWebpMeta.textContent = `512×512 · ${data.webpFps} FPS · ${data.webpDuration}s · Q${data.webpQuality}`;
    els.resultMp4Video.src = data.files.mp4.url + bust;

    els.resultSizeBadge.textContent = data.waCompliant
      ? `${formatBytes(data.files.webp.size)} · ≤ 500 KB`
      : `${formatBytes(data.files.webp.size)} (> 500 KB)`;
    els.resultSizeBadge.className = `pill tabular-nums ${data.waCompliant ? 'pill-ok' : 'pill-warn'}`;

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
      els.waStickerOptTitle.textContent = 'Stiker WA Bersuara (Include Audio)';
      els.waStickerOptSub.textContent = 'Stiker animasi + suara tertanam langsung (tap ikon speaker di WA)';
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
      els.waStickerOptTitle.textContent = 'Stiker WA Animasi';
      els.waStickerOptSub.textContent = 'Terkirim sebagai Stiker WA asli (video tanpa audio)';
      els.waOptVnRow.classList.add('hidden');
      els.waPickVn.checked = false;
      els.dlOgg.classList.add('hidden');
      els.dlMp3.classList.add('hidden');
    }

    setResultTab('webp');
    els.openLastResultBtn.classList.remove('hidden');
    await openResultModal();
    showToast('Stiker & audio siap dikirim ke WhatsApp.');
  } catch (err) {
    showToast(err.message || 'Render gagal.', 'error');
  } finally {
    state.rendering = false;
    els.renderBtn.classList.remove('is-loading');
    els.renderBtnLabel.textContent = 'Ekspor Stiker';
    els.renderBtn.disabled = !state.video;
    setStageLoading(false);
  }
}

/* DIRECT MANIPULATION: POINTER DRAG PAN & WHEEL ZOOM ON #squareStage */
let panSession = null;

els.squareStage.addEventListener('pointerdown', (e) => {
  if (!state.video || e.button !== 0) return;
  if (e.target.closest('#stageEmpty') || e.target.closest('#stageLoading')) return;

  const layout = computeStageLayout();
  if (layout.overflowX <= 1 && layout.overflowY <= 1) {
    return;
  }

  e.preventDefault();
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

  if (layout.overflowX > 1) {
    state.cropX = clamp(panSession.startCropX - dx / layout.overflowX, 0, 1);
  }
  if (layout.overflowY > 1) {
    state.cropY = clamp(panSession.startCropY - dy / layout.overflowY, 0, 1);
  }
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
  const delta = e.deltaY < 0 ? 0.1 : -0.1;
  setZoom(state.zoom + delta, { flashGuide: true });
}, { passive: false });

/* EVENT WIRING */
els.modeDirectBtn.addEventListener('click', () => {
  state.mode = 'direct';
  updateModeUI();
});

els.modeSeparateBtn.addEventListener('click', () => {
  state.mode = 'separate';
  updateModeUI();
});

els.tabSourceBtn.addEventListener('click', () => setInspectorTab('source'));
els.tabFrameBtn.addEventListener('click', () => setInspectorTab('frame'));

els.renderBtn.addEventListener('click', handleRender);
els.openLastResultBtn.addEventListener('click', openResultModal);
els.closeResultModalBtn.addEventListener('click', closeResultModal);
els.waDoneBtn.addEventListener('click', closeResultModal);
els.waSendAgainBtn.addEventListener('click', () => setWaModalStep('select'));
els.waSendBtn.addEventListener('click', handleWaSend);
els.waBackToSelectBtn.addEventListener('click', async () => {
  stopWaPolling();
  await fetch('/api/wa/cancel', { method: 'POST' }).catch(() => {});
  setWaModalStep('select');
  await refreshWaStatus();
});
els.waLogoutBtn.addEventListener('click', async () => {
  stopWaPolling();
  try {
    const resp = await fetch('/api/wa/logout', { method: 'POST' });
    if (resp.ok) {
      applyWaStatus(await resp.json());
      showToast('Sesi WhatsApp diputuskan.');
    }
  } catch {
    showToast('Gagal memutuskan sesi WhatsApp.', 'error');
  }
});
els.waTargetGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-wa-target]');
  if (!btn) return;
  state.waTargetMode = btn.dataset.waTarget;
  els.waTargetGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
  els.waPhoneWrap.classList.toggle('hidden', state.waTargetMode !== 'other');
  if (state.waTargetMode === 'other') {
    els.waTargetPhoneInput.focus();
  }
});
els.resultCard.addEventListener('click', (e) => {
  if (e.target === els.resultCard) closeResultModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !els.resultCard.classList.contains('hidden')) {
    closeResultModal();
  }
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

els.videoUrlInput.addEventListener('input', () => highlightDetectedPlatform(els.videoUrlInput.value));
els.audioUrlInput.addEventListener('input', () => highlightDetectedPlatform(els.audioUrlInput.value));

els.videoUrlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  importFromUrl(els.videoUrlInput.value, 'video');
});

els.audioUrlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  importFromUrl(els.audioUrlInput.value, 'audio');
});

els.clearAudioBtn.addEventListener('click', clearSeparateAudio);
els.resetProjectBtn.addEventListener('click', resetAllMedia);

// Drag & Drop onto square stage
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
  const isAudioOnly = file.type.startsWith('audio/');
  if (isAudioOnly && state.mode === 'separate') {
    uploadFile(file, 'audio');
  } else {
    uploadFile(file, 'video');
  }
});

// Drag & Drop audio onto waveform box
['dragenter', 'dragover'].forEach((ev) => {
  els.waveformBox.addEventListener(ev, (e) => e.preventDefault());
});
els.waveformBox.addEventListener('drop', (e) => {
  e.preventDefault();
  const file = e.dataTransfer?.files?.[0];
  if (file) uploadFile(file, 'audio');
});

// Playback & scrub
els.playPauseBtn.addEventListener('click', () => {
  if (state.isPlaying) pausePlayback();
  else startPlayback();
});

els.previewScrub.addEventListener('input', () => {
  const outDur = getOutputDuration();
  const target = (Number(els.previewScrub.value) / 1000) * outDur;
  seekTimeline(target);
});

els.toggleMuteBtn.addEventListener('click', () => {
  state.muted = !state.muted;
  els.toggleMuteBtn.querySelector('.icon-sound-on').classList.toggle('hidden', state.muted);
  els.toggleMuteBtn.querySelector('.icon-sound-off').classList.toggle('hidden', !state.muted);
  applyAudioVolumes(state.playhead, getOutputDuration());
});

// Crop & Zoom HUD Bar bindings
els.zoomOutBtn.addEventListener('click', () => setZoom(state.zoom - 0.1, { flashGuide: true }));
els.zoomInBtn.addEventListener('click', () => setZoom(state.zoom + 0.1, { flashGuide: true }));

els.hudZoomRange.addEventListener('input', () => {
  setZoom(Number(els.hudZoomRange.value), { flashGuide: true });
});
els.inspectorZoomRange.addEventListener('input', () => {
  setZoom(Number(els.inspectorZoomRange.value), { flashGuide: true });
});

els.hudFitGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-fit]');
  if (btn) setFitMode(btn.dataset.fit);
});

els.fitModeGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-fit]');
  if (btn) setFitMode(btn.dataset.fit);
});

els.hudResetCropBtn.addEventListener('click', () => resetCropAndZoom({ flashGuide: true }));
els.inspectorResetCropBtn.addEventListener('click', () => resetCropAndZoom({ flashGuide: true }));

// Video trim bindings
function setVideoTrim(startVal, endVal) {
  if (!state.video) return;
  const maxD = state.video.duration;
  const s = clamp(Number(startVal) || 0, 0, Math.max(0, maxD - 0.2));
  const e = clamp(Number(endVal) || maxD, s + 0.2, maxD);
  state.videoStart = Number(s.toFixed(2));
  state.videoEnd = Number(e.toFixed(2));
  syncTimelineUI();
  seekTimeline(0);
}

els.videoStartRange.addEventListener('input', () => {
  const s = Number(els.videoStartRange.value);
  setVideoTrim(Math.min(s, state.videoEnd - 0.2), state.videoEnd);
});
els.videoEndRange.addEventListener('input', () => {
  const e = Number(els.videoEndRange.value);
  setVideoTrim(state.videoStart, Math.max(e, state.videoStart + 0.2));
});
els.videoStartInput.addEventListener('change', () => setVideoTrim(els.videoStartInput.value, state.videoEnd));
els.videoEndInput.addEventListener('change', () => setVideoTrim(state.videoStart, els.videoEndInput.value));

els.durationPresets.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-dur]');
  if (!btn || !state.video) return;
  const dur = Number(btn.dataset.dur);
  const targetEnd = Math.min(state.video.duration, state.videoStart + dur * (state.mode === 'separate' ? state.videoSpeed : 1));
  setVideoTrim(state.videoStart, targetEnd);
});

// Separate mode video speed & loop
els.speedGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-speed]');
  if (!btn) return;
  state.videoSpeed = Number(btn.dataset.speed);
  els.speedGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
  syncTimelineUI();
  seekTimeline(0);
});

els.loopVideoCheck.addEventListener('change', () => {
  state.loopVideo = els.loopVideoCheck.checked;
  syncTimelineUI();
  seekTimeline(0);
});

// Audio trim & sync bindings
function setAudioTrim(startVal, endVal) {
  if (!state.audio) return;
  const maxD = state.audio.duration;
  const s = clamp(Number(startVal) || 0, 0, Math.max(0, maxD - 0.2));
  const e = clamp(Number(endVal) || maxD, s + 0.2, maxD);
  state.audioStart = Number(s.toFixed(2));
  state.audioEnd = Number(e.toFixed(2));
  syncTimelineUI();
  seekTimeline(0);
}

els.audioStartRange.addEventListener('input', () => {
  const s = Number(els.audioStartRange.value);
  setAudioTrim(Math.min(s, state.audioEnd - 0.2), state.audioEnd);
});
els.audioEndRange.addEventListener('input', () => {
  const e = Number(els.audioEndRange.value);
  setAudioTrim(state.audioStart, Math.max(e, state.audioStart + 0.2));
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

// Background & Pan precision bindings
els.bgModeGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-bg]');
  if (!btn) return;
  state.bgMode = btn.dataset.bg;
  els.bgModeGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
  updateVisualPreview();
});

els.cropXRange.addEventListener('input', () => {
  state.cropX = clamp(Number(els.cropXRange.value) / 100, 0, 1);
  updateVisualPreview();
  showCropGuide({ persist: false });
});
els.cropYRange.addEventListener('input', () => {
  state.cropY = clamp(Number(els.cropYRange.value) / 100, 0, 1);
  updateVisualPreview();
  showCropGuide({ persist: false });
});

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
  els.textColorGroup.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('is-active', b === btn));
  updateVisualPreview();
});

els.fontSizeRange.addEventListener('input', () => {
  state.fontSize = Number(els.fontSizeRange.value);
  updateVisualPreview();
});

// Advanced WA settings
els.fpsGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-fps]');
  if (!btn) return;
  state.fps = Number(btn.dataset.fps);
  els.fpsGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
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

// Result tab switcher
document.querySelectorAll('[data-result-tab]').forEach((btn) => {
  btn.addEventListener('click', () => setResultTab(btn.dataset.resultTab));
});

// Keep stage video crop/zoom transform & caption size exact on container resize
if (typeof ResizeObserver === 'function') {
  const stageObserver = new ResizeObserver(() => {
    updateVisualPreview();
  });
  stageObserver.observe(els.squareStage);
}

window.addEventListener('resize', () => {
  updateVisualPreview();
  if (state.wavePeaks) renderWaveformBars();
});

// Initial UI state
setInspectorTab('source');
updateModeUI();
updateVisualPreview();
