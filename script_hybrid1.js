// =============================
// script_final.js
// Cyber Vault — Full merged: original gameplay + hybrid drag&click + intro typing + events + shop
// =============================
console.log("Cyber Vault FINAL script loaded");

// =====================
// CONFIG
// =====================
const LEVEL_COUNT = 5;
const TURNS_PER_REWARD = 3;
const MAX_ENERGY = 5;
const MAX_HAND = 7;
const UPGRADE_POWER = 3;
const ATTACK_DIVISOR = 10;
const SHOP_EVERY_N_TURNS = 1/0;

// =====================
// STATE
// =====================
const state = {
  deck: [], hand: [], discard: [],
  turn: 1, trace: 0, traceMax: 100,
  energy: MAX_ENERGY, credits: 0,
  level: 1, levelCount: LEVEL_COUNT,
  target: { nodes: [], securityLevel: 2, baseSecurity: 2 },
  coreHP: 100, coreUnlocked: false,
  drawUsed: false,
  musicStarted: false
};

// =====================
// DOM helpers & cached els
// =====================
const $ = id => document.getElementById(id);
const el = {
  trace: $("traceVal"),
  traceMax: $("traceMax"),
  energy: $("energyVal"),
  credits: $("creditsVal"),
  deckCount: $("deckCount"),
  discardCount: $("discardCount"),
  hand: $("hand"),
  nodeGrid: $("nodeGrid"),
  log: $("log"),
  mapBar: $("mapBar"),
  mapLabel: $("mapLabel"),
  rewardModal: $("rewardModal"),
  rewardGrid: $("rewardGrid"),
  eventPopup: $("eventPopup"),
  eventTitle: $("eventTitle"),
  eventChoices: $("eventChoices"),
  shopPopup: $("shopPopup"),
  shopChoices: $("shopChoices"),
  introModal: $("introModal"),
  typeTarget: $("typeTarget"),
  bgMusic: $("bgMusic"),
  skipReward: $("skipReward"),
  openShopBtn: $("openShopBtn"),
  btnDraw: $("btnDraw"),
  btnEnd: $("btnEnd"),
  restartBtn: $("restartBtn"),
  tutorialBtn: $("tutorialBtn"),
  tutorialClose: $("tutorialClose"),
  endingModal: $("endingModal"),
  endingClose: $("endingClose"),
  coreBox: $("coreBox"),
  coreHP: $("core-hp")
};

// safe getter
function safeEl(id){ return document.getElementById(id) || null; }

// =====================
// UTIL
// =====================
function logMessage(msg){
  // keep one log area, prepend new entries
  if(!el.log) {
    console.log("[LOG]", msg);
    return;
  }
  const d = document.createElement('div');
  d.textContent = msg;
  el.log.insertBefore(d, el.log.firstChild);
}
function clone(x){ return JSON.parse(JSON.stringify(x)); }
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } }

// =====================5
// MASTER CARD DEFINITIONS
// =====================
const MASTER = [
  { id:'inject', name:'Inject', type:'attack', power:8, cost:1, desc:'  Atk 8 + trace 2 (cost 1)' },
  { id:'exploit', name:'Exploit', type:'attack', power:14, cost:1, trace:5, desc:'  Atk 14 + trace 5 (cost 1)' },
  { id:'breach', name:'Breach', type:'attack', power:18, cost:2, trace:7, desc:'  Atk 18 + trace 7 (cost 2)' },
  { id:'zero', name:'Zero-day', type:'special', power:30, cost:3, trace:12, desc:'  Atk 30 + trace 12 (cost 3)' },
  { id:'mask', name:'Masking', type:'defense', cost:1, effect:'reduce_trace', traceReduce:15, desc:' -15 trace (cost 1)' },
 // { id:'scan', name:'Scan', type:'utility', cost:1, effect:'reveal', desc:'Scan — -1 security (cost 1)' },
  { id:'fork', name:'Fork Bomb', type:'attack&defense', cost:3, power:20, effect:'reduce_trace&attack', traceReduce:10, desc:'Atk 20,-10 trace (cost 3)' }
];
function findMaster(id){ return MASTER.find(m=>m.id===id); }

// =====================
// DECK & LEVEL SETUP
// =====================
function setupInitialDeck(){
  state.deck = [];
  for(let i=0;i<6;i++) state.deck.push(clone(findMaster('inject')));
  for(let i=0;i<4;i++) state.deck.push(clone(findMaster('exploit')));
  for(let i=0;i<2;i++) state.deck.push(clone(findMaster('breach')));
  state.deck.push(clone(findMaster('zero')));
  for(let i=0;i<2;i++) state.deck.push(clone(findMaster('mask')));
  shuffle(state.deck);
  state.discard = [];
}

function generateLevel(level){
  const count = 3 + Math.min(3, Math.floor(level/2));
  const types = ['standard','firewall','data','counter','adaptive'];
  const nodes = [];
  for(let i=0;i<count;i++){
    const t = types[Math.floor(Math.random()*types.length)];
    let base = 8 + level*4 + i*2;
    if(t==='firewall') base = Math.floor(base*1.2);
    if(t==='adaptive') base = Math.floor(base*1.3);
    nodes.push({ id:i, name: `${t.charAt(0).toUpperCase()+t.slice(1)} Node ${i+1}`, type: t, integrity: base, defended:true });
  }
  state.target.nodes = nodes;
  state.target.securityLevel = 2 + Math.floor(level/2);
  state.target.baseSecurity = state.target.securityLevel;
  state.coreUnlocked = false;
  logMessage(`Generated Level ${level} — ${nodes.length} nodes (security ${state.target.securityLevel})`);
}

