/**
 * Central Configuration for Balloon Climb - Level 1: "Sunlit Backyard & Morning Breeze"
 * All gameplay constants exposed for easy tuning
 */

// ═══════════════════════════════════════════════════════════════════════
// LEVEL 1 CONFIGURATION - Single source of truth for Level 1 tuning
// ═══════════════════════════════════════════════════════════════════════
export const LEVEL_1_CONFIG = {
  // ─── Level Metadata ───
  level: 1,
  levelName: 'Sunlit Backyard & Morning Breeze',
  levelAltitudeMeters: 150,           // Complete level at 150m
  startAltitudeMeters: 0,
  maxCoins: 35,                       // Cap at 35 coins per run

  // ─── World Scaling ───
  // Design resolution: 432x768 (9:16)
  // World height in pixels = levelAltitudeMeters / altitudeToMeters
  altitudeToMeters: 0.15,             // 1 pixel = 0.15 meters (so 1000px ≈ 150m)
  worldHeightPixels: 1000,            // 150m / 0.15 = 1000px world height

  // ─── Balloon Ascent ───
  baseRiseSpeedMps: 8,                // Base rise speed in meters/second
  maxRiseSpeedMps: 15,                // Max rise speed in m/s
  buoyancyForce: 0.8,                 // Upward acceleration per frame
  gravity: 0.15,                      // Downward pull

  // ─── Horizontal Movement ───
  maxHorizontalSpeed: 180,            // px/sec at design resolution
  horizontalAcceleration: 450,
  horizontalDrag: 0.92,
  touchSensitivity: 1.0,
  keyboardSensitivity: 1.0,

  // ─── Balloon Physics Feel ───
  inertiaFactor: 0.15,                // Tilt into movement
  maxTilt: Math.PI / 6,               // 30 degrees max tilt
  squashStretchAmount: 0.12,
  squashStretchSpeed: 8,
  bobFrequency: 1.8,                  // Hz
  bobAmplitude: 3,                    // pixels

  // String Physics
  stringSegments: 8,
  stringLength: 50,
  stringStiffness: 0.12,
  stringDamping: 0.85,
  stringGravity: 0.08,

  // Balloon Visual (procedural fallback)
  radius: 28,
  neckLength: 12,
  knotRadius: 5,
  highlightOffset: { x: -0.3, y: -0.35 },
  translucency: 0.3,

  // Sprite Configuration
  sprite: {
    targetWidth: 55,                  // 50-65px on screen
    frameWidth: 288,
    frameHeight: 288,
    hitboxRadiusRatio: 0.32,          // Collision circle = 32% of frame width
    stringAttachOffset: { x: 0, y: 0.38 },
  },

  // ─── Wind System (Level 1 Tuned) ───
  wind: {
    minStrength: -0.6,                // Gentler for Level 1
    maxStrength: 0.6,
    calmThreshold: 0.15,
    changeIntervalMin: 5000,          // Less frequent shifts
    changeIntervalMax: 12000,
    transitionDuration: 3000,         // Smoother transitions
    gustProbability: 0.25,            // Fewer strong gusts
    // Updraft/downdraft pockets
    pocketChance: 0.15,               // Chance per wind change
    pocketStrength: 0.3,              // Vertical speed modifier
    pocketDuration: 2000,             // ms

    // Visual
    ribbonCount: 10,
    ribbonLength: 100,
    ribbonOpacity: 0.12,
    particleCount: 25,
    particleSpeed: 0.5,
    treetopSwayAmount: 6,
    treetopSwaySpeed: 0.7,

    // Effect on Balloon
    windForceMultiplier: 30,
    windInertia: 0.95,
  },

  // ─── Birds (Level 1 Tuned) ───
  birds: {
    spawn: {
      minInterval: 3000,              // Less frequent than before
      maxInterval: 6000,
      initialDelay: 3000,             // Give player time to learn
      maxActive: 3,                   // Max 3 on screen
      // Stop spawning near level end
      stopSpawnAltitude: 130,         // meters
    },

    pathTypes: ['swoop', 'straight', 'wave'],
    pathWeights: [0.4, 0.35, 0.25],   // More swoops, no circles in L1

    minSize: 0.07,
    maxSize: 0.12,
    sizeSpeedCorrelation: true,

    baseSpeed: 100,                   // Slower for kids
    speedVariance: 0.35,
    swoopAmplitude: 0.25,
    waveFrequency: 0.0025,
    // circleRadius removed for L1

    telegraphTime: 1000,              // Longer telegraph = fairer
    telegraphFlashCount: 3,
    telegraphFlashDuration: 150,

    hitboxScale: 0.6,
    beakDangerZone: 0.35,

    wingFlapSpeed: 10,
    bodyColors: [
      { primary: '#74B9FF', secondary: '#0984E3', accent: '#FFFFFF' }, // Blue jay
      { primary: '#FFB347', secondary: '#FF8C00', accent: '#FFF8DC' }, // Oriole
      { primary: '#B8E994', secondary: '#55A630', accent: '#E8F5E9' }, // Green bird
      { primary: '#FD79A8', secondary: '#E84393', accent: '#FFF0F5' }, // Pink bird
    ],

    popForce: 12,
    popDuration: 600,
    debrisCount: 10,
    debrisLifetime: 1000,
  },

  // ─── Coins (Level 1: Max 35) ───
  coins: {
    maxTotal: 35,                     // HARD CAP for Level 1
    spawn: {
      minInterval: 1000,              // Spread out over 150m
      maxInterval: 2500,
      clusterChance: 0.25,
      clusterSize: { min: 3, max: 5 },
      bonusNearBirds: 0.2,
      // Stop spawning when max reached OR near level end
      stopSpawnAltitude: 140,         // meters
    },

    driftSpeed: 12,
    bobFrequency: 2.2,
    bobAmplitude: 5,
    spinSpeed: 2.5,

    radius: 13,
    rimWidth: 2,
    sparkleCount: 5,
    sparkleLifetime: 350,
    collectEffectDuration: 450,
    collectScale: 1.7,

    baseValue: 1,
    bonusValue: 2,
    bonusColor: '#FFD700',
    bonusRimColor: '#FFA500',
    regularColor: '#FFD700',
    regularRimColor: '#B8860B',

    magnetRange: 70,
    magnetForce: 250,
  },

  // ─── Background Parallax (Level 1: 0-150m) ───
  background: {
    // World height in design pixels at 1x scale
    worldHeight: 1000,

    layers: [
      // Ground & Yard (0m-50m ≈ 0-333px)
      {
        name: 'ground',
        speed: 0.2,
        yStart: 0.0,                  // From ground up
        yEnd: 0.35,                   // ~350px = ~50m
        grassBladeCount: 50,
        grassHeightRange: [10, 22],
        grassColors: ['#7CFC00', '#32CD32', '#228B22', '#9ACD32', '#ADFF2F'],
        detail: 'high',
      },
      {
        name: 'yard',
        speed: 0.18,
        yStart: 0.0,
        yEnd: 0.35,
        // Fence
        fencePostSpacing: 22,
        fenceHeight: 40,
        fenceColor: '#8B5A2B',
        // Bushes
        bushCount: 6,
        bushWidthRange: [35, 60],
        bushHeightRange: [25, 45],
        bushColors: ['#228B22', '#32CD32', '#2E8B57', '#3CB371'],
        // Garden patches
        patchCount: 3,
        patchColors: ['#8FBC8F', '#98FB98', '#90EE90'],
      },
      // Neighborhood (20m-80m ≈ 133-533px)
      {
        name: 'neighborhood',
        speed: 0.12,
        yStart: 0.15,
        yEnd: 0.6,
        houseCount: 4,
        houseWidthRange: [70, 110],
        houseHeightRange: [90, 150],
        roofColors: ['#8B4513', '#A0522D', '#CD853F', '#D2691E'],
        wallColors: ['#F5DEB3', '#FFE4B5', '#F0E68C', '#FAF0E6', '#FFF8DC'],
        treeCount: 3,
        treeWidthRange: [55, 95],
        treeHeightRange: [80, 140],
        foliageColors: ['#228B22', '#32CD32', '#2E8B57', '#3CB371', '#6B8E23'],
      },
      // Distant Trees (50m-120m ≈ 333-800px)
      {
        name: 'distantTrees',
        speed: 0.06,
        yStart: 0.35,
        yEnd: 0.85,
        treeCount: 10,
        treeWidthRange: [45, 85],
        treeHeightRange: [70, 130],
        color: '#4A7C59',
        opacity: 0.35,
        swayAmount: 4,
      },
      // Hills (80m-150m+ ≈ 533-1000px+)
      {
        name: 'hills',
        speed: 0.02,
        yStart: 0.55,
        yEnd: 1.0,
        colorStops: ['#87CEEB', '#A8D0E6', '#B8E0F0', '#C8E8F8'],
        hillCount: 6,
        hillHeightRange: [0.12, 0.22],
        detail: 'minimal',
      },
    ],

    // Sky Gradient - Morning (warmer at horizon)
    sky: {
      stops: [
        { offset: 0.00, color: '#FFF3E0' },   // Warm pale horizon
        { offset: 0.10, color: '#FFE0B2' },   // Soft peach glow
        { offset: 0.25, color: '#FFCC80' },   // Morning gold
        { offset: 0.45, color: '#87CEEB' },   // Sky blue
        { offset: 0.70, color: '#5DADE2' },   // Mid morning blue
        { offset: 1.00, color: '#3498DB' },   // Clear upper sky
      ],
      sunPosition: { x: 0.75, y: 0.12 },
      sunRadius: 0.10,
      sunGlowRadius: 0.22,
      sunColor: '#FFF8E1',
      sunGlowColor: '#FFD54F',
    },

    // Clouds - Morning puffy clouds
    clouds: {
      count: 10,
      minSize: 0.18,
      maxSize: 0.40,
      minSpeed: 3,
      maxSpeed: 10,
      opacityRange: [0.25, 0.6],
      layers: 4,
      puffCount: { min: 4, max: 8 },
    },

    // Sunbeams - Morning rays
    sunbeams: {
      count: 8,
      maxLength: 1.8,
      opacity: 0.05,
      rotationSpeed: 0.000015,
      widthVariance: 0.35,
    },

    // Dandelion seeds / leaves / petals
    floatingParticles: {
      count: 30,
      types: ['dandelion', 'leaf', 'petal'],
      sizeRange: [4, 10],
      speedRange: [6, 22],
      opacityRange: [0.35, 0.75],
      rotationSpeedRange: [0.4, 1.8],
    },
  },

  // ─── Audio (Procedural Web Audio) ───
  audio: {
    masterVolume: 0.7,
    sfxVolume: 0.8,
    musicVolume: 0.35,

    pop: {
      type: 'noise',
      frequency: 800,
      duration: 0.15,
      envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
      filter: { type: 'bandpass', frequency: 2000, Q: 2 },
    },
    coin: {
      type: 'sine',
      frequency: 880,
      duration: 0.25,
      envelope: { attack: 0.01, decay: 0.15, sustain: 0, release: 0.08 },
      harmony: [1.25, 1.5, 2],
    },
    wind: {
      type: 'brownNoise',
      baseVolume: 0.015,
      maxVolume: 0.06,
      filterFrequency: 350,
    },
    birdChirp: {
      type: 'sine',
      frequency: 2200,
      duration: 0.12,
      envelope: { attack: 0.02, decay: 0.08, sustain: 0, release: 0.04 },
      frequencyMod: { depth: 0.4, rate: 28 },
    },
    levelComplete: {
      type: 'sine',
      baseFreq: 523,                  // C5
      sequence: [1, 1.25, 1.5, 2, 2.5, 3], // Major chord + octave
      noteDuration: 0.15,
      gap: 0.05,
    },
    ambient: {
      enabled: true,
      birdChirpInterval: [6000, 18000],
      breezeInterval: [10000, 25000],
    },
  },

  // ─── Haptics ───
  haptics: {
    enabled: true,
    styles: {
      coin: 'light',
      pop: 'heavy',
      windGust: 'light',
      birdNear: 'medium',
      levelComplete: 'medium',
    },
    fallbackVibrationDuration: 50,
  },

  // ─── Game Flow ───
  game: {
    touchHintDuration: 8000,
    gameOverDelay: 500,
    levelCompleteDelay: 800,
    // Difficulty scaling (for future levels)
    difficulty: {
      birdSpawnMultiplier: 1.0,
      windStrengthMultiplier: 1.0,
      coinSpawnMultiplier: 1.0,
      riseSpeedMultiplier: 1.0,
    },
  },

  // ─── Debug / Dev ───
  debug: {
    showHitboxes: false,
    showWindVectors: false,
    showFPS: false,
    invincible: false,
    fastRise: false,
  },
};

