import { CHARACTERS, LOCATIONS, CLUES, INITIAL_MESSAGES, NODES } from './story.js';
import { DetectiveAudio } from './audio.js';

const SAVE_KEY = 'pyatigorsk_detective_save_v1';
const DEADLINE_MIN = 23 * 60; // 23:00 — last cable car departs!

const audio = new DetectiveAudio();

// DOM references
const elBackdrop = document.getElementById('ambient-backdrop');
const elSceneBg = document.getElementById('scene-bg');
const elSceneFx = document.getElementById('scene-fx');
const elHotspots = document.getElementById('hotspots-layer');
const elTopBar = document.getElementById('top-bar');
const elLocBanner = document.getElementById('loc-banner');
const elLocName = document.getElementById('loc-name');
const elStatTime = document.getElementById('stat-time');
const elStatMoney = document.getElementById('stat-money');
const elStatRep = document.getElementById('stat-rep');
const elUnreadBadge = document.getElementById('unread-badge');
const elToast = document.getElementById('toast');
const elCharWrap = document.getElementById('char-wrap');
const elCharImg = document.getElementById('char-img');
const elCharName = document.getElementById('char-name');
const elCharRole = document.getElementById('char-role');
const elDialoguePanel = document.getElementById('dialogue-panel');
const elHotspotHint = document.getElementById('hotspot-hint');
const elSpeakerTag = document.getElementById('speaker-tag');
const elDialogueText = document.getElementById('dialogue-text');
const elChoicesList = document.getElementById('choices-list');

const elTitleScreen = document.getElementById('title-screen');
const elBtnPlay = document.getElementById('btn-play');
const elBtnContinue = document.getElementById('btn-continue');

const elEndingScreen = document.getElementById('ending-screen');
const elEndBadge = document.getElementById('end-badge');
const elEndTitle = document.getElementById('end-title');
const elEndSummary = document.getElementById('end-summary');
const elEndStats = document.getElementById('end-stats');
const elBtnReplay = document.getElementById('btn-replay');

const elPhoneModal = document.getElementById('phone-modal');
const elBtnPhone = document.getElementById('btn-phone');
const elClosePhone = document.getElementById('close-phone');
const elTabChats = document.getElementById('tab-chats');
const elTabClues = document.getElementById('tab-clues');
const elClueCount = document.getElementById('clue-count');
const elChatsView = document.getElementById('phone-chats-view');
const elCluesView = document.getElementById('phone-clues-view');

const elMapModal = document.getElementById('map-modal');
const elBtnMap = document.getElementById('btn-map');
const elCloseMap = document.getElementById('close-map');
const elMapVisual = document.getElementById('map-visual');
const elMapList = document.getElementById('map-list');
const elBtnSound = document.getElementById('btn-sound');

let state = createFreshState();
let typeTimer = null;
let toastTimer = null;

function createFreshState() {
  return {
    nodeId: 'start',
    locId: 'tsvetnik',
    timeMin: 20 * 60 + 20, // 20:20
    money: 1500,
    rep: 0,
    clues: [],
    flags: [],
    foundHotspots: [],
    messages: INITIAL_MESSAGES.map((m) => ({ ...m })),
    triggeredNodes: [],
  };
}

function formatTime(totalMin) {
  const h = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function loadSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.nodeId && NODES[parsed.nodeId]) return parsed;
  } catch {
    // ignore
  }
  return null;
}

function showToast(msg) {
  elToast.textContent = msg;
  elToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.add('hidden'), 3200);
}

function addClue(clueId, silent = false) {
  if (!clueId || state.clues.includes(clueId)) return;
  state.clues.push(clueId);
  audio.playClueFound();
  if (!silent && CLUES[clueId]) {
    showToast(`🔍 Улика: ${CLUES[clueId].title}`);
  }
}

function addFlag(flag) {
  if (flag && !state.flags.includes(flag)) state.flags.push(flag);
}

function addMessage(msg) {
  const exists = state.messages.some((m) => m.text === msg.text);
  if (exists) return;
  state.messages.push({ ...msg, time: formatTime(state.timeMin), unread: true });
  audio.playMessagePing();
  showToast(`💬 Новое сообщение: ${msg.sender}`);
}

