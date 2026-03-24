const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Unit Database (Based directly on user-provided stat tables) ---
const UNIT_DB = {
    // 攻速以 60 幀 = 1 秒計算。
    // 小貓 Lv1 推算: HP 700 - (50*9) = 250, 攻擊 55 - (4*9) = 19
    cat: { id: 'cat', name: '小貓', icon: '😸', hpBase: 250, hpGrowth: 50, dmgBase: 19, dmgGrowth: 4, range: 140, speed: 0.3, size: 20, cooldown: 120, cost: 50, attackInterval: 74, rarity: 'normal' },

    // 橡皮擦貓 Lv1 推算: HP 700 - (50*9) = 250, 攻擊 55 - (4*9) = 19
    tank: { id: 'tank', name: '橡皮擦貓', icon: '🧽', hpBase: 250, hpGrowth: 50, dmgBase: 19, dmgGrowth: 4, range: 110, speed: 0.2, size: 25, cooldown: 120, cost: 100, attackInterval: 134, rarity: 'normal' },

    // 腿貓 Lv1 推算: HP 2800 - (200*9) = 1000, 攻擊 700 - (50*9) = 250
    archer: { id: 'archer', name: '腿貓', icon: '🦵', hpBase: 1000, hpGrowth: 200, dmgBase: 250, dmgGrowth: 50, range: 350, speed: 0.3, size: 20, cooldown: 132, cost: 400, attackInterval: 254, rarity: 'normal' },

    ninja: { id: 'ninja', name: '忍者貓', icon: '🥷', hp: 120, dmg: 25, range: 150, speed: 0.7, size: 20, cooldown: 90, cost: 200, attackInterval: 30, rarity: 'rare' },
    sumo: { id: 'sumo', name: '相撲貓', icon: '🥋', hp: 800, dmg: 15, range: 110, speed: 0.2, size: 30, cooldown: 300, cost: 300, attackInterval: 60, rarity: 'rare' },
    dragon: { id: 'dragon', name: '龍貓', icon: '🐲', hp: 400, dmg: 100, range: 400, speed: 0.3, size: 35, cooldown: 600, cost: 800, attackInterval: 120, rarity: 'super_rare' },
    titan: { id: 'titan', name: '巨人貓', icon: '🗿', hp: 1500, dmg: 100, range: 150, speed: 0.2, size: 45, cooldown: 900, cost: 1200, attackInterval: 75, rarity: 'super_rare' },
    god: { id: 'god', name: '神貓', icon: '👼', hp: 2500, dmg: 500, range: 500, speed: 0.2, size: 50, cooldown: 1800, cost: 3000, attackInterval: 180, rarity: 'uber_rare' }
};

const GACHA_POOL = ['ninja', 'sumo', 'dragon', 'titan', 'god', 'cat', 'tank', 'archer'];

// --- Enemy Database ---
const ENEMY_DB = {
    // 狗仔: HP90, 攻擊8, 速度5(轉為-0.15), 射程110, 獎金約60, 攻擊週期1.57秒(約94幀)
    doge: { icon: '🐕', hp: 90, dmg: 8, range: 110, speed: -0.15, size: 25, reward: 60, attackInterval: 94 },

    // 扭扭蛇: HP100, 攻擊15, 速度8(轉為-0.24), 射程110, 獎金約118, 攻擊週期1.23秒(約74幀)
    snache: { icon: '🐍', hp: 100, dmg: 15, range: 110, speed: -0.24, size: 25, reward: 118, attackInterval: 74 },

    // 河馬將: HP1000, 攻擊100, 速度4(轉為-0.12), 射程160, 獎金1580, 攻擊週期2.23秒(約134幀), 範圍攻擊
    hippo: { icon: '🦛', hp: 1000, dmg: 100, range: 160, speed: -0.12, size: 40, reward: 1580, attackInterval: 134, isAoE: true },

    // 大猩猩: HP1000, 攻擊80, 速度15(轉為-0.45), 射程150, 獎金約2172, 攻擊週期0.53秒(約32幀), 範圍攻擊
    gorilla: { icon: '🦍', hp: 1000, dmg: 80, range: 150, speed: -0.45, size: 35, reward: 2172, attackInterval: 32, isAoE: true },

    // 頭目 (臉君): HP1500(使用者指定), 攻擊150, 範圍攻擊
    face: { icon: '🌝', hp: 1500, dmg: 150, range: 150, speed: -0.1, size: 80, reward: 1000, attackInterval: 140, isBoss: true, isAoE: true },

    nyandam: { icon: '👹', hp: 15000, dmg: 500, range: 500, speed: -0.05, size: 90, reward: 2000, attackInterval: 270, isBoss: true }
};