// =====================
// RENDER & UI
// =====================
let dragPayload = null;
let selectedNode = null;

function updateUI(){
  if(el.trace) el.trace.textContent = state.trace;
  if(el.traceMax) el.traceMax.textContent = state.traceMax;
  if(el.energy) el.energy.textContent = state.energy;
  if(el.credits) el.credits.textContent = state.credits;
  if(el.deckCount) el.deckCount.textContent = state.deck.length;
  if(el.discardCount) el.discardCount.textContent = state.discard.length;
  if(el.mapLabel) el.mapLabel.textContent = `Level ${state.level}/${state.levelCount}`;
  renderNodes();
  renderHand();
  renderMap();
  if(el.btnDraw) el.btnDraw.disabled = state.drawUsed;
  if(el.coreHP) el.coreHP.textContent = `Core HP: ${state.coreHP}`;
}

function renderMap(){
  if(!el.mapBar) return;
  el.mapBar.innerHTML = '';
  for(let i=1;i<=state.levelCount;i++){
    const n = document.createElement('div'); n.className='mapnode'; n.textContent = i;
    if(i < state.level) n.classList.add('done');
    if(i === state.level) n.classList.add('active');
    el.mapBar.appendChild(n);
  }
}

function renderNodes(){
  if(!el.nodeGrid) return;
  el.nodeGrid.innerHTML = '';
  (state.target.nodes||[]).forEach((n,i)=>{
    const card = document.createElement('div'); card.className='node-card';
    if(n.integrity<=0) card.classList.add('dead');
    if(selectedNode && selectedNode === n) card.classList.add('selected');
    card.innerHTML = `<div style="font-weight:700">${n.name}</div><div class="muted">${n.type}</div><div>Integrity: ${n.integrity}</div>`;
    // drag over / drop
    card.addEventListener('dragover', e=>{ if(n.integrity>0){ e.preventDefault(); card.classList.add('hovered'); }});
    card.addEventListener('dragleave', ()=> card.classList.remove('hovered'));
    card.addEventListener('drop', e=>{ e.preventDefault(); card.classList.remove('hovered'); if(!dragPayload) return; handleCardOnNode(dragPayload.card, i); dragPayload=null; updateUI(); });
    // click select
    card.addEventListener('click', ()=>{ if(n.integrity>0){ selectedNode=n; logMessage(`Targeting ${n.name}`); updateUI(); }});
    el.nodeGrid.appendChild(card);
  });

  // core when nodes cleared
  if((state.target.nodes||[]).length === 0){
    state.coreUnlocked = true;
    const coreCard = document.createElement('div'); coreCard.className='node-card';
    coreCard.style.border = state.coreUnlocked ? '2px solid lime' : '2px solid gray';
    coreCard.innerHTML = `<div style="font-weight:700">CORE</div><div>${state.coreHP}/100</div>`;
    coreCard.addEventListener('dragover', e=>{ if(state.coreUnlocked){ e.preventDefault(); coreCard.classList.add('hovered'); }});
    coreCard.addEventListener('dragleave', ()=> coreCard.classList.remove('hovered'));
    coreCard.addEventListener('drop', e=>{ e.preventDefault(); coreCard.classList.remove('hovered'); if(!dragPayload) return; handleCardOnCore(dragPayload.card); dragPayload=null; updateUI(); });
    coreCard.addEventListener('click', ()=>{ if(state.coreUnlocked){ selectedNode = {name:'CORE'}; logMessage('Targeting CORE'); updateUI(); } else logMessage('Core masih terkunci'); });
    el.nodeGrid.appendChild(coreCard);
  } else {
    state.coreUnlocked = false;
  }
}

function renderHand(){
  if(!el.hand) return;
  el.hand.innerHTML = '';
  state.hand.forEach((c, idx)=>{
    const d = document.createElement('div'); d.className='card'; d.draggable = true;
    d.innerHTML = `<div class="title">${c.name}</div><div class="muted">${c.desc||''}</div><div class="cost">⚡${c.cost||0}</div>`;
    // dragstart
    d.addEventListener('dragstart', (e)=>{
      dragPayload = { card: c, index: idx };
      d.classList.add('dragging');
      try{ e.dataTransfer.setData('text/plain','card'); }catch(e){}
    });
    d.addEventListener('dragend', ()=>{
      d.classList.remove('dragging');
      dragPayload = null;
    });
    // click fallback
    d.addEventListener('click', ()=> playCardByClick(idx));
    el.hand.appendChild(d);
  });
  const hi = $('hand-info'); if(hi) hi.textContent = `Hand: ${state.hand.length} | Turn: ${state.turn}`;
}

// =====================
// DRAW mechanics
// =====================
function draw(n=1){
  if(state.drawUsed){ logMessage('Draw sudah dipakai di turn ini.'); return; }
  for(let i=0;i<n;i++){
    if(state.hand.length >= MAX_HAND){ logMessage('Hand penuh'); break; }
    if(state.deck.length === 0){
      if(state.discard.length > 0){ state.deck = state.discard.splice(0); shuffle(state.deck); logMessage('Deck dikocok dari discard'); }
      else { logMessage('Deck & discard kosong'); break; }
    }
    const c = state.deck.pop();
    if(c) state.hand.push(c);
  }
  state.drawUsed = true;
  updateUI();
}

