(() => {
  "use strict";

  // =========================================================
  // 1. REFERÊNCIAS DO DOM
  // =========================================================
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  // Canvas auxiliar para iluminação dinâmica e ciclo dia/noite
  const lightCanvas = document.createElement("canvas");
  lightCanvas.width = canvas.width;
  lightCanvas.height = canvas.height;
  const lightCtx = lightCanvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudLevel = document.getElementById("hud-level");
  const hudHpFill = document.getElementById("hud-hp-fill");
  const hudHpText = document.getElementById("hud-hp-text");
  const hudEnFill = document.getElementById("hud-en-fill");
  const hudEnText = document.getElementById("hud-en-text");
  const hudXpFill = document.getElementById("hud-xp-fill");
  const hudXpText = document.getElementById("hud-xp-text");
  const hudRegion = document.getElementById("hud-region");
  const hudQuestText = document.getElementById("hud-quest-text");
  const hudCoins = document.getElementById("hud-coins");

  const regionBanner = document.getElementById("region-banner");
  const regionBannerTitle = document.getElementById("region-banner-title");
  const interactPrompt = document.getElementById("interact-prompt");
  const interactText = document.getElementById("interact-text");

  const titleScreen = document.getElementById("title-screen");
  const btnNewGame = document.getElementById("btn-new-game");
  const btnContinue = document.getElementById("btn-continue");
  const btnTitleSettings = document.getElementById("btn-title-settings");
  const btnResetSave = document.getElementById("btn-reset-save");

  const dialogueBox = document.getElementById("dialogue-box");
  const dialogueSpeaker = document.getElementById("dialogue-speaker");
  const dialogueRole = document.getElementById("dialogue-role");
  const dialogueText = document.getElementById("dialogue-text");
  const btnDialogueNext = document.getElementById("btn-dialogue-next");

  const inventoryModal = document.getElementById("inventory-modal");
  const equipWeaponEl = document.getElementById("equip-weapon");
  const equipArmorEl = document.getElementById("equip-armor");
  const statAtkEl = document.getElementById("stat-atk");
  const statDefEl = document.getElementById("stat-def");
  const statLvlEl = document.getElementById("stat-lvl");
  const inventoryGrid = document.getElementById("inventory-grid");

  const questsModal = document.getElementById("quests-modal");
  const questsList = document.getElementById("quests-list");

  const shopModal = document.getElementById("shop-modal");
  const shopCoinsVal = document.getElementById("shop-coins-val");
  const shopBuyList = document.getElementById("shop-buy-list");
  const shopSellList = document.getElementById("shop-sell-list");

  const pauseModal = document.getElementById("pause-modal");
  const saveFeedback = document.getElementById("save-feedback");
  const settingsModal = document.getElementById("settings-modal");
  const btnToggleAudio = document.getElementById("btn-toggle-audio");
  const gameoverModal = document.getElementById("gameover-modal");

  // =========================================================
  // 2. SISTEMA DE ÁUDIO NATIVO (WEB AUDIO API)
  // =========================================================
  const AudioFX = (() => {
    let audioCtx = null;
    let enabled = true;

    function ensureCtx() {
      if (!enabled) return null;
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function tone(freq, duration, type = "square", vol = 0.08, slideTo = null) {
      const ac = ensureCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    return {
      isEnabled: () => enabled,
      setEnabled: (val) => { enabled = Boolean(val); },
      swing: () => tone(280, 0.11, "triangle", 0.09, 105),
      hit: () => tone(155, 0.12, "sawtooth", 0.09, 65),
      crit: () => { tone(320, 0.09, "sawtooth", 0.1, 180); setTimeout(() => tone(520, 0.14, "triangle", 0.09), 50); },
      hurt: () => tone(110, 0.18, "sawtooth", 0.11, 55),
      coin: () => { tone(660, 0.08, "sine", 0.08); setTimeout(() => tone(880, 0.12, "sine", 0.08), 60); },
      chest: () => { tone(440, 0.1, "triangle", 0.08); setTimeout(() => tone(660, 0.16, "triangle", 0.09), 90); },
      quest: () => { tone(523, 0.1, "triangle", 0.09); setTimeout(() => tone(659, 0.1, "triangle", 0.09), 90); setTimeout(() => tone(784, 0.2, "triangle", 0.1), 180); },
      click: () => tone(420, 0.05, "sine", 0.05),
    };
  })();

  // =========================================================
  // 3. BANCO DE DADOS: ITENS, LOJA E MISSÕES
  // =========================================================
  const ITEMS = {
    potion_small: { id: "potion_small", name: "Poção de Vida", type: "consumable", icon: "PV", heal: 45, price: 20, sell: 10, desc: "Recupera 45 pontos de vida." },
    potion_large: { id: "potion_large", name: "Elixir Maior", type: "consumable", icon: "EM", heal: 100, price: 45, sell: 22, desc: "Recupera 100 pontos de vida." },
    slime_gel: { id: "slime_gel", name: "Gel de Slime", type: "material", icon: "GS", price: 12, sell: 8, desc: "Recurso viscoso obtido de slimes." },
    crystal_shard: { id: "crystal_shard", name: "Cristal Luminoso", type: "material", icon: "CL", price: 35, sell: 20, desc: "Cristal energético das Cavernas Sombrias." },
    shadow_essence: { id: "shadow_essence", name: "Essência Sombria", type: "material", icon: "ES", price: 50, sell: 30, desc: "Fragmento denso de criaturas das sombras." },
    ancient_key: { id: "ancient_key", name: "Chave Antiga", type: "key", icon: "CH", price: 60, sell: 30, desc: "Abre baús antigos trancados." },
    sword_rusty: { id: "sword_rusty", name: "Espada Enferrujada", type: "weapon", icon: "E1", atk: 8, price: 20, sell: 10, desc: "Espada simples (+8 Ataque)." },
    sword_iron: { id: "sword_iron", name: "Espada de Ferro", type: "weapon", icon: "E2", atk: 16, price: 75, sell: 35, desc: "Lâmina forjada em Eldoria (+16 Ataque)." },
    sword_runic: { id: "sword_runic", name: "Lâmina Rúnica", type: "weapon", icon: "E3", atk: 28, price: 180, sell: 90, desc: "Espada imbuída com luz antiga (+28 Ataque)." },
    tunic_traveler: { id: "tunic_traveler", name: "Túnica de Viajante", type: "armor", icon: "A1", def: 2, price: 20, sell: 10, desc: "Veste leve (+2 Defesa)." },
    armor_leather: { id: "armor_leather", name: "Gibão de Couro", type: "armor", icon: "A2", def: 7, price: 65, sell: 30, desc: "Proteção resistente (+7 Defesa)." },
    armor_shadow: { id: "armor_shadow", name: "Armadura Umbral", type: "armor", icon: "A3", def: 15, price: 160, sell: 80, desc: "Forjada contra as sombras (+15 Defesa)." },
    artifact_light: { id: "artifact_light", name: "Coração da Luz", type: "artifact", icon: "★", price: 0, sell: 0, desc: "Artefato sagrado do reino perdido." },
  };

  const SHOP_STOCK = ["potion_small", "potion_large", "ancient_key", "sword_iron", "armor_leather", "sword_runic", "armor_shadow"];

  const QUESTS_DEF = [
    { id: "q1", name: "O Despertar", desc: "Explore a Floresta Esquecida e encontre o Ancião Rowan.", target: 1, xp: 45, coins: 25 },
    { id: "q2", name: "Criaturas da Floresta", desc: "Derrote 5 Slimes que ameaçam a floresta.", target: 5, xp: 85, coins: 45, item: "potion_small" },
    { id: "q3", name: "O Caminho para Eldoria", desc: "Encontre a entrada da Vila de Eldoria a leste.", target: 1, xp: 65, coins: 35 },
    { id: "q4", name: "Minérios Perdidos", desc: "Colete 3 Cristais Luminosos nas Cavernas Sombrias.", target: 3, xp: 130, coins: 75, item: "ancient_key" },
    { id: "q5", name: "A Ameaça das Sombras", desc: "Derrote o Guardião Umbral nas Cavernas Sombrias.", target: 1, xp: 240, coins: 150 },
    { id: "q6", name: "O Segredo das Ruínas", desc: "Recupere o Artefato Coração da Luz nas Ruínas Perdidas.", target: 1, xp: 400, coins: 250 },
  ];

  // =========================================================
  // 4. CONSTANTES DO MUNDO E REGIÕES
  // =========================================================
  const TILE_SIZE = 32;
  const SAVE_KEY = "shadows_of_the_lost_save_v1";

  const REGIONS = {
    forest: {
      id: "forest",
      name: "Floresta Esquecida",
      cols: 40,
      rows: 30,
      palette: { floor: "#1c3b23", floorAlt: "#22462a", path: "#6b5335", wall: "#112416", water: "#1b4d7a", accent: "#4ade80" },
      ambientColor: "rgba(134, 239, 172, 0.5)",
      hasDayNight: true,
      baseDarkness: 0.16,
    },
    eldoria: {
      id: "eldoria",
      name: "Vila de Eldoria",
      cols: 34,
      rows: 26,
      palette: { floor: "#3b352c", floorAlt: "#463f34", path: "#786954", wall: "#241d17", water: "#2563eb", accent: "#fbbf24" },
      ambientColor: "rgba(251, 191, 36, 0.55)",
      hasDayNight: true,
      baseDarkness: 0.12,
    },
    caves: {
      id: "caves",
      name: "Cavernas Sombrias",
      cols: 38,
      rows: 28,
      palette: { floor: "#15192e", floorAlt: "#1b213b", path: "#262d4d", wall: "#0b0d1a", water: "#1e1b4b", accent: "#22d3ee" },
      ambientColor: "rgba(34, 211, 238, 0.6)",
      hasDayNight: false,
      baseDarkness: 0.58,
    },
    ruins: {
      id: "ruins",
      name: "Ruínas Perdidas",
      cols: 38,
      rows: 28,
      palette: { floor: "#221b20", floorAlt: "#2b2228", path: "#42333b", wall: "#120d10", water: "#450a0a", accent: "#f87171" },
      ambientColor: "rgba(248, 113, 113, 0.55)",
      hasDayNight: false,
      baseDarkness: 0.44,
    },
  };

  function buildRegionMaps() {
    const maps = {};

    const f = createEmptyGrid(40, 30, 0);
    addBorderWalls(f, 1);
    carvePathRect(f, 4, 14, 38, 16, 2);
    carvePathRect(f, 18, 3, 20, 26, 2);
    for (let y = 1; y < 29; y++) {
      if (y < 13 || y > 17) { f[y][25] = 3; f[y][26] = 3; }
      else { f[y][25] = 4; f[y][26] = 4; }
    }
    placeBlock(f, 6, 5, 4, 3, 1);
    placeBlock(f, 11, 20, 4, 3, 1);
    placeBlock(f, 29, 5, 5, 4, 1);
    placeBlock(f, 30, 20, 4, 4, 5);
    f[26][19] = 2; f[27][19] = 2;
    f[14][39] = 2; f[15][39] = 2; f[16][39] = 2;
    f[0][18] = 2; f[0][19] = 2; f[0][20] = 2;
    maps.forest = f;

    const e = createEmptyGrid(34, 26, 0);
    addBorderWalls(e, 1);
    carvePathRect(e, 1, 12, 32, 14, 2);
    carvePathRect(e, 16, 4, 18, 22, 2);
    placeBlock(e, 6, 5, 6, 4, 5);
    placeBlock(e, 22, 5, 6, 4, 5);
    placeBlock(e, 8, 17, 6, 4, 5);
    placeBlock(e, 21, 17, 6, 4, 5);
    e[13][17] = 6;
    e[12][0] = 2; e[13][0] = 2; e[14][0] = 2;
    e[0][28] = 2; e[0][29] = 2;
    maps.eldoria = e;

    const c = createEmptyGrid(38, 28, 0);
    addBorderWalls(c, 1);
    carvePathRect(c, 16, 2, 21, 26, 2);
    carvePathRect(c, 4, 12, 33, 15, 2);
    placeBlock(c, 8, 5, 4, 4, 5);
    placeBlock(c, 26, 5, 4, 4, 5);
    placeBlock(c, 8, 19, 4, 4, 5);
    placeBlock(c, 26, 19, 4, 4, 5);
    c[13][12] = 7; c[14][12] = 7;
    c[13][25] = 7; c[14][25] = 7;
    c[27][18] = 2; c[27][19] = 2;
    maps.caves = c;

    const r = createEmptyGrid(38, 28, 0);
    addBorderWalls(r, 1);
    carvePathRect(r, 4, 12, 33, 15, 2);
    carvePathRect(r, 17, 3, 20, 26, 2);
    placeBlock(r, 9, 6, 2, 2, 5);
    placeBlock(r, 27, 6, 2, 2, 5);
    placeBlock(r, 9, 20, 2, 2, 5);
    placeBlock(r, 27, 20, 2, 2, 5);
    placeBlock(r, 15, 7, 8, 1, 5);
    r[27][18] = 2; r[27][19] = 2;
    maps.ruins = r;

    return maps;
  }

  function createEmptyGrid(cols, rows, fill) {
    return Array.from({ length: rows }, () => Array(cols).fill(fill));
  }
  function addBorderWalls(grid, tile) {
    const rows = grid.length, cols = grid[0].length;
    for (let x = 0; x < cols; x++) { grid[0][x] = tile; grid[rows - 1][x] = tile; }
    for (let y = 0; y < rows; y++) { grid[y][0] = tile; grid[y][cols - 1] = tile; }
  }
  function carvePathRect(grid, x1, y1, x2, y2, tile) {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) if (grid[y]?.[x] !== undefined) grid[y][x] = tile;
  }
  function placeBlock(grid, x, y, w, h, tile) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (grid[yy]?.[xx] !== undefined) grid[yy][xx] = tile;
  }

  const REGION_MAPS = buildRegionMaps();

  // =========================================================
  // 5. ESTADO DO JOGO, CÂMERA E PARTÍCULAS
  // =========================================================
  let screenMode = "title";
  let currentRegionId = "forest";
  let lastTime = 0;
  let animClock = 0;
  let dayTime = 0; // Ciclo dia/noite

  const camera = { x: 0, y: 0, shake: 0 };
  const keys = new Set();
  const mobileDirs = new Map();

  const player = {
    x: 6 * TILE_SIZE,
    y: 15 * TILE_SIZE,
    radius: 11,
    speed: 175,
    vx: 0,
    vy: 0,
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 100,
    level: 1,
    xp: 0,
    xpNext: 100,
    baseAtk: 6,
    baseDef: 2,
    coins: 20,
    dir: "down",
    walkTimer: 0,
    isMoving: false,
    isSprinting: false,
    attackTimer: 0,
    attackCooldown: 0,
    interactAnim: 0,
    invulnTimer: 0,
    deathTimer: 0,
    weapon: "sword_rusty",
    armor: "tunic_traveler",
    inventory: { potion_small: 2, sword_rusty: 1, tunic_traveler: 1 },
  };

  let worldState = {
    openedChests: {},
    collectedItems: {},
    defeatedBosses: {},
    unlockedRegions: { forest: true, eldoria: true, caves: true, ruins: true },
    ruinsPuzzle: { pillar1: false, pillar2: false, gateOpen: false },
    quests: {
      q1: { status: "active", progress: 0 },
      q2: { status: "locked", progress: 0 },
      q3: { status: "locked", progress: 0 },
      q4: { status: "locked", progress: 0 },
      q5: { status: "locked", progress: 0 },
      q6: { status: "locked", progress: 0 },
    },
  };

  let enemies = [];
  let npcsRuntime = [];
  let floatingTexts = [];
  let slashEffects = [];
  let particles = [];
  let ambientParticles = Array.from({ length: 42 }, () => ({
    x: Math.random() * 1280,
    y: Math.random() * 960,
    r: 1 + Math.random() * 2,
    vx: (Math.random() - 0.5) * 16,
    vy: (Math.random() - 0.5) * 16,
    phase: Math.random() * Math.PI * 2,
  }));

  const REGION_ENTITIES = {
    forest: {
      npcs: [
        {
          id: "rowan", name: "Ancião Rowan", role: "Guardião da Floresta",
          x: 19 * TILE_SIZE, y: 14 * TILE_SIZE, color: "#7c3aed", hair: "#e2e8f0",
          lines: [
            "Você finalmente acordou, jovem viajante. Encontramos você desacordado perto das ruínas.",
            "Uma sombra antiga despertou nas cavernas ao norte e ameaça consumir o reino.",
            "Prove sua força derrotando os Slimes da floresta e siga para leste até a Vila de Eldoria.",
          ],
          onTalk: () => {
            if (worldState.quests.q1.status === "active") {
              completeQuest("q1");
              unlockQuest("q2");
              unlockQuest("q3");
            }
          },
        },
      ],
      chests: [
        { id: "f_chest_1", x: 19 * TILE_SIZE, y: 27 * TILE_SIZE, loot: { coins: 35, item: "potion_small" }, locked: false },
        { id: "f_chest_2", x: 32 * TILE_SIZE, y: 21 * TILE_SIZE, loot: { coins: 50, item: "ancient_key" }, locked: false },
      ],
      pickups: [],
      portals: [
        { x: 39 * TILE_SIZE, y: 15 * TILE_SIZE, target: "eldoria", spawnX: 2 * TILE_SIZE, spawnY: 13 * TILE_SIZE, label: "Vila de Eldoria" },
        { x: 19 * TILE_SIZE, y: 1 * TILE_SIZE, target: "caves", spawnX: 18 * TILE_SIZE, spawnY: 25 * TILE_SIZE, label: "Cavernas Sombrias" },
      ],
      enemySpawns: [
        { type: "slime", x: 10 * TILE_SIZE, y: 10 * TILE_SIZE },
        { type: "slime", x: 14 * TILE_SIZE, y: 19 * TILE_SIZE },
        { type: "slime", x: 22 * TILE_SIZE, y: 10 * TILE_SIZE },
        { type: "slime", x: 28 * TILE_SIZE, y: 15 * TILE_SIZE },
        { type: "slime", x: 33 * TILE_SIZE, y: 11 * TILE_SIZE },
        { type: "goblin", x: 29 * TILE_SIZE, y: 24 * TILE_SIZE },
        { type: "goblin", x: 15 * TILE_SIZE, y: 7 * TILE_SIZE },
      ],
    },
    eldoria: {
      npcs: [
        {
          id: "lyra", name: "Mercadora Lyra", role: "Comerciante de Eldoria",
          x: 13 * TILE_SIZE, y: 11 * TILE_SIZE, color: "#d97706", hair: "#78350f", patrol: 24,
          lines: ["Bem-vindo ao Mercado de Eldoria! Tenho poções, armas e armaduras para sua jornada."],
          opensShop: true,
        },
        {
          id: "garrett", name: "Ferreiro Garrett", role: "Mestre da Forja",
          x: 23 * TILE_SIZE, y: 11 * TILE_SIZE, color: "#ea580c", hair: "#1e293b", patrol: 20,
          lines: [
            "As Cavernas Sombrias ao norte da floresta guardam Cristais Luminosos preciosos.",
            "Se você coletar 3 cristais e derrotar o Guardião Umbral, o caminho para a verdade se abrirá.",
          ],
          onTalk: () => { unlockQuest("q4"); unlockQuest("q5"); },
        },
        {
          id: "aldric", name: "Guarda Aldric", role: "Sentinela do Portão",
          x: 28 * TILE_SIZE, y: 3 * TILE_SIZE, color: "#2563eb", hair: "#94a3b8",
          lines: [
            "Ao norte ficam as Ruínas Perdidas. Dizem que o Artefato Coração da Luz repousa lá dentro.",
            "Use a fogueira no centro da vila sempre que precisar recuperar suas forças!",
          ],
          onTalk: () => { unlockQuest("q6"); },
        },
      ],
      chests: [{ id: "e_chest_1", x: 5 * TILE_SIZE, y: 22 * TILE_SIZE, loot: { coins: 40, item: "potion_small" }, locked: false }],
      pickups: [],
      portals: [
        { x: 1 * TILE_SIZE, y: 13 * TILE_SIZE, target: "forest", spawnX: 37 * TILE_SIZE, spawnY: 15 * TILE_SIZE, label: "Floresta Esquecida" },
        { x: 28 * TILE_SIZE, y: 1 * TILE_SIZE, target: "ruins", spawnX: 18 * TILE_SIZE, spawnY: 25 * TILE_SIZE, label: "Ruínas Perdidas" },
      ],
      enemySpawns: [],
    },
    caves: {
      npcs: [],
      chests: [{ id: "c_chest_rare", x: 33 * TILE_SIZE, y: 4 * TILE_SIZE, loot: { coins: 120, item: "sword_runic" }, locked: true }],
      pickups: [
        { id: "c_crys_1", item: "crystal_shard", x: 6 * TILE_SIZE, y: 13 * TILE_SIZE },
        { id: "c_crys_2", item: "crystal_shard", x: 31 * TILE_SIZE, y: 13 * TILE_SIZE },
        { id: "c_crys_3", item: "crystal_shard", x: 19 * TILE_SIZE, y: 4 * TILE_SIZE },
      ],
      portals: [{ x: 18 * TILE_SIZE, y: 26 * TILE_SIZE, target: "forest", spawnX: 19 * TILE_SIZE, spawnY: 3 * TILE_SIZE, label: "Floresta Esquecida" }],
      enemySpawns: [
        { type: "skeleton", x: 11 * TILE_SIZE, y: 13 * TILE_SIZE },
        { type: "skeleton", x: 27 * TILE_SIZE, y: 13 * TILE_SIZE },
        { type: "shadow", x: 18 * TILE_SIZE, y: 9 * TILE_SIZE },
        { type: "boss_cave", x: 19 * TILE_SIZE, y: 5 * TILE_SIZE },
      ],
    },
    ruins: {
      npcs: [],
      chests: [{ id: "r_chest_artifact", x: 18 * TILE_SIZE, y: 4 * TILE_SIZE, loot: { coins: 200, item: "artifact_light" }, locked: false }],
      pickups: [
        { id: "r_pillar_1", puzzle: "pillar1", x: 7 * TILE_SIZE, y: 13 * TILE_SIZE },
        { id: "r_pillar_2", puzzle: "pillar2", x: 30 * TILE_SIZE, y: 13 * TILE_SIZE },
      ],
      portals: [{ x: 18 * TILE_SIZE, y: 26 * TILE_SIZE, target: "eldoria", spawnX: 28 * TILE_SIZE, spawnY: 3 * TILE_SIZE, label: "Vila de Eldoria" }],
      enemySpawns: [
        { type: "skeleton", x: 12 * TILE_SIZE, y: 13 * TILE_SIZE },
        { type: "shadow", x: 25 * TILE_SIZE, y: 13 * TILE_SIZE },
        { type: "boss_ruins", x: 18 * TILE_SIZE, y: 9 * TILE_SIZE },
      ],
    },
  };

  // =========================================================
  // 6. ATRIBUTOS, EVOLUÇÃO E PARTÍCULAS
  // =========================================================
  function getPlayerAtk() {
    const w = ITEMS[player.weapon];
    return player.baseAtk + (w ? w.atk : 0);
  }
  function getPlayerDef() {
    const a = ITEMS[player.armor];
    return player.baseDef + (a ? a.def : 0);
  }

  function spawnParticles(x, y, color, count = 8, speed = 80, life = 0.45, size = 3) {
    if (particles.length > 180) return; // Otimização de desempenho
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life,
        maxLife: life,
        size: size * (0.7 + Math.random() * 0.6),
      });
    }
  }

  function addItem(itemId, qty = 1) {
    player.inventory[itemId] = (player.inventory[itemId] || 0) + qty;
    if (itemId === "crystal_shard" && worldState.quests.q4.status === "active") {
      worldState.quests.q4.progress = Math.min(3, worldState.quests.q4.progress + qty);
      if (worldState.quests.q4.progress >= 3) completeQuest("q4");
    }
    if (itemId === "artifact_light" && worldState.quests.q6.status === "active") {
      completeQuest("q6");
    }
  }

  function gainXP(amount) {
    player.xp += amount;
    while (player.xp >= player.xpNext) {
      player.xp -= player.xpNext;
      player.level += 1;
      player.xpNext = Math.floor(player.xpNext * 1.35);
      player.maxHp += 20;
      player.hp = player.maxHp;
      player.maxEnergy += 10;
      player.energy = player.maxEnergy;
      player.baseAtk += 3;
      player.baseDef += 1;
      AudioFX.quest();
      spawnParticles(player.x, player.y, "#facc15", 22, 120, 0.7, 4);
      spawnFloatingText(player.x, player.y - 26, `NÍVEL ${player.level}!`, "#facc15");
    }
    updateHUD();
  }

  function unlockQuest(qId) {
    const q = worldState.quests[qId];
    if (q && q.status === "locked") {
      q.status = "active";
      q.progress = 0;
      updateHUD();
    }
  }

  function completeQuest(qId) {
    const q = worldState.quests[qId];
    const def = QUESTS_DEF.find((d) => d.id === qId);
    if (!q || !def || q.status === "completed") return;
    q.status = "completed";
    q.progress = def.target;
    player.coins += def.coins;
    if (def.item) addItem(def.item, 1);
    gainXP(def.xp);
    AudioFX.quest();
    spawnFloatingText(player.x, player.y - 36, `Missão Concluída: ${def.name}`, "#4ade80");
    updateHUD();
  }

  // =========================================================
  // 7. REGIÕES, INIMIGOS E COMBATE DINÂMICO
  // =========================================================
  const ENEMY_TYPES = {
    slime: { name: "Slime", hp: 32, atk: 9, speed: 62, xp: 20, coins: 8, radius: 11, color: "#4ade80", aggro: 160 },
    goblin: { name: "Goblin", hp: 52, atk: 14, speed: 112, xp: 35, coins: 15, radius: 12, color: "#84cc16", aggro: 210 },
    skeleton: { name: "Esqueleto", hp: 75, atk: 20, speed: 90, xp: 50, coins: 22, radius: 13, color: "#e2e8f0", aggro: 220 },
    shadow: { name: "Criatura das Sombras", hp: 95, atk: 24, speed: 125, xp: 70, coins: 30, radius: 13, color: "#a855f7", aggro: 250 },
    boss_cave: { name: "Guardião Umbral", hp: 260, atk: 30, speed: 96, xp: 180, coins: 100, radius: 22, color: "#c026d3", aggro: 300, isBoss: true },
    boss_ruins: { name: "Eco das Sombras", hp: 340, atk: 36, speed: 106, xp: 250, coins: 150, radius: 24, color: "#ef4444", aggro: 320, isBoss: true },
  };

  function enterRegion(regionId, spawnX, spawnY) {
    currentRegionId = regionId;
    player.x = spawnX;
    player.y = spawnY;
    player.vx = 0;
    player.vy = 0;

    const def = REGION_ENTITIES[regionId];
    npcsRuntime = def.npcs.map((n) => ({ ...n, homeX: n.x, homeY: n.y, walkPhase: Math.random() * 6 }));
    enemies = [];
    def.enemySpawns.forEach((sp, idx) => {
      const tpl = ENEMY_TYPES[sp.type];
      if (tpl.isBoss && worldState.defeatedBosses[sp.type]) return;
      enemies.push({
        id: `${regionId}_e_${idx}`,
        type: sp.type,
        name: tpl.name,
        x: sp.x, y: sp.y,
        hp: tpl.hp, maxHp: tpl.hp,
        atk: tpl.atk, speed: tpl.speed,
        xp: tpl.xp, coins: tpl.coins,
        radius: tpl.radius, color: tpl.color,
        aggro: tpl.aggro, isBoss: Boolean(tpl.isBoss),
        atkCooldown: 0, hurtTimer: 0,
        knockVx: 0, knockVy: 0,
        animPhase: Math.random() * 6,
      });
    });

    if (regionId === "eldoria" && worldState.quests.q3.status === "active") {
      completeQuest("q3");
    }

    regionBannerTitle.textContent = REGIONS[regionId].name;
    regionBanner.hidden = false;
    setTimeout(() => { regionBanner.hidden = true; }, 2000);
    updateHUD();
  }

  function isSolidAt(px, py) {
    const grid = REGION_MAPS[currentRegionId];
    const tx = Math.floor(px / TILE_SIZE);
    const ty = Math.floor(py / TILE_SIZE);
    if (ty < 0 || ty >= grid.length || tx < 0 || tx >= grid[0].length) return true;
    const tile = grid[ty][tx];
    return tile === 1 || tile === 3 || tile === 5;
  }

  function moveWithCollision(entity, dx, dy) {
    const r = entity.radius;
    const nextX = entity.x + dx;
    if (!isSolidAt(nextX - r, entity.y - r) && !isSolidAt(nextX + r, entity.y - r) &&
        !isSolidAt(nextX - r, entity.y + r) && !isSolidAt(nextX + r, entity.y + r)) {
      entity.x = nextX;
    }
    const nextY = entity.y + dy;
    if (!isSolidAt(entity.x - r, nextY - r) && !isSolidAt(entity.x + r, nextY - r) &&
        !isSolidAt(entity.x - r, nextY + r) && !isSolidAt(entity.x + r, nextY + r)) {
      entity.y = nextY;
    }
  }

  function performAttack() {
    if (screenMode !== "playing" || player.attackCooldown > 0 || player.energy < 12) return;
    player.energy -= 12;
    player.attackTimer = 0.22;
    player.attackCooldown = 0.32;
    AudioFX.swing();

    const reach = 46;
    let dirX = 0, dirY = 0;
    if (player.dir === "up") dirY = -1;
    if (player.dir === "down") dirY = 1;
    if (player.dir === "left") dirX = -1;
    if (player.dir === "right") dirX = 1;

    const hitX = player.x + dirX * 22;
    const hitY = player.y + dirY * 22;
    slashEffects.push({ x: player.x, y: player.y, dir: player.dir, life: 0.18, maxLife: 0.18 });

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dist = Math.hypot(e.x - hitX, e.y - hitY);
      if (dist <= reach + e.radius) {
        const isCrit = Math.random() < 0.22;
        const baseDmg = getPlayerAtk() + Math.floor(Math.random() * 4);
        const dmg = isCrit ? Math.floor(baseDmg * 1.6) : baseDmg;
        e.hp -= dmg;
        e.hurtTimer = 0.2;
        const kDist = Math.hypot(e.x - player.x, e.y - player.y) || 1;
        e.knockVx = ((e.x - player.x) / kDist) * (isCrit ? 240 : 185);
        e.knockVy = ((e.y - player.y) / kDist) * (isCrit ? 240 : 185);

        camera.shake = Math.max(camera.shake, isCrit ? 7 : 3.5);
        if (isCrit) {
          AudioFX.crit();
          spawnParticles(e.x, e.y, "#facc15", 14, 130, 0.45, 3.5);
          spawnFloatingText(e.x, e.y - 20, `CRÍTICO -${dmg}!`, "#facc15");
        } else {
          AudioFX.hit();
          spawnParticles(e.x, e.y, "#fca5a5", 8, 95, 0.35, 2.8);
          spawnFloatingText(e.x, e.y - 16, `-${dmg}`, "#f87171");
        }

        if (e.hp <= 0) handleEnemyDefeated(e, i);
      }
    }
    updateHUD();
  }

  function handleEnemyDefeated(e, index) {
    enemies.splice(index, 1);
    player.coins += e.coins;
    gainXP(e.xp);
    AudioFX.coin();
    spawnParticles(e.x, e.y, e.color, e.isBoss ? 28 : 14, e.isBoss ? 150 : 95, 0.6, e.isBoss ? 4.5 : 3);
    if (e.isBoss) camera.shake = 12;
    spawnFloatingText(e.x, e.y - 26, `+${e.xp} EXP`, "#38bdf8");

    if (e.type === "slime") {
      addItem("slime_gel", 1);
      if (worldState.quests.q2.status === "active") {
        worldState.quests.q2.progress += 1;
        if (worldState.quests.q2.progress >= 5) completeQuest("q2");
      }
    } else if (e.type === "shadow") {
      addItem("shadow_essence", 1);
    } else if (e.type === "boss_cave") {
      worldState.defeatedBosses.boss_cave = true;
      if (worldState.quests.q5.status === "active") completeQuest("q5");
    } else if (e.type === "boss_ruins") {
      worldState.defeatedBosses.boss_ruins = true;
    }
    updateHUD();
  }

  function damagePlayer(amount) {
    if (player.invulnTimer > 0 || screenMode !== "playing") return;
    const reduced = Math.max(2, amount - getPlayerDef());
    player.hp = Math.max(0, player.hp - reduced);
    player.invulnTimer = 0.7;
    camera.shake = Math.max(camera.shake, 6);
    AudioFX.hurt();
    spawnParticles(player.x, player.y, "#ef4444", 10, 90, 0.4, 3);
    spawnFloatingText(player.x, player.y - 18, `-${reduced}`, "#ef4444");
    updateHUD();

    if (player.hp <= 0) {
      player.deathTimer = 0.8;
      screenMode = "gameover";
      gameoverModal.hidden = false;
    }
  }

  function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, life: 0.95 });
  }

  // =========================================================
  // 8. INTERAÇÕES, DIÁLOGOS, BAÚS E QUEBRA-CABEÇA
  // =========================================================
  let activeDialogue = null;

  function findNearbyInteraction() {
    const def = REGION_ENTITIES[currentRegionId];
    for (const npc of npcsRuntime) {
      if (Math.hypot(player.x - npc.x, player.y - npc.y) < 46) {
        return { type: "npc", target: npc, label: `Conversar com ${npc.name}` };
      }
    }
    for (const chest of def.chests) {
      if (!worldState.openedChests[chest.id] && Math.hypot(player.x - chest.x, player.y - chest.y) < 42) {
        return { type: "chest", target: chest, label: chest.locked ? "Abrir Baú Trancado" : "Abrir Baú" };
      }
    }
    for (const pk of def.pickups) {
      if (pk.item && !worldState.collectedItems[pk.id] && Math.hypot(player.x - pk.x, player.y - pk.y) < 38) {
        return { type: "pickup", target: pk, label: "Coletar Cristal Luminoso" };
      }
      if (pk.puzzle && !worldState.ruinsPuzzle[pk.puzzle] && Math.hypot(player.x - pk.x, player.y - pk.y) < 42) {
        return { type: "puzzle", target: pk, label: "Ativar Pilar Rúnico" };
      }
    }
    if (currentRegionId === "eldoria" && Math.hypot(player.x - 17 * TILE_SIZE, player.y - 13 * TILE_SIZE) < 48) {
      return { type: "heal", label: "Descansar na Fogueira (Recuperar Vida)" };
    }
    return null;
  }

  function triggerInteraction() {
    if (screenMode === "dialogue") {
      advanceDialogue();
      return;
    }
    if (screenMode !== "playing") return;
    const found = findNearbyInteraction();
    if (!found) return;
    player.interactAnim = 0.25;

    if (found.type === "npc") {
      startDialogue(found.target);
    } else if (found.type === "chest") {
      const chest = found.target;
      if (chest.locked) {
        if ((player.inventory.ancient_key || 0) > 0) player.inventory.ancient_key -= 1;
        else { spawnFloatingText(chest.x, chest.y - 16, "Precisa de Chave Antiga!", "#fbbf24"); return; }
      }
      worldState.openedChests[chest.id] = true;
      player.coins += chest.loot.coins || 0;
      if (chest.loot.item) addItem(chest.loot.item, 1);
      AudioFX.chest();
      spawnParticles(chest.x, chest.y, "#facc15", 16, 100, 0.55, 3);
      spawnFloatingText(chest.x, chest.y - 20, `+${chest.loot.coins} Moedas!`, "#facc15");
      updateHUD();
    } else if (found.type === "pickup") {
      worldState.collectedItems[found.target.id] = true;
      addItem(found.target.item, 1);
      AudioFX.coin();
      spawnParticles(found.target.x, found.target.y, "#22d3ee", 14, 90, 0.5, 3);
      spawnFloatingText(found.target.x, found.target.y - 16, "+1 Cristal Luminoso", "#22d3ee");
      updateHUD();
    } else if (found.type === "puzzle") {
      worldState.ruinsPuzzle[found.target.puzzle] = true;
      AudioFX.quest();
      spawnParticles(found.target.x, found.target.y, "#38bdf8", 16, 100, 0.5, 3.5);
      spawnFloatingText(found.target.x, found.target.y - 18, "Pilar Ativado!", "#38bdf8");
      if (worldState.ruinsPuzzle.pillar1 && worldState.ruinsPuzzle.pillar2 && !worldState.ruinsPuzzle.gateOpen) {
        worldState.ruinsPuzzle.gateOpen = true;
        REGION_MAPS.ruins[7][18] = 2;
        REGION_MAPS.ruins[7][19] = 2;
        camera.shake = 6;
        spawnFloatingText(player.x, player.y - 32, "Portão do Santuário Aberto!", "#4ade80");
      }
    } else if (found.type === "heal") {
      player.hp = player.maxHp;
      player.energy = player.maxEnergy;
      AudioFX.quest();
      spawnParticles(player.x, player.y, "#4ade80", 16, 80, 0.6, 3);
      spawnFloatingText(player.x, player.y - 20, "Vida Restaurada!", "#4ade80");
      updateHUD();
    }
  }

  function startDialogue(npc) {
    screenMode = "dialogue";
    activeDialogue = { npc, index: 0 };
    dialogueSpeaker.textContent = npc.name;
    dialogueRole.textContent = npc.role;
    dialogueText.textContent = npc.lines[0];
    dialogueBox.hidden = false;
    AudioFX.click();
  }

  function advanceDialogue() {
    if (!activeDialogue) return;
    activeDialogue.index += 1;
    if (activeDialogue.index < activeDialogue.npc.lines.length) {
      dialogueText.textContent = activeDialogue.npc.lines[activeDialogue.index];
      AudioFX.click();
    } else {
      const npc = activeDialogue.npc;
      dialogueBox.hidden = true;
      activeDialogue = null;
      if (npc.onTalk) npc.onTalk();
      if (npc.opensShop) openShopModal();
      else screenMode = "playing";
    }
  }

  // =========================================================
  // 9. ATUALIZAÇÃO DO LOOP PRINCIPAL
  // =========================================================
  function update(dt) {
    animClock += dt;
    dayTime += dt * 0.04; // Ciclo dia/noite suave
    if (camera.shake > 0) camera.shake = Math.max(0, camera.shake - dt * 22);

    for (const p of ambientParticles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.phase += dt * 2.5;
      if (p.x < 0) p.x += 1280;
      if (p.x > 1280) p.x -= 1280;
      if (p.y < 0) p.y += 960;
      if (p.y > 960) p.y -= 960;
    }

    if (screenMode !== "playing") return;

    if (player.attackTimer > 0) player.attackTimer -= dt;
    if (player.attackCooldown > 0) player.attackCooldown -= dt;
    if (player.invulnTimer > 0) player.invulnTimer -= dt;
    if (player.interactAnim > 0) player.interactAnim -= dt;

    // Movimentação com aceleração/desaceleração suave e corrida (Shift)
    let mx = 0, my = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp") || mobileDirs.has("up")) my -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown") || mobileDirs.has("down")) my += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft") || mobileDirs.has("left")) mx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight") || mobileDirs.has("right")) mx += 1;

    const wantsSprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
    player.isSprinting = wantsSprint && (mx !== 0 || my !== 0) && player.energy > 5;
    if (player.isSprinting) {
      player.energy = Math.max(0, player.energy - 18 * dt);
    } else {
      player.energy = Math.min(player.maxEnergy, player.energy + 24 * dt);
    }

    const currentMaxSpeed = player.isSprinting ? player.speed * 1.38 : player.speed;
    let targetVx = 0, targetVy = 0;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len; my /= len;
      targetVx = mx * currentMaxSpeed;
      targetVy = my * currentMaxSpeed;
      if (Math.abs(mx) > Math.abs(my)) player.dir = mx > 0 ? "right" : "left";
      else player.dir = my > 0 ? "down" : "up";
      player.isMoving = true;
      player.walkTimer += dt * (player.isSprinting ? 14 : 9.5);
      if (player.isSprinting && Math.random() < 0.25) {
        spawnParticles(player.x, player.y + 8, "rgba(203, 213, 225, 0.55)", 1, 20, 0.25, 2.5);
      }
    } else {
      player.isMoving = false;
      player.walkTimer = 0;
    }

    const accel = 1 - Math.exp(-16 * dt);
    player.vx += (targetVx - player.vx) * accel;
    player.vy += (targetVy - player.vy) * accel;
    moveWithCollision(player, player.vx * dt, player.vy * dt);

    // Armadilha
    const tx = Math.floor(player.x / TILE_SIZE);
    const ty = Math.floor(player.y / TILE_SIZE);
    if (REGION_MAPS[currentRegionId][ty]?.[tx] === 7) damagePlayer(10);

    // Portais
    for (const pt of REGION_ENTITIES[currentRegionId].portals) {
      if (Math.hypot(player.x - pt.x, player.y - pt.y) < 26) {
        enterRegion(pt.target, pt.spawnX, pt.spawnY);
        break;
      }
    }

    // Patrulha suave dos NPCs
    for (const npc of npcsRuntime) {
      if (npc.patrol) {
        npc.walkPhase += dt * 1.4;
        npc.x = npc.homeX + Math.sin(npc.walkPhase) * npc.patrol;
      }
    }

    // Inimigos
    for (const e of enemies) {
      e.animPhase += dt * 6;
      if (e.hurtTimer > 0) e.hurtTimer -= dt;
      if (e.atkCooldown > 0) e.atkCooldown -= dt;

      if (Math.abs(e.knockVx) > 2 || Math.abs(e.knockVy) > 2) {
        moveWithCollision(e, e.knockVx * dt, e.knockVy * dt);
        e.knockVx *= 0.85; e.knockVy *= 0.85;
        continue;
      }

      const dist = Math.hypot(player.x - e.x, player.y - e.y);
      if (dist < e.aggro && dist > 4) {
        const vx = ((player.x - e.x) / dist) * e.speed;
        const vy = ((player.y - e.y) / dist) * e.speed;
        moveWithCollision(e, vx * dt, vy * dt);
      }
      if (dist <= e.radius + player.radius + 6 && e.atkCooldown <= 0) {
        e.atkCooldown = 1.0;
        damagePlayer(e.atk);
      }
    }

    // Partículas e textos
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = slashEffects.length - 1; i >= 0; i--) {
      slashEffects[i].life -= dt;
      if (slashEffects[i].life <= 0) slashEffects.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      floatingTexts[i].y -= 28 * dt;
      floatingTexts[i].life -= dt;
      if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
    }

    // Câmera suave
    const reg = REGIONS[currentRegionId];
    const mapW = reg.cols * TILE_SIZE;
    const mapH = reg.rows * TILE_SIZE;
    const targetCamX = Math.max(0, Math.min(mapW - canvas.width, player.x - canvas.width / 2));
    const targetCamY = Math.max(0, Math.min(mapH - canvas.height, player.y - canvas.height / 2));
    camera.x += (targetCamX - camera.x) * 0.14;
    camera.y += (targetCamY - camera.y) * 0.14;

    const nearby = findNearbyInteraction();
    if (nearby) {
      interactText.textContent = nearby.label;
      interactPrompt.hidden = false;
    } else {
      interactPrompt.hidden = true;
    }

    updateHUD();
  }

  // =========================================================
  // 10. RENDERIZAÇÃO PIXEL ART DETALHADA E ILUMINAÇÃO
  // =========================================================
  function drawPixelHero(x, y) {
    const stride = player.isMoving ? Math.sin(player.walkTimer) * 3 : Math.sin(animClock * 2.5) * 0.8;
    const armSwing = player.attackTimer > 0 ? -6 : (player.isMoving ? Math.cos(player.walkTimer) * 2 : 0);

    // Sombra projetada
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(x, y + 11, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (player.invulnTimer > 0 && Math.floor(animClock * 18) % 2 === 0) return;

    const bob = player.isMoving ? Math.abs(Math.sin(player.walkTimer)) * -2 : Math.sin(animClock * 2.5) * 0.6;
    const py = Math.round(y + bob);
    const px = Math.round(x);

    // Botas animadas
    ctx.fillStyle = "#3f2e21";
    ctx.fillRect(px - 6, py + 7 + (stride > 0 ? -1 : 0), 4, 4);
    ctx.fillRect(px + 2, py + 7 + (stride < 0 ? -1 : 0), 4, 4);

    // Capa e Túnica
    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(px - 7, py - 5, 14, 13);
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(px - 5, py - 4, 10, 10);
    // Cinto dourado
    ctx.fillStyle = "#eab308";
    ctx.fillRect(px - 6, py + 3, 12, 2);

    // Cabeça e Rosto
    ctx.fillStyle = "#fed7aa";
    ctx.fillRect(px - 5, py - 14, 10, 9);
    // Olhos
    ctx.fillStyle = "#0f172a";
    if (player.dir !== "up") {
      const eyeOff = player.dir === "left" ? -2 : player.dir === "right" ? 2 : 0;
      ctx.fillRect(px - 3 + eyeOff, py - 10, 2, 2);
      ctx.fillRect(px + 1 + eyeOff, py - 10, 2, 2);
    }
    // Cabelo
    ctx.fillStyle = "#451a03";
    ctx.fillRect(px - 6, py - 16, 12, 4);
    ctx.fillRect(px - 6, py - 13, 2, 4);
    ctx.fillRect(px + 4, py - 13, 2, 4);

    // Espada visível equipada
    const swordColor = player.weapon === "sword_runic" ? "#38bdf8" : player.weapon === "sword_iron" ? "#e2e8f0" : "#94a3b8";
    ctx.fillStyle = swordColor;
    if (player.dir === "right" || player.dir === "down") {
      ctx.fillRect(px + 7, py - 4 + armSwing, 3, 11);
      ctx.fillStyle = "#ca8a04";
      ctx.fillRect(px + 6, py + 2 + armSwing, 5, 2);
    } else {
      ctx.fillRect(px - 10, py - 4 + armSwing, 3, 11);
      ctx.fillStyle = "#ca8a04";
      ctx.fillRect(px - 11, py + 2 + armSwing, 5, 2);
    }
  }

  function drawPixelNPC(npc) {
    const bob = Math.sin(animClock * 2 + npc.walkPhase) * 0.8;
    const px = Math.round(npc.x);
    const py = Math.round(npc.y + bob);

    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(npc.x, npc.y + 11, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = npc.color;
    ctx.fillRect(px - 7, py - 5, 14, 15);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(px - 5, py - 14, 10, 9);
    ctx.fillStyle = npc.hair || "#451a03";
    ctx.fillRect(px - 6, py - 16, 12, 4);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(px - 3, py - 10, 2, 2);
    ctx.fillRect(px + 1, py - 10, 2, 2);
  }

  function drawPixelEnemy(e) {
    const px = Math.round(e.x);
    const py = Math.round(e.y);
    const bounce = Math.sin(e.animPhase) * 2;

    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.ellipse(px, py + e.radius, e.radius * 0.9, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const flash = e.hurtTimer > 0;
    if (e.type === "slime") {
      ctx.fillStyle = flash ? "#ffffff" : "#22c55e";
      ctx.fillRect(px - 10, py - 6 + bounce, 20, 14 - bounce * 0.5);
      ctx.fillStyle = flash ? "#ffffff" : "#86efac";
      ctx.fillRect(px - 7, py - 4 + bounce, 6, 4);
      ctx.fillStyle = "#052e16";
      ctx.fillRect(px - 5, py + bounce, 2, 3);
      ctx.fillRect(px + 3, py + bounce, 2, 3);
    } else if (e.type === "goblin") {
      ctx.fillStyle = flash ? "#ffffff" : "#65a30d";
      ctx.fillRect(px - 7, py - 12 + bounce * 0.5, 14, 10);
      ctx.fillRect(px - 10, py - 10 + bounce * 0.5, 3, 4);
      ctx.fillRect(px + 7, py - 10 + bounce * 0.5, 3, 4);
      ctx.fillStyle = flash ? "#ffffff" : "#78350f";
      ctx.fillRect(px - 6, py - 2, 12, 12);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(px - 4, py - 8 + bounce * 0.5, 2, 2);
      ctx.fillRect(px + 2, py - 8 + bounce * 0.5, 2, 2);
    } else if (e.type === "skeleton") {
      ctx.fillStyle = flash ? "#ffffff" : "#e2e8f0";
      ctx.fillRect(px - 6, py - 14 + bounce * 0.5, 12, 10);
      ctx.fillRect(px - 5, py - 3, 10, 12);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(px - 4, py - 10 + bounce * 0.5, 3, 3);
      ctx.fillRect(px + 1, py - 10 + bounce * 0.5, 3, 3);
    } else {
      // Criatura das Sombras & Chefes
      const r = e.radius;
      ctx.fillStyle = flash ? "#ffffff" : e.color;
      ctx.fillRect(px - r * 0.75, py - r + bounce, r * 1.5, r * 1.8);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(px - 5, py - r * 0.5 + bounce, 3, 3);
      ctx.fillRect(px + 2, py - r * 0.5 + bounce, 3, 3);
    }

    // Barra de vida
    const bw = e.radius * 2.2;
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillRect(px - bw / 2, py - e.radius - 12, bw, 4);
    ctx.fillStyle = e.isBoss ? "#f43f5e" : "#ef4444";
    ctx.fillRect(px - bw / 2, py - e.radius - 12, bw * Math.max(0, e.hp / e.maxHp), 4);
  }

  function render() {
    const reg = REGIONS[currentRegionId];
    const grid = REGION_MAPS[currentRegionId];
    const pal = reg.palette;

    ctx.fillStyle = "#05070c";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
    const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;

    ctx.save();
    ctx.translate(-Math.round(camera.x + shakeX), -Math.round(camera.y + shakeY));

    const startCol = Math.max(0, Math.floor(camera.x / TILE_SIZE));
    const endCol = Math.min(reg.cols - 1, Math.ceil((camera.x + canvas.width) / TILE_SIZE));
    const startRow = Math.max(0, Math.floor(camera.y / TILE_SIZE));
    const endRow = Math.min(reg.rows - 1, Math.ceil((camera.y + canvas.height) / TILE_SIZE));

    const lightSources = [];
    if (screenMode !== "title") {
      lightSources.push({ x: player.x, y: player.y, r: 135, color: "rgba(186, 230, 253, 0.9)" });
    }

    // Tiles detalhados
    for (let y = startRow; y <= endRow; y++) {
      for (let x = startCol; x <= endCol; x++) {
        const tile = grid[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        const hash = (x * 73856093 ^ y * 19349663) & 255;

        ctx.fillStyle = (x + y) % 2 === 0 ? pal.floor : pal.floorAlt;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        if (tile === 0 && currentRegionId === "forest") {
          if (hash < 45) {
            const sway = Math.sin(animClock * 2.5 + x) * 1.5;
            ctx.fillStyle = "#4ade80";
            ctx.fillRect(px + 8 + sway, py + 12, 2, 5);
            ctx.fillRect(px + 13 + sway, py + 14, 2, 4);
          } else if (hash > 235) {
            ctx.fillStyle = "#f43f5e";
            ctx.fillRect(px + 14, py + 14, 4, 4);
          } else if (hash > 220) {
            ctx.fillStyle = "#fde047";
            ctx.fillRect(px + 10, py + 20, 3, 3);
          }
        } else if (tile === 2) {
          ctx.fillStyle = pal.path;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          if (hash < 60) {
            ctx.fillStyle = "rgba(0,0,0,0.14)";
            ctx.fillRect(px + 6, py + 8, 6, 4);
          }
        } else if (tile === 1) {
          ctx.fillStyle = pal.wall;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          if (currentRegionId === "forest") {
            ctx.fillStyle = "rgba(0,0,0,0.3)";
            ctx.fillRect(px + 4, py + 24, 24, 6);
            ctx.fillStyle = "#4d3319";
            ctx.fillRect(px + 12, py + 16, 8, 14);
            ctx.fillStyle = "#15803d";
            ctx.fillRect(px + 3, py + 2, 26, 18);
            ctx.fillStyle = "#22c55e";
            ctx.fillRect(px + 7, py + 4, 18, 10);
          }
        } else if (tile === 3) {
          ctx.fillStyle = pal.water;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          const wave = Math.sin(animClock * 3 + y) * 3;
          ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
          ctx.fillRect(px + 6 + wave, py + 12, 14, 2);
        } else if (tile === 4) {
          ctx.fillStyle = "#78512b";
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = "#57391c";
          ctx.fillRect(px, py + 8, TILE_SIZE, 2);
          ctx.fillRect(px, py + 22, TILE_SIZE, 2);
        } else if (tile === 5) {
          ctx.fillStyle = currentRegionId === "eldoria" ? "#5c4033" : "#334155";
          ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
          if (currentRegionId === "eldoria") {
            ctx.fillStyle = "#fbbf24";
            ctx.fillRect(px + 10, py + 10, 12, 10);
            lightSources.push({ x: px + 16, y: py + 16, r: 75, color: "rgba(251, 191, 36, 0.5)" });
          }
        } else if (tile === 6) {
          ctx.fillStyle = "#451a03";
          ctx.fillRect(px + 6, py + 16, 20, 8);
          const flicker = Math.sin(animClock * 12) * 2;
          ctx.fillStyle = "#f97316";
          ctx.fillRect(px + 10, py + 8 + flicker, 12, 12);
          ctx.fillStyle = "#fde047";
          ctx.fillRect(px + 13, py + 11 + flicker, 6, 7);
          lightSources.push({ x: px + 16, y: py + 14, r: 140 + flicker * 4, color: "rgba(251, 146, 60, 0.85)" });
        } else if (tile === 7) {
          ctx.fillStyle = "#475569";
          ctx.fillRect(px + 4, py + 4, 24, 24);
          ctx.fillStyle = "#e11d48";
          ctx.fillRect(px + 8, py + 8, 4, 4);
          ctx.fillRect(px + 20, py + 20, 4, 4);
        }
      }
    }

    const def = REGION_ENTITIES[currentRegionId];

    // Portais
    for (const pt of def.portals) {
      const pulse = 0.6 + 0.4 * Math.sin(animClock * 4);
      ctx.fillStyle = `rgba(34, 211, 238, ${pulse * 0.35})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 18, 0, Math.PI * 2);
      ctx.fill();
      lightSources.push({ x: pt.x, y: pt.y, r: 75, color: "rgba(34, 211, 238, 0.6)" });
    }

    // Cristais e Pilares
    for (const pk of def.pickups) {
      if (pk.item && !worldState.collectedItems[pk.id]) {
        ctx.fillStyle = "#22d3ee";
        ctx.fillRect(pk.x - 5, pk.y - 10, 10, 18);
        ctx.fillStyle = "#a5f3fc";
        ctx.fillRect(pk.x - 2, pk.y - 7, 4, 10);
        lightSources.push({ x: pk.x, y: pk.y, r: 85, color: "rgba(34, 211, 238, 0.75)" });
      } else if (pk.puzzle) {
        const active = worldState.ruinsPuzzle[pk.puzzle];
        ctx.fillStyle = active ? "#38bdf8" : "#64748b";
        ctx.fillRect(pk.x - 10, pk.y - 12, 20, 24);
        if (active) lightSources.push({ x: pk.x, y: pk.y, r: 85, color: "rgba(56, 189, 248, 0.75)" });
      }
    }

    // Ordenação por profundidade Y (baús, NPCs, inimigos, jogador)
    const drawables = [];
    for (const chest of def.chests) {
      drawables.push({ y: chest.y, fn: () => {
        const open = Boolean(worldState.openedChests[chest.id]);
        ctx.fillStyle = open ? "#451a03" : "#92400e";
        ctx.fillRect(chest.x - 12, chest.y - 10, 24, 18);
        ctx.fillStyle = chest.locked ? "#38bdf8" : "#facc15";
        ctx.fillRect(chest.x - 12, chest.y - 4, 24, 3);
      }});
    }
    for (const npc of npcsRuntime) drawables.push({ y: npc.y, fn: () => drawPixelNPC(npc) });
    for (const e of enemies) drawables.push({ y: e.y, fn: () => drawPixelEnemy(e) });
    if (screenMode !== "title") drawables.push({ y: player.y, fn: () => drawPixelHero(player.x, player.y) });

    drawables.sort((a, b) => a.y - b.y);
    drawables.forEach((d) => d.fn());

    // Efeitos de corte de espada
    for (const s of slashEffects) {
      const alpha = s.life / s.maxLife;
      let startAng = 0;
      if (s.dir === "down") startAng = Math.PI * 0.15;
      else if (s.dir === "up") startAng = Math.PI * 1.15;
      else if (s.dir === "left") startAng = Math.PI * 0.65;
      else startAng = -Math.PI * 0.35;

      ctx.strokeStyle = `rgba(103, 232, 249, ${alpha})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 32, startAng, startAng + Math.PI * 0.7);
      ctx.stroke();
    }

    // Partículas de combate e ambiente
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    for (const p of ambientParticles) {
      ctx.fillStyle = pal.ambientColor;
      ctx.fillRect(p.x, p.y, p.r * 2, p.r * 2);
    }

    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    for (const ft of floatingTexts) {
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();

    // Iluminação dinâmica e ciclo de dia/noite
    let darkness = reg.baseDarkness;
    if (reg.hasDayNight) {
      const nightFactor = (Math.sin(dayTime) + 1) * 0.5; // 0 = dia, 1 = noite
      darkness += nightFactor * 0.36;
    }

    if (darkness > 0.05) {
      lightCtx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
      lightCtx.fillStyle = `rgba(4, 7, 18, ${darkness.toFixed(3)})`;
      lightCtx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

      lightCtx.globalCompositeOperation = "destination-out";
      for (const ls of lightSources) {
        const sx = ls.x - camera.x;
        const sy = ls.y - camera.y;
        const g = lightCtx.createRadialGradient(sx, sy, 4, sx, sy, ls.r);
        g.addColorStop(0, ls.color);
        g.addColorStop(1, "rgba(0,0,0,0)");
        lightCtx.fillStyle = g;
        lightCtx.beginPath();
        lightCtx.arc(sx, sy, ls.r, 0, Math.PI * 2);
        lightCtx.fill();
      }
      lightCtx.globalCompositeOperation = "source-over";
      ctx.drawImage(lightCanvas, 0, 0);
    }
  }

  function gameLoop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  // =========================================================
  // 11. INTERFACE: HUD, INVENTÁRIO, MISSÕES, LOJA E SAVE
  // =========================================================
  function updateHUD() {
    hudLevel.textContent = String(player.level);
    hudHpFill.style.width = `${(player.hp / player.maxHp) * 100}%`;
    hudHpText.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;
    hudEnFill.style.width = `${(player.energy / player.maxEnergy) * 100}%`;
    hudEnText.textContent = `${Math.floor(player.energy)}/${player.maxEnergy}`;
    hudXpFill.style.width = `${(player.xp / player.xpNext) * 100}%`;
    hudXpText.textContent = `${player.xp}/${player.xpNext}`;
    hudRegion.textContent = REGIONS[currentRegionId].name;
    hudCoins.textContent = String(player.coins);

    const activeQ = QUESTS_DEF.find((q) => worldState.quests[q.id].status === "active");
    hudQuestText.textContent = activeQ ? activeQ.name : "Explore livremente!";
  }

  function renderInventoryModal() {
    equipWeaponEl.textContent = ITEMS[player.weapon].name;
    equipArmorEl.textContent = ITEMS[player.armor].name;
    statAtkEl.textContent = String(getPlayerAtk());
    statDefEl.textContent = String(getPlayerDef());
    statLvlEl.textContent = String(player.level);

    inventoryGrid.innerHTML = "";
    const entries = Object.entries(player.inventory).filter(([, qty]) => qty > 0);
    if (entries.length === 0) {
      inventoryGrid.innerHTML = "<p>Sua mochila está vazia.</p>";
      return;
    }

    entries.forEach(([id, qty]) => {
      const item = ITEMS[id];
      if (!item) return;
      const card = document.createElement("div");
      card.className = "inv-item";
      card.innerHTML = `
        <div class="inv-item-top">
          <span class="inv-item-icon icon-${item.type}">${item.icon}</span>
          <span class="inv-item-name">${item.name}</span>
          <span class="inv-item-qty">x${qty}</span>
        </div>
        <p class="inv-item-desc">${item.desc}</p>
      `;

      if (item.type === "consumable" || item.type === "weapon" || item.type === "armor") {
        const btn = document.createElement("button");
        btn.className = "btn btn-gold btn-sm";
        btn.textContent = item.type === "consumable" ? "Usar" : "Equipar";
        btn.addEventListener("click", () => {
          if (item.type === "consumable") {
            if (player.hp >= player.maxHp) return;
            player.hp = Math.min(player.maxHp, player.hp + item.heal);
            player.inventory[id] -= 1;
            AudioFX.quest();
          } else if (item.type === "weapon") {
            player.weapon = id;
            AudioFX.click();
          } else if (item.type === "armor") {
            player.armor = id;
            AudioFX.click();
          }
          updateHUD();
          renderInventoryModal();
        });
        card.appendChild(btn);
      }
      inventoryGrid.appendChild(card);
    });
  }

  function renderQuestsModal() {
    questsList.innerHTML = "";
    QUESTS_DEF.forEach((def) => {
      const st = worldState.quests[def.id];
      if (st.status === "locked") return;
      const card = document.createElement("div");
      card.className = `quest-card ${st.status === "completed" ? "is-done" : ""}`;
      card.innerHTML = `
        <div class="quest-card-header">
          <strong>${def.name}</strong>
          <span class="quest-status">${st.status === "completed" ? "Concluída" : "Ativa"}</span>
        </div>
        <p class="quest-desc">${def.desc}</p>
        <span class="quest-progress">Progresso: ${st.progress}/${def.target} • Recompensa: ${def.xp} EXP, ${def.coins} Moedas</span>
      `;
      questsList.appendChild(card);
    });
  }

  function openShopModal() {
    screenMode = "modal";
    shopCoinsVal.textContent = String(player.coins);
    shopBuyList.innerHTML = "";
    shopSellList.innerHTML = "";

    SHOP_STOCK.forEach((id) => {
      const item = ITEMS[id];
      const row = document.createElement("div");
      row.className = "shop-row";
      row.innerHTML = `
        <div class="shop-row-info">
          <strong>${item.name}</strong>
          <span>${item.price} Moedas</span>
        </div>
      `;
      const btn = document.createElement("button");
      btn.className = "btn btn-gold btn-sm";
      btn.textContent = "Comprar";
      btn.disabled = player.coins < item.price;
      btn.addEventListener("click", () => {
        if (player.coins < item.price) return;
        player.coins -= item.price;
        addItem(id, 1);
        AudioFX.coin();
        updateHUD();
        openShopModal();
      });
      row.appendChild(btn);
      shopBuyList.appendChild(row);
    });

    Object.entries(player.inventory).forEach(([id, qty]) => {
      const item = ITEMS[id];
      if (!item || qty <= 0 || item.sell <= 0 || id === player.weapon || id === player.armor) return;
      const row = document.createElement("div");
      row.className = "shop-row";
      row.innerHTML = `
        <div class="shop-row-info">
          <strong>${item.name} (x${qty})</strong>
          <span>+${item.sell} Moedas</span>
        </div>
      `;
      const btn = document.createElement("button");
      btn.className = "btn btn-stone btn-sm";
      btn.textContent = "Vender";
      btn.addEventListener("click", () => {
        player.inventory[id] -= 1;
        player.coins += item.sell;
        AudioFX.coin();
        updateHUD();
        openShopModal();
      });
      row.appendChild(btn);
      shopSellList.appendChild(row);
    });

    shopModal.hidden = false;
  }

  function saveGame() {
    try {
      const data = {
        region: currentRegionId,
        player: { ...player },
        worldState: JSON.parse(JSON.stringify(worldState)),
        audioEnabled: AudioFX.isEnabled(),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      btnContinue.disabled = false;
      saveFeedback.hidden = false;
      setTimeout(() => { saveFeedback.hidden = true; }, 2000);
    } catch {
      // Ignora se localStorage estiver bloqueado
    }
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      Object.assign(player, data.player);
      worldState = data.worldState;
      AudioFX.setEnabled(data.audioEnabled !== false);
      btnToggleAudio.textContent = AudioFX.isEnabled() ? "Ativado" : "Desativado";
      if (worldState.ruinsPuzzle && worldState.ruinsPuzzle.gateOpen) {
        REGION_MAPS.ruins[7][18] = 2;
        REGION_MAPS.ruins[7][19] = 2;
      }
      enterRegion(data.region || "forest", player.x, player.y);
      return true;
    } catch {
      return false;
    }
  }

  function closeAllModals() {
    inventoryModal.hidden = true;
    questsModal.hidden = true;
    shopModal.hidden = true;
    pauseModal.hidden = true;
    settingsModal.hidden = true;
    gameoverModal.hidden = true;
  }

  // =========================================================
  // 12. EVENTOS DE TECLADO, MOUSE E CONTROLES MÓVEIS
  // =========================================================
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      if (screenMode === "playing") e.preventDefault();
    }
    keys.add(e.code);

    if (e.code === "Space") {
      if (screenMode === "playing") performAttack();
      else if (screenMode === "dialogue") advanceDialogue();
    } else if (e.code === "KeyE") {
      triggerInteraction();
    } else if (e.code === "KeyI") {
      if (screenMode === "playing") {
        screenMode = "modal";
        renderInventoryModal();
        inventoryModal.hidden = false;
      } else if (!inventoryModal.hidden) {
        inventoryModal.hidden = true;
        screenMode = "playing";
      }
    } else if (e.code === "KeyJ") {
      if (screenMode === "playing") {
        screenMode = "modal";
        renderQuestsModal();
        questsModal.hidden = false;
      } else if (!questsModal.hidden) {
        questsModal.hidden = true;
        screenMode = "playing";
      }
    } else if (e.code === "Escape") {
      if (screenMode === "playing") {
        screenMode = "paused";
        pauseModal.hidden = false;
      } else if (screenMode === "paused" || screenMode === "modal") {
        closeAllModals();
        screenMode = "playing";
      }
    }
  });

  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  btnNewGame.addEventListener("click", () => {
    AudioFX.click();
    titleScreen.hidden = true;
    hud.hidden = false;
    document.body.dataset.screen = "playing";
    screenMode = "playing";
    enterRegion("forest", 6 * TILE_SIZE, 15 * TILE_SIZE);
  });

  btnContinue.addEventListener("click", () => {
    AudioFX.click();
    if (loadGame()) {
      titleScreen.hidden = true;
      hud.hidden = false;
      document.body.dataset.screen = "playing";
      screenMode = "playing";
    }
  });

  btnResetSave.addEventListener("click", () => {
    if (confirm("Deseja realmente apagar todo o seu progresso salvo?")) {
      localStorage.removeItem(SAVE_KEY);
      btnContinue.disabled = true;
    }
  });

  btnTitleSettings.addEventListener("click", () => { settingsModal.hidden = false; });
  document.getElementById("btn-pause-settings").addEventListener("click", () => { settingsModal.hidden = false; });

  btnToggleAudio.addEventListener("click", () => {
    AudioFX.setEnabled(!AudioFX.isEnabled());
    btnToggleAudio.textContent = AudioFX.isEnabled() ? "Ativado" : "Desativado";
  });

  document.getElementById("btn-inventory").addEventListener("click", () => {
    if (screenMode !== "playing") return;
    screenMode = "modal";
    renderInventoryModal();
    inventoryModal.hidden = false;
  });

  document.getElementById("btn-quests").addEventListener("click", () => {
    if (screenMode !== "playing") return;
    screenMode = "modal";
    renderQuestsModal();
    questsModal.hidden = false;
  });

  document.getElementById("btn-pause").addEventListener("click", () => {
    if (screenMode !== "playing") return;
    screenMode = "paused";
    pauseModal.hidden = false;
  });

  document.getElementById("btn-resume").addEventListener("click", () => {
    pauseModal.hidden = true;
    screenMode = "playing";
  });

  document.getElementById("btn-save-game").addEventListener("click", saveGame);

  document.getElementById("btn-back-title").addEventListener("click", () => {
    closeAllModals();
    hud.hidden = true;
    titleScreen.hidden = false;
    document.body.dataset.screen = "title";
    screenMode = "title";
  });

  document.getElementById("btn-respawn").addEventListener("click", () => {
    gameoverModal.hidden = true;
    player.hp = player.maxHp;
    player.energy = player.maxEnergy;
    screenMode = "playing";
    enterRegion("eldoria", 17 * TILE_SIZE, 14 * TILE_SIZE);
  });

  document.getElementById("btn-gameover-title").addEventListener("click", () => {
    closeAllModals();
    hud.hidden = true;
    titleScreen.hidden = false;
    document.body.dataset.screen = "title";
    screenMode = "title";
  });

  btnDialogueNext.addEventListener("click", advanceDialogue);

  document.querySelectorAll(".btn-close").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-close");
      document.getElementById(targetId).hidden = true;
      if (screenMode === "modal") screenMode = "playing";
    });
  });

  document.querySelectorAll(".dpad-btn").forEach((btn) => {
    const dir = btn.dataset.dir;
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); mobileDirs.add(dir); });
    const release = () => mobileDirs.delete(dir);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("pointerleave", release);
  });
  document.getElementById("mob-attack").addEventListener("pointerdown", (e) => { e.preventDefault(); performAttack(); });
  document.getElementById("mob-interact").addEventListener("pointerdown", (e) => { e.preventDefault(); triggerInteraction(); });

  if (localStorage.getItem(SAVE_KEY)) {
    btnContinue.disabled = false;
  }
  requestAnimationFrame(gameLoop);
})();
