// ──────────────────────────────────────────────
//  PYRAMID ROBBERYS — master config
//  Every tunable value lives here.
// ──────────────────────────────────────────────

export const CONFIG = {

  // ── Player ──
  PLAYER_MAX_HP:        30,
  PLAYER_SPEED:         7,
  PLAYER_TURN_SPEED:    8,       // how fast the player rotates to face movement dir (lower = smoother)
  PLAYER_RADIUS:        0.5,
  PLAYER_HEIGHT:        1.6,
  DASH_CHARGES:         3,
  DASH_SPEED:           22,
  DASH_DURATION:        0.18,
  DASH_RECHARGE_TIME:   4,      // seconds per charge
  DODGE_SPEED:          28,     // sidestep speed (faster than dash to dodge croc rush)
  DODGE_DURATION:       0.14,   // shorter than dash — quick sidestep
  DODGE_COOLDOWN:       1.5,    // seconds between dodges
  BLOCK_DAMAGE_MULT:    0.15,   // damage taken while blocking

  // ── Camera ──
  CAM_DISTANCE:         8,
  CAM_MIN_PITCH:        0.15,
  CAM_MAX_PITCH:        1.25,
  CAM_DEFAULT_PITCH:    0.45,
  CAM_ROTATE_SPEED:     0.002,
  CAM_LERP:             0.06,
  CAM_YAW_LERP:         8,       // how fast camera swings behind player — matches PLAYER_TURN_SPEED
  CAM_Y_OFFSET:         1.0,

  // ── Weapons ──
  WEAPONS: {
    steel_sword:  { name: 'Steel Sword',  damage: 4,  speed: 1.5, range: 2.2, type: 'sword',      tier: 0 },
    bronze_spear: { name: 'Bronze Spear', damage: 3,  speed: 1.8, range: 3.5, type: 'spear',      tier: 1 },
    khopesh:      { name: 'Khopesh',      damage: 5,  speed: 1.4, range: 2.4, type: 'khopesh',    tier: 1 },
    greatsword:   { name: 'Greatsword',   damage: 9,  speed: 0.8, range: 2.8, type: 'greatsword', tier: 2 },
    desert_bow:   { name: 'Desert Bow',   damage: 3,  speed: 1.2, range: 15,  type: 'compound',   tier: 1 },
    sun_staff:    { name: 'Sun Staff',    damage: 6,  speed: 1.0, range: 10,  type: 'magic',      tier: 2 },
    anubis_blade: { name: 'Anubis Blade', damage: 7,  speed: 1.6, range: 2.5, type: 'anubis',     tier: 3 },
    ghost_katana: { name: 'Ghost Katana', damage: 8, speed: 1.9, range: 2.6, type: 'katana',     tier: 3 },
    the_sinner:   { name: 'The Sinner',  damage: 10, speed: 1.2, range: 2.8, type: 'sinner',    tier: 4 },
    flame_sword:  { name: 'Flame Sword',  damage: 6, speed: 1.4, range: 2.3, type: 'flame_sword', tier: 2, burn: { damage: 1.5, interval: 0.4, duration: 5 } },
  },
  STARTER_WEAPON: 'steel_sword',
  PROJECTILE_SPEED: 20,
  PROJECTILE_LIFETIME: 2,

  // ── Armor ──
  ARMORS: {
    iron: {
      name: 'Iron Armor', defense: 0, tier: 0, hpBonus: 0,
      colors: { armor: 0x2a2a5a, armorLight: 0x3a3a7a, armorDark: 0x1a1a3a, accent: 0xcc3322, visor: 0x111122, metal: 0x556688 }
    },
    jade: {
      name: 'Jade Armor', defense: 1, tier: 1, hpBonus: 5,
      colors: { armor: 0x1a3a1a, armorLight: 0x33aa33, armorDark: 0x0e2a0e, accent: 0xcc3322, visor: 0x0a1a0a, metal: 0x44cc44 }
    },
    dusk: {
      name: 'Dusk Armor', defense: 2, tier: 1, hpBonus: 10,
      colors: { armor: 0x222244, armorLight: 0x333366, armorDark: 0x151530, accent: 0xcc3344, visor: 0x0a0a20, metal: 0x778899 }
    },
    gold: {
      name: 'Gold Armor', defense: 3, tier: 2, hpBonus: 0,
      colors: { armor: 0xbb8822, armorLight: 0xddaa33, armorDark: 0x663311, accent: 0xffdd55, visor: 0x221100, metal: 0xeebb33 }
    },
    orchid: {
      name: 'Orchid Armor', defense: 3, tier: 2, hpBonus: 15,
      colors: { armor: 0x6a2a5a, armorLight: 0xaa55aa, armorDark: 0x3a1a30, accent: 0xddccdd, visor: 0x1a0a18, metal: 0x9988aa }
    },
    crystal: {
      name: 'Crystal Armor', defense: 5, tier: 3, hpBonus: 40,
      colors: { armor: 0x2a1155, armorLight: 0x7722aa, armorDark: 0x110830, accent: 0xbb55ee, visor: 0x0a0820, metal: 0xccbbdd }
    },
    blood_moon: {
      name: 'Blood Moon Armor', defense: 5, tier: 3, hpBonus: 30,
      colors: { armor: 0x2a0a12, armorLight: 0x551122, armorDark: 0x18060c, accent: 0xcc1122, visor: 0x0a0406, metal: 0x776688 }
    },
    infernal: {
      name: 'Infernal Armor', defense: 6, tier: 3, hpBonus: 35,
      colors: { armor: 0x2a0a1a, armorLight: 0x551133, armorDark: 0x1a0510, accent: 0xee8822, visor: 0x110508, metal: 0xddaa33 }
    },
    onyx: {
      name: 'Onyx Armor', defense: 7, tier: 4, hpBonus: 50,
      colors: { armor: 0x1a1a24, armorLight: 0x2a2a38, armorDark: 0x0a0a12, accent: 0xccccdd, visor: 0x050508, metal: 0xaabbcc }
    },
    void_armor: {
      name: 'Void Armor', defense: 8, tier: 4, hpBonus: 60,
      colors: { armor: 0x0e0818, armorLight: 0x220e3a, armorDark: 0x06030e, accent: 0xaa44ff, visor: 0xbb66ff, metal: 0x6633aa }
    },
    corrupted: {
      name: 'Corrupted Armor', defense: 10, tier: 5, hpBonus: 80,
      colors: { armor: 0x1a0818, armorLight: 0x2a1a2e, armorDark: 0x0c0410, accent: 0x44dddd, visor: 0x33cccc, metal: 0x222233 }
    },
  },
  STARTER_ARMOR: 'iron',

  // ── Enemies ──
  SKELETON_HP:          12,
  SKELETON_DAMAGE:      1.3,
  SKELETON_SPEED:       3.0,
  SKELETON_ATTACK_SPEED:1.8,   // hits/sec
  SKELETON_AGGRO_RANGE: 10,
  SKELETON_ATTACK_RANGE:1.8,
  SKELETON_GOLD:        5,

  MINIBOSS_HP:          30,
  MINIBOSS_DAMAGE:      6,
  MINIBOSS_SPEED:       2.0,
  MINIBOSS_ATTACK_SPEED:0.6,
  MINIBOSS_AGGRO_RANGE: 12,
  MINIBOSS_ATTACK_RANGE:2.8,
  MINIBOSS_GOLD:        25,

  MUMMY_HP:             80,
  MUMMY_DAMAGE:         5,
  MUMMY_SPEED:          2.5,
  MUMMY_ATTACK_SPEED:   0.7,
  MUMMY_AGGRO_RANGE:    18,
  MUMMY_ATTACK_RANGE:   3.0,
  MUMMY_SUMMON_INTERVAL:12,   // seconds between skeleton summons
  MUMMY_GOLD:           100,

  SARCOPHAGUS_HP:           120,
  SARCOPHAGUS_DAMAGE:       4,
  SARCOPHAGUS_BEAM_SPEED:   14,
  SARCOPHAGUS_BEAM_INTERVAL:2.5,   // seconds between beam bursts
  SARCOPHAGUS_BEAM_BURST:   3,     // beams per burst
  SARCOPHAGUS_AGGRO_RANGE:  18,
  SARCOPHAGUS_GOLD:         150,

  PHARAOH_HP:               160,
  PHARAOH_DAMAGE:           8,
  PHARAOH_SPEED:            1.8,
  PHARAOH_ATTACK_SPEED:     0.5,
  PHARAOH_AGGRO_RANGE:      18,
  PHARAOH_ATTACK_RANGE:     3.5,
  PHARAOH_SUMMON_INTERVAL:  10,    // seconds between miniboss summons
  PHARAOH_GOLD:             200,

  BROKEN_PHARAOH_HP:        200,
  BROKEN_PHARAOH_DAMAGE:    2,
  BROKEN_PHARAOH_SPEED:     2.2,
  BROKEN_PHARAOH_AGGRO_RANGE:18,
  BROKEN_PHARAOH_ATTACK_RANGE:2.5,
  BROKEN_PHARAOH_GOLD:      250,

  // ── Sobek (Dungeon 5) ──
  SOBEK_CROC_HP:            50,
  SOBEK_CROC_DAMAGE:        12,
  SOBEK_CROC_RUSH_SPEED:    18,
  SOBEK_CROC_CHARGE_TIME:   4,       // seconds pause before rush
  SOBEK_CROC_RUSH_DURATION: 1.2,     // seconds of rushing
  SOBEK_GOLD:               300,

  // ── Player Sobek abilities ──
  SOBEK_MOUNT_SPEED_MULT:   2.0,
  SOBEK_MOUNT_COOLDOWN:     8,
  SOBEK_SUMMON_DURATION:    40,
  SOBEK_SUMMON_COOLDOWN:    20,
  SOBEK_SUMMON_CROC_DAMAGE: 5,
  SOBEK_SUMMON_CROC_HP:     30,

  // ── Anubis (Dungeon 10) ──
  ANUBIS_HP:                500,
  ANUBIS_DAMAGE:            15,
  ANUBIS_SPEED:             2.5,
  ANUBIS_ATTACK_SPEED:      0.6,
  ANUBIS_AGGRO_RANGE:       20,
  ANUBIS_ATTACK_RANGE:      4.0,
  ANUBIS_SUMMON_INTERVAL:   8,
  ANUBIS_GOLD:              500,

  // ── Player Anubis abilities ──
  ANUBIS_EARTHQUAKE_COOLDOWN: 20,
  ANUBIS_EARTHQUAKE_RANGE:    12,
  ANUBIS_EARTHQUAKE_DURATION: 3,
  ANUBIS_SCREAM_COOLDOWN:     25,
  ANUBIS_SCREAM_DAMAGE:       30,
  ANUBIS_SCREAM_RANGE:        10,

  // ── Dungeon ──
  GRID_W:               9,
  GRID_H:               8,
  ROOM_SIZE:            18,
  WALL_HEIGHT:          5.5,
  WALL_THICKNESS:       0.6,
  DOOR_WIDTH:           4,
  BRANCH_ROOMS:         8,
  MINIBOSS_ROOMS:       3,
  ENEMIES_PER_ROOM_MIN: 1,
  ENEMIES_PER_ROOM_MAX: 3,
  ENEMIES_NEAR_BOSS:    4,

  // ── Traps ──
  CRUSH_WALL_DAMAGE:    6,
  CRUSH_WALL_SPEED:     4,
  CRUSH_WALL_PAUSE:     2.5,
  PITFALL_DAMAGE:       5,
  BOULDER_DAMAGE:       8,
  BOULDER_SPEED:        8,
  BOULDER_RADIUS:       1.0,
  SPIKE_PIT_DAMAGE:     10,
  SPIKE_PIT_FALL_SPEED: 4,

  // ── Loot ──
  LOOT_GLOW_COLOR:      0xf0c050,
  LOOT_FLOAT_HEIGHT:    0.6,
  LOOT_BOB_SPEED:       2,
  LOOT_BOB_AMP:         0.15,
  INTERACT_RANGE:       2.5,

  // ── Quiz ──
  QUIZ_TIME_LIMIT:      10,
  QUIZ_QUESTIONS_COUNT: 3,

  // ── Minimap ──
  MINIMAP_CELL:         16,   // pixels per room

  // ── Colors — Player (dark navy armored knight) ──
  COLOR_PLAYER_ARMOR:       0x2a2a5a,   // main dark navy
  COLOR_PLAYER_ARMOR_LIGHT: 0x3a3a7a,   // lighter plate highlights
  COLOR_PLAYER_ARMOR_DARK:  0x1a1a3a,   // dark recesses / undersuit
  COLOR_PLAYER_ACCENT:      0xcc3322,   // red accent trim
  COLOR_PLAYER_VISOR:       0x111122,   // helmet visor slit
  COLOR_PLAYER_METAL:       0x556688,   // metal trim / rivets

  // ── Colors — Environment ──
  COLOR_FLOOR:          0xc2a355,
  COLOR_WALL:           0x8b7355,
  COLOR_CEILING:        0x6b5335,
  COLOR_SKELETON:       0xd8cbb0,
  COLOR_SKELETON_DARK:  0x9e9480,
  COLOR_SKELETON_EYE:   0xff1111,
  COLOR_MINIBOSS_ARMOR: 0x554444,
  COLOR_MINIBOSS_CROWN: 0xbbaa44,
  COLOR_MUMMY:          0xe8d8a0,   // main sandy bandage
  COLOR_MUMMY_STRIPE:   0xc4b078,   // darker bandage stripe
  COLOR_MUMMY_WRAP:     0xf0e4b8,   // lighter bandage highlight
  COLOR_MUMMY_DARK:     0xa89860,   // dark patches / hands
  COLOR_MUMMY_EYE:      0xdd2222,   // red eyes
  COLOR_MUMMY_EYEBAND:  0x222222,   // black eye band
  COLOR_TRAP_HIGHLIGHT: 0xaa3333,
  COLOR_LOOT_ROOM:      0xf0c050,

  // ── Lighting ──
  AMBIENT_COLOR:        0x665544,
  AMBIENT_INTENSITY:    0.6,
  DIR_LIGHT_COLOR:      0xffddaa,
  DIR_LIGHT_INTENSITY:  0.4,
  POINT_LIGHT_COLOR:    0xff9944,
  POINT_LIGHT_INTENSITY:0.8,
  POINT_LIGHT_DISTANCE: 16,

  // ── Village / Shops ──
  SHOPS: {
    poison_shop: {
      name: "Little Seizures Poison Shop",
      items: [
        { id: 'acid', name: 'Acid', desc: 'Coat weapon in acid, +4 dmg for 60s', cost: 20, effect: 'acid', value: 4 },
        { id: 'molotov', name: 'Molotov Cocktail', desc: 'Fire burst, 20 dmg to nearby enemies', cost: 30, effect: 'molotov', value: 20 },
        { id: 'cyanide', name: 'Cyanide', desc: 'Next hit deals 3x damage', cost: 40, effect: 'cyanide', value: 3 },
      ]
    },
    food_stall: {
      name: "Desert Provisions",
      items: [
        { id: 'bread', name: 'Bread', desc: 'Restore 5 HP', cost: 8, effect: 'heal', value: 5 },
        { id: 'feast', name: 'Full Feast', desc: 'Restore all HP', cost: 30, effect: 'heal_full', value: 0 },
        { id: 'speed_elixir', name: 'Speed Elixir', desc: '+50% speed for 60s', cost: 20, effect: 'speed_boost', value: 0 },
      ]
    },
    armor_shop: {
      name: "Crystal Forge",
      items: [
        { id: 'crystal_armor', name: 'Crystal Armor', desc: 'DEF 5, +40 Max HP', cost: 60, effect: 'equip_armor', value: 'crystal' },
      ]
    },
    onyx_shop: {
      name: "Onyx Sanctum",
      items: [
        { id: 'onyx_armor', name: 'Onyx Armor', desc: 'DEF 7, +50 Max HP — dark horned armor', cost: 80, effect: 'equip_armor', value: 'onyx' },
      ]
    },
  },

  // ── Fog ──
  FOG_COLOR:            0x1a0f00,
  FOG_NEAR:             10,
  FOG_FAR:              50,
};
