const sceneEl = document.getElementById('arScene');
const markerEl = document.getElementById('hiroMarker');
const arCardsRoot = document.getElementById('arCards');
const canvas = document.getElementById('fxCanvas');
const ctx = canvas.getContext('2d');
const loader = document.getElementById('loader');
const loadingBar = document.getElementById('loadingBar');
const loadingText = document.getElementById('loadingText');
const enterBtn = document.getElementById('enterBtn');
const demoBtn = document.getElementById('demoBtn');
const resetBtn = document.getElementById('resetBtn');
const mirrorBtn = document.getElementById('mirrorBtn');
const slots = [...document.querySelectorAll('.slot')];
const drawCountEl = document.getElementById('drawCount');
const statusText = document.getElementById('statusText');
const debugBadge = document.getElementById('debugBadge');
const fingerOrb = document.getElementById('fingerOrb');
const holdLabel = document.getElementById('holdLabel');
const resultDialog = document.getElementById('resultDialog');
const closeResult = document.getElementById('closeResult');
const againBtn = document.getElementById('againBtn');
const resultCards = document.getElementById('resultCards');
const resultMeaning = document.getElementById('resultMeaning');

// 食指停留确认时间。想更快改成 1500，想更慢改成 2000。
const HOLD_MS = 1600;
const DECK_COUNT = 12;
const NEED_COUNT = 3;
const SELECT_RADIUS_PX = 82;

const tarotPool = [
  { title: '愚者', symbol: '✦', pos: '新的开始', key: '冒险 · 自由 · 出发', meaning: '你正站在新的入口前。别急着确认所有答案，先允许自己迈出一步。' },
  { title: '魔术师', symbol: '✧', pos: '行动能量', key: '创造 · 显化 · 掌控', meaning: '资源已经在你手里。把分散的灵感集中起来，就能把想法落到现实。' },
  { title: '女祭司', symbol: '☾', pos: '内在声音', key: '直觉 · 秘密 · 观察', meaning: '真正的提示不在外界的喧闹里，而在你安静下来后听见的直觉里。' },
  { title: '女皇', symbol: '✿', pos: '生长力量', key: '丰盛 · 感受 · 滋养', meaning: '这件事需要温柔地培养，不要用焦虑催促它。好的结果会慢慢长出来。' },
  { title: '皇帝', symbol: '♛', pos: '现实结构', key: '秩序 · 边界 · 决断', meaning: '现在适合建立规则和计划。边界越清楚，行动就越稳定。' },
  { title: '恋人', symbol: '♡', pos: '关系选择', key: '选择 · 联结 · 真心', meaning: '你需要面对一个真实选择。不要只看别人期待什么，也要看自己珍视什么。' },
  { title: '战车', symbol: '♜', pos: '前进方向', key: '意志 · 推进 · 胜利', meaning: '事情会继续向前。只要你稳住方向，就能穿过混乱。' },
  { title: '力量', symbol: '♌', pos: '柔软勇气', key: '温柔 · 坚定 · 勇气', meaning: '强大不一定是用力对抗。温柔但不退让，反而更能解决问题。' },
  { title: '隐者', symbol: '♆', pos: '独处答案', key: '沉思 · 寻找 · 指引', meaning: '暂时远离噪音，你会更清楚自己真正想要什么。' },
  { title: '命运之轮', symbol: '◎', pos: '转折点', key: '变化 · 机会 · 循环', meaning: '局势正在流动。不要抗拒变化，转折本身可能就是机会。' },
  { title: '正义', symbol: '⚖', pos: '平衡判断', key: '公平 · 因果 · 清醒', meaning: '需要更客观地看待问题。越诚实面对原因，越容易得到平衡的结果。' },
  { title: '星星', symbol: '☆', pos: '希望疗愈', key: '希望 · 灵感 · 疗愈', meaning: '你的能量正在恢复。继续相信那一点光，它会带你走过长夜。' }
];