// ═══════════════════════════════════════════════════════════════════════
// VIEWPORT & SCALING CONFIG
// ═══════════════════════════════════════════════════════════════════════
export const VIEWPORT_CONFIG = {
  aspectRatio: 9 / 16,
  minWidth: 320,
  maxWidth: 1080,
  minHeight: 568,
  maxHeight: 1920,
  designWidth: 432,
  designHeight: 768,
};

// ═══════════════════════════════════════════════════════════════════════
// MAIN CONFIG OBJECT (for backward compatibility)
// ═══════════════════════════════════════════════════════════════════════
export const CONFIG = {
  viewport: VIEWPORT_CONFIG,
  balloon: {
    ...LEVEL_1_CONFIG,
    // Override with computed values
    baseRiseSpeed: LEVEL_1_CONFIG.baseRiseSpeedMps / LEVEL_1_CONFIG.altitudeToMeters, // px/sec
    maxRiseSpeed: LEVEL_1_CONFIG.maxRiseSpeedMps / LEVEL_1_CONFIG.altitudeToMeters,
  },
  wind: LEVEL_1_CONFIG.wind,
  birds: LEVEL_1_CONFIG.birds,
  coins: LEVEL_1_CONFIG.coins,
  background: LEVEL_1_CONFIG.background,
  audio: LEVEL_1_CONFIG.audio,
  haptics: LEVEL_1_CONFIG.haptics,
  game: LEVEL_1_CONFIG.game,
  debug: LEVEL_1_CONFIG.debug,
};