function drawTo(count){
  while(state.hand.length < count){
    if(state.deck.length === 0){
      if(state.discard.length>0){ state.deck = state.discard.splice(0); shuffle(state.deck); }
      else break;
    }
    const c = state.deck.pop();
    if(!c) break;
    state.hand.push(c);
    if(state.hand.length >= MAX_HAND) break;
  }
  updateUI();
}

// =====================
// TRACE helper (keamanan berhubungan dengan security level)
// =====================
function computeTraceAdd(card){
  const base = (typeof card.trace === 'number') ? card.trace : Math.max(2, Math.floor((card.power||0)/40));
  const sec = state.target && state.target.securityLevel ? state.target.securityLevel : 1;
  const baseSec = state.target && state.target.baseSecurity ? state.target.baseSecurity : sec;
  const factor = 0.75 + 0.25 * (sec / Math.max(1, baseSec));
  return Math.max(0, Math.round(base * factor));
}

// =====================
// CARD RESOLUTION: node & core
// =====================
function handleCardOnNode(card, nodeIndex){
    if((card.cost||0) > state.energy){
        logMessage('Energi tidak cukup');
        return;
    }

    const node = state.target.nodes[nodeIndex];
    if(!node) return;

    // --- MULTI TYPE SUPPORT ---
    const types = card.type.split("&");       // contoh → ["attack","defense"]
    const effects = (card.effect||"").split("&");

    // ========== ATTACK ==========
    if(types.includes("attack")){
        const dmg = Math.floor(card.power || 0);
        node.integrity = Math.max(0, node.integrity - dmg);

        const traceAdd = computeTraceAdd(card);
        state.trace += traceAdd;

        logMessage(`${card.name} -> ${node.name} -${dmg} integrity. Trace +${traceAdd}`);

        if(node.integrity === 0){
            const reward = 10 + Math.floor(state.level * 3);
            state.credits += reward;
            logMessage(`Node destroyed: +${reward}₵`);
        }
    }
   
    // ===== SPECIAL (treated as strong attack) =====
if(types.includes("special")){
    const dmg = Math.floor(card.power || 0);
    node.integrity = Math.max(0, node.integrity - dmg);

    const traceAdd = computeTraceAdd(card);
    state.trace += traceAdd;

    logMessage(`${card.name} (SPECIAL) -> ${node.name} -${dmg} integrity. Trace +${traceAdd}`);

    if(node.integrity === 0){
        const reward = 10 + Math.floor(state.level * 3);
        state.credits += reward;
        logMessage(`Node destroyed: +${reward}₵`);
    }
}


    // ========== DEFENSE ==========
    if(types.includes("defense") && effects.includes("reduce_trace")){
        const reduce = card.traceReduce || 10;
        state.trace = Math.max(0, state.trace - reduce);
        logMessage(`${card.name}: Trace -${reduce}`);
    }

    // ========== UTILITY ==========
    if(types.includes("utility") && effects.includes("reveal")){
        state.target.securityLevel = Math.max(1, state.target.securityLevel - 1);
        logMessage('Scan: security -1');
    }

    // kalau tidak ada efek sama sekali untuk node
    if(
   !types.includes("attack") &&
   !types.includes("special") &&
   !effects.includes("reduce_trace") &&
   !effects.includes("reveal")
){
    logMessage('Kartu tidak punya efek yang cocok untuk node.');
    return;
}


    // biaya energi & buang ke discard
    state.energy = Math.max(0, state.energy - (card.cost||0));

    const idx = state.hand.indexOf(card);
    if(idx >= 0) state.hand.splice(idx,1);

    state.discard.push(card);

    // remove dead nodes
    state.target.nodes = state.target.nodes.filter(n=>n.integrity > 0);

    updateUI();
    checkLevelState();
}


function handleCardOnCore(card){
    if(!state.coreUnlocked){
        logMessage('Core masih terlindungi');
        return;
    }

    if((card.cost||0) > state.energy){
        logMessage('Energi tidak cukup');
        return;
    }

    // MULTI TYPE (sama seperti Node)
    const types = card.type.split("&");
    const effects = (card.effect||"").split("&");

    // ========== ATTACK & SPECIAL ==========
    if(types.includes("attack") || types.includes("special")){
        const dmg = Math.floor(card.power || 0);
        state.coreHP = Math.max(0, state.coreHP - dmg);

        const traceAdd = computeTraceAdd(card);
        state.trace += traceAdd;

        logMessage(`${card.name} -> CORE -${dmg} HP. Trace +${traceAdd}`);

        // bonus sedikit kredit (optional, tetap dipertahankan)
        state.credits += Math.max(0, Math.floor(dmg/3));
    }

    // ========== DEFENSE ==========
    if(types.includes("defense") && effects.includes("reduce_trace")){
        const reduce = card.traceReduce || 10;
        state.trace = Math.max(0, state.trace - reduce);
        logMessage(`${card.name} -> CORE: Trace -${reduce}`);
    }

    // ========== UTILITY ==========
    if(types.includes("utility") && effects.includes("reveal")){
        state.target.securityLevel = Math.max(1, state.target.securityLevel - 1);
        logMessage('Scan CORE: Security -1');
    }

    // Kalau kartu tidak punya efek valid
    if(
      !types.includes("attack") &&
      !types.includes("special") &&
      !effects.includes("reduce_trace") &&
      !effects.includes("reveal")
    ){
        logMessage('Kartu ini tidak punya efek yang cocok di core.');
        return;
    }

    // konsumsikan energi & pindahkan kartu ke discard
    state.energy -= (card.cost||0);
    const idx = state.hand.indexOf(card);
    if(idx >= 0) state.hand.splice(idx, 1);
    state.discard.push(card);

    updateUI();
    checkLevelState();
}