let arCards = [];
let hands = null;
let started = false;
let markerVisible = false;
let arVideo = null;
let processingHands = false;
let mirrorHand = true;
let hoveredIndex = -1;
let holdIndex = -1;
let holdStartedAt = 0;
let selected = [];
let selectedCardIndices = new Set();
let busy = false;
let particles = [];
let tmpVector = null;

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function fakeLoading() {
  let progress = 0;
  const texts = ['正在连接星象牌阵……', '正在唤醒 AR 祭坛……', '正在洗入塔罗牌组……', '正在准备手势识别……', '准备开启占卜。'];
  const timer = setInterval(() => {
    progress += Math.random() * 12 + 5;
    if (progress >= 100) progress = 100;
    loadingBar.style.width = `${progress}%`;
    loadingText.textContent = texts[Math.min(texts.length - 1, Math.floor(progress / 24))];
    if (progress >= 100) {
      clearInterval(timer);
      enterBtn.disabled = false;
      enterBtn.textContent = '进入 AR 占卜';
      loadingText.textContent = '请允许摄像头权限，并准备 Hiro Marker。';
    }
  }, 190);
}

function leaveLoader() {
  loader.classList.add('is-leaving');
  setTimeout(() => loader.classList.remove('is-active'), 700);
}

function setStatus(text, badge = text) {
  statusText.textContent = text;
  debugBadge.textContent = badge;
}

function createArDeck() {
  arCardsRoot.innerHTML = '';
  arCards = [];
  const center = (DECK_COUNT - 1) / 2;
  for (let i = 0; i < DECK_COUNT; i++) {
    const offset = i - center;
    const angle = offset * 5.4;
    const x = offset * 0.145;
    const z = -0.10 - Math.abs(offset) * 0.012;
    const y = 0.055 + Math.abs(offset) * 0.0015;

    const card = document.createElement('a-entity');
    card.setAttribute('id', `arCard${i}`);
    card.setAttribute('data-index', String(i));
    card.setAttribute('position', `${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`);
    card.setAttribute('rotation', `-90 0 ${angle.toFixed(2)}`);
    card.setAttribute('scale', '1 1 1');

    const halo = document.createElement('a-plane');
    halo.setAttribute('width', '0.46');
    halo.setAttribute('height', '0.68');
    halo.setAttribute('position', '0 0 -0.006');
    halo.setAttribute('material', 'src: #haloTexture; transparent: true; opacity: 0.0; side: double; shader: flat; depthWrite: false');

    const plane = document.createElement('a-plane');
    plane.setAttribute('class', 'card-plane');
    plane.setAttribute('width', '0.31');
    plane.setAttribute('height', '0.50');
    plane.setAttribute('position', '0 0 0');
    plane.setAttribute('material', 'src: #cardBack; transparent: true; side: double; shader: flat; depthWrite: true');

    card.appendChild(halo);
    card.appendChild(plane);
    arCardsRoot.appendChild(card);
    arCards.push({
      index: i,
      entity: card,
      plane,
      halo,
      base: { x, y, z, angle },
      screen: { x: -9999, y: -9999, visible: false }
    });
  }
}

function updateCounter() {
  drawCountEl.textContent = String(selected.length);
}

function resetHold() {
  holdIndex = -1;
  holdStartedAt = 0;
  holdLabel.textContent = '';
  fingerOrb.style.setProperty('--progress', '0deg');
  arCards.forEach(card => {
    if (!selectedCardIndices.has(card.index)) {
      card.halo.setAttribute('material', 'src: #haloTexture; transparent: true; opacity: 0.0; side: double; shader: flat; depthWrite: false');
    }
  });
}

function setHovered(index) {
  hoveredIndex = index;
  arCards.forEach(card => {
    const active = card.index === index && !selectedCardIndices.has(card.index) && !busy;
    card.halo.setAttribute('material', `src: #haloTexture; transparent: true; opacity: ${active ? '0.82' : '0.0'}; side: double; shader: flat; depthWrite: false`);
  });
}