// --- Game Configurations ---
const GROUND_Y = 320;
const MAX_STAGES = 10;
const MAX_WALLET_LEVEL = 8;
const CF_PER_STAGE = 10;
const CF_DAILY = 10;

const CONFIG = {
    moneyRateBase: 0.5,
    moneyMaxBase: 100,
    workerCostBase: 100,
    workerCostMult: 1.5,
    workerMaxMult: 1.5,
    bases: {
        player: { x: 50, color: '#38bdf8', size: 60 },
        enemy: { x: 750, color: '#ef4444', size: 60 }
    }
};

// --- Player Data ---
let playerData = {
    catFood: 0,
    xp: 0,
    stamina: 100,
    staminaLevel: 1, // Determines max stamina
    lastStaminaTime: Date.now(), // For regeneration
    unlockedUnits: ['cat', 'tank', 'archer'],
    loadout: ['cat', 'tank', 'archer'],
    clearedStages: 0,
    lastLoginDate: '',
    unitLevels: {
        cat: 1, tank: 1, archer: 1
    }
};

// --- Sub-Systems ---

function getStaminaMax() {
    return 90 + (playerData.staminaLevel * 10);
}

function getStageStaminaCost(stageLevel) {
    return 10 + (stageLevel * 5); // Stage 1 = 15, Stage 2 = 20...
}

function getUnitUpgradeCost(level) {
    return 1000 + (level * 500); // 1500, 2000, 2500...
}

function getStaminaUpgradeCost(level) {
    return 2000 + (level * 1000); // 3000, 4000...
}

// Tick every second to regenerate stamina
setInterval(() => {
    if (playerData.stamina < getStaminaMax()) {
        const now = Date.now();
        // 1 Stamina per minute (60000 ms)
        const elapsed = now - playerData.lastStaminaTime;
        if (elapsed >= 60000) {
            const recovered = Math.floor(elapsed / 60000);
            playerData.stamina = Math.min(getStaminaMax(), playerData.stamina + recovered);
            playerData.lastStaminaTime = now - (elapsed % 60000);
            saveData(); // saves and updates UI
        }
    } else {
        playerData.lastStaminaTime = Date.now();
    }
}, 1000);

// --- Save/Load System ---
function loadData() {
    const saved = localStorage.getItem('battle_cats_td_save');
    if (saved) {
        try {
            let parsed = JSON.parse(saved);
            playerData = { ...playerData, ...parsed };
            playerData.loadout = playerData.loadout.filter(id => playerData.unlockedUnits.includes(id)).slice(0, 8);

            // Ensure specific keys exist for old saves
            if (playerData.xp === undefined) playerData.xp = 0;
            if (!playerData.staminaLevel) playerData.staminaLevel = 1;
            if (!playerData.stamina) playerData.stamina = getStaminaMax();
            if (!playerData.lastStaminaTime) playerData.lastStaminaTime = Date.now();

            playerData.unlockedUnits.forEach(id => {
                if (!playerData.unitLevels[id]) playerData.unitLevels[id] = 1;
            });
        } catch (e) { }
    } else {
        playerData.unlockedUnits.forEach(id => { playerData.unitLevels[id] = 1; });
    }

    // Initial time calculation for offline stamina regen
    if (playerData.stamina < getStaminaMax()) {
        const elapsed = Date.now() - playerData.lastStaminaTime;
        const recovered = Math.floor(elapsed / 60000);
        playerData.stamina = Math.min(getStaminaMax(), playerData.stamina + recovered);
        playerData.lastStaminaTime = Date.now() - (elapsed % 60000);
    } else {
        playerData.lastStaminaTime = Date.now();
    }
}