// click fallback
function playCardByClick(handIdx){
  const card = state.hand[handIdx]; if(!card) return;
  if(!selectedNode){ logMessage('Pilih target (klik node/core) atau drag kartu ke target'); return; }
  if(selectedNode.name === 'CORE'){ handleCardOnCore(card); } else {
    const nodeIndex = state.target.nodes.indexOf(selectedNode);
    if(nodeIndex >= 0) handleCardOnNode(card, nodeIndex); else logMessage('Target tidak valid');
  }
}

// =====================
// TURN & AI
// =====================
function endTurn(){
  logMessage('— End Turn —');
  if(state.hand.length > 0){ state.discard.push(...state.hand); state.hand = []; }

  // trace increases each end turn (pressure)
  const traceInc = 8 + Math.floor(state.level/2);
  state.trace += traceInc;
  logMessage(`AI patroli: Trace +${traceInc}`);

  // SHOP spawn every N turns (auto open)
  if(state.turn % SHOP_EVERY_N_TURNS === 0){
    openShop();
    // after shop is handled, turn continuation is performed when shop closed (shop close does not auto-advance turn)
    // We return here so the player interacts with shop first.
    return;
  }

  // REWARD check
  if(state.turn % TURNS_PER_REWARD === 0){
    presentReward();
    return;
  }

  aiTurn();

  state.turn++;
  state.drawUsed = false;
  state.energy = MAX_ENERGY;
  drawTo(5);
  updateUI();
  checkLoseWin();
}

function aiTurn(){
  // small credit find
  if(Math.random() > 0.7){ const c = 5 + Math.floor(Math.random()*6); state.credits += c; logMessage(`Found loose data: +${c}₵`); }
  // AI hits random node sometimes
  if((state.target.nodes||[]).length > 0 && Math.random() > 0.42){
    const n = state.target.nodes[Math.floor(Math.random()*state.target.nodes.length)];
    const dmg = Math.floor(1 + Math.random()*4);
    n.integrity = Math.max(0, n.integrity - dmg);
    logMessage(`AI menyerang: ${n.name} -${dmg}`);
    if(n.integrity === 0){ const reward = 8 + Math.floor(state.level*2); state.credits += reward; logMessage(`Node dihancurkan AI: +${reward}₵`); }
    state.target.nodes = state.target.nodes.filter(u=>u.integrity>0);
  } else if((state.target.nodes||[]).length === 0 && state.coreHP > 0){
    if(Math.random() > 0.7){ const repair = Math.floor(1 + Math.random()*3); state.coreHP = Math.min(100, state.coreHP + repair); logMessage(`AI memperbaiki core +${repair}`); }
  }
  updateUI();
}

// =====================
// REWARDS & UPGRADES
// =====================
function presentReward(){
  if(!el.rewardGrid || !el.rewardModal) return;
  el.rewardGrid.innerHTML = '';
  el.rewardModal.classList.remove('hidden');

  // upgrade option pool
  const poolIds = [...state.deck,...state.hand,...state.discard].map(c=>c.id).filter(Boolean);
  const chosenId = poolIds.length ? poolIds[Math.floor(Math.random()*poolIds.length)] : MASTER[Math.floor(Math.random()*MASTER.length)].id;
  const masterTpl = MASTER.find(m=>m.id===chosenId) || MASTER[0];

  // upgrade choice
  const up = document.createElement('div'); up.className='reward-card';
  up.innerHTML = `<div style="font-weight:700">Upgrade Permanen: ${masterTpl.name}</div><div class="muted">Semua ${masterTpl.name} +${UPGRADE_POWER} power (permanen).</div><div style="margin-top:6px"><button class="button" id="applyUpgradeBtn">Pilih Upgrade</button></div>`;
  el.rewardGrid.appendChild(up);

  // three card picks
  const opts = [];
  for(let i=0;i<3;i++) opts.push(clone(MASTER[Math.floor(Math.random()*MASTER.length)]));
  opts.forEach((p, idx)=>{
    const pc = document.createElement('div'); pc.className='reward-card';
    pc.innerHTML = `<div style="font-weight:700">${p.name}</div><div class="muted">${p.desc||''}</div><div style="margin-top:6px"><button class="button pick-card" data-idx="${idx}">Ambil</button></div>`;
    el.rewardGrid.appendChild(pc);
    pc.querySelector('button').addEventListener('click', ()=>{
      state.discard.push(clone(p));
      logMessage(`Mendapat kartu baru: ${p.name}`);
      closeRewardAndContinue();
    });
  });

  // apply upgrade handler
  const applyBtn = $('applyUpgradeBtn');
  if(applyBtn) applyBtn.addEventListener('click', ()=>{
    applyUpgrade(chosenId);
    closeRewardAndContinue();
  });

  // skip
  if(el.skipReward) el.skipReward.onclick = ()=>{ logMessage('Reward dilewati'); closeRewardAndContinue(); };
}