function projectArCards() {
  if (!sceneEl.camera || !markerVisible) return;
  if (!tmpVector && window.THREE) tmpVector = new THREE.Vector3();
  if (!tmpVector) return;

  arCards.forEach(card => {
    card.entity.object3D.getWorldPosition(tmpVector);
    tmpVector.project(sceneEl.camera);
    const x = (tmpVector.x + 1) / 2 * window.innerWidth;
    const y = (-tmpVector.y + 1) / 2 * window.innerHeight;
    const visible = tmpVector.z > -1 && tmpVector.z < 1 && x >= -80 && x <= window.innerWidth + 80 && y >= -80 && y <= window.innerHeight + 80;
    card.screen.x = x;
    card.screen.y = y;
    card.screen.visible = visible;
  });
}

function getCardNearPoint(x, y) {
  if (!markerVisible || busy) return -1;
  projectArCards();
  let best = -1;
  let bestD = Infinity;
  arCards.forEach(card => {
    if (selectedCardIndices.has(card.index) || !card.screen.visible) return;
    const d = Math.hypot(x - card.screen.x, y - card.screen.y);
    if (d < bestD) {
      bestD = d;
      best = card.index;
    }
  });
  return bestD <= SELECT_RADIUS_PX ? best : -1;
}

function pickTarot() {
  const used = new Set(selected.map(item => item.title));
  const pool = tarotPool.filter(item => !used.has(item.title));
  return pool[Math.floor(Math.random() * pool.length)];
}

function fillSlot(slotIndex, tarot) {
  const labels = ['过去', '现在', '未来'];
  const slot = slots[slotIndex];
  slot.classList.add('filled');
  slot.innerHTML = `<div class="slot-card"><b>${tarot.symbol}</b><em>${labels[slotIndex]}<br>${tarot.title}</em></div>`;
}

function chooseCard(index) {
  if (busy || selected.length >= NEED_COUNT || selectedCardIndices.has(index)) return;
  busy = true;
  resetHold();
  setHovered(index);

  const tarot = pickTarot();
  selected.push(tarot);
  selectedCardIndices.add(index);
  updateCounter();

  const card = arCards[index];
  const slotIndex = selected.length - 1;
  const frontId = `#front${String(tarotPool.indexOf(tarot)).padStart(2, '0')}`;
  setStatus(`已抽出第 ${selected.length} 张牌：「${tarot.title}」。`, '抽牌中');
  burst(card.screen.x, card.screen.y, 34);

  card.plane.setAttribute('material', `src: ${frontId}; transparent: true; side: double; shader: flat; depthWrite: true`);
  card.halo.setAttribute('material', 'src: #haloTexture; transparent: true; opacity: 1.0; side: double; shader: flat; depthWrite: false');
  card.entity.setAttribute('animation__lift', {
    property: 'position',
    to: `${(-0.36 + slotIndex * 0.36).toFixed(2)} 0.34 0.18`,
    dur: 760,
    easing: 'easeOutCubic'
  });
  card.entity.setAttribute('animation__turn', {
    property: 'rotation',
    to: `-58 0 ${(-10 + slotIndex * 10).toFixed(2)}`,
    dur: 760,
    easing: 'easeOutCubic'
  });
  card.entity.setAttribute('animation__scale', {
    property: 'scale',
    to: '1.24 1.24 1.24',
    dur: 760,
    easing: 'easeOutCubic'
  });

  setTimeout(() => {
    fillSlot(slotIndex, tarot);
    burstAtSlot(slotIndex);
  }, 620);

  setTimeout(() => {
    busy = false;
    if (selected.length < NEED_COUNT) {
      const left = NEED_COUNT - selected.length;
      setStatus(`还需要抽 ${left} 张。继续用食指停留选择下一张牌。`, '继续抽牌');
    } else {
      setStatus('三张牌已经抽齐，正在生成解读……', '生成解读');
      setTimeout(showReading, 900);
    }
  }, 1050);
}

function composeReading() {
  const [past, present, future] = selected;
  return `这组三牌牌阵显示：过去的「${past.title}」代表${past.pos}，它提示你：${past.meaning} 现在的「${present.title}」代表${present.pos}，说明你当下最需要看见的是：${present.meaning} 未来的「${future.title}」代表${future.pos}，它给你的方向是：${future.meaning} 整体来看，这次占卜的重点不是立刻得到一个绝对答案，而是看清自己正在经历的变化，并用更稳定的方式做出选择。`;
}