function saveData() {
    localStorage.setItem('battle_cats_td_save', JSON.stringify(playerData));
    updateGlobalTopBar();
}

function updateGlobalTopBar() {
    document.getElementById('glb-catfood').innerText = playerData.catFood;
    document.getElementById('glb-xp').innerText = playerData.xp;
    document.getElementById('glb-stamina').innerText = Math.floor(playerData.stamina);
    document.getElementById('glb-max-stamina').innerText = getStaminaMax();
}

function checkDailyLogin() {
    const today = new Date().toDateString();
    if (playerData.lastLoginDate !== today) {
        playerData.lastLoginDate = today;
        playerData.catFood += CF_DAILY;

        // Also give a full stamina restore daily
        playerData.stamina = getStaminaMax();
        playerData.lastStaminaTime = Date.now();

        saveData();
        document.getElementById('modal-daily').classList.remove('hidden');
    }
}
function closeDailyModal() {
    document.getElementById('modal-daily').classList.add('hidden');
}

// --- Audio System ---
let currentBgmId = null;

function playAudio(id) {
    // If requesting a BGM that's already playing, do nothing seamlessly
    if (id && id.startsWith('bgm-')) {
        if (currentBgmId === id) return;

        // Stop all BGMs before starting new one
        ['bgm-main', 'bgm-loadout', 'bgm-battle'].forEach(bgmid => {
            const audio = document.getElementById(bgmid);
            audio.pause();
            audio.currentTime = 0;
        });

        const audio = document.getElementById(id);
        if (audio) audio.play().catch(e => console.log("Audio autoplay prevented", e));
        currentBgmId = id;
    }
    // If requesting to stop BGM (null)
    else if (id === null) {
        ['bgm-main', 'bgm-loadout', 'bgm-battle'].forEach(bgmid => {
            const audio = document.getElementById(bgmid);
            audio.pause();
            audio.currentTime = 0;
        });
        currentBgmId = null;
    }
    // If playing SFX (like start, win, reward, lose)
    else {
        let targetId = id;
        if (id === 'sfx-lose') targetId = 'sfx-win'; // Fallback mapping

        const audio = document.getElementById(targetId);
        if (audio) {
            audio.currentTime = 0;
            audio.play().catch(e => console.log("Audio autoplay prevented", e));
        }
    }
}

// --- Screens Control ---
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(screenId).classList.remove('hidden');

    if (screenId === 'screen-main') {
        updateGlobalTopBar();
        gameState.active = false;
        playAudio('bgm-main');
    }
    if (screenId === 'screen-stages') {
        renderStageSelect();
        playAudio('bgm-main');
    }
    if (screenId === 'screen-loadout') {
        playAudio('bgm-loadout');
    }
}

// --- Stage Select UI ---
function renderStageSelect() {
    const grid = document.getElementById('stage-list');
    grid.innerHTML = '';
    for (let i = 1; i <= MAX_STAGES; i++) {
        const btn = document.createElement('button');
        btn.className = 'stage-btn';

        const cost = getStageStaminaCost(i);

        // Allowed to play if unlocked and have enough stamina
        const isUnlocked = i <= playerData.clearedStages + 1;

        btn.innerHTML = `關卡 ${i} <br><span class="stage-cost">⚡ ${cost}</span>`;

        if (i <= playerData.clearedStages) {
            btn.classList.add('cleared');
        }

        if (isUnlocked) {
            btn.onclick = () => {
                if (playerData.stamina >= cost) {
                    playerData.stamina -= cost;
                    saveData();
                    startBattleSequence(i);
                } else {
                    alert("體力不足！");
                }
            }
        } else {
            btn.innerHTML = `關卡 ${i} <br><span class="stage-cost">(未解鎖)</span>`;
            btn.disabled = true;
        }
        grid.appendChild(btn);
    }
}