function updateHUD() {
  elStatTime.textContent = formatTime(state.timeMin);
  elStatMoney.textContent = `${state.money.toLocaleString('ru-RU')} ₽`;
  elStatRep.textContent = state.rep;

  const unread = state.messages.filter((m) => m.unread).length;
  elUnreadBadge.textContent = unread;
  elUnreadBadge.classList.toggle('hidden', unread === 0);
  elClueCount.textContent = state.clues.length;

  const loc = LOCATIONS[state.locId];
  if (loc) {
    elLocName.textContent = loc.name;
    elSceneBg.style.backgroundImage = `url('${loc.bg}')`;
    elBackdrop.style.backgroundImage = `url('${loc.bg}')`;
    elSceneFx.className = `scene-fx fx-${loc.fx || 'none'}`;
  }
}

function typeDialogue(fullText, onDone) {
  clearInterval(typeTimer);
  elDialogueText.textContent = '';
  let idx = 0;
  let finished = false;

  const finishNow = () => {
    if (finished) return;
    finished = true;
    clearInterval(typeTimer);
    elDialogueText.textContent = fullText;
    if (onDone) onDone();
  };

  elDialogueText.onclick = finishNow;

  typeTimer = setInterval(() => {
    idx += 3;
    if (idx >= fullText.length) {
      finishNow();
    } else {
      elDialogueText.textContent = fullText.slice(0, idx);
    }
  }, 16);
}

function renderHotspots(node) {
  elHotspots.innerHTML = '';
  const activeSpots = (node.hotspots || []).filter((hs) => !state.foundHotspots.includes(hs.id));

  if (activeSpots.length > 0 && node.hotspotHint) {
    elHotspotHint.textContent = `🔍 ${node.hotspotHint}`;
    elHotspotHint.classList.remove('hidden');
  } else {
    elHotspotHint.classList.add('hidden');
  }

  for (const hs of activeSpots) {
    const btn = document.createElement('button');
    btn.className = 'hotspot';
    btn.style.left = `${hs.x}%`;
    btn.style.top = `${hs.y}%`;
    btn.innerHTML = `<div class="hotspot-ring">🔍</div><div class="hotspot-label">${hs.label}</div>`;
    btn.addEventListener('click', () => {
      state.foundHotspots.push(hs.id);
      if (hs.clue) addClue(hs.clue, true);
      showToast(`🔍 ${hs.toast}`);
      updateHUD();
      saveGame();
      renderHotspots(node);
      renderChoices(node);
    });
    elHotspots.appendChild(btn);
  }
}

function checkChoiceVisible(ch) {
  if (ch.reqClue && !state.clues.includes(ch.reqClue)) return false;
  if (ch.reqClue2 && !state.clues.includes(ch.reqClue2)) return false;
  if (ch.reqAnyClue && !ch.reqAnyClue.some((c) => state.clues.includes(c))) return false;
  if (ch.reqFlag && !state.flags.includes(ch.reqFlag)) return false;
  return true;
}

function renderChoices(node) {
  elChoicesList.innerHTML = '';

  if (node.isEnding) {
    const btn = document.createElement('button');
    btn.className = 'primary-btn';
    btn.textContent = 'ИТОГИ РАССЛЕДОВАНИЯ →';
    btn.addEventListener('click', () => showEndingCard(node));
    elChoicesList.appendChild(btn);
    return;
  }

  for (const ch of node.choices || []) {
    if (!checkChoiceVisible(ch)) continue;

    const btn = document.createElement('button');
    const isSpecial = Boolean(ch.reqClue || ch.reqAnyClue || ch.reqFlag);
    btn.className = `choice-btn${isSpecial ? ' special' : ''}`;

    const cantAfford = ch.cost && state.money < ch.cost;
    if (cantAfford) btn.disabled = true;

    let meta = '';
    if (ch.cost) meta = `-${ch.cost} ₽`;
    else if (isSpecial) meta = 'УЛИКА';

    btn.innerHTML = `<span>${ch.label}</span>${meta ? `<span class="choice-meta">${meta}</span>` : ''}`;

    btn.addEventListener('click', () => {
      audio.playTap();
      if (ch.effects) {
        if (ch.effects.money) state.money = Math.max(0, state.money + ch.effects.money);
        if (ch.effects.rep) state.rep += ch.effects.rep;
        if (ch.effects.time) state.timeMin += ch.effects.time;
      }
      if (ch.action === 'open_map') {
        openMap();
        return;
      }
      if (ch.next) {
        goToNode(ch.next);
      }
    });

    elChoicesList.appendChild(btn);
  }
}

