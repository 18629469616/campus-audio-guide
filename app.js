(function () {
  'use strict';

  var Geo = window.CampusGeo;
  var DATA = window.CAMPUS_DATA;
  var SERVER_MODE = Boolean(window.CAMPUS_SERVER_MODE);

  var STORAGE_FENCE_KEY = 'campus_tour_fence_v2';
  var STORAGE_STAMPS_KEY = 'campus_tour_stamps_v1';

  var params = new URLSearchParams(window.location.search);
  var isLockedView = params.get('lock') === '1';
  var entryMode = (params.get('entry') || 'qr').toLowerCase() === 'nfc' ? 'nfc' : 'qr';
  var currentSpotId = findSpot(params.get('spot')) ? params.get('spot') : DATA.spots[0].id;
  var currentVoiceId = getDefaultVoiceId(findSpot(currentSpotId) || DATA.spots[0]);

  var fence = loadInitialFence();
  var stamps = loadStamps();
  var simulationMode = null; // null | 'inside' | 'outside' | 'denied'
  var lastTelemetry = null;
  var fixLogs = [];
  var watchId = null;
  var activeVerifiedAudioUrl = null;
  var certTimer = null;
  var toastTimer = null;
  var previewCertMode = false;
  var currentPlaybackRate = 1.0;

  var el = {
    schoolTitle: byId('schoolTitle'),
    entryBadge: byId('entryBadge'),
    openStampBtn: byId('openStampBtn'),
    stampCountText: byId('stampCountText'),
    heroVisual: byId('heroVisual'),
    spotCodePill: byId('spotCodePill'),
    spotStampFlag: byId('spotStampFlag'),
    spotEyebrow: byId('spotEyebrow'),
    spotTitle: byId('spotTitle'),
    spotSubtitle: byId('spotSubtitle'),
    spotTags: byId('spotTags'),
    locatingCard: byId('locatingCard'),
    blockedCard: byId('blockedCard'),
    blockedDistanceChip: byId('blockedDistanceChip'),
    blockedRetryBtn: byId('blockedRetryBtn'),
    blockedOpenLabBtn: byId('blockedOpenLabBtn'),
    blockedPasscodeToggle: byId('blockedPasscodeToggle'),
    blockedPasscodeForm: byId('blockedPasscodeForm'),
    blockedPasscodeInput: byId('blockedPasscodeInput'),
    blockedPasscodeSubmit: byId('blockedPasscodeSubmit'),
    blockedPasscodeHint: byId('blockedPasscodeHint'),
    blockedPasscodeError: byId('blockedPasscodeError'),
    errorCard: byId('errorCard'),
    errorTitle: byId('errorTitle'),
    errorDesc: byId('errorDesc'),
    errorTips: byId('errorTips'),
    errorRetryBtn: byId('errorRetryBtn'),
    errorPasscodeToggle: byId('errorPasscodeToggle'),
    errorPasscodeForm: byId('errorPasscodeForm'),
    errorPasscodeInput: byId('errorPasscodeInput'),
    errorPasscodeSubmit: byId('errorPasscodeSubmit'),
    errorPasscodeHint: byId('errorPasscodeHint'),
    errorPasscodeError: byId('errorPasscodeError'),
    verifiedContent: byId('verifiedContent'),
    speedBtn: byId('speedBtn'),
    voiceSwitcher: byId('voiceSwitcher'),
    realPlayerWrap: byId('realPlayerWrap'),
    placeholderAudioWrap: byId('placeholderAudioWrap'),
    playPauseBtn: byId('playPauseBtn'),
    playIcon: byId('playIcon'),
    pauseIcon: byId('pauseIcon'),
    waveform: byId('waveform'),
    seekBar: byId('seekBar'),
    currentTimeLabel: byId('currentTimeLabel'),
    durationLabel: byId('durationLabel'),
    guideAudio: byId('guideAudio'),
    playerNotice: byId('playerNotice'),
    transcriptTip: byId('transcriptTip'),
    transcriptList: byId('transcriptList'),
    stampCtaDesc: byId('stampCtaDesc'),
    ctaOpenStampBtn: byId('ctaOpenStampBtn'),
    openLabBtn: byId('openLabBtn'),
    labFabDot: byId('labFabDot'),
    stampModal: byId('stampModal'),
    closeStampBtn: byId('closeStampBtn'),
    modalProgressText: byId('modalProgressText'),
    modalProgressFill: byId('modalProgressFill'),
    stampGrid: byId('stampGrid'),
    previewCertBtn: byId('previewCertBtn'),
    resetStampsBtn: byId('resetStampsBtn'),
    certCard: byId('certCard'),
    certTitle: byId('certTitle'),
    certClock: byId('certClock'),
    labModal: byId('labModal'),
    closeLabBtn: byId('closeLabBtn'),
    labEnvBadge: byId('labEnvBadge'),
    telHttps: byId('telHttps'),
    telBrowser: byId('telBrowser'),
    telWgs: byId('telWgs'),
    telGcj: byId('telGcj'),
    telAccuracy: byId('telAccuracy'),
    telDistance: byId('telDistance'),
    calibrateHereBtn: byId('calibrateHereBtn'),
    labReLocateBtn: byId('labReLocateBtn'),
    toggleWatchBtn: byId('toggleWatchBtn'),
    fixLogList: byId('fixLogList'),
    resetFenceBtn: byId('resetFenceBtn'),
    fenceLatInput: byId('fenceLatInput'),
    fenceLngInput: byId('fenceLngInput'),
    fenceCsSelect: byId('fenceCsSelect'),
    fenceRadiusInput: byId('fenceRadiusInput'),
    radiusPresets: byId('radiusPresets'),
    applyFenceBtn: byId('applyFenceBtn'),
    simInsideBtn: byId('simInsideBtn'),
    simOutsideBtn: byId('simOutsideBtn'),
    simDeniedBtn: byId('simDeniedBtn'),
    simRealBtn: byId('simRealBtn'),
    shareNfcCheck: byId('shareNfcCheck'),
    debugLinkText: byId('debugLinkText'),
    lockedLinkText: byId('lockedLinkText'),
    copyDebugLinkBtn: byId('copyDebugLinkBtn'),
    copyLockedLinkBtn: byId('copyLockedLinkBtn'),
    toast: byId('toast')
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function findSpot(id) {
    if (!id) return null;
    for (var i = 0; i < DATA.spots.length; i++) {
      if (DATA.spots[i].id === id) return DATA.spots[i];
    }
    return null;
  }

  function getCurrentSpot() {
    return findSpot(currentSpotId) || DATA.spots[0];
  }

  function getDefaultVoiceId(spot) {
    if (spot && Array.isArray(spot.voiceOptions) && spot.voiceOptions.length > 0) {
      return spot.voiceOptions[0].id;
    }
    return spot ? spot.id : '';
  }

  function getActiveVoice(spot) {
    if (spot && Array.isArray(spot.voiceOptions) && spot.voiceOptions.length > 0) {
      for (var i = 0; i < spot.voiceOptions.length; i++) {
        if (spot.voiceOptions[i].id === currentVoiceId) {
          return spot.voiceOptions[i];
        }
      }
      currentVoiceId = spot.voiceOptions[0].id;
      return spot.voiceOptions[0];
    }
    return null;
  }

  function getEffectiveAudioUrl(spot) {
    var voice = getActiveVoice(spot);
    return voice ? voice.audioUrl : spot.audioUrl;
  }

  function getEffectiveDurationLabel(spot) {
    var voice = getActiveVoice(spot);
    return (voice && voice.durationLabel) || spot.durationLabel || '00:39';
  }

  function getEffectiveSegments(spot) {
    var voice = getActiveVoice(spot);
    return (voice && voice.segments) || spot.transcriptSegments || [];
  }

  function loadInitialFence() {
    var qLat = parseFloat(params.get('lat'));
    var qLng = parseFloat(params.get('lng'));
    var qR = parseFloat(params.get('r'));
    var qCs = params.get('cs');
    if (isFinite(qLat) && isFinite(qLng)) {
      return {
        lat: qLat,
        lng: qLng,
        radiusMeters: isFinite(qR) && qR >= 20 ? qR : DATA.defaultFence.radiusMeters,
        coordSystem: Geo.normalizeCoordSystem(qCs || 'WGS84'),
        label: '由链接参数指定的校内围栏'
      };
    }

    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_FENCE_KEY) || 'null');
      if (saved && isFinite(Number(saved.lat)) && isFinite(Number(saved.lng))) {
        return {
          lat: Number(saved.lat),
          lng: Number(saved.lng),
          radiusMeters: Number(saved.radiusMeters) || DATA.defaultFence.radiusMeters,
          coordSystem: Geo.normalizeCoordSystem(saved.coordSystem),
          label: saved.label || '已校准的学校中心'
        };
      }
    } catch (err) {
      // ignore storage error
    }

    return Object.assign({}, DATA.defaultFence);
  }

  function saveFence(nextFence) {
    fence = {
      lat: Number(nextFence.lat),
      lng: Number(nextFence.lng),
      radiusMeters: Math.max(20, Number(nextFence.radiusMeters) || 500),
      coordSystem: Geo.normalizeCoordSystem(nextFence.coordSystem),
      label: nextFence.label || '自定义校内围栏'
    };
    try {
      localStorage.setItem(STORAGE_FENCE_KEY, JSON.stringify(fence));
    } catch (err) {
      // ignore
    }
    syncFenceInputs();
    updateShareLinks();
  }

  function loadStamps() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_STAMPS_KEY) || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch (err) {
      return {};
    }
  }

  function saveStamps() {
    try {
      localStorage.setItem(STORAGE_STAMPS_KEY, JSON.stringify(stamps));
    } catch (err) {
      // ignore
    }
  }

  function awardStamp(spotId) {
    var isNew = !stamps[spotId];
    if (isNew) {
      stamps[spotId] = new Date().toISOString();
      saveStamps();
      var spot = findSpot(spotId);
      showToast('已点亮「' + (spot ? spot.name : spotId) + '」校园印章');
    }
    renderStampCounts();
    renderStampFlag();
  }

  function renderStampCounts() {
    var count = 0;
    for (var i = 0; i < DATA.spots.length; i++) {
      if (stamps[DATA.spots[i].id]) count++;
    }
    el.stampCountText.textContent = '集章 ' + count + '/' + DATA.spots.length;
    el.stampCtaDesc.textContent = '已点亮 ' + count + ' / ' + DATA.spots.length + ' 个校园地标';
    el.modalProgressText.textContent = count + ' / ' + DATA.spots.length;
    el.modalProgressFill.style.width = Math.round((count / DATA.spots.length) * 100) + '%';
    return count;
  }

  function renderStampFlag() {
    if (stamps[currentSpotId]) {
      el.spotStampFlag.classList.remove('hidden');
    } else {
      el.spotStampFlag.classList.add('hidden');
    }
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('show');
    }, 2600);
  }

  function detectEnvironment() {
    var ua = navigator.userAgent || '';
    var isWeChat = /MicroMessenger/i.test(ua);
    var isIOS = /iPhone|iPad|iPod/i.test(ua);
    var isAndroid = /Android/i.test(ua);
    var browserName = isWeChat ? '微信内置' : isIOS ? 'iOS 浏览器' : isAndroid ? 'Android 浏览器' : '桌面浏览器';
    var osName = isIOS ? 'iOS' : isAndroid ? 'Android' : 'Desktop';
    return {
      isWeChat: isWeChat,
      isIOS: isIOS,
      isAndroid: isAndroid,
      label: browserName,
      osName: osName,
      secure: Boolean(window.isSecureContext)
    };
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatTimeSec(sec) {
    if (!isFinite(sec) || sec < 0) return '00:00';
    var s = Math.floor(sec);
    var m = Math.floor(s / 60);
    var r = s % 60;
    return pad2(m) + ':' + pad2(r);
  }

  function formatClockNow() {
    var d = new Date();
    return (
      d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())
    );
  }

  function formatStampTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '已打卡';
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function buildSpotSvg(spotId) {
    if (spotId === 'gym') {
      return (
        '<svg viewBox="0 0 460 184" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="体育馆建筑插画">' +
        '<defs>' +
        '<linearGradient id="skyG" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#142d52"/>' +
        '<stop offset="60%" stop-color="#234b7f"/>' +
        '<stop offset="100%" stop-color="#376594"/>' +
        '</linearGradient>' +
        '<linearGradient id="goldArc" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0%" stop-color="#e5c675" stop-opacity="0.2"/>' +
        '<stop offset="50%" stop-color="#e5c675" stop-opacity="0.95"/>' +
        '<stop offset="100%" stop-color="#e5c675" stop-opacity="0.2"/>' +
        '</linearGradient>' +
        '</defs>' +
        '<rect width="460" height="184" fill="url(#skyG)"/>' +
        '<circle cx="382" cy="46" r="24" fill="#e5c675" opacity="0.18"/>' +
        '<circle cx="382" cy="46" r="14" fill="#f3dc98" opacity="0.3"/>' +
        '<path d="M0 154 Q230 132 460 154 L460 184 L0 184 Z" fill="#0d203c" opacity="0.55"/>' +
        '<path d="M62 146 Q230 48 398 146" fill="none" stroke="url(#goldArc)" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M74 148 Q230 64 386 148 Z" fill="#eef4fb" opacity="0.14"/>' +
        '<path d="M98 148 L98 118 Q230 74 362 118 L362 148 Z" fill="#f7f9fc" opacity="0.92"/>' +
        '<path d="M92 118 Q230 68 368 118" fill="none" stroke="#c59b43" stroke-width="3"/>' +
        '<g fill="#1d3f6e" opacity="0.88">' +
        '<rect x="122" y="114" width="22" height="34" rx="2"/>' +
        '<rect x="154" y="109" width="24" height="39" rx="2"/>' +
        '<rect x="188" y="106" width="24" height="42" rx="2"/>' +
        '<rect x="248" y="106" width="24" height="42" rx="2"/>' +
        '<rect x="282" y="109" width="24" height="39" rx="2"/>' +
        '<rect x="316" y="114" width="22" height="34" rx="2"/>' +
        '</g>' +
        '<rect x="216" y="104" width="28" height="44" rx="3" fill="#c59b43" opacity="0.92"/>' +
        '<line x1="230" y1="104" x2="230" y2="148" stroke="#16325c" stroke-width="1.5"/>' +
        '<path d="M40 162 H420" stroke="#e5c675" stroke-width="1" stroke-opacity="0.35"/>' +
        '<circle cx="150" cy="166" r="10" fill="none" stroke="#e5c675" stroke-width="1.2" opacity="0.35"/>' +
        '<circle cx="310" cy="166" r="10" fill="none" stroke="#e5c675" stroke-width="1.2" opacity="0.35"/>' +
        '</svg>'
      );
    }

    var accentMap = {
      library: ['#1a365d', '#2d5a8a'],
      lab: ['#133c55', '#1d627d'],
      art: ['#3b2a4a', '#5d4274'],
      history: ['#3a2e1f', '#6b532f']
    };
    var pair = accentMap[spotId] || ['#16325c', '#2c5282'];
    return (
      '<svg viewBox="0 0 460 184" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="bgS" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="' + pair[0] + '"/><stop offset="100%" stop-color="' + pair[1] + '"/>' +
      '</linearGradient></defs>' +
      '<rect width="460" height="184" fill="url(#bgS)"/>' +
      '<circle cx="370" cy="40" r="52" fill="#e5c675" opacity="0.12"/>' +
      '<rect x="112" y="88" width="236" height="62" rx="4" fill="#f8fafc" opacity="0.9"/>' +
      '<polygon points="96,88 230,44 364,88" fill="#c59b43" opacity="0.9"/>' +
      '<g fill="' + pair[0] + '" opacity="0.82">' +
      '<rect x="136" y="104" width="24" height="46" rx="2"/>' +
      '<rect x="180" y="104" width="24" height="46" rx="2"/>' +
      '<rect x="256" y="104" width="24" height="46" rx="2"/>' +
      '<rect x="300" y="104" width="24" height="46" rx="2"/>' +
      '</g>' +
      '<rect x="218" y="108" width="24" height="42" rx="2" fill="#c59b43" opacity="0.92"/>' +
      '<path d="M0 150 H460 V184 H0 Z" fill="#0d1e36" opacity="0.45"/>' +
      '</svg>'
    );
  }

  function renderSpot() {
    var spot = getCurrentSpot();
    currentVoiceId = getDefaultVoiceId(spot);

    el.spotCodePill.textContent = 'NO. ' + spot.code;
    el.spotEyebrow.textContent = spot.englishName;
    el.spotTitle.textContent = spot.name;

    var subParts = [];
    if (spot.subtitle) subParts.push(spot.subtitle);
    if (spot.locationHint) subParts.push(spot.locationHint);
    if (subParts.length > 0) {
      el.spotSubtitle.textContent = subParts.join(' · ');
      el.spotSubtitle.classList.remove('hidden');
    } else {
      el.spotSubtitle.textContent = '';
      el.spotSubtitle.classList.add('hidden');
    }

    var existingSvg = el.heroVisual.querySelector('svg');
    if (existingSvg) existingSvg.remove();
    el.heroVisual.insertAdjacentHTML('afterbegin', buildSpotSvg(spot.id));

    el.spotTags.innerHTML = '';
    if (Array.isArray(spot.tags) && spot.tags.length > 0) {
      for (var i = 0; i < spot.tags.length; i++) {
        var span = document.createElement('span');
        span.className = 'tag';
        span.textContent = spot.tags[i];
        el.spotTags.appendChild(span);
      }
      el.spotTags.classList.remove('hidden');
    } else {
      el.spotTags.classList.add('hidden');
    }

    renderVoiceSwitcher(spot);
    renderTranscript(spot);
    renderAudioPlayer(spot);
    renderStampFlag();
    document.title = spot.name + ' · ' + DATA.schoolName;
  }

  function renderVoiceSwitcher(spot) {
    el.voiceSwitcher.innerHTML = '';
    if (!Array.isArray(spot.voiceOptions) || spot.voiceOptions.length <= 1) {
      el.voiceSwitcher.classList.add('hidden');
      return;
    }

    for (var i = 0; i < spot.voiceOptions.length; i++) {
      (function (opt) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'voice-chip' + (opt.id === currentVoiceId ? ' active' : '');
        btn.textContent = opt.label;
        btn.addEventListener('click', function () {
          selectVoice(opt.id);
        });
        el.voiceSwitcher.appendChild(btn);
      })(spot.voiceOptions[i]);
    }
    el.voiceSwitcher.classList.remove('hidden');
  }

  function selectVoice(voiceId) {
    var spot = getCurrentSpot();
    if (!spot || !Array.isArray(spot.voiceOptions) || voiceId === currentVoiceId) return;
    var wasPlaying = !el.guideAudio.paused;
    currentVoiceId = voiceId;
    renderVoiceSwitcher(spot);
    renderTranscript(spot);

    if (SERVER_MODE && !simulationMode && lastTelemetry && lastTelemetry.userWgs) {
      verifyWithCoords(
        lastTelemetry.userWgs.lat,
        lastTelemetry.userWgs.lng,
        lastTelemetry.accuracy,
        lastTelemetry.elapsedMs,
        { silentLog: true, autoPlay: wasPlaying }
      );
      return;
    }

    renderAudioPlayer(spot);
    if (wasPlaying) {
      attemptPlay();
    }
  }

  function renderTranscript(spot) {
    el.transcriptList.innerHTML = '';
    var hasAudio = Boolean(getEffectiveAudioUrl(spot));
    var segments = getEffectiveSegments(spot);
    el.transcriptTip.textContent = hasAudio ? '点击段落可跳转播放' : '示例文字稿';

    for (var i = 0; i < segments.length; i++) {
      (function (seg, idx) {
        var p = document.createElement('p');
        p.className = 'transcript-seg';
        p.dataset.index = String(idx);
        p.dataset.start = String(seg.start);
        p.dataset.end = String(seg.end);
        if (hasAudio) {
          var badge = document.createElement('span');
          badge.className = 'transcript-time';
          badge.textContent = formatTimeSec(seg.start);
          p.appendChild(badge);
        }
        p.appendChild(document.createTextNode(seg.text));
        p.addEventListener('click', function () {
          if (!hasAudio) return;
          if (!el.guideAudio.src) return;
          el.guideAudio.currentTime = seg.start;
          attemptPlay();
        });
        el.transcriptList.appendChild(p);
      })(segments[i], i);
    }
  }

  function renderAudioPlayer(spot) {
    resetAudioState();
    var effectiveAudioUrl = getEffectiveAudioUrl(spot);
    if (!effectiveAudioUrl) {
      el.realPlayerWrap.classList.add('hidden');
      el.speedBtn.classList.add('hidden');
      el.placeholderAudioWrap.classList.remove('hidden');
      el.placeholderAudioWrap.textContent = spot.previewNote || '此点位暂无音频文件。';
      return;
    }

    el.placeholderAudioWrap.classList.add('hidden');
    el.realPlayerWrap.classList.remove('hidden');
    el.speedBtn.classList.remove('hidden');
    el.durationLabel.textContent = getEffectiveDurationLabel(spot);
    el.currentTimeLabel.textContent = '00:00';
    el.seekBar.value = '0';

    var targetUrl = SERVER_MODE ? activeVerifiedAudioUrl : effectiveAudioUrl;
    if (targetUrl && el.guideAudio.dataset.loadedUrl !== targetUrl) {
      el.guideAudio.src = targetUrl;
      el.guideAudio.dataset.loadedUrl = targetUrl;
      el.guideAudio.playbackRate = currentPlaybackRate;
      el.guideAudio.load();
    }
  }

  function resetAudioState() {
    el.guideAudio.pause();
    el.playIcon.classList.remove('hidden');
    el.pauseIcon.classList.add('hidden');
    el.waveform.classList.remove('playing');
    el.playerNotice.classList.add('hidden');
    el.playerNotice.textContent = '';
    el.guideAudio.removeAttribute('src');
    delete el.guideAudio.dataset.loadedUrl;
  }

  function attemptPlay() {
    el.playerNotice.classList.add('hidden');
    var playPromise = el.guideAudio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(function () {
        el.playerNotice.textContent = '受手机浏览器自动播放限制，请手动点击上方播放按钮开始收听。';
        el.playerNotice.classList.remove('hidden');
      });
    }
  }

  function showOnlyState(stateName) {
    el.locatingCard.classList.toggle('hidden', stateName !== 'locating');
    el.blockedCard.classList.toggle('hidden', stateName !== 'blocked');
    el.errorCard.classList.toggle('hidden', stateName !== 'error');
    el.verifiedContent.classList.toggle('hidden', stateName !== 'verified');
  }

  function setBanner(kind) {
    el.labFabDot.className = 'lab-fab-dot';
    if (kind === 'blocked' || kind === 'warning') {
      el.labFabDot.classList.add('fail');
    } else if (kind === 'locating') {
      el.labFabDot.classList.add('pending');
    }
  }

  function updateTelemetryUI(data) {
    var env = detectEnvironment();
    el.labEnvBadge.textContent = env.osName;
    el.telHttps.textContent = env.secure ? '是（可调用 GPS）' : '否（需 HTTPS）';
    el.telHttps.className = 'tel-v ' + (env.secure ? 'pass' : 'fail');
    el.telBrowser.textContent = env.label;

    if (!data) {
      return;
    }

    if (data.userWgs) {
      el.telWgs.textContent = data.userWgs.lat.toFixed(6) + ', ' + data.userWgs.lng.toFixed(6);
    }
    if (data.userGcj) {
      el.telGcj.textContent = data.userGcj.lat.toFixed(6) + ', ' + data.userGcj.lng.toFixed(6);
    }
    var accText = isFinite(data.accuracy) ? '±' + Math.round(data.accuracy) + 'm' : '--';
    var latText = isFinite(data.elapsedMs) ? data.elapsedMs + 'ms' : '--';
    el.telAccuracy.textContent = accText + ' / ' + latText;

    if (isFinite(data.distanceMeters)) {
      el.telDistance.textContent =
        Geo.formatDistance(data.distanceMeters) +
        ' · ' +
        (data.allowed ? '校内通过' : '超出围栏');
      el.telDistance.className = 'tel-v ' + (data.allowed ? 'pass' : 'fail');
    }
  }

  function pushFixLog(entry) {
    fixLogs.unshift(entry);
    if (fixLogs.length > 5) fixLogs.pop();
    renderFixLogs();
  }

  function renderFixLogs() {
    el.fixLogList.innerHTML = '';
    if (fixLogs.length === 0) {
      el.fixLogList.innerHTML = '<div class="log-item" style="justify-content:center;color:#7d8898;">暂无采样记录</div>';
      return;
    }
    for (var i = 0; i < fixLogs.length; i++) {
      var item = fixLogs[i];
      var row = document.createElement('div');
      row.className = 'log-item';
      row.innerHTML =
        '<span>' + item.time + '</span>' +
        '<span>±' + Math.round(item.accuracy) + 'm</span>' +
        '<span>' + Geo.formatDistance(item.distanceMeters) + '</span>' +
        '<span style="color:' + (item.allowed ? '#137333' : '#b3261e') + ';font-weight:700;">' +
        (item.allowed ? '通过' : '拦截') +
        '</span>';
      el.fixLogList.appendChild(row);
    }
  }

  function handleVerifiedSuccess(meta) {
    var distText = isFinite(meta.distanceMeters) ? Geo.formatDistance(meta.distanceMeters) : '--';
    var accText = isFinite(meta.accuracy) ? '±' + Math.round(meta.accuracy) + 'm' : '高精度';
    var sourceLabel = meta.viaPasscode
      ? '通过参观口令解锁'
      : meta.simulated
      ? '模拟校内定位（' + distText + '）'
      : '距中心 ' + distText + ' · 精度 ' + accText;

    setBanner('verified');
    showOnlyState('verified');
    if (meta.audioUrl) {
      activeVerifiedAudioUrl = meta.audioUrl;
    }
    renderAudioPlayer(getCurrentSpot());
    if (meta.autoPlay) {
      attemptPlay();
    }
    awardStamp(currentSpotId);
  }

  function handleBlocked(meta) {
    var distText = Geo.formatDistance(meta.distanceMeters);
    var radiusText = Geo.formatDistance(meta.radiusMeters);
    setBanner(
      'blocked',
      '当前位置不在校园围栏内',
      '距中心 ' + distText + '（允许半径 ' + radiusText + '）',
      true
    );
    el.blockedDistanceChip.textContent =
      '距校内围栏中心 ' + distText + '（允许 ' + radiusText + '）';
    el.blockedOpenLabBtn.classList.toggle('hidden', isLockedView);
    el.guideAudio.pause();
    showOnlyState('blocked');
  }

  function handleGpsError(code, message) {
    var title = '未能获取手机定位';
    var desc = message || '浏览器未返回有效位置信息。';
    var tips = [
      'iPhone Safari：点击地址栏左侧“大小 / 锁”图标 → 网站设置 → 位置 → 允许',
      '微信内置浏览器：请检查手机系统设置 → 微信 → 位置权限是否已开启',
      'Android 浏览器：开启手机 GPS 定位开关，并允许当前网站获取位置'
    ];

    if (code === 'INSECURE_CONTEXT') {
      title = '当前页面不是 HTTPS 安全连接';
      desc = '现代手机浏览器仅允许 HTTPS 网页调用 GPS 定位接口。请使用 GitHub Pages 或已配置 SSL 的域名打开。';
    } else if (code === 'UNSUPPORTED') {
      title = '当前浏览器不支持定位';
      desc = '请改用手机系统浏览器（Safari / Chrome）或微信扫一扫重新打开。';
    } else if (code === 'PERMISSION_DENIED') {
      title = '定位权限已被拒绝';
      desc = '您刚才拒绝了位置授权，或系统已关闭当前浏览器的定位权限。';
    } else if (code === 'POSITION_UNAVAILABLE') {
      title = '暂时无法获取 GPS 信号';
      desc = '当前室内遮挡较重或系统定位服务未开启，请移至靠近门窗处重试。';
    } else if (code === 'TIMEOUT') {
      title = '获取定位超时（12 秒）';
      desc = '信号较弱导致定位响应超时，可点击下方按钮重新尝试。';
    }

    setBanner('warning', title, code || 'GPS_ERROR', true);
    el.errorTitle.textContent = title;
    el.errorDesc.textContent = desc;
    el.errorTips.innerHTML = '';
    for (var i = 0; i < tips.length; i++) {
      var li = document.createElement('li');
      li.textContent = tips[i];
      el.errorTips.appendChild(li);
    }
    el.guideAudio.pause();
    showOnlyState('error');
  }

  function verifyWithCoords(userWgsLat, userWgsLng, accuracy, elapsedMs, options) {
    options = options || {};
    var spot = getCurrentSpot();

    if (SERVER_MODE && !options.simulated) {
      fetch('/api/verify-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spotId: spot.id,
          audioId: currentVoiceId || spot.id,
          lat: userWgsLat,
          lng: userWgsLng,
          accuracy: accuracy
        })
      })
        .then(function (res) {
          return res.json().then(function (json) {
            return { ok: res.ok, body: json };
          });
        })
        .then(function (result) {
          var body = result.body || {};
          var userGcj = Geo.wgs84ToGcj02(userWgsLat, userWgsLng);
          var telemetry = {
            userWgs: { lat: userWgsLat, lng: userWgsLng },
            userGcj: userGcj,
            accuracy: accuracy,
            elapsedMs: elapsedMs,
            distanceMeters: body.distanceMeters,
            radiusMeters: body.radiusMeters,
            allowed: Boolean(body.allowed),
            audioUrl: body.audioUrl || null,
            autoPlay: Boolean(options.autoPlay)
          };
          lastTelemetry = telemetry;
          updateTelemetryUI(telemetry);
          if (!options.silentLog) {
            var now = new Date();
            pushFixLog({
              time: pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds()),
              accuracy: accuracy,
              distanceMeters: body.distanceMeters,
              allowed: Boolean(body.allowed)
            });
          }
          if (body.allowed) {
            handleVerifiedSuccess(telemetry);
          } else {
            handleBlocked(telemetry);
          }
        })
        .catch(function () {
          handleGpsError('SERVER_ERROR', '校验服务器连接失败，请稍后重试。');
        });
      return;
    }

    var evalRes = Geo.evaluateGeofence(userWgsLat, userWgsLng, fence);
    var telemetryLocal = {
      userWgs: evalRes.userWgs,
      userGcj: evalRes.userGcj,
      accuracy: accuracy,
      elapsedMs: elapsedMs,
      distanceMeters: evalRes.distanceMeters,
      radiusMeters: evalRes.radiusMeters,
      allowed: evalRes.allowed,
      simulated: Boolean(options.simulated)
    };
    lastTelemetry = telemetryLocal;
    updateTelemetryUI(telemetryLocal);

    if (!options.silentLog) {
      var now = new Date();
      pushFixLog({
        time: pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds()),
        accuracy: accuracy,
        distanceMeters: evalRes.distanceMeters,
        allowed: evalRes.allowed
      });
    }

    if (evalRes.allowed) {
      handleVerifiedSuccess(telemetryLocal);
    } else {
      handleBlocked(telemetryLocal);
    }
  }

  function runLocationCheck(isWatchSample) {
    if (simulationMode) {
      runSimulation(simulationMode);
      return;
    }

    updateTelemetryUI(lastTelemetry);

    if (!isWatchSample) {
      showOnlyState('locating');
      setBanner('locating', '正在核验校内位置…', '正在调用高精度 GPS（12 秒内返回）', false);
    }

    if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
      handleGpsError('INSECURE_CONTEXT');
      return;
    }

    if (!navigator.geolocation) {
      handleGpsError('UNSUPPORTED');
      return;
    }

    var startedAt = Date.now();
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        var elapsedMs = Date.now() - startedAt;
        verifyWithCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy,
          elapsedMs,
          { simulated: false }
        );
      },
      function (err) {
        var codeMap = {
          1: 'PERMISSION_DENIED',
          2: 'POSITION_UNAVAILABLE',
          3: 'TIMEOUT'
        };
        handleGpsError(codeMap[err.code] || 'GPS_ERROR', err.message);
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  }

  function runSimulation(mode) {
    simulationMode = mode;
    if (mode === 'denied') {
      handleGpsError('PERMISSION_DENIED', '（当前处于演示模拟：用户拒绝定位）');
      return;
    }

    var baseLat = fence.lat;
    var baseLng = fence.lng;
    var offsetDeg = mode === 'inside' ? 0.00022 : 0.0288;
    // Roughly 25m inside or 3.2km outside
    var simLat = baseLat + offsetDeg;
    var simLng = baseLng;
    var simAcc = mode === 'inside' ? 18 : 35;

    verifyWithCoords(simLat, simLng, simAcc, 120, { simulated: true });
  }

  function handlePasscodeVerify(inputEl, errorEl) {
    var code = (inputEl.value || '').trim();
    if (!code) {
      errorEl.textContent = '请输入今日参观口令';
      errorEl.classList.remove('hidden');
      return;
    }
    errorEl.classList.add('hidden');

    if (SERVER_MODE) {
      fetch('/api/verify-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spotId: getCurrentSpot().id,
          audioId: currentVoiceId || getCurrentSpot().id,
          passcode: code
        })
      })
        .then(function (res) {
          return res.json();
        })
        .then(function (body) {
          if (body && body.allowed) {
            handleVerifiedSuccess({
              viaPasscode: true,
              audioUrl: body.audioUrl || null
            });
          } else {
            errorEl.textContent = '口令不正确，请向现场老师确认今日口令';
            errorEl.classList.remove('hidden');
          }
        })
        .catch(function () {
          errorEl.textContent = '网络异常，请稍后重试';
          errorEl.classList.remove('hidden');
        });
      return;
    }

    if (code === DATA.fallbackPasscode) {
      handleVerifiedSuccess({ viaPasscode: true });
    } else {
      errorEl.textContent = '口令不正确（演示默认口令为 ' + DATA.fallbackPasscode + '）';
      errorEl.classList.remove('hidden');
    }
  }

  function calibrateFenceToCurrentPosition() {
    if (!navigator.geolocation) {
      showToast('当前浏览器不支持定位');
      return;
    }
    el.calibrateHereBtn.disabled = true;
    el.calibrateHereBtn.textContent = '正在获取当前坐标…';
    var startedAt = Date.now();
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        simulationMode = null;
        var lat = Number(pos.coords.latitude.toFixed(6));
        var lng = Number(pos.coords.longitude.toFixed(6));
        saveFence({
          lat: lat,
          lng: lng,
          radiusMeters: fence.radiusMeters,
          coordSystem: 'WGS84',
          label: '已校准为当前手机 GPS 位置'
        });
        showToast('已将当前位置设为学校中心（WGS-84）');
        el.calibrateHereBtn.disabled = false;
        el.calibrateHereBtn.textContent = '一键设为当前位置为学校中心';
        verifyWithCoords(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, Date.now() - startedAt, {});
      },
      function (err) {
        el.calibrateHereBtn.disabled = false;
        el.calibrateHereBtn.textContent = '一键设为当前位置为学校中心';
        showToast('校准失败：' + (err.message || '请检查定位权限'));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  function toggleWatchMode() {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
      el.toggleWatchBtn.textContent = '开启持续追踪';
      el.toggleWatchBtn.classList.remove('active');
      showToast('已停止持续定位追踪');
      return;
    }

    if (!navigator.geolocation) {
      showToast('当前浏览器不支持持续定位');
      return;
    }

    simulationMode = null;
    el.toggleWatchBtn.textContent = '追踪中（点击停止）';
    el.toggleWatchBtn.classList.add('active');
    var lastTime = Date.now();
    watchId = navigator.geolocation.watchPosition(
      function (pos) {
        var now = Date.now();
        var elapsed = now - lastTime;
        lastTime = now;
        verifyWithCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy,
          elapsed,
          { simulated: false }
        );
      },
      function (err) {
        showToast('持续追踪异常：' + (err.message || '无法获取位置'));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  function syncFenceInputs() {
    el.fenceLatInput.value = Number(fence.lat).toFixed(6);
    el.fenceLngInput.value = Number(fence.lng).toFixed(6);
    el.fenceCsSelect.value = Geo.normalizeCoordSystem(fence.coordSystem);
    el.fenceRadiusInput.value = String(Math.round(fence.radiusMeters));

    var presetBtns = el.radiusPresets.querySelectorAll('.chip-btn');
    for (var i = 0; i < presetBtns.length; i++) {
      var r = Number(presetBtns[i].dataset.radius);
      presetBtns[i].classList.toggle('active', r === Math.round(fence.radiusMeters));
    }
  }

  function buildShareUrl(locked) {
    var url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('spot', currentSpotId);
    url.searchParams.set('lat', Number(fence.lat).toFixed(6));
    url.searchParams.set('lng', Number(fence.lng).toFixed(6));
    url.searchParams.set('r', String(Math.round(fence.radiusMeters)));
    url.searchParams.set('cs', Geo.normalizeCoordSystem(fence.coordSystem));
    if (el.shareNfcCheck.checked) {
      url.searchParams.set('entry', 'nfc');
    }
    if (locked) {
      url.searchParams.set('lock', '1');
    }
    return url.toString();
  }

  function updateShareLinks() {
    el.debugLinkText.textContent = buildShareUrl(false);
    el.lockedLinkText.textContent = buildShareUrl(true);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          showToast(successMsg);
        },
        function () {
          fallbackCopy(text, successMsg);
        }
      );
      return;
    }
    fallbackCopy(text, successMsg);
  }

  function fallbackCopy(text, successMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (err) {
      showToast('复制失败，请长按链接手动复制');
    }
    document.body.removeChild(ta);
  }

  function renderStampModal() {
    var earnedCount = renderStampCounts();
    el.stampGrid.innerHTML = '';

    for (var i = 0; i < DATA.spots.length; i++) {
      (function (spot) {
        var earnedAt = stamps[spot.id];
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'stamp-item' + (earnedAt ? ' earned' : '') + (spot.id === currentSpotId ? ' current' : '');
        btn.innerHTML =
          '<div class="stamp-seal">' + (earnedAt ? '已章' : spot.code) + '</div>' +
          '<div class="stamp-name">' + spot.name + '</div>' +
          '<div class="stamp-state">' +
          (earnedAt ? '点亮于 ' + formatStampTime(earnedAt) : spot.audioUrl ? '待校内扫码' : '占位演示点位') +
          '</div>';
        btn.addEventListener('click', function () {
          currentSpotId = spot.id;
          closeModal(el.stampModal);
          renderSpot();
          updateShareLinks();
          if (simulationMode) {
            runSimulation(simulationMode);
          } else {
            runLocationCheck(false);
          }
        });
        el.stampGrid.appendChild(btn);
      })(DATA.spots[i]);
    }

    var showCert = earnedCount >= DATA.spots.length || previewCertMode;
    el.certCard.classList.toggle('hidden', !showCert);
    el.certTitle.textContent =
      earnedCount >= DATA.spots.length ? '校园探索通关证明' : '校园探索通关证明（效果预览）';
    el.previewCertBtn.textContent = previewCertMode ? '收起证书预览' : '预览集齐证书效果';
    if (showCert) {
      startCertClock();
    } else {
      stopCertClock();
    }
  }

  function startCertClock() {
    el.certClock.textContent = formatClockNow();
    if (certTimer) return;
    certTimer = setInterval(function () {
      el.certClock.textContent = formatClockNow();
    }, 1000);
  }

  function stopCertClock() {
    if (certTimer) {
      clearInterval(certTimer);
      certTimer = null;
    }
  }

  function openModal(modalEl) {
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
    if (modalEl === el.stampModal) {
      stopCertClock();
    }
  }

  function updateTranscriptHighlight(sec) {
    var items = el.transcriptList.querySelectorAll('.transcript-seg');
    for (var i = 0; i < items.length; i++) {
      var start = Number(items[i].dataset.start);
      var end = Number(items[i].dataset.end);
      items[i].classList.toggle('active', sec >= start && sec < end);
    }
  }

  function bindEvents() {
    el.playPauseBtn.addEventListener('click', function () {
      if (el.guideAudio.paused) {
        attemptPlay();
      } else {
        el.guideAudio.pause();
      }
    });

    el.guideAudio.addEventListener('play', function () {
      el.playIcon.classList.add('hidden');
      el.pauseIcon.classList.remove('hidden');
      el.waveform.classList.add('playing');
    });

    el.guideAudio.addEventListener('pause', function () {
      el.playIcon.classList.remove('hidden');
      el.pauseIcon.classList.add('hidden');
      el.waveform.classList.remove('playing');
    });

    el.guideAudio.addEventListener('ended', function () {
      el.playIcon.classList.remove('hidden');
      el.pauseIcon.classList.add('hidden');
      el.waveform.classList.remove('playing');
      updateTranscriptHighlight(-1);
    });

    el.guideAudio.addEventListener('loadedmetadata', function () {
      if (isFinite(el.guideAudio.duration) && el.guideAudio.duration > 0) {
        el.durationLabel.textContent = formatTimeSec(el.guideAudio.duration);
        el.seekBar.max = String(el.guideAudio.duration);
      }
    });

    el.guideAudio.addEventListener('timeupdate', function () {
      var cur = el.guideAudio.currentTime || 0;
      el.currentTimeLabel.textContent = formatTimeSec(cur);
      if (isFinite(el.guideAudio.duration) && el.guideAudio.duration > 0) {
        el.seekBar.max = String(el.guideAudio.duration);
        el.seekBar.value = String(cur);
      }
      updateTranscriptHighlight(cur);
    });

    el.seekBar.addEventListener('input', function () {
      var target = Number(el.seekBar.value);
      if (isFinite(target)) {
        el.guideAudio.currentTime = target;
        el.currentTimeLabel.textContent = formatTimeSec(target);
        updateTranscriptHighlight(target);
      }
    });

    el.speedBtn.addEventListener('click', function () {
      currentPlaybackRate = currentPlaybackRate === 1.0 ? 1.25 : 1.0;
      el.guideAudio.playbackRate = currentPlaybackRate;
      el.speedBtn.textContent = currentPlaybackRate.toFixed(currentPlaybackRate === 1.0 ? 1 : 2) + 'x';
    });

    // Retry buttons
    el.blockedRetryBtn.addEventListener('click', function () {
      simulationMode = null;
      runLocationCheck(false);
    });
    el.errorRetryBtn.addEventListener('click', function () {
      simulationMode = null;
      runLocationCheck(false);
    });
    el.blockedOpenLabBtn.addEventListener('click', function () {
      openModal(el.labModal);
    });

    // Passcode fallbacks
    el.blockedPasscodeToggle.addEventListener('click', function () {
      el.blockedPasscodeForm.classList.toggle('hidden');
      if (!SERVER_MODE) el.blockedPasscodeHint.classList.toggle('hidden');
    });
    el.errorPasscodeToggle.addEventListener('click', function () {
      el.errorPasscodeForm.classList.toggle('hidden');
      if (!SERVER_MODE) el.errorPasscodeHint.classList.toggle('hidden');
    });
    el.blockedPasscodeSubmit.addEventListener('click', function () {
      handlePasscodeVerify(el.blockedPasscodeInput, el.blockedPasscodeError);
    });
    el.errorPasscodeSubmit.addEventListener('click', function () {
      handlePasscodeVerify(el.errorPasscodeInput, el.errorPasscodeError);
    });

    // Stamp book
    el.openStampBtn.addEventListener('click', function () {
      renderStampModal();
      openModal(el.stampModal);
    });
    el.ctaOpenStampBtn.addEventListener('click', function () {
      renderStampModal();
      openModal(el.stampModal);
    });
    el.closeStampBtn.addEventListener('click', function () {
      closeModal(el.stampModal);
    });
    el.stampModal.addEventListener('click', function (e) {
      if (e.target === el.stampModal) closeModal(el.stampModal);
    });
    el.previewCertBtn.addEventListener('click', function () {
      previewCertMode = !previewCertMode;
      renderStampModal();
    });
    el.resetStampsBtn.addEventListener('click', function () {
      stamps = {};
      saveStamps();
      previewCertMode = false;
      renderStampFlag();
      renderStampModal();
      showToast('已清空本地演示印章记录');
    });

    // Lab modal
    el.openLabBtn.addEventListener('click', function () {
      syncFenceInputs();
      updateShareLinks();
      openModal(el.labModal);
    });
    el.closeLabBtn.addEventListener('click', function () {
      closeModal(el.labModal);
    });
    el.labModal.addEventListener('click', function (e) {
      if (e.target === el.labModal) closeModal(el.labModal);
    });
    el.calibrateHereBtn.addEventListener('click', calibrateFenceToCurrentPosition);
    el.labReLocateBtn.addEventListener('click', function () {
      simulationMode = null;
      runLocationCheck(false);
    });
    el.toggleWatchBtn.addEventListener('click', toggleWatchMode);

    el.radiusPresets.addEventListener('click', function (e) {
      var btn = e.target.closest('.chip-btn');
      if (!btn) return;
      el.fenceRadiusInput.value = btn.dataset.radius;
      var all = el.radiusPresets.querySelectorAll('.chip-btn');
      for (var i = 0; i < all.length; i++) {
        all[i].classList.toggle('active', all[i] === btn);
      }
    });

    el.applyFenceBtn.addEventListener('click', function () {
      var lat = parseFloat(el.fenceLatInput.value);
      var lng = parseFloat(el.fenceLngInput.value);
      var radius = parseFloat(el.fenceRadiusInput.value);
      var cs = el.fenceCsSelect.value;
      if (!isFinite(lat) || !isFinite(lng) || !isFinite(radius)) {
        showToast('请输入有效的经纬度与允许半径');
        return;
      }
      saveFence({
        lat: lat,
        lng: lng,
        radiusMeters: radius,
        coordSystem: cs,
        label: '手动配置围栏'
      });
      showToast('已保存围栏参数并重新校验');
      if (simulationMode) {
        runSimulation(simulationMode);
      } else {
        runLocationCheck(false);
      }
    });

    el.resetFenceBtn.addEventListener('click', function () {
      try {
        localStorage.removeItem(STORAGE_FENCE_KEY);
      } catch (err) {
        // ignore
      }
      saveFence(DATA.defaultFence);
      showToast('已恢复默认示例围栏');
      runLocationCheck(false);
    });

    el.simInsideBtn.addEventListener('click', function () {
      runSimulation('inside');
      closeModal(el.labModal);
    });
    el.simOutsideBtn.addEventListener('click', function () {
      runSimulation('outside');
      closeModal(el.labModal);
    });
    el.simDeniedBtn.addEventListener('click', function () {
      runSimulation('denied');
      closeModal(el.labModal);
    });
    el.simRealBtn.addEventListener('click', function () {
      simulationMode = null;
      runLocationCheck(false);
      closeModal(el.labModal);
    });

    el.shareNfcCheck.addEventListener('change', updateShareLinks);
    el.copyDebugLinkBtn.addEventListener('click', function () {
      copyText(el.debugLinkText.textContent, '已复制测试链接（带调试实验室）');
    });
    el.copyLockedLinkBtn.addEventListener('click', function () {
      copyText(el.lockedLinkText.textContent, '已复制演示链接（已隐藏调试栏）');
    });
  }

  function init() {
    el.schoolTitle.textContent = DATA.schoolName;
    el.entryBadge.textContent = entryMode === 'nfc' ? 'NFC 碰一碰触发' : '二维码扫码触发';

    if (isLockedView) {
      el.openLabBtn.classList.add('hidden');
    }

    renderSpot();
    renderStampCounts();
    syncFenceInputs();
    updateShareLinks();
    updateTelemetryUI(null);
    bindEvents();
    runLocationCheck(false);
  }

  init();
})();