function showReading() {
  resultCards.innerHTML = selected.map((tarot, index) => {
    const labels = ['过去', '现在', '未来'];
    return `<div class="result-card"><span class="symbol">${tarot.symbol}</span><b>${labels[index]} · ${tarot.title}</b><em>${tarot.key}</em></div>`;
  }).join('');
  resultMeaning.textContent = composeReading();
  if (typeof resultDialog.showModal === 'function') resultDialog.showModal();
  else resultDialog.setAttribute('open', '');
  setStatus('三牌解读已生成。', '解读完成');
}

function resetReading() {
  selected = [];
  selectedCardIndices.clear();
  busy = false;
  hoveredIndex = -1;
  arCards.forEach(card => {
    const { x, y, z, angle } = card.base;
    card.entity.removeAttribute('animation__lift');
    card.entity.removeAttribute('animation__turn');
    card.entity.removeAttribute('animation__scale');
    card.entity.setAttribute('position', `${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`);
    card.entity.setAttribute('rotation', `-90 0 ${angle.toFixed(2)}`);
    card.entity.setAttribute('scale', '1 1 1');
    card.plane.setAttribute('material', 'src: #cardBack; transparent: true; side: double; shader: flat; depthWrite: true');
    card.halo.setAttribute('material', 'src: #haloTexture; transparent: true; opacity: 0.0; side: double; shader: flat; depthWrite: false');
  });
  slots.forEach((slot, i) => {
    slot.classList.remove('filled');
    slot.innerHTML = `<span>${['过去','现在','未来'][i]}</span>`;
  });
  updateCounter();
  resetHold();
  setStatus(markerVisible ? '请用食指指向 AR 牌面并停留 1.6 秒。' : '请把 Hiro Marker 放进摄像头画面。', markerVisible ? '等待手势' : '等待 marker');
}

function updateHold(index) {
  if (busy || selected.length >= NEED_COUNT) return;
  const now = performance.now();
  if (index < 0 || selectedCardIndices.has(index)) {
    resetHold();
    setHovered(-1);
    return;
  }
  setHovered(index);
  if (holdIndex !== index) {
    holdIndex = index;
    holdStartedAt = now;
  }
  const progress = Math.min(1, (now - holdStartedAt) / HOLD_MS);
  fingerOrb.style.setProperty('--progress', `${progress * 360}deg`);
  holdLabel.textContent = progress < 1 ? `${Math.ceil((1 - progress) * HOLD_MS / 100) / 10}s` : '抽牌';
  const card = arCards[index];
  card.halo.setAttribute('material', `src: #haloTexture; transparent: true; opacity: ${0.42 + progress * 0.58}; side: double; shader: flat; depthWrite: false`);
  if (progress >= 1) chooseCard(index);
}

function onHandsResults(results) {
  if (!started) return;
  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    const hand = results.multiHandLandmarks[0];
    const indexTip = hand[8];
    const x = (mirrorHand ? (1 - indexTip.x) : indexTip.x) * window.innerWidth;
    const y = indexTip.y * window.innerHeight;
    fingerOrb.classList.add('is-visible');
    fingerOrb.style.transform = `translate(${x}px, ${y}px)`;

    const index = getCardNearPoint(x, y);
    if (!markerVisible) {
      setStatus('已识别到手势，但还没有识别到 Hiro Marker。', '等待 marker');
      resetHold();
      return;
    }
    if (index >= 0) {
      setStatus('保持食指不要移动，光圈蓄满后抽牌。', '停留确认');
      updateHold(index);
    } else {
      setStatus(selected.length < NEED_COUNT ? '请把食指靠近 AR 塔罗牌。' : '三张牌已抽齐。', selected.length < NEED_COUNT ? '寻找牌面' : '完成');
      resetHold();
      setHovered(-1);
    }
  } else {
    fingerOrb.classList.remove('is-visible');
    if (markerVisible && selected.length < NEED_COUNT) setStatus('请伸出食指，指向 AR 牌面。', '等待手势');
    resetHold();
    setHovered(-1);
  }
}