// --- Loadout UI ---
function renderLoadoutScreen() {
    // Stamina Upgrades
    document.getElementById('ui-stamina-level').innerText = playerData.staminaLevel;
    document.getElementById('ui-stamina-cost').innerText = getStaminaUpgradeCost(playerData.staminaLevel);

    const slotsContainer = document.getElementById('loadout-slots');
    const unlockedContainer = document.getElementById('unlocked-units');

    slotsContainer.innerHTML = '';
    for (let i = 0; i < 8; i++) {
        const slot = document.createElement('div');
        slot.className = 'slot';
        if (i < playerData.loadout.length) {
            const unitId = playerData.loadout[i];
            slot.classList.add('filled');
            slot.innerText = UNIT_DB[unitId].icon;
            slot.onclick = () => {
                playerData.loadout.splice(i, 1);
                saveData();
                renderLoadoutScreen();
            };
        }
        slotsContainer.appendChild(slot);
    }

    unlockedContainer.innerHTML = '';
    playerData.unlockedUnits.forEach(unitId => {
        const card = document.createElement('div');
        card.className = 'unit-card';
        card.title = UNIT_DB[unitId].name;

        const level = playerData.unitLevels[unitId] || 1;
        const upgradeCost = getUnitUpgradeCost(level);

        if (playerData.loadout.includes(unitId)) card.classList.add('equipped');

        card.innerHTML = `
      <div class="level-tag">Lv.${level}</div>
      <div>${UNIT_DB[unitId].icon}</div>
      <button class="upgrade-btn-small" ${playerData.xp < upgradeCost ? 'disabled' : ''} onclick="upgradeUnit(event, '${unitId}')">升 ${upgradeCost}🌟</button>
    `;

        card.onclick = (e) => {
            // Don't equip if they clicked upgrade
            if (e.target.classList.contains('upgrade-btn-small')) return;

            if (!playerData.loadout.includes(unitId) && playerData.loadout.length < 8) {
                playerData.loadout.push(unitId);
                saveData();
                renderLoadoutScreen();
            } else if (playerData.loadout.includes(unitId)) {
                playerData.loadout = playerData.loadout.filter(x => x !== unitId);
                saveData();
                renderLoadoutScreen();
            }
        };
        unlockedContainer.appendChild(card);
    });
}

function upgradeStamina() {
    const cost = getStaminaUpgradeCost(playerData.staminaLevel);
    if (playerData.xp >= cost) {
        playerData.xp -= cost;
        playerData.staminaLevel++;
        playerData.stamina += 10; // Instantly give the new max difference
        saveData();
        renderLoadoutScreen();
    }
}

function upgradeUnit(event, unitId) {
    event.stopPropagation();
    const level = playerData.unitLevels[unitId] || 1;
    const cost = getUnitUpgradeCost(level);

    if (playerData.xp >= cost) {
        playerData.xp -= cost;
        playerData.unitLevels[unitId] = level + 1;
        saveData();
        renderLoadoutScreen();
    }
}

// --- Gacha Logic ---
function pullGacha(times) {
    const cost = times === 1 ? 100 : 1000;
    if (playerData.catFood < cost) return;

    playerData.catFood -= cost;

    const resultsGrid = document.getElementById('gacha-results-grid');
    resultsGrid.innerHTML = '';

    let pulls = 0;
    let animInterval = setInterval(() => {
        if (pulls >= times) {
            clearInterval(animInterval);
            saveData();
            return;
        }
        const pulledId = GACHA_POOL[Math.floor(Math.random() * GACHA_POOL.length)];
        if (!playerData.unlockedUnits.includes(pulledId)) {
            playerData.unlockedUnits.push(pulledId);
            playerData.unitLevels[pulledId] = 1;
        } else {
            playerData.xp += 1000; // Duplicate gives 1000 XP instead of cat food or level now
        }

        const div = document.createElement('div');
        div.className = 'pull-item';
        div.innerText = UNIT_DB[pulledId].icon;
        div.title = UNIT_DB[pulledId].name;
        resultsGrid.appendChild(div);
        pulls++;
    }, 200);

    document.getElementById('modal-gacha-result').classList.remove('hidden');
}