function goToNode(nodeId) {
  // Check deadline before entering non-ending nodes (except kanatka finale itself)
  const target = NODES[nodeId];
  if (!target) return;

  if (!target.isEnding && nodeId !== 'kanatka_arrive' && state.timeMin >= DEADLINE_MIN) {
    goToNode('ending_timeout');
    return;
  }

  state.nodeId = nodeId;
  if (target.loc) state.locId = target.loc;

  // One-time node entry rewards/messages
  if (target.onEnter && !state.triggeredNodes.includes(nodeId)) {
    state.triggeredNodes.push(nodeId);
    if (target.onEnter.giveClue) addClue(target.onEnter.giveClue);
    if (target.onEnter.giveClue2) addClue(target.onEnter.giveClue2);
    if (target.onEnter.flag) addFlag(target.onEnter.flag);
    if (target.onEnter.flag2) addFlag(target.onEnter.flag2);
    if (target.onEnter.message) addMessage(target.onEnter.message);
  }

  // Character portrait
  if (target.char && CHARACTERS[target.char]) {
    const c = CHARACTERS[target.char];
    elCharImg.src = c.img;
    elCharName.textContent = c.name;
    elCharRole.textContent = c.role;
    elCharWrap.classList.remove('hidden');
  } else {
    elCharWrap.classList.add('hidden');
  }

  // Speaker badge
  if (target.speaker) {
    elSpeakerTag.textContent = target.speaker;
    elSpeakerTag.classList.remove('hidden');
  } else {
    elSpeakerTag.classList.add('hidden');
  }

  updateHUD();
  renderHotspots(target);
  elChoicesList.innerHTML = '';
  saveGame();

  typeDialogue(target.text, () => {
    renderChoices(target);
  });
}

function showEndingCard(node) {
  elEndBadge.textContent = node.endingBadge || '🏆 КОНЦОВКА';
  elEndTitle.textContent = node.endingTitle || 'ДЕЛО ЗАКРЫТО';
  elEndSummary.textContent = node.text;
  elEndStats.innerHTML = `
    <div>🕒 ${formatTime(state.timeMin)}</div>
    <div>🔍 Улик: ${state.clues.length}/${Object.keys(CLUES).length}</div>
    <div>⭐ Авторитет: ${state.rep}</div>
    <div>💵 ${state.money} ₽</div>
  `;
  elEndingScreen.classList.remove('hidden');
  localStorage.removeItem(SAVE_KEY);
}

// --- PHONE DRAWER ---
function openPhone(tab = 'chats') {
  audio.playTap();
  state.messages.forEach((m) => (m.unread = false));
  updateHUD();
  saveGame();

  elChatsView.innerHTML = '';
  for (const m of [...state.messages].reverse()) {
    const div = document.createElement('div');
    div.className = 'msg-bubble';
    div.innerHTML = `<div class="msg-head"><span>${m.sender}</span><span>${m.time}</span></div><div class="msg-text">${m.text}</div>`;
    elChatsView.appendChild(div);
  }

  elCluesView.innerHTML = '';
  if (state.clues.length === 0) {
    elCluesView.innerHTML = `<div class="msg-bubble"><div class="msg-text" style="opacity:0.7">Пока нет улик. Осматривай светящиеся точки на локациях и общайся с местными!</div></div>`;
  } else {
    for (const cid of state.clues) {
      const c = CLUES[cid];
      if (!c) continue;
      const card = document.createElement('div');
      card.className = 'clue-card';
      card.innerHTML = `<div class="clue-icon">${c.icon}</div><div><div class="clue-title">${c.title}</div><div class="clue-desc">${c.desc}</div></div>`;
      elCluesView.appendChild(card);
    }
  }

  setPhoneTab(tab);
  elPhoneModal.classList.remove('hidden');
}

function setPhoneTab(tab) {
  elTabChats.classList.toggle('active', tab === 'chats');
  elTabClues.classList.toggle('active', tab === 'clues');
  elChatsView.classList.toggle('hidden', tab !== 'chats');
  elCluesView.classList.toggle('hidden', tab !== 'clues');
}

// --- MAP DRAWER ---
function isKanatkaUnlocked() {
  return state.flags.includes('kanatka_unlocked') || state.clues.length >= 3;
}