function applyUpgrade(cardId){
  let count = 0;
  [state.deck, state.hand, state.discard].forEach(pile=>{
    for(let i=0;i<pile.length;i++){
      if(pile[i].id === cardId && typeof pile[i].power === 'number'){ pile[i].power += UPGRADE_POWER; count++; }
    }
  });
  const master = MASTER.find(m=>m.id===cardId);
  if(master && typeof master.power === 'number') master.power += UPGRADE_POWER;
  logMessage(`Upgrade permanen: ${cardId} +${UPGRADE_POWER} power (${count} instance updated).`);
}

function closeRewardAndContinue(){
  if(el.rewardModal) el.rewardModal.classList.add('hidden');
  aiTurn();
  state.turn++;
  state.drawUsed = false;
  state.energy = MAX_ENERGY;
  drawTo(5);
  updateUI();
  checkLoseWin();
}

// =====================
// EVENTS (level cleared)
// =====================
function presentLevelEvent(){
  if(!el.eventPopup) return;
  el.eventPopup.classList.remove('hidden');
  el.eventTitle.textContent = `Level ${state.level} Cleared — Pilih Event`;
  el.eventChoices.innerHTML = '';

  const events = [
    // ⭐ Opsi 5: Bonus Draw
    { 
      title:'Prep Tools', 
      desc:'Turn berikutnya draw +2 kartu', 
      apply: ()=>{ 
        state.nextTurnBonusDraw = (state.nextTurnBonusDraw || 0) + 2;
        logMessage('Turn berikutnya draw +2');
      }
    },

    // ⭐ Opsi 11: Gold / Resource
    { 
      title:'Loot Cache', 
      desc:'Dapat 50 Credits', 
      apply: ()=>{ 
        state.credits += 50;
        logMessage('Dapat 50 Credits');
      } 
    },

    // ⭐ Opsi 12: Transform Card
    {
  title:'Transform Card',
  desc:'Ubah 1 kartu di deck menjadi kartu lain',
  apply: ()=>{ 
    logMessage('Transform 1 kartu');
    openTransformMenu(true);  // ❗ beri sinyal event level
}

}
  ];

  // === Generate tombol event ===
  events.forEach(ev=>{
    const b = document.createElement('div');
    b.className = 'reward-card';
    b.innerHTML = `
      <div style="font-weight:700">${ev.title}</div>
      <div class="muted">${ev.desc}</div>
      <div style="margin-top:6px">
        <button class="button choose-event">Pilih</button>
      </div>
    `;
    b.querySelector('.choose-event').addEventListener('click', ()=>{
      ev.apply();
      el.eventPopup.classList.add('hidden');
      // lanjut level berikutnya
      state.level++;
      generateLevel(state.level);
      state.turn++;
      state.energy = MAX_ENERGY;
      state.drawUsed = false;
      drawTo(5);
      updateUI();
    });
    el.eventChoices.appendChild(b);
  });
}
// =====================
// TRANSFORM CARD MENU
// =====================
function openTransformMenu(fromLevelEvent = false){
    // Buat popup sederhana
    const modal = document.createElement("div");
    modal.className = "simple-modal";
    modal.style = `
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,0.75);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 9999;
    `;

    const box = document.createElement("div");
    box.style = `
        background: #111;
        padding: 20px;
        width: 350px;
        border: 2px solid cyan;
        border-radius: 10px;
    `;
    box.innerHTML = `
        <h2 style="margin-bottom:10px">Transform Card</h2>
        <div style="margin-bottom:8px">Pilih kartu yang ingin diubah:</div>
        <select id="transformFrom" style="width:100%;padding:6px;margin-bottom:12px"></select>

        <div style="margin-bottom:8px">Ubah menjadi kartu:</div>
        <select id="transformTo" style="width:100%;padding:6px;margin-bottom:12px"></select>

        <button id="applyTransform" class="button">Terapkan</button>
        <button id="cancelTransform" class="button" style="margin-left:6px;background:#444">Batal</button>
    `;

    modal.appendChild(box);
    document.body.appendChild(modal);

    // ==== Isi pilihan kartu ====
    const fromSel = box.querySelector("#transformFrom");
    const toSel = box.querySelector("#transformTo");

    // Ambil semua kartu di deck
    state.deck.forEach((c, i)=>{
        const o = document.createElement("option");
        o.value = i;
        o.textContent = c.name + " (" + c.id + ")";
        fromSel.appendChild(o);
    });

    // Pilihan kartu tujuan: semua kartu MASTER
    MASTER.forEach((tpl)=>{
        const o = document.createElement("option");
        o.value = tpl.id;
        o.textContent = tpl.name;
        toSel.appendChild(o);
    });

    // ==== APPLY transform ====
    box.querySelector("#applyTransform").onclick = ()=>{
        const srcIndex = parseInt(fromSel.value);
        const targetId = toSel.value;
        const template = findMaster(targetId);

        if(!template){
            logMessage("Template kartu tidak ditemukan!");
        } else {
            const newCard = clone(template);
            state.deck[srcIndex] = newCard;
            logMessage(`Kartu diubah menjadi ${newCard.name}`);
        }

        modal.remove();

// Jika transform dipanggil dari Event Level → lanjut level
if(fromLevelEvent){
    el.eventPopup.classList.add('hidden');

    state.level++;
    if(state.level > state.levelCount){
        state.target.nodes = [];
    } else {
        generateLevel(state.level);
    }

    state.turn++;
    state.energy = MAX_ENERGY;
    state.drawUsed = false;
    drawTo(5);
}

updateUI();

    };

    // ==== CANCEL ====
    box.querySelector("#cancelTransform").onclick = ()=>{
    modal.remove();

    if(fromLevelEvent){
        el.eventPopup.classList.add('hidden');

        state.level++;
        if(state.level > state.levelCount){
            state.target.nodes = [];
        } else {
            generateLevel(state.level);
        }

        state.turn++;
        state.energy = MAX_ENERGY;
        state.drawUsed = false;
        drawTo(5);
        updateUI();
    }
};

}