// --- Battle System ---
let gameState = {
    active: false,
    stage: 1,
    money: 0,
    moneyMax: 0,
    workerLevel: 1,
    workerCost: 0,
    moneyRate: 0,
    frame: 0,
    entities: [],
    playerBase: null,
    enemyBase: null,
    cooldowns: {}
};

class Entity {
    constructor(x, y, color, hp, size) {
        this.x = x;
        this.y = y;
        this.color = color || 'transparent';
        this.hp = hp;
        this.maxHp = hp;
        this.size = size;
        this.isDead = false;
    }
    draw(ctx) {
        if (this.color !== 'transparent') {
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x - this.size / 2, this.y, this.size, this.size);
        }
        ctx.fillStyle = 'red'; ctx.fillRect(this.x - this.size / 2, this.y - 10, this.size, 5);
        ctx.fillStyle = 'green'; ctx.fillRect(this.x - this.size / 2, this.y - 10, this.size * Math.max(0, this.hp / this.maxHp), 5);
    }
}

class Base extends Entity {
    constructor(isPlayer, hpMultiplier) {
        let stat = isPlayer ? CONFIG.bases.player : CONFIG.bases.enemy;
        let baseHp = isPlayer ? 1000 : 1000 * hpMultiplier;
        super(stat.x, GROUND_Y - stat.size, stat.color, baseHp, stat.size);
        this.isPlayer = isPlayer;
    }
}

class Unit extends Entity {
    constructor(isPlayer, typeId, stageMult) {
        let stat = isPlayer ? UNIT_DB[typeId] : ENEMY_DB[typeId];
        let startX = isPlayer ? CONFIG.bases.player.x + 30 : CONFIG.bases.enemy.x - 30;

        // Start with base or standard hp/dmg
        let hp = stat.hpBase !== undefined ? stat.hpBase : stat.hp;
        let dmg = stat.dmgBase !== undefined ? stat.dmgBase : stat.dmg;

        if (isPlayer) {
            let lvl = playerData.unitLevels[typeId] || 1;

            // If the unit has explicit growth stats, use them
            if (stat.hpGrowth !== undefined) {
                hp = stat.hpBase + (lvl - 1) * stat.hpGrowth;
                dmg = stat.dmgBase + (lvl - 1) * stat.dmgGrowth;
            } else {
                // Legacy system for units without explicit growth stats
                let upgradeMult = 1 + ((lvl - 1) * 0.2);
                hp *= upgradeMult;
                dmg *= upgradeMult;
            }
        } else {
            hp *= stageMult;
            dmg *= stageMult;
        }

        super(startX, GROUND_Y - stat.size, 'transparent', hp, stat.size);
        this.isPlayer = isPlayer;
        this.dmg = dmg;
        this.range = stat.range;
        this.speed = stat.speed;
        this.attackInterval = stat.attackInterval;
        this.attackTimer = 0;
        this.reward = stat.reward || 0;
        this.icon = stat.icon;
        this.isAoE = stat.isAoE || false;

        // Knockback physics state
        this.isKnockedBack = false;
        this.kbVolX = 0;
        this.kbVolY = 0;
        this.kbGravity = 0.5;
        this.originalY = this.y;
    }

    triggerKnockback(powerX, powerY) {
        this.isKnockedBack = true;
        this.kbVolX = powerX;
        this.kbVolY = powerY;
        this.attackTimer = 90; // Stun duration
    }

