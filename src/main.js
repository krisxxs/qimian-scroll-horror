document.documentElement.classList.add('js');

const body = document.body;
const root = document.documentElement;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (a, b, amount) => Math.round(a + (b - a) * amount);
const mixColor = (from, to, amount) => `rgb(${lerp(from[0], to[0], amount)} ${lerp(from[1], to[1], amount)} ${lerp(from[2], to[2], amount)})`;

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionQuery.matches;
const motionToggle = document.querySelector('#motion-toggle');
const soundToggle = document.querySelector('#sound-toggle');
const soundLabel = document.querySelector('#sound-label');
const stageLabel = document.querySelector('#stage-label');
const stageRailFill = document.querySelector('#stage-rail-fill');
const scrollFill = document.querySelector('#scroll-signal-fill');
const finalSection = document.querySelector('#final');
const finalSmall = document.querySelector('#final-small');
const finalSub = document.querySelector('#final-sub');
const camera = document.querySelector('#camera-shell');
const cameraMessage = document.querySelector('#camera-message');
const cameraStatus = document.querySelector('#camera-status');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const stageNames = ['AWAKE', 'CALM', 'LISTENING', 'WATCHING', 'INSIDE', 'BEHIND YOU'];
let currentStage = -1;
let scrollProgress = 0;
let ticking = false;

function setReducedMotion(value) {
  reducedMotion = value;
  body.classList.toggle('reduced-motion', value);
  motionToggle.setAttribute('aria-pressed', String(value));
  motionToggle.textContent = value ? '恢复动态' : '减弱动态';
  document.querySelector('#intro-motion').setAttribute('aria-checked', String(value));
  if (value) {
    root.style.setProperty('--mx', '0');
    root.style.setProperty('--my', '0');
  }
}
setReducedMotion(reducedMotion);
motionToggle.addEventListener('click', () => setReducedMotion(!reducedMotion));
motionQuery.addEventListener('change', event => setReducedMotion(event.matches));

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('.reveal').forEach(element => revealObserver.observe(element));

const cameraObserver = new IntersectionObserver(entries => {
  if (!entries[0].isIntersecting) return;
  camera.classList.add('is-live');
  cameraMessage.textContent = '警告：检测到第二个呼吸源';
  cameraStatus.textContent = '2 位居住者 · 只有 1 位已登记';
  cameraObserver.disconnect();
}, { threshold: 0.45 });
cameraObserver.observe(camera);

// 突发惊吓只触发一次，不劫持输入；减弱动态时保留静态画面，取消突进和频闪。
const scareLayer = document.getElementById('scare-layer');
const scareText = document.getElementById('scare-text');
const scareCode = document.getElementById('scare-code');
const seenScares = new Set();
let scareTimer = null;
let scareDelayTimer = null;

function hideScare() {
  window.clearTimeout(scareTimer);
  scareTimer = null;
  scareLayer.hidden = true;
  scareLayer.className = 'scare-layer';
  body.classList.remove('scare-active');
}

function triggerScare(key, type, text, code) {
  if (seenScares.has(key) || body.classList.contains('intro-open')) return;
  seenScares.add(key);
  window.clearTimeout(scareTimer);
  scareLayer.className = `scare-layer is-${type}`;
  scareText.textContent = text;
  scareCode.textContent = code;
  scareLayer.hidden = false;
  body.classList.add('scare-active');
  scareSound(type);
  scareTimer = window.setTimeout(hideScare, reducedMotion ? 1600 : type === 'knock' ? 720 : 950);
}

function scheduleScare(key, type, text, code, delay = 500) {
  window.clearTimeout(scareDelayTimer);
  scareDelayTimer = window.setTimeout(() => triggerScare(key, type, text, code), reducedMotion ? 0 : delay);
}

const baseScareObserver = new IntersectionObserver(entries => {
  if (!entries[0].isIntersecting) return;
  baseScareObserver.disconnect();
  scheduleScare('base-figure', 'figure', '你刚才，动了一下。', 'CAM 01 / 画面外仍有活动', 350);
}, { threshold: .6 });
baseScareObserver.observe(document.querySelector('.incident-statement'));

const corruptible = [...document.querySelectorAll('[data-corrupt]')];
function setStage(stage) {
  if (stage === currentStage) return;
  currentStage = stage;
  body.dataset.stage = String(stage);
  stageLabel.textContent = stageNames[stage];
  corruptible.forEach(element => {
    element.textContent = stage >= 3 ? element.dataset.dread : element.dataset.normal;
  });
  if (stage >= 3) {
    document.title = stage >= 5 ? '别回头。' : '栖眠 QIMIAN — 它知道你醒了';
  } else {
    document.title = '栖眠 QIMIAN — 今晚，安心入睡';
  }
}