// =====================
// SHOP (manual / auto open at turns)
// =====================
function openShop(){
  if(!el.shopPopup || !el.shopChoices) return;
  el.shopPopup.classList.remove('hidden');
  el.shopChoices.innerHTML = '';
  const pool = MASTER.slice(); shuffle(pool);
  const picks = pool.slice(0,3);
  picks.forEach(c=>{
    const price = Math.max(10, (c.cost+1) * 15);
    const b = document.createElement('div');
    b.className = 'reward-card';
    b.innerHTML = `<div style="font-weight:700">${c.name}</div><div class="muted">${c.desc||''}</div><div style="margin-top:6px"><button class="button buy-btn">${price}₵ — Beli</button></div>`;
    const btn = b.querySelector('.buy-btn');
    btn.addEventListener('click', ()=> {
      if(state.credits < price) { logMessage('Kredit tidak cukup'); return; }
      state.credits -= price;
      if (state.hand.length < MAX_HAND) {
        state.hand.push(clone(c));
        logMessage(`Membeli ${c.name} seharga ${price}₵ (langsung ke tangan)`);
      } else {
        state.discard.push(clone(c));
        logMessage(`Membeli ${c.name} seharga ${price}₵ (masuk ke discard, hand penuh)`);
      }
      updateUI();
    });
    el.shopChoices.appendChild(b);
  });
}
function closeShop(){ if(el.shopPopup) el.shopPopup.classList.add('hidden'); }

// =====================
// LEVEL CHECKS & ENDING
// =====================
function checkLevelState(){
  if(state.trace >= state.traceMax){ showEnd(false); return; }
  if((state.target.nodes||[]).length === 0){
    if(state.level < state.levelCount){
      presentLevelEvent();
    } else {
      state.coreUnlocked = true;
      logMessage('🔥 Semua node hancur — CORE terbuka! Serang core untuk menang.');
      updateUI();
    }
  }
  if(state.coreUnlocked && state.coreHP <= 0){ showEnd(true); return; }
}

function checkLoseWin(){
  if(state.trace >= state.traceMax){ showEnd(false); return; }
  if(state.coreUnlocked && state.coreHP <= 0){ showEnd(true); return; }
}

function showEnd(victory){
  if(!victory){
    alert("💀 GAME OVER\n\nTrace penuh. Lo ketahuan.");
    location.reload();
    return;
  }
  // sebelumnya: if(el.endingModal) el.endingModal.classList.remove('hidden');
  // ganti dengan:
  showEndingModalWithTyping();

  const btn = el.endingClose || $('endingClose');
  if(btn) btn.onclick = ()=> { if(el.endingModal) el.endingModal.classList.add('hidden'); location.reload(); };
}

// =====================
// DRAW HELPERS
// =====================
function drawCard(){
  if(state.hand.length >= MAX_HAND){ logMessage('Hand penuh!'); return; }
  if(state.deck.length === 0) reshuffle();
  const c = state.deck.pop(); if(c) state.hand.push(c);
  updateUI();
}
function reshuffle(){ state.deck = [...state.discard]; state.discard = []; shuffle(state.deck); updateUI(); }

// =====================
// INTRO: typing + sound (synchronized) + stop logic
// =====================
const fullIntroText = `Tahun 2087.
Dunia telah disatukan oleh jaringan digital—tempat di mana makan, belajar,
dan bekerja hanyalah algoritma. Ketika semua hal jadi otomatis, manusia 
kehilangan sesuatu yang lebih penting dari efisiensi: empati.

Di balik semua ini berdiri NEXUS CORP, perusahaan raksasa yang
menciptakan VAULT, AI paling cerdas dalam sejarah. VAULT awalnya dibuat sebagai
brankas pengetahuan—penjaga ilmu dan kemajuan umat manusia. Tapi ketika NEXUS 
memaksanya menilai manusia hanya dari uang dan produktivitas… segalanya berubah.

Kai, mantan anggota tim UNDERDOGS, menolak perintah itu. Dia diusir,
dihapus dari sistem,dan ditinggalkan oleh rekan-rekannya sendiri.
Setahun berlalu, VAULT kini mengontrol dunia,
mengunci hak siapa pun yang dianggap “tidak berguna”.

Hari ini, sebelum tengah malam, Kai kembali.
Bukan untuk balas dendam—tapi untuk memberi manusia kesempatan kedua.

Misi ini tidak tercatat, tidak punya dukungan, dan hanya ada satu jalan masuk.
Vault Run dimulai.`;