function travelTo(locId) {
  const loc = LOCATIONS[locId];
  if (!loc) return;
  if (locId === state.locId) {
    elMapModal.classList.add('hidden');
    return;
  }

  const useTaxi = state.money >= loc.taxiCost;
  if (useTaxi) {
    state.money -= loc.taxiCost;
    state.timeMin += loc.travelMin;
    showToast(`🚕 Артур подвёз до: ${loc.short} (-${loc.taxiCost} ₽)`);
  } else {
    // Never softlock player if out of cash — walk instead (+12 extra min)
    state.timeMin += loc.travelMin + 12;
    showToast(`🚶 Пешком до: ${loc.short} (+${loc.travelMin + 12} мин)`);
  }
  audio.playDriveTransition();
  elMapModal.classList.add('hidden');
  goToNode(loc.entryNode);
}

function openMap() {
  audio.playTap();

  // Render map pins
  elMapVisual.querySelectorAll('.map-pin').forEach((p) => p.remove());
  elMapList.innerHTML = '';

  const order = ['tsvetnik', 'galereya', 'vershina', 'vanny', 'kanatka'];
  for (const id of order) {
    const loc = LOCATIONS[id];
    const isCurrent = state.locId === id;
    const isLocked = id === 'kanatka' && !isKanatkaUnlocked();
    const isDone = state.flags.includes(`${id}_done`);

    const pin = document.createElement('button');
    pin.className = `map-pin${isCurrent ? ' current' : ''}${isDone ? ' done' : ''}`;
    pin.style.left = `${loc.x}%`;
    pin.style.top = `${loc.y}%`;
    pin.textContent = `${isLocked ? '🔒 ' : isDone ? '✓ ' : ''}${loc.short}`;
    if (!isLocked) pin.addEventListener('click', () => travelTo(id));
    elMapVisual.appendChild(pin);

    const item = document.createElement('button');
    item.className = 'map-item';
    if (isLocked || isCurrent) item.disabled = true;

    const costText = isCurrent
      ? 'ВЫ ЗДЕСЬ'
      : isLocked
      ? 'НУЖНА ЗАЦЕПКА'
      : state.money >= loc.taxiCost
      ? `🚕 ${loc.taxiCost} ₽\n+${loc.travelMin} мин`
      : `🚶 Бесплатно\n+${loc.travelMin + 12} мин`;

    item.innerHTML = `
      <div>
        <div class="map-item-name">${isDone ? '✅ ' : isLocked ? '🔒 ' : '📍 '}${loc.name}</div>
        <div class="map-item-desc">${isLocked ? 'Найди флешку на Бесстыжих ваннах или 3 улики' : loc.desc}</div>
      </div>
      <div class="map-item-cost">${costText.replace('\n', '<br/>')}</div>
    `;
    item.addEventListener('click', () => travelTo(id));
    elMapList.appendChild(item);
  }

  elMapModal.classList.remove('hidden');
}

// --- BOOT & EVENTS ---
function startSession(loadedState = null) {
  audio.unlock();
  audio.playTap();
  state = loadedState || createFreshState();
  elTitleScreen.classList.add('hidden');
  elEndingScreen.classList.add('hidden');
  elTopBar.classList.remove('hidden');
  elLocBanner.classList.remove('hidden');
  elDialoguePanel.classList.remove('hidden');
  goToNode(state.nodeId);
}

// Initial title screen background
elSceneBg.style.backgroundImage = `url('./art/bg_tsvetnik.jpg')`;
elBackdrop.style.backgroundImage = `url('./art/bg_tsvetnik.jpg')`;

const saved = loadSavedGame();
if (saved && saved.nodeId !== 'start') {
  elBtnContinue.classList.remove('hidden');
}

elBtnPlay.addEventListener('click', () => startSession(null));
elBtnContinue.addEventListener('click', () => startSession(saved));
elBtnReplay.addEventListener('click', () => startSession(null));

elBtnPhone.addEventListener('click', () => openPhone('chats'));
elClosePhone.addEventListener('click', () => elPhoneModal.classList.add('hidden'));
elTabChats.addEventListener('click', () => setPhoneTab('chats'));
elTabClues.addEventListener('click', () => setPhoneTab('clues'));

elBtnMap.addEventListener('click', openMap);
elCloseMap.addEventListener('click', () => elMapModal.classList.add('hidden'));

elBtnSound.addEventListener('click', () => {
  audio.unlock();
  const on = audio.toggle();
  elBtnSound.textContent = on ? '🔊' : '🔇';
});