// ═══════════════════════════════════════════════════════════════════════
// SCALED CONFIG HELPER
// ═══════════════════════════════════════════════════════════════════════
export function getScaledConfig(canvasWidth, canvasHeight) {
  const scaleX = canvasWidth / VIEWPORT_CONFIG.designWidth;
  const scaleY = canvasHeight / VIEWPORT_CONFIG.designHeight;
  const scale = Math.min(scaleX, scaleY);

  const cfg = LEVEL_1_CONFIG;

  return {
    // Viewport
    viewport: { ...VIEWPORT_CONFIG, _scale: scale, _scaleX: scaleX, _scaleY: scaleY },

    // Balloon - scaled
    balloon: {
      ...cfg,
      maxHorizontalSpeed: cfg.maxHorizontalSpeed * scale,
      horizontalAcceleration: cfg.horizontalAcceleration * scale,
      bobAmplitude: cfg.bobAmplitude * scale,
      stringLength: cfg.stringLength * scale,
      radius: cfg.radius * scale,
      neckLength: cfg.neckLength * scale,
      knotRadius: cfg.knotRadius * scale,
      sprite: {
        ...cfg.sprite,
        targetWidth: cfg.sprite.targetWidth * scale,
      },
      // Physics rates (px/sec at this scale)
      baseRiseSpeed: (cfg.baseRiseSpeedMps / cfg.altitudeToMeters) * scale,
      maxRiseSpeed: (cfg.maxRiseSpeedMps / cfg.altitudeToMeters) * scale,
      buoyancyForce: cfg.buoyancyForce,
      gravity: cfg.gravity,
    },

    // Wind - scaled
    wind: {
      ...cfg.wind,
      ribbonLength: cfg.wind.ribbonLength * scale,
      particleSpeed: cfg.wind.particleSpeed * scale,
      treetopSwayAmount: cfg.wind.treetopSwayAmount * scale,
      windForceMultiplier: cfg.wind.windForceMultiplier * scale,
      pocketStrength: cfg.wind.pocketStrength,
    },

    // Birds - scaled
    birds: {
      ...cfg.birds,
      minSize: cfg.birds.minSize * canvasHeight,
      maxSize: cfg.birds.maxSize * canvasHeight,
      baseSpeed: cfg.birds.baseSpeed * scale,
      swoopAmplitude: cfg.birds.swoopAmplitude * canvasHeight,
      popForce: cfg.birds.popForce * scale,
      // Convert altitude thresholds to pixels
      stopSpawnAltitudePx: (cfg.birds.spawn.stopSpawnAltitude / cfg.altitudeToMeters) * scale,
    },

    // Coins - scaled
    coins: {
      ...cfg.coins,
      radius: cfg.coins.radius * scale,
      rimWidth: cfg.coins.rimWidth * scale,
      driftSpeed: cfg.coins.driftSpeed * scale,
      bobAmplitude: cfg.coins.bobAmplitude * scale,
      magnetRange: cfg.coins.magnetRange * scale,
      magnetForce: cfg.coins.magnetForce * scale,
      collectScale: cfg.coins.collectScale,
      stopSpawnAltitudePx: (cfg.coins.spawn.stopSpawnAltitude / cfg.altitudeToMeters) * scale,
    },

    // Background - scaled
    background: {
      ...cfg.background,
      worldHeight: cfg.background.worldHeight * scale,
      clouds: {
        ...cfg.background.clouds,
        minSize: cfg.background.clouds.minSize * canvasWidth,
        maxSize: cfg.background.clouds.maxSize * canvasWidth,
        minSpeed: cfg.background.clouds.minSpeed * scale,
        maxSpeed: cfg.background.clouds.maxSpeed * scale,
      },
      floatingParticles: {
        ...cfg.background.floatingParticles,
        sizeRange: [
          cfg.background.floatingParticles.sizeRange[0] * scale,
          cfg.background.floatingParticles.sizeRange[1] * scale,
        ],
        speedRange: [
          cfg.background.floatingParticles.speedRange[0] * scale,
          cfg.background.floatingParticles.speedRange[1] * scale,
        ],
      },
      sky: cfg.background.sky,
      sunbeams: cfg.background.sunbeams,
      layers: cfg.background.layers.map(layer => ({
        ...layer,
        // Scale layer dimensions
        ...(layer.houseWidthRange && {
          houseWidthRange: layer.houseWidthRange.map(v => v * scale),
          houseHeightRange: layer.houseHeightRange.map(v => v * scale),
        }),
        ...(layer.treeWidthRange && {
          treeWidthRange: layer.treeWidthRange.map(v => v * scale),
          treeHeightRange: layer.treeHeightRange.map(v => v * scale),
        }),
        ...(layer.bushWidthRange && {
          bushWidthRange: layer.bushWidthRange.map(v => v * scale),
          bushHeightRange: layer.bushHeightRange.map(v => v * scale),
        }),
        ...(layer.grassHeightRange && {
          grassHeightRange: layer.grassHeightRange.map(v => v * scale),
        }),
        ...(layer.fenceHeight && { fenceHeight: layer.fenceHeight * scale }),
        ...(layer.fencePostSpacing && { fencePostSpacing: layer.fencePostSpacing * scale }),
        ...(layer.hillHeightRange && {
          hillHeightRange: layer.hillHeightRange.map(v => v * canvasHeight),
        }),
      })),
    },

    // Audio (no scaling)
    audio: cfg.audio,
    haptics: cfg.haptics,
    game: cfg.game,
    debug: cfg.debug,

    // Level metadata
    levelAltitudeMeters: cfg.levelAltitudeMeters,
    maxCoins: cfg.maxCoins,
    altitudeToMeters: cfg.altitudeToMeters,
    worldHeightPixels: cfg.worldHeightPixels * scale,
    levelName: cfg.levelName,
  };
}

export default CONFIG;