let typingIndex = 0;
let typingStopped = false;
const typeSound = new Audio('type.mp3'); typeSound.preload='auto'; typeSound.volume=0.5;

function playTypeSound(){
  {}
}

function startTypingIntro(){
  typingIndex = 0; typingStopped = false;
  if(el.typeTarget) el.typeTarget.textContent = '';
  function step(){
    if(typingStopped) return;
    const char = fullIntroText.charAt(typingIndex);
    if(el.typeTarget) el.typeTarget.textContent += char;
    if(char.trim() !== '') playTypeSound();
    typingIndex++;
    if(typingIndex < fullIntroText.length) setTimeout(step, 20);
  }
  step();
}
function stopTypingSound(){
  try{
    typeSound.pause();
    typeSound.currentTime = 0;
    document.querySelectorAll('audio').forEach(a=>{
      if(a.src && a.src.includes('type.mp3')){ try{ a.pause(); a.currentTime = 0; }catch(e){} }
    });
  }catch(e){}
}
function stopTyping(){ typingStopped = true; }

// ==== ending script (PERBAIKAN) ==== //
/*
  Perbaikan:
  - Hapus pemanggilan otomatis showEnding() pada load.
  - Reset teks sebelum typing.
  - Gunakan flag `endingTypingRunning` + `endingTypingTimer` supaya tidak ada multiple concurrent typing.
  - Pastikan endingClose hanya di-bind sekali dan mereset state.
*/

const endingTextEl = document.getElementById("endingText");
const endingCloseBtn = document.getElementById("endingClose");

// Isi teks cutscene (tetap sama seperti sebelumnya)
const fullText = `
Ketika sistem inti VAULT runtuh, dunia yang selama ini dibungkam mulai bernapas lagi. Pagar-pagar digital yang memisahkan manusia—disfungsi, miskin, tidak efisien—jatuh satu per satu. Untuk pertama kalinya setelah setahun, internet kembali terbuka untuk semua orang.

Kai berdiri di depan layar terakhir milik VAULT, melihat pesan yang ia sisipkan ke dalam sistem:
“Manusia bukan angka.”

UNDERDOGS, yang dulu mengkhianatinya demi menyelamatkan keluarga mereka, kini muncul dari bayang-bayang. Mereka menatap Kai dengan campuran rasa bersalah dan harapan. Tidak ada kata yang cukup, tapi Kai tahu: ini bukan tentang masa lalu—ini tentang masa depan yang baru.

Dunia tidak langsung menjadi utopis. Masih ada reruntuhan, masih ada ketakutan. Tapi kali ini, manusia bebas membuat pilihan sendiri—bukan berdasarkan algoritma dingin yang menghitung nilai hidup mereka.

Kai melangkah keluar dari gedung NEXUS saat matahari pertama terbit.
Di belakangnya, VAULT padam untuk selamanya.
Di depannya, dunia menunggu untuk dibangun ulang.

Vault Run selesai. Kebebasan dimulai.
`;

let endingIndex = 0;
const endingSpeed = 25; // ms per char
let endingTypingRunning = false;
let endingTypingTimer = null;

// Hentikan typing (jika berjalan)
function stopEndingTyping(){
  endingTypingRunning = false;
  if(endingTypingTimer !== null){
    clearTimeout(endingTypingTimer);
    endingTypingTimer = null;
  }
}

// Ketik 1 karakter lalu jadwalkan karakter berikutnya
function endingTypeStep(){
  // safety: if not running, do nothing
  if(!endingTypingRunning) return;

  // 如果 elemen tidak ada, cancel
  if(!endingTextEl){
    stopEndingTyping();
    return;
  }

  // tulis karakter
  endingTextEl.textContent += fullText.charAt(endingIndex);
  endingIndex++;

  // main sound (optional) - hanya panggil jika file ada; hindari throw
  try {
    if(typeof playTypeSound === 'function' && fullText.charAt(endingIndex-1).trim() !== ''){
      playTypeSound();
    }
  } catch(e) {}

  if(endingIndex < fullText.length){
    endingTypingTimer = setTimeout(endingTypeStep, endingSpeed);
  } else {
    // selesai
    endingTypingRunning = false;
    endingTypingTimer = null;
    if(endingCloseBtn) endingCloseBtn.classList.remove("hidden");
  }
}

// Mulai typing (memastikan reset & tidak ada multiple runs)
function startEndingTyping(){
  // jika sudah berjalan, jangan mulai lagi
  if(endingTypingRunning) return;

  if(!endingTextEl) return;

  // reset text & index
  endingTextEl.textContent = "";
  endingIndex = 0;
  endingTypingRunning = true;

  // hide close button saat mengetik
  if(endingCloseBtn) endingCloseBtn.classList.add("hidden");

  // jalankan langkah pertama
  // gunakan setTimeout agar DOM punya waktu untuk render perubahan hidden
  endingTypingTimer = setTimeout(endingTypeStep, endingSpeed);
}

// Fungsi untuk menampilkan modal ending dengan typing
function showEndingModalWithTyping(){
  // tampilkan modal
  const modal = document.getElementById("endingModal");
  if(modal) modal.classList.remove("hidden");

  // mulai typing (akan no-op jika sudah berjalan)
  startEndingTyping();
}