function updateScroll() {
  ticking = false;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  scrollProgress = clamp(window.scrollY / maxScroll);
  const dread = clamp((scrollProgress - 0.22) / 0.7);
  const stage = scrollProgress < 0.16 ? 0 : scrollProgress < 0.3 ? 1 : scrollProgress < 0.44 ? 2 : scrollProgress < 0.61 ? 3 : scrollProgress < 0.78 ? 4 : 5;
  setStage(stage);

  root.style.setProperty('--dread', dread.toFixed(3));
  root.style.setProperty('--page', mixColor([196, 219, 224], [5, 7, 7], dread));
  root.style.setProperty('--p-mist-light', mixColor([221, 237, 240], [10, 12, 12], dread));
  root.style.setProperty('--ink', mixColor([17, 35, 34], [239, 239, 232], dread));
  root.style.setProperty('--muted', mixColor([83, 104, 106], [157, 157, 151], dread));
  root.style.setProperty('--header-ink', dread > 0.42 ? 'rgb(239 239 232)' : 'rgb(17 35 34)');
  const headerBase = dread > 0.42 ? 'rgb(5 7 7)' : 'rgb(215 231 234)';
  root.style.setProperty('--header-bg', headerBase.replace('rgb', 'rgba').replace(')', ' / .78)'));
  themeMeta.content = dread > 0.5 ? '#050707' : '#c4dbe0';
  scrollFill.style.width = `${scrollProgress * 100}%`;
  stageRailFill.style.height = `${scrollProgress * 100}%`;

  const finalRange = Math.max(1, finalSection.offsetHeight - window.innerHeight);
  const finalProgress = clamp((window.scrollY - finalSection.offsetTop) / finalRange);
  const descentSection = document.querySelector('.descent');
  const descentProgress = reducedMotion ? clamp((window.innerHeight - descentSection.getBoundingClientRect().top) / window.innerHeight) : clamp(-descentSection.getBoundingClientRect().top / Math.max(1, descentSection.offsetHeight - window.innerHeight));
  descentSection.style.setProperty('--descent', descentProgress.toFixed(3));
  descentSection.style.setProperty('--descent-ink', mixColor([17, 35, 34], [239, 239, 232], clamp(descentProgress * 1.35)));
  if (descentProgress > .3) {
    root.style.setProperty('--header-ink', 'rgb(239 239 232)');
    root.style.setProperty('--header-bg', 'rgba(5 7 7 / .78)');
  }
  root.style.setProperty('--final-progress', finalProgress.toFixed(3));
  root.style.setProperty('--section-progress', reducedMotion ? '0' : ((window.scrollY % window.innerHeight) / window.innerHeight).toFixed(3));
  finalSmall.textContent = finalProgress > 0.72 ? '门已经开了。' : finalProgress > 0.34 ? '我们注意到你还没有睡。' : '你终于看到这里了。';
  finalSub.textContent = finalProgress > 0.82 ? '现在，轮到我们看你了。' : '它一直都在你身后。';
  updateAudio(dread);
}

function requestScrollUpdate() {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(updateScroll);
  }
}
window.addEventListener('scroll', requestScrollUpdate, { passive: true });
window.addEventListener('resize', requestScrollUpdate, { passive: true });

if (!reducedMotion) {
  window.addEventListener('pointermove', event => {
    root.style.setProperty('--mx', ((event.clientX / window.innerWidth) - 0.5).toFixed(3));
    root.style.setProperty('--my', ((event.clientY / window.innerHeight) - 0.5).toFixed(3));
  }, { passive: true });
}

const startedAt = Date.now();
const visitSeconds = document.querySelector('#visit-seconds');
const liveClock = document.querySelector('#live-clock');
setInterval(() => {
  const elapsed = Math.floor((Date.now() - startedAt) / 1000);
  visitSeconds.textContent = `${elapsed}s`;
  const seconds = String((42 + elapsed) % 60).padStart(2, '0');
  liveClock.textContent = `03:17:${seconds}`;
}, 1000);

// Native disclosure controls are kept independent so every answer remains keyboard accessible.
document.querySelectorAll('.accordion details').forEach(detail => {
  detail.addEventListener('toggle', () => {
    if (!detail.open) return;
    document.querySelectorAll('.accordion details').forEach(other => {
      if (other !== detail) other.open = false;
    });
  });
});