function waitForArVideo(timeout = 10000) {
  const start = performance.now();
  return new Promise((resolve, reject) => {
    const timer = setInterval(() => {
      const videos = [...document.querySelectorAll('video')];
      const candidate = videos.find(v => v.videoWidth > 0 || v.srcObject);
      if (candidate) {
        clearInterval(timer);
        resolve(candidate);
      }
      if (performance.now() - start > timeout) {
        clearInterval(timer);
        reject(new Error('没有找到 AR.js 摄像头 video。'));
      }
    }, 220);
  });
}

async function startHandTrackingFromArVideo() {
  try {
    arVideo = await waitForArVideo();
    hands = new Hands({ locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.58,
      minTrackingConfidence: 0.58
    });
    hands.onResults(onHandsResults);
    setStatus('请把 Hiro Marker 放进摄像头画面。', '等待 marker');
    handLoop();
  } catch (err) {
    console.error(err);
    setStatus('手势识别启动失败。可以先用“演示抽三张”展示流程。', '手势失败');
  }
}

async function handLoop() {
  if (!started || !hands || !arVideo) return;
  if (!processingHands && arVideo.readyState >= 2) {
    processingHands = true;
    try { await hands.send({ image: arVideo }); }
    catch (err) { console.warn('hands.send failed', err); }
    processingHands = false;
  }
  requestAnimationFrame(handLoop);
}

function burst(x, y, count = 22) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    x = window.innerWidth / 2;
    y = window.innerHeight / 2;
  }
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6 - 1.2,
      life: 1,
      size: Math.random() * 3 + 1.6
    });
  }
}

function burstAtSlot(slotIndex) {
  const r = slots[slotIndex].getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, 24);
}

function drawParticles() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  particles = particles.filter(p => p.life > 0.02);
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.025;
    p.life *= 0.965;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 230, 143, ${p.life})`;
    ctx.shadowColor = 'rgba(255, 225, 120, .9)';
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.shadowBlur = 0;
  });
  requestAnimationFrame(drawParticles);
}

function demoDrawThree() {
  if (busy) return;
  resetReading();
  const choices = [];
  while (choices.length < 3) {
    const n = Math.floor(Math.random() * DECK_COUNT);
    if (!choices.includes(n)) choices.push(n);
  }
  let i = 0;
  const next = () => {
    if (i >= choices.length) return;
    chooseCard(choices[i]);
    i += 1;
    if (i < choices.length) setTimeout(next, 1250);
  };
  next();
}

function closeDialog() {
  if (resultDialog.open && typeof resultDialog.close === 'function') resultDialog.close();
  else resultDialog.removeAttribute('open');
}

enterBtn.addEventListener('click', async () => {
  leaveLoader();
  started = true;
  setStatus('正在连接摄像头与手势识别……', '启动中');
  await startHandTrackingFromArVideo();
});

demoBtn.addEventListener('click', demoDrawThree);
resetBtn.addEventListener('click', resetReading);
mirrorBtn.addEventListener('click', () => {
  mirrorHand = !mirrorHand;
  mirrorBtn.textContent = `镜像手势：${mirrorHand ? '开' : '关'}`;
  setStatus(`手势镜像已${mirrorHand ? '开启' : '关闭'}。如果手指方向左右相反，就切换它。`, '镜像切换');
});
closeResult.addEventListener('click', closeDialog);
againBtn.addEventListener('click', () => { closeDialog(); resetReading(); });

markerEl.addEventListener('markerFound', () => {
  markerVisible = true;
  setStatus(started ? '已识别到 Hiro Marker。请用食指指向 AR 牌面并停留 1.6 秒。' : '已识别到 Hiro Marker。点击进入后开始手势抽牌。', 'marker 已识别');
});
markerEl.addEventListener('markerLost', () => {
  markerVisible = false;
  resetHold();
  setHovered(-1);
  setStatus('Marker 暂时丢失。请让摄像头看到完整 Hiro Marker。', 'marker 丢失');
});

sceneEl.addEventListener('loaded', () => {
  createArDeck();
});

drawParticles();
fakeLoading();