    update(enemies) {
        if (this.isDead) return;

        // Handle knockback physics
        if (this.isKnockedBack) {
            this.x += this.kbVolX;
            this.y -= this.kbVolY;
            this.kbVolY -= this.kbGravity;

            // Hit ground
            if (this.y >= this.originalY) {
                this.y = this.originalY;
                this.isKnockedBack = false;

                // Prevent going behind player base
                this.x = Math.max(CONFIG.bases.player.x + 40, this.x);
            }
            return; // Cannot attack or move normally while knocked back
        }

        let closestEnemy = null;
        let closestDist = Infinity;

        for (let e of enemies) {
            if (e.isDead || e.isPlayer === this.isPlayer) continue;

            // 射程直接使用雙方的中心 X 座標差做計算，不外加判定體積或額外間距
            let dist = Math.abs(this.x - e.x);

            if (this.speed > 0 && e.x >= this.x && dist < closestDist) { closestEnemy = e; closestDist = dist; }
            else if (this.speed < 0 && e.x <= this.x && dist < closestDist) { closestEnemy = e; closestDist = dist; }
        }

        if (closestEnemy && closestDist <= this.range) {
            if (this.attackTimer <= 0) {
                // Determine targets for attack
                let targets = this.isAoE ? enemies.filter(e => {
                    if (e.isDead || e.isPlayer === this.isPlayer) return false;
                    let dist = Math.abs(this.x - e.x);
                    // For AoE, hit all enemies within range in the attacking direction
                    if (this.speed > 0 && e.x >= this.x && dist <= this.range) return true;
                    if (this.speed < 0 && e.x <= this.x && dist <= this.range) return true;
                    return false;
                }) : [closestEnemy];

                targets.forEach(target => {
                    target.hp -= this.dmg;
                    if (target.hp <= 0) {
                        target.isDead = true;
                        if (this.isPlayer && target instanceof Unit) {
                            gameState.money = Math.min(gameState.moneyMax, gameState.money + target.reward);
                        }
                    }
                });

                this.attackTimer = this.attackInterval;
            } else { this.attackTimer--; }
        } else {
            this.x += this.speed;
        }
    }