const cancelForm = document.querySelector('#cancel-form');
const cancelResult = document.querySelector('#cancel-result');
const cancelWarningSmall = document.querySelector('#cancel-warning-small');
const cancelWarningLarge = document.querySelector('#cancel-warning-large');
cancelForm.addEventListener('submit', event => {
  event.preventDefault();
  const input = document.querySelector('#cancel-name');
  if (!cancelForm.reportValidity()) return;
  const name = input.value.trim();
  cancelResult.textContent = `${name}，我们没有找到这个姓名。因为登记在设备上的人，已经不住在这里了。`;
  cancelResult.hidden = false;
  cancelForm.classList.remove('is-denied');
  void cancelForm.offsetWidth;
  cancelForm.classList.add('is-denied');
  cancelWarningSmall.textContent = '退订请求已拒绝。家门状态已更改。';
  cancelWarningLarge.innerHTML = '我们看见你了。<br>请不要再试。';
  cancelResult.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'center' });
});

const deeperSection = document.querySelector('#deeper');
const escapeButton = document.querySelector('#escape-link');
const escapeLabel = document.querySelector('#escape-label');
const trueExit = document.querySelector('#true-exit');
const deeperKicker = document.querySelector('#deeper-kicker');
const deeperMessage = document.querySelector('#deeper-message');
const distanceValue = document.querySelector('#distance-value');
let deeperUnlocked = false;
let escapeInProgress = false;

escapeButton.addEventListener('click', () => {
  if (escapeInProgress) return;
  escapeInProgress = true;
  escapeButton.disabled = true;
  escapeLabel.textContent ='正在返回顶部…';
  window.scrollBy({ top: -Math.min(window.scrollY, window.innerHeight * 1.4), behavior: reducedMotion ? 'instant' : 'smooth' });
  window.setTimeout(() => {
    escapeLabel.textContent ='返回失败：没有更高的位置';
    document.title = '请求被拦截。';
    window.setTimeout(() => {
      if (!deeperUnlocked) {
        deeperUnlocked = true;
        deeperSection.hidden = false;
        deeperSection.classList.add('is-active');
      }
      body.dataset.stage = '5';
      stageLabel.textContent = 'NO WAY OUT';
      document.title = '栖眠 QIMIAN — 上面没有人';
      deeperSection.scrollIntoView({ behavior: 'instant', block: 'start' });
      deeperSection.focus({ preventScroll: true });
      escapeInProgress = false;
      escapeButton.disabled = false;
      escapeLabel.textContent ='再试一次';
    }, reducedMotion ? 150 : 700);
  }, reducedMotion ? 100 : 650);
});

// 深层恐怖：每个选择都留下后果，但不采集输入或调用真实设备。
const doorLockButton = document.getElementById('door-lock-button');
const visitorDoor = document.querySelector('.visitor-door');
const lockResponse = document.getElementById('lock-response');
const identityButtons = [...document.querySelectorAll('[data-identity]')];
const identityResponse = document.getElementById('identity-response');
const insideSequence = document.querySelector('.inside-sequence');
const proximityValue = document.getElementById('proximity-value');
const behindValue = document.getElementById('behind-value');
const monitorTime = document.getElementById('monitor-time');
const lastBreath = document.querySelector('.last-breath');
const breathCounter = document.getElementById('breath-counter');
const heardYou = document.getElementById('heard-you');
const shutdownStatus = document.getElementById('shutdown-status');
let breathTimer = null;
let breathStarted = false;
let chosenIdentity = '';

doorLockButton.addEventListener('click', () => {
  doorLockButton.disabled = true;
  doorLockButton.querySelector('span').textContent = '反锁已启用';
  lockResponse.hidden = false;
  lockResponse.textContent = '锁舌没有移动。这扇门从安装那天起，就只能从外面反锁。';
  visitorDoor.classList.add('is-unlocked');
  if (soundEnabled) heartbeat();
  scheduleScare('door-knock', 'knock', '别装不在家。', '门外 / 第四次敲击来自门内', 850);
});

identityButtons.forEach(button => button.addEventListener('click', () => {
  chosenIdentity = button.dataset.identity;
  identityButtons.forEach(item => {
    item.disabled = true;
    item.classList.toggle('is-chosen', item === button);
  });
  identityResponse.hidden = false;
  shutdownStatus.textContent = chosenIdentity === 'door'
    ? '居住者已在门外'
    : chosenIdentity === 'neither'
      ? '无有效身份：继续观察'
      : '原居住者已被替换';
  if (soundEnabled) heartbeat();
  scheduleScare('identity-face', 'face', '不要用我的脸说话。', '身份校验失败 / 两张脸完全重合', 650);
}));

const breathObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting || breathStarted) return;
    breathStarted = true;
    let count = 3;
    breathCounter.textContent = '03';
    breathTimer = window.setInterval(() => {
      count -= 1;
      if (count > 0) {
        breathCounter.textContent = `0${count}`;
        if (soundEnabled) heartbeat();
        return;
      }
      window.clearInterval(breathTimer);
      breathTimer = null;
      breathCounter.textContent = '00';
      heardYou.hidden = false;
      document.getElementById('last-breath-copy').textContent = '它现在知道了。你也终于知道，刚才那三次心跳不属于你。';
      document.getElementById('last-breath-title').innerHTML = '太迟了。<br>它听见你了。';
      if (soundEnabled) heartbeat();
      scheduleScare('last-face', 'face', '找到你了。', '呼吸源定位完成 / 距离 0.0 米', 450);
    }, reducedMotion ? 1500 : 2300);
  });
}, { threshold: .55 });
breathObserver.observe(lastBreath);

function updateDeeperSequences() {
  if (!deeperUnlocked) return;
  const insideRect = insideSequence.getBoundingClientRect();
  const insideProgress = clamp((window.innerHeight * .8 - insideRect.top) / Math.max(1, insideRect.height * .75));
  proximityValue.textContent = insideProgress > .8 ? '0.0 米' : insideProgress > .48 ? '0.3 米' : '1.8 米';
  behindValue.textContent = insideProgress > .8 ? '就在你身后' : insideProgress > .48 ? '已停止移动' : '正在靠近';
  const seconds = 8 + Math.round(insideProgress * 43);
  monitorTime.textContent = `03:21:${String(Math.min(59, seconds)).padStart(2, '0')}`;
}

