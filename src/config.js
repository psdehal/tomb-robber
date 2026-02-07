// ──────────────────────────────────────────────
//  PYRAMID ROBBERYS — master config
//  Every tunable value lives here.
// ──────────────────────────────────────────────

export const CONFIG = {

  // ── Player ──
  PLAYER_MAX_HP:        20,
  PLAYER_SPEED:         7,
  PLAYER_TURN_SPEED:    8,       // how fast the player rotates to face movement dir (lower = smoother)
  PLAYER_RADIUS:        0.5,
  PLAYER_HEIGHT:        1.6,
  DASH_CHARGES:         3,
  DASH_SPEED:           22,
  DASH_DURATION:        0.18,
  DASH_RECHARGE_TIME:   4,      // seconds per charge
  BLOCK_DAMAGE_MULT:    0.15,   // damage taken while blocking

  // ── Camera ──
  CAM_DISTANCE:         8,
  CAM_MIN_PITCH:        0.15,
  CAM_MAX_PITCH:        1.25,
  CAM_DEFAULT_PITCH:    0.45,
  CAM_ROTATE_SPEED:     0.002,
  CAM_LERP:             0.06,
  CAM_YAW_LERP:         1.8,     // how fast camera swings behind player (lower = slower/smoother)
  CAM_Y_OFFSET:         1.0,

  // ── Weapons ──
  WEAPONS: {
    steel_sword:  { name: 'Steel Sword',  damage: 4,  speed: 1.5, range: 2.2, type: 'sword',      tier: 0 },
    bronze_spear: { name: 'Bronze Spear', damage: 3,  speed: 1.8, range: 3.5, type: 'spear',      tier: 1 },
    khopesh:      { name: 'Khopesh',      damage: 5,  speed: 1.4, range: 2.4, type: 'sword',      tier: 1 },
    greatsword:   { name: 'Greatsword',   damage: 9,  speed: 0.8, range: 2.8, type: 'greatsword', tier: 2 },
    desert_bow:   { name: 'Desert Bow',   damage: 3,  speed: 1.2, range: 15,  type: 'bow',        tier: 1 },
    sun_staff:    { name: 'Sun Staff',    damage: 6,  speed: 1.0, range: 10,  type: 'magic',      tier: 2 },
    anubis_blade: { name: 'Anubis Blade', damage: 7,  speed: 1.6, range: 2.5, type: 'anubis',     tier: 3 },
  },
  STARTER_WEAPON: 'steel_sword',
  PROJECTILE_SPEED: 20,
  PROJECTILE_LIFETIME: 2,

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

  // ── Dungeon ──
  GRID_W:               7,
  GRID_H:               6,
  ROOM_SIZE:            18,
  WALL_HEIGHT:          5.5,
  WALL_THICKNESS:       0.6,
  DOOR_WIDTH:           4,
  BRANCH_ROOMS:         5,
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

  // ── Loot ──
  LOOT_GLOW_COLOR:      0xf0c050,
  LOOT_FLOAT_HEIGHT:    0.6,
  LOOT_BOB_SPEED:       2,
  LOOT_BOB_AMP:         0.15,
  INTERACT_RANGE:       2.5,

  // ── Quiz ──
  QUIZ_TIME_LIMIT:      20,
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

  // ── Fog ──
  FOG_COLOR:            0x1a0f00,
  FOG_NEAR:             10,
  FOG_FAR:              50,
};