    draw(ctx) {
        ctx.font = `${this.size * 1.5}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        if (!this.isPlayer) {
            ctx.save();
            ctx.scale(-1, 1);
            ctx.fillText(this.icon, -this.x, this.y + this.size);
            ctx.restore();
        } else {
            ctx.fillText(this.icon, this.x, this.y + this.size);
        }
        ctx.fillStyle = 'red'; ctx.fillRect(this.x - this.size / 2, this.y - 10, this.size, 5);
        ctx.fillStyle = '#4ade80'; ctx.fillRect(this.x - this.size / 2, this.y - 10, this.size * Math.max(0, this.hp / this.maxHp), 5);
    }
}

function startBattleSequence(stageLevel) {
    // 聲音播放改用 playAudio 輔助函數不需要手動抓 DOM 了
    playAudio('sfx-start');

    document.getElementById('screen-battle-start').classList.remove('hidden');

    // Wait for 2.5 seconds (or duration of start.ogg) before entering battle
    setTimeout(() => {
        document.getElementById('screen-battle-start').classList.add('hidden');
        startBattle(stageLevel);
    }, 2500);
}

function startBattle(stageLevel) {
    showScreen('screen-battle');
    playAudio('bgm-battle');

    gameState.active = true;
    gameState.stage = stageLevel;
    gameState.money = 0;
    gameState.workerLevel = 1;
    gameState.moneyMax = CONFIG.moneyMaxBase;
    gameState.workerCost = gameState.moneyMax * 0.9;
    gameState.moneyRate = CONFIG.moneyRateBase;
    gameState.frame = 0;

    const stageMult = 1 + ((stageLevel - 1) * 0.15); // 15% harder per stage
    gameState.playerBase = new Base(true, 1);
    gameState.enemyBase = new Base(false, stageMult);
    gameState.enemyBase.bossSpawned = false;

    gameState.entities = [gameState.playerBase, gameState.enemyBase];

    const spawnerContainer = document.getElementById('battle-unit-spawners');
    spawnerContainer.innerHTML = '';
    gameState.cooldowns = {};

    playerData.loadout.forEach(unitId => {
        gameState.cooldowns[unitId] = 0;

        const dbData = UNIT_DB[unitId];
        const btn = document.createElement('button');
        btn.className = 'action-btn unit-btn';
        btn.id = `btn-spawn-${unitId}`;

        btn.innerHTML = `
      <div class="unit-icon">${dbData.icon}</div>
      <div class="btn-cost">${dbData.cost}$</div>
      <div class="cooldown-overlay" id="cd-${unitId}"></div>
    `;

        btn.onclick = () => {
            if (gameState.money >= dbData.cost && gameState.cooldowns[unitId] <= 0) {
                gameState.money -= dbData.cost;
                gameState.cooldowns[unitId] = dbData.cooldown;
                gameState.entities.push(new Unit(true, unitId, 1));
            }
        };
        spawnerContainer.appendChild(btn);
    });

    document.getElementById('wave-display').innerText = stageLevel;
    document.getElementById('game-over-screen').classList.add('hidden');
    document.getElementById('game-over-reward').classList.add('hidden');

    requestAnimationFrame(gameLoop);
}

function updateBattleUI() {
    document.getElementById('money-display').innerText = Math.floor(gameState.money);
    document.getElementById('money-max').innerText = Math.floor(gameState.moneyMax);
    document.getElementById('worker-level').innerText = gameState.workerLevel;

    const upBtn = document.getElementById('btn-upgrade-worker');
    if (gameState.workerLevel >= MAX_WALLET_LEVEL) {
        document.getElementById('worker-cost').innerText = "MAX";
        upBtn.setAttribute('disabled', 'true');
    } else {
        document.getElementById('worker-cost').innerText = Math.floor(gameState.workerCost);
        if (gameState.money >= gameState.workerCost) upBtn.removeAttribute('disabled');
        else upBtn.setAttribute('disabled', 'true');
    }

    playerData.loadout.forEach(unitId => {
        const btn = document.getElementById(`btn-spawn-${unitId}`);
        const cdOverlay = document.getElementById(`cd-${unitId}`);
        const cost = UNIT_DB[unitId].cost;
        const cdRatio = gameState.cooldowns[unitId] / UNIT_DB[unitId].cooldown;

        if (cdRatio > 0) {
            cdOverlay.style.height = `${cdRatio * 100}%`;
        } else {
            cdOverlay.style.height = `0%`;
        }

        if (gameState.money >= cost && gameState.cooldowns[unitId] <= 0) {
            btn.removeAttribute('disabled');
        } else {
            btn.setAttribute('disabled', 'true');
        }
    });
}

function spawnEnemyLogic() {
    let f = gameState.frame;
    const stageMult = 1 + ((gameState.stage - 1) * 0.15);

    let spawnRateMult = Math.max(0.6, 1 - ((gameState.stage - 1) * 0.04));

    // Enemies spawn less frequently now since they are slower 
    if (f > 400 * spawnRateMult && f % Math.floor(400 * spawnRateMult) === 0) {
        gameState.entities.push(new Unit(false, 'doge', stageMult));
    }

    if (gameState.stage >= 2 && f > 1200 * spawnRateMult && f % Math.floor(550 * spawnRateMult) === 0) {
        gameState.entities.push(new Unit(false, 'snache', stageMult));
    }

    if (gameState.stage >= 4 && f > 2000 * spawnRateMult && f % Math.floor(800 * spawnRateMult) === 0) {
        gameState.entities.push(new Unit(false, 'hippo', stageMult));
    }

    if (gameState.stage >= 7 && f > 3600 * spawnRateMult && f % Math.floor(1200 * spawnRateMult) === 0) {
        gameState.entities.push(new Unit(false, 'gorilla', stageMult));
    }
}

function gameLoop() {
    if (!gameState.active) return;

    gameState.frame++;
    gameState.money = Math.min(gameState.moneyMax, gameState.money + gameState.moneyRate);

    for (let k in gameState.cooldowns) {
        if (gameState.cooldowns[k] > 0) gameState.cooldowns[k]--;
    }

    spawnEnemyLogic();

    // Boss mechanic
    if (!gameState.enemyBase.bossSpawned && gameState.enemyBase.hp <= gameState.enemyBase.maxHp * 0.5) {
        gameState.enemyBase.bossSpawned = true;

        gameState.entities.forEach(e => {
            if (e instanceof Unit && e.isPlayer) {
                // Trigger a physical knockback jump instead of teleporting
                e.triggerKnockback(-4, 8);
            }
        });

        const stageMult = 1 + ((gameState.stage - 1) * 0.15);
        let bossType = 'face';
        if (gameState.stage >= 5) bossType = 'nyandam';
        if (gameState.stage === 10) {
            gameState.entities.push(new Unit(false, 'nyandam', stageMult));
            gameState.entities.push(new Unit(false, 'face', stageMult));
        } else {
            gameState.entities.push(new Unit(false, bossType, stageMult));
        }
    }

    gameState.entities.forEach(e => {
        if (e instanceof Unit) e.update(gameState.entities);
    });

    gameState.entities = gameState.entities.filter(e => !e.isDead);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#65a30d'; ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
    let grd = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grd.addColorStop(0, "#87CEEB"); grd.addColorStop(1, "#E0F6FF");
    ctx.fillStyle = grd; ctx.fillRect(0, 0, canvas.width, GROUND_Y);

    gameState.entities.forEach(e => e.draw(ctx));
    updateBattleUI();

    if (gameState.playerBase.hp <= 0) endGame(false);
    else if (gameState.enemyBase.hp <= 0) endGame(true);
    else requestAnimationFrame(gameLoop);
}

function endGame(playerWon) {
    gameState.active = false;
    playAudio(null); // Stop battle BGM

    const screen = document.getElementById('game-over-screen');
    const title = document.getElementById('game-over-title');
    const rewardText = document.getElementById('game-over-reward');
    const xpRewardSpan = document.getElementById('reward-xp');
    const hint = document.getElementById('game-over-hint');
    const btnReturn = document.getElementById('btn-return-menu');
    const interactArea = document.getElementById('game-over-content');

    screen.classList.remove('hidden');
    document.getElementById('ui-layer').style.pointerEvents = 'auto';

    // Reset UI for victory sequence
    rewardText.classList.add('hidden');
    btnReturn.classList.add('hidden');
    hint.classList.remove('hidden');

    // Remove old listeners to avoid stacking
    const newInteractArea = interactArea.cloneNode(true);
    interactArea.parentNode.replaceChild(newInteractArea, interactArea);

    // Safety timeout to prevent immediate double clicks
    let canClick = false;
    setTimeout(() => canClick = true, 500);

    if (playerWon) {
        playAudio('sfx-win');

        title.innerText = '大獲全勝';
        title.style.color = '#eab308'; // Gold color

        let step = 0;
        newInteractArea.addEventListener('click', () => {
            if (!canClick) return;
            if (step === 0) {
                // Step 1: Reveal Reward
                step++;
                playAudio('sfx-reward');

                const xpReward = gameState.stage * 1000 + 500;
                xpRewardSpan.innerText = xpReward;

                playerData.catFood += CF_PER_STAGE;
                playerData.xp += xpReward;

                if (gameState.stage > playerData.clearedStages) {
                    playerData.clearedStages = gameState.stage;
                }
                saveData();

                rewardText.classList.remove('hidden');

                // Block clicks briefly so they don't accidentally skip the reward text
                canClick = false;
                setTimeout(() => canClick = true, 800);
            } else if (step === 1) {
                // Step 2: Return to Menu
                document.getElementById('ui-layer').style.pointerEvents = 'none';
                showScreen('screen-stages');
            }
        });

    } else {
        // Loss sequence
        playAudio('sfx-lose'); // Play loss SFX

        // Deduct stamina for failing
        const cost = getStageStaminaCost(gameState.stage);
        if (playerData.stamina >= cost) {
            playerData.stamina -= cost;
            saveData();
        }

        title.innerText = '失敗...';
        title.style.color = '#ef4444';

        newInteractArea.addEventListener('click', () => {
            if (!canClick) return;
            document.getElementById('ui-layer').style.pointerEvents = 'none';
            showScreen('screen-stages');
        });
    }
}

document.getElementById('btn-upgrade-worker').addEventListener('click', () => {
    if (gameState.workerLevel < MAX_WALLET_LEVEL && gameState.money >= gameState.workerCost) {
        gameState.money -= gameState.workerCost;
        gameState.workerLevel++;
        gameState.moneyMax *= CONFIG.workerMaxMult;
        gameState.workerCost = gameState.moneyMax * 0.9;
        gameState.moneyRate += 0.2;
    }
});

// Remove old return menu listener since it's handled completely by the new interactArea flow
// Boot Game
loadData();
checkDailyLogin();
showScreen('screen-main');