trueExit.addEventListener('click', () => {
  if (breathTimer) window.clearInterval(breathTimer);
  breathTimer = null;
  breathObserver.disconnect();
  window.clearTimeout(scareDelayTimer);
  hideScare();
  stopPlayback();
  if (playbackGain && audioContext) playbackGain.gain.setTargetAtTime(0.0001, audioContext.currentTime, 0.04);
  if (soundEnabled && audioContext) {
    soundEnabled = false;
    masterGain.gain.setTargetAtTime(0.0001, audioContext.currentTime, 0.08);
    soundToggle.setAttribute('aria-pressed', 'false');
    soundToggle.setAttribute('aria-label', '开启环境声音');
    soundLabel.textContent = '声音关闭';
    document.querySelector('#intro-sound').setAttribute('aria-checked', 'false');
    window.clearInterval(heartbeatTimer);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  document.title = '栖眠 QIMIAN — 今晚，安心入睡';
  escapeLabel.textContent ='试着回到顶部';
  updateScroll();
  document.querySelector('.brand').focus({ preventScroll: true });
});

const deeperObserver = new IntersectionObserver(entries => {
  if (entries[0].isIntersecting && deeperUnlocked) updateDeeperSequences();
}, { threshold: [0, .1] });
deeperObserver.observe(deeperSection);
window.addEventListener('scroll', () => {
  if (deeperUnlocked) requestAnimationFrame(updateDeeperSequences);
}, { passive: true });

// The recovered recording has a real 42-second timeline and a gesture-gated synthetic signal.
const playbackButton = document.querySelector('#playback-control');
const playbackLabel = document.querySelector('#playback-label');
const playbackProgress = document.querySelector('#playback-progress');
const recordingSheet = document.querySelector('.recording-sheet');
let playbackRunning = false;
let playbackElapsed = 0;
let playbackStartedAt = 0;
let playbackFrame;
let playbackOscillator;
let playbackGain;

function renderPlayback() {
  if (playbackRunning) playbackElapsed = Math.min(42, (performance.now() - playbackStartedAt) / 1000);
  const seconds = Math.floor(playbackElapsed);
  playbackProgress.textContent = `00:${String(seconds).padStart(2, '0')} / 00:42`;
  if (playbackElapsed >= 42) {
    stopPlayback();
    playbackLabel.textContent = '录音结束。重新播放';
    return;
  }
  if (playbackRunning) playbackFrame = requestAnimationFrame(renderPlayback);
}
function stopPlayback() {
  playbackRunning = false;
  recordingSheet.classList.remove('is-playing');
  playbackButton.setAttribute('aria-pressed', 'false');
  playbackLabel.textContent = playbackElapsed >= 42 ? '录音结束。重新播放' : '继续播放已修复的录音';
  cancelAnimationFrame(playbackFrame);
  if (playbackGain && audioContext) playbackGain.gain.setTargetAtTime(0.0001, audioContext.currentTime, 0.03);
}
playbackButton.addEventListener('click', async () => {
  if (playbackRunning) { stopPlayback(); return; }
  if (playbackElapsed >= 42) playbackElapsed = 0;
  if (!audioContext && !createAudio()) {
    playbackLabel.textContent = '当前浏览器无法播放录音';
    return;
  }
  await audioContext.resume();
  playbackRunning = true;
  playbackStartedAt = performance.now() - playbackElapsed * 1000;
  recordingSheet.classList.add('is-playing');
  playbackButton.setAttribute('aria-pressed', 'true');
  playbackLabel.textContent = '正在播放 · 请保持安静';
  if (!playbackOscillator) {
    playbackOscillator = audioContext.createOscillator();
    playbackGain = audioContext.createGain();
    playbackOscillator.type = 'sawtooth';
    playbackOscillator.frequency.value = 67;
    playbackGain.gain.value = 0.0001;
    playbackOscillator.connect(playbackGain).connect(audioContext.destination);
    playbackOscillator.start();
  }
  playbackGain.gain.setTargetAtTime(0.018, audioContext.currentTime, 0.08);
  renderPlayback();
});

// Brief, infrequent interference is more unsettling than constant flicker and preserves readability.
const interferenceTargets = [...document.querySelectorAll('.first-warning h2,.incident-statement h3,.cancel-warning h3')];
let interferenceTimer;
function scheduleInterference() {
  window.clearTimeout(interferenceTimer);
  interferenceTimer = window.setTimeout(() => {
    const target = interferenceTargets.find(element => {
      const rect = element.getBoundingClientRect();
      return rect.top < window.innerHeight && rect.bottom > 0;
    });
    if (target && currentStage >= 2 && !reducedMotion) {
      target.animate([
        { transform: 'translate(0)', opacity: 1, offset: 0 },
        { transform: 'translate(5px,-1px)', opacity: .7, offset: .22 },
        { transform: 'translate(-3px,1px)', opacity: 1, offset: .45 },
        { transform: 'translate(1px,0)', opacity: .85, offset: .62 },
        { transform: 'translate(0)', opacity: 1, offset: 1 }
      ], { duration: 180, easing: 'steps(2)' });
    }
    scheduleInterference();
  }, 4200 + Math.random() * 4200);
}
scheduleInterference();

// Low-volume generative room tone. Nothing plays before an explicit user gesture.
let audioContext;
let masterGain;
let humGain;
let noiseGain;
let soundEnabled = false;
let heartbeatTimer;

function createAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return false;
  audioContext = new AudioContext();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0;
  masterGain.connect(audioContext.destination);

  humGain = audioContext.createGain();
  humGain.gain.value = 0.28;
  humGain.connect(masterGain);
  [43, 64.5].forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = index ? 'sine' : 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.value = index ? 0.13 : 0.2;
    oscillator.connect(gain).connect(humGain);
    oscillator.start();
  });

  const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 2, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = audioContext.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 180;
  noiseGain = audioContext.createGain();
  noiseGain.gain.value = 0.05;
  noise.connect(filter).connect(noiseGain).connect(masterGain);
  noise.start();
  return true;
}