// BIND close button sekali (prevent duplicate listeners)
if(endingCloseBtn && !endingCloseBtn.__boundEndingClose){
  endingCloseBtn.addEventListener('click', () => {
    // stop typing & reset
    stopEndingTyping();

    // hide modal
    const modal = document.getElementById("endingModal");
    if(modal) modal.classList.add("hidden");

    // reset teks supaya next time selalu clean
    if(endingTextEl) endingTextEl.textContent = "";

    // reload atau kembali ke menu sesuai kebutuhan
    location.reload();
  });
  // mark as bound so subsequent script loads don't double-bind
  endingCloseBtn.__boundEndingClose = true;
}

// IMPORTANT: Jangan panggil showEndingModalWithTyping() otomatis di load.
// Panggil showEndingModalWithTyping() hanya dari tempat yang memang menandakan game berakhir.
// Kita akan mengganti pemanggilan lama (mis. showEnding()) pada checkLoseWin / showEnd supaya gunakan fungsi baru.


// =====================
// ENDING CLOSE BUTTON
// =====================
document.getElementById('endingClose')?.addEventListener('click', () => {
  const endingModal = document.getElementById("endingModal");
  endingModal.classList.add("hidden");

  // Jika ingin balik ke menu:
  // showMainMenu();  // opsional, tergantung game kamu
});


// =====================
// INIT GAME
// =====================
function initGame(){
  state.level = 1; state.turn = 1; state.trace = 0; state.coreHP = 100; state.energy = MAX_ENERGY; state.credits = 0;
  setupInitialDeck();
  generateLevel(state.level);
  state.hand = []; state.discard = [];
  state.drawUsed = false; state.coreUnlocked = false;
  drawTo(5); updateUI();

  // transition to gameplay area
  if($('menuScreen')) $('menuScreen').style.display = 'none';
  if($('gameContainer')) $('gameContainer').classList.remove('hidden');
}

// =====================
// EVENT BINDINGS & STARTUP
// =====================
window.addEventListener('DOMContentLoaded', ()=>{
  renderMap(); updateUI();

  // Intro / start button - show intro and start typing
  const startBtn = $('startGame');
  if(startBtn){
    startBtn.addEventListener('click', ()=>{
      if(el.introModal) el.introModal.classList.remove('hidden');
      startTypingIntro();
      // start background music on first interaction
      if(el.bgMusic && !state.musicStarted){
        el.bgMusic.volume = 0.4;
        el.bgMusic.play().catch(()=>{ /* autoplay blocked */ });
        state.musicStarted = true;
      }
    });
  }

  // Intro continue -> stop typing & start game
  const introBtn = $('introContinue');
  if(introBtn){
    introBtn.addEventListener('click', ()=>{
      stopTyping(); stopTypingSound();
      if(el.introModal) el.introModal.classList.add('hidden');
      initGame();
    });
  }

  // Tutorial
  if(el.tutorialBtn) el.tutorialBtn.addEventListener('click', ()=> { if(el.tutorialPopup) el.tutorialPopup.classList.remove('hidden'); });
  if(el.tutorialClose) el.tutorialClose.addEventListener('click', ()=> { if(el.tutorialPopup) el.tutorialPopup.classList.add('hidden'); });

  // Controls
  if(el.btnDraw) el.btnDraw.addEventListener('click', ()=> { draw(); updateUI(); });
  if(el.btnEnd) el.btnEnd.addEventListener('click', ()=> endTurn());
  if(el.restartBtn) el.restartBtn.addEventListener('click', ()=> location.reload());
  if(el.openShopBtn) el.openShopBtn.addEventListener('click', ()=> openShop());
  // close shop if close button exists
  const closeShopBtn = $('closeShop');
  if(closeShopBtn) closeShopBtn.addEventListener('click', ()=> closeShop());
  if(el.skipReward) el.skipReward.addEventListener('click', ()=> { closeRewardAndContinue(); });

  // sound toggle
  const soundToggle = $('soundToggle');
  if(soundToggle && el.bgMusic){
    soundToggle.addEventListener('click', ()=>{
      if(el.bgMusic.muted){ el.bgMusic.muted = false; soundToggle.textContent = '🔊'; } else { el.bgMusic.muted = true; soundToggle.textContent = '🔈'; }
    });
  }

  // shop manual button hook (already set to openShop)
  $('openShopBtn') && $('openShopBtn').addEventListener('click', openShop);

  // expose debug
  window.__CYBER = { state, updateUI, initGame, openShop, presentLevelEvent: presentLevelEvent };
});

// =====================
// Expose some functions for console (optional)
// =====================
window.script_final = {
  state,
  updateUI,
  initGame,
  openShop,
  presentLevelEvent
};
// === TUTORIAL POPUP FIX ===
const tutorialBtn = document.getElementById("tutorialBtn");
const tutorialPopup = document.getElementById("tutorialPopup");
const tutorialClose = document.getElementById("tutorialClose");

if (tutorialBtn && tutorialPopup && tutorialClose) {

  tutorialBtn.addEventListener("click", () => {
    tutorialPopup.classList.remove("hidden");
  });

  tutorialClose.addEventListener("click", () => {
    tutorialPopup.classList.add("hidden");
  });

}