function heartbeat() {
  if (!soundEnabled || !audioContext || currentStage < 4) return;
  const now = audioContext.currentTime;
  [0, 0.19].forEach((offset, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(index ? 48 : 55, now + offset);
    oscillator.frequency.exponentialRampToValueAtTime(32, now + offset + 0.14);
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(index ? 0.09 : 0.14, now + offset + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
    oscillator.connect(gain).connect(masterGain);
    oscillator.start(now + offset);
    oscillator.stop(now + offset + 0.2);
  });
}

function scareSound(type) {
  if (!soundEnabled || !audioContext) return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type === 'knock' ? 'square' : 'sawtooth';
  oscillator.frequency.setValueAtTime(type === 'knock' ? 74 : 110, now);
  oscillator.frequency.exponentialRampToValueAtTime(30, now + .28);
  gain.gain.setValueAtTime(.0001, now);
  gain.gain.exponentialRampToValueAtTime(type === 'knock' ? .11 : .14, now + .012);
  gain.gain.exponentialRampToValueAtTime(.0001, now + .32);
  oscillator.connect(gain).connect(masterGain);
  oscillator.start(now);
  oscillator.stop(now + .34);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
}

function updateAudio(dread) {
  if (!audioContext || !soundEnabled) return;
  const now = audioContext.currentTime;
  humGain.gain.setTargetAtTime(0.22 + dread * 0.3, now, 0.6);
  noiseGain.gain.setTargetAtTime(0.03 + dread * 0.14, now, 0.6);
}

soundToggle.addEventListener('click', async () => {
  if (!audioContext && !createAudio()) {
    soundLabel.textContent = '声音不可用';
    soundToggle.disabled = true;
    return;
  }
  soundEnabled = !soundEnabled;
  if (soundEnabled) {
    await audioContext.resume();
    masterGain.gain.cancelScheduledValues(audioContext.currentTime);
    masterGain.gain.setTargetAtTime(0.18, audioContext.currentTime, 0.4);
    heartbeatTimer = window.setInterval(heartbeat, 1250);
  } else {
    masterGain.gain.cancelScheduledValues(audioContext.currentTime);
    masterGain.gain.setTargetAtTime(0.0001, audioContext.currentTime, 0.15);
    window.clearInterval(heartbeatTimer);
  }
  soundToggle.setAttribute('aria-pressed', String(soundEnabled));
  soundToggle.setAttribute('aria-label', soundEnabled ? '关闭环境声音' : '开启环境声音');
  soundLabel.textContent = soundEnabled ? '声音开启' : '声音关闭';
  document.querySelector('#intro-sound').setAttribute('aria-checked', String(soundEnabled));
  updateAudio(clamp((scrollProgress - 0.22) / 0.7));
});

document.addEventListener('visibilitychange', () => {
  if (!audioContext || !soundEnabled) return;
  if (document.hidden) audioContext.suspend();
  else audioContext.resume();
});

// Film grain is generated locally at a small resolution and only becomes visible late in the story.
const grain = document.querySelector('#grain');
const grainContext = grain.getContext('2d', { alpha: true });
grain.width = 160;
grain.height = 100;
function drawGrain() {
  const image = grainContext.createImageData(grain.width, grain.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = Math.random() * 255;
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = 65;
  }
  grainContext.putImageData(image, 0, 0);
}
setInterval(() => {
  if (currentStage < 2) {
    grain.style.opacity = '0';
    return;
  }
  if (!reducedMotion || grain.style.opacity === '0') drawGrain();
  grain.style.opacity = String(0.025 + clamp((scrollProgress - 0.35) / 0.65) * 0.12);
}, 140);

updateScroll();

// Product-style opening: preferences are applied only after an explicit entry gesture.
const intro = document.querySelector('#intro');
const introPanel = document.querySelector('#intro-panel');
const introMotion = document.querySelector('#intro-motion');
const introSound = document.querySelector('#intro-sound');
const introEnter = document.querySelector('#intro-enter');
introMotion.setAttribute('aria-checked', String(reducedMotion));
const introChoiceTimer = window.setTimeout(() => {
  intro.classList.add('show-choices');
  introPanel.inert = false;
  introEnter.focus({ preventScroll: true });
}, reducedMotion ? 50 : 1550);
introMotion.addEventListener('click', () => {
  const enabled = introMotion.getAttribute('aria-checked') !== 'true';
  introMotion.setAttribute('aria-checked', String(enabled));
});
introSound.addEventListener('click', () => {
  const enabled = introSound.getAttribute('aria-checked') !== 'true';
  introSound.setAttribute('aria-checked', String(enabled));
});
function closeIntro() {
  window.clearTimeout(introChoiceTimer);
  setReducedMotion(introMotion.getAttribute('aria-checked') === 'true');
  const wantsSound = introSound.getAttribute('aria-checked') === 'true';
  if (wantsSound !== soundEnabled) soundToggle.click();
  intro.classList.add('is-leaving');
  body.classList.remove('intro-open');
  window.setTimeout(() => { intro.hidden = true; }, reducedMotion ? 0 : 700);
  document.querySelector('.primary-button').focus({ preventScroll: true });
}
introEnter.addEventListener('click', closeIntro);
intro.addEventListener('keydown', event => {
  if (event.key === 'Escape') { event.preventDefault(); closeIntro(); return; }
  if (event.key !== 'Tab' || !intro.classList.contains('show-choices')) return;
  const controls = [introMotion, introSound, introEnter];
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});
