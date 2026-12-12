/**
 * Central Configuration for Balloon Climb - Level 1
 * All gameplay constants exposed for easy tuning
 */

export const CONFIG = {
  // ─── Canvas & Viewport ───
  viewport: {
    aspectRatio: 9 / 16,      // Portrait 9:16
    minWidth: 320,
    maxWidth: 1080,
    minHeight: 568,
    maxHeight: 1920,
    designWidth: 432,         // Base design resolution (9:16 = 432x768)
    designHeight: 768,
  },

  // ─── Balloon Physics ───
  balloon: {
    // Buoyancy & Ascent
    baseRiseSpeed: 45,           // pixels/sec at design resolution
    maxRiseSpeed: 80,            // Cap on rise speed
    buoyancyForce: 0.8,          // Upward acceleration per frame
    gravity: 0.15,               // Downward pull (very light for balloon)
    terminalVelocity: 120,       // Max fall speed if popped

    // Horizontal Movement (Touch/Keyboard)
    maxHorizontalSpeed: 180,     // Max px/sec horizontal
    horizontalAcceleration: 450, // Acceleration when steering
    horizontalDrag: 0.92,        // Air resistance per frame
    touchSensitivity: 1.0,       // Touch drag multiplier
    keyboardSensitivity: 1.0,    // Keyboard press multiplier

    // Inertia & Squash/Stretch
    inertiaFactor: 0.15,         // How much balloon tilts into movement
    maxTilt: Math.PI / 6,        // Max tilt angle (30 degrees)
    squashStretchAmount: 0.12,   // Deformation amount
    squashStretchSpeed: 8,       // How fast it returns to shape
    bobFrequency: 1.8,           // Natural bobbing frequency (Hz)
    bobAmplitude: 3,             // Bobbing amplitude in pixels

    // String Physics
    stringSegments: 8,           // Number of string joints
    stringLength: 50,            // Total string length (px)
    stringStiffness: 0.12,       // Spring stiffness
    stringDamping: 0.85,         // Damping per segment
    stringGravity: 0.08,         // Gravity on string segments

    // Visual (procedural fallback)
    radius: 28,                  // Balloon radius (design px)
    neckLength: 12,
    knotRadius: 5,
    highlightOffset: { x: -0.3, y: -0.35 }, // Highlight position relative to radius
    translucency: 0.3,           // Base translucency

    // Sprite Configuration
    sprite: {
      targetWidth: 55,           // Target balloon width in design px (50-65px)
      frameWidth: 288,           // Sprite sheet frame width
      frameHeight: 288,          // Sprite sheet frame height
      // Collision hitbox is circular around the round part of balloon
      // Sprite frame is 288x288, balloon occupies roughly center 60%
      hitboxRadiusRatio: 0.32,   // Ratio of frame width for collision circle
      // String attach point relative to frame center
      stringAttachOffset: { x: 0, y: 0.38 }, // Slightly below center
    },
  },

  // ─── Wind System ───
  wind: {
    // Wind States
    minStrength: -0.8,           // Left gust (negative = left)
    maxStrength: 0.8,            // Right gust (positive = right)
    calmThreshold: 0.15,         // Below this = calm

    // Transitions
    changeIntervalMin: 4000,     // Min ms between wind shifts
    changeIntervalMax: 10000,    // Max ms between wind shifts
    transitionDuration: 2500,    // Ms to transition between strengths
    gustProbability: 0.35,       // Chance of strong gust vs calm

    // Visual Indicators
    ribbonCount: 12,             // Number of wind ribbons
    ribbonLength: 120,           // Max ribbon length
    ribbonOpacity: 0.15,
    particleCount: 30,           // Drifting leaves/dandelion count
    particleSpeed: 0.6,          // Particle drift speed multiplier
    treetopSwayAmount: 8,        // Max treetop sway (px)
    treetopSwaySpeed: 0.8,       // Sway frequency

    // Effect on Balloon
    windForceMultiplier: 35,     // Force applied to balloon per wind unit
    windInertia: 0.95,           // Balloon's resistance to wind changes
  },

  // ─── Birds (Hazards) ───
  birds: {
    spawn: {
      minInterval: 2500,         // Min ms between spawns
      maxInterval: 5000,         // Max ms between spawns
      initialDelay: 2000,        // Delay before first bird
      maxActive: 4,              // Max birds on screen at once
    },

    // Flight Paths
    pathTypes: ['swoop', 'straight', 'wave', 'circle'],
    pathWeights: [0.35, 0.25, 0.25, 0.15],

    // Sizing (relative to design height)
    minSize: 0.08,               // Min size as fraction of design height
    maxSize: 0.14,               // Max size
    sizeSpeedCorrelation: true,  // Larger = slower

    // Movement
    baseSpeed: 120,              // Base px/sec
    speedVariance: 0.4,          // ± variance
    swoopAmplitude: 0.3,         // Swoop height as fraction of screen
    waveFrequency: 0.003,        // Wave path frequency
    circleRadius: 80,            // Circle path radius

    // Telegraphing
    telegraphTime: 800,          // Ms visible before entering danger zone
    telegraphFlashCount: 3,      // Number of flashes
    telegraphFlashDuration: 120, // Ms per flash

    // Collision
    hitboxScale: 0.65,           // Hitbox smaller than visual
    beakDangerZone: 0.4,         // Front portion that's dangerous

    // Visual
    wingFlapSpeed: 12,           // Wing flap frequency (Hz)
    bodyColors: [
      { primary: '#74B9FF', secondary: '#0984E3', accent: '#FFFFFF' }, // Blue jay
      { primary: '#FFB347', secondary: '#FF8C00', accent: '#FFF8DC' }, // Oriole
      { primary: '#B8E994', secondary: '#55A630', accent: '#E8F5E9' }, // Green bird
      { primary: '#FD79A8', secondary: '#E84393', accent: '#FFF0F5' }, // Pink bird
      { primary: '#A29BFE', secondary: '#6C5CE7', accent: '#EDE7F6' }, // Purple bird
    ],

    // Pop Effect
    popForce: 15,                // Force applied to balloon on pop
    popDuration: 600,            // Pop animation duration
    debrisCount: 12,             // Rubber pieces count
    debrisLifetime: 1200,        // Debris fade time
  },

  // ─── Coins ───
  coins: {
    spawn: {
      minInterval: 800,          // Min ms between spawns
      maxInterval: 2000,         // Max ms between spawns
      clusterChance: 0.3,        // Chance to spawn in curve/cluster
      clusterSize: { min: 3, max: 6 },
      bonusNearBirds: 0.25,      // Extra coins near bird paths
    },

    // Movement
    driftSpeed: 15,              // Horizontal drift with wind
    bobFrequency: 2.5,           // Vertical bob Hz
    bobAmplitude: 6,             // Bob amplitude
    spinSpeed: 3,                // Rotation speed (revs/sec)

    // Visual
    radius: 14,                  // Coin radius
    rimWidth: 2,
    sparkleCount: 6,
    sparkleLifetime: 400,
    collectEffectDuration: 500,
    collectScale: 1.8,           // Scale on collect

    // Values
    baseValue: 1,
    bonusValue: 3,               // Bonus coins (near birds)
    bonusColor: '#FFD700',       // Gold
    bonusRimColor: '#FFA500',
    regularColor: '#FFD700',
    regularRimColor: '#B8860B',

    // Magnetism (when near balloon)
    magnetRange: 80,             // Distance to start attracting
    magnetForce: 300,            // Attraction force
  },

  // ─── Background Parallax Layers ───
  background: {
    layers: [
      // Far background - hills
      {
        name: 'hills',
        speed: 0.02,             // Parallax speed (0-1)
        yStart: 0.75,            // Start at 75% of screen height
        yEnd: 1.0,
        colorStops: ['#87CEEB', '#A8D0E6', '#B8E0F0'],
        hillCount: 5,
        hillHeightRange: [0.15, 0.25],
        detail: 'minimal',
      },
      // Mid background - distant trees
      {
        name: 'distantTrees',
        speed: 0.06,
        yStart: 0.65,
        yEnd: 0.95,
        treeCount: 8,
        treeWidthRange: [40, 80],
        treeHeightRange: [60, 120],
        color: '#52A675',
        opacity: 0.4,
        swayAmount: 3,
      },
      // Near background - neighborhood
      {
        name: 'neighborhood',
        speed: 0.12,
        yStart: 0.45,
        yEnd: 0.85,
        houseCount: 6,
        houseWidthRange: [60, 100],
        houseHeightRange: [80, 140],
        roofColors: ['#8B4513', '#A0522D', '#CD853F', '#D2691E'],
        wallColors: ['#F5DEB3', '#FFE4B5', '#F0E68C', '#FAF0E6'],
        treeCount: 4,
        treeWidthRange: [50, 90],
        treeHeightRange: [70, 130],
        foliageColors: ['#228B22', '#32CD32', '#2E8B57', '#3CB371'],
        grassColor: '#7CFC00',
        fencePostSpacing: 25,
      },
      // Foreground - grass ground
      {
        name: 'ground',
        speed: 0.2,
        yStart: 0.78,
        yEnd: 1.0,
        grassBladeCount: 40,
        grassHeightRange: [8, 18],
        grassColors: ['#7CFC00', '#32CD32', '#228B22', '#9ACD32'],
        detail: 'high',
      },
    ],

    // Sky Gradient
    sky: {
      // Gradient stops from bottom (horizon) to top
      stops: [
        { offset: 0.0, color: '#FFD700' },   // Warm horizon gold
        { offset: 0.15, color: '#FFB347' },  // Orange glow
        { offset: 0.35, color: '#FF8C69' },  // Peach
        { offset: 0.55, color: '#87CEEB' },  // Sky blue
        { offset: 0.75, color: '#5DADE2' },  // Mid blue
        { offset: 1.0, color: '#2E86C1' },   // Deep azure
      ],
      sunPosition: { x: 0.8, y: 0.15 }, // Relative to screen
      sunRadius: 0.12,                   // Fraction of screen height
      sunGlowRadius: 0.25,
      sunColor: '#FFF8DC',
      sunGlowColor: '#FFD700',
    },

    // Clouds
    clouds: {
      count: 8,
      minSize: 0.15,             // Fraction of screen width
      maxSize: 0.35,
      minSpeed: 5,               // px/sec
      maxSpeed: 15,
      opacityRange: [0.3, 0.7],
      layers: 3,                 // Parallax layers for clouds
      puffCount: { min: 3, max: 7 }, // Puffs per cloud
    },

    // Sunbeams
    sunbeams: {
      count: 6,
      maxLength: 1.5,            // Screen height multiplier
      opacity: 0.06,
      rotationSpeed: 0.00002,    // Very slow rotation
      widthVariance: 0.3,
    },

    // Dandelion seeds / leaves
    floatingParticles: {
      count: 25,
      types: ['dandelion', 'leaf', 'petal'],
      sizeRange: [3, 8],
      speedRange: [8, 25],
      opacityRange: [0.4, 0.8],
      rotationSpeedRange: [0.5, 2],
    },
  },

  // ─── Audio ───
  audio: {
    masterVolume: 0.7,
    sfxVolume: 0.8,
    musicVolume: 0.4,

    // Procedural synthesis settings
    pop: {
      type: 'noise',
      frequency: 800,
      duration: 0.15,
      envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
      filter: { type: 'bandpass', frequency: 2000, Q: 2 },
    },
    coin: {
      type: 'sine',
      frequency: 880,            // A5
      duration: 0.3,
      envelope: { attack: 0.01, decay: 0.2, sustain: 0, release: 0.1 },
      harmony: [1.25, 1.5, 2],   // Major chord ratios
    },
    wind: {
      type: 'brownNoise',
      baseVolume: 0.02,
      maxVolume: 0.08,
      filterFrequency: 400,
    },
    birdChirp: {
      type: 'sine',
      frequency: 2000,
      duration: 0.15,
      envelope: { attack: 0.02, decay: 0.1, sustain: 0, release: 0.05 },
      frequencyMod: { depth: 0.5, rate: 30 }, // Warble
    },
    ambient: {
      enabled: true,
      birdChirpInterval: [5000, 15000],
      breezeInterval: [8000, 20000],
    },
  },

  // ─── Haptics ───
  haptics: {
    enabled: true,
    styles: {
      coin: 'light',             // 'light' | 'medium' | 'heavy' | 'selection'
      pop: 'heavy',
      windGust: 'light',
      birdNear: 'medium',
    },
    fallbackVibrationDuration: 50, // ms for web vibration API fallback
  },

  // ─── Game Flow ───
  game: {
    level: 1,
    levelName: 'Sunny Neighborhood & Low Sky',
    maxAltitude: 5000,           // Theoretical max (meters)
    altitudeToMeters: 0.15,      // Pixels to meters conversion
    startAltitude: 0,
    startCoins: 0,

    // Difficulty scaling (for future levels)
    difficulty: {
      birdSpawnMultiplier: 1.0,
      windStrengthMultiplier: 1.0,
      coinSpawnMultiplier: 1.0,
      riseSpeedMultiplier: 1.0,
    },

    // UI Timing
    touchHintDuration: 8000,     // Ms to show touch hint
    gameOverDelay: 500,          // Delay before showing overlay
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

// Helper to get scaled values based on actual canvas size
export function getScaledConfig(canvasWidth, canvasHeight) {
  const scaleX = canvasWidth / CONFIG.viewport.designWidth;
  const scaleY = canvasHeight / CONFIG.viewport.designHeight;
  const scale = Math.min(scaleX, scaleY);

  return {
    ...CONFIG,
    _scale: scale,
    _scaleX: scaleX,
    _scaleY: scaleY,
    balloon: {
      ...CONFIG.balloon,
      radius: CONFIG.balloon.radius * scale,
      neckLength: CONFIG.balloon.neckLength * scale,
      knotRadius: CONFIG.balloon.knotRadius * scale,
      stringLength: CONFIG.balloon.stringLength * scale,
      bobAmplitude: CONFIG.balloon.bobAmplitude * scale,
      maxHorizontalSpeed: CONFIG.balloon.maxHorizontalSpeed * scale,
      horizontalAcceleration: CONFIG.balloon.horizontalAcceleration * scale,
    },
    wind: {
      ...CONFIG.wind,
      ribbonLength: CONFIG.wind.ribbonLength * scale,
      particleSpeed: CONFIG.wind.particleSpeed * scale,
      treetopSwayAmount: CONFIG.wind.treetopSwayAmount * scale,
      windForceMultiplier: CONFIG.wind.windForceMultiplier * scale,
    },
    birds: {
      ...CONFIG.birds,
      minSize: CONFIG.birds.minSize * canvasHeight,
      maxSize: CONFIG.birds.maxSize * canvasHeight,
      baseSpeed: CONFIG.birds.baseSpeed * scale,
      swoopAmplitude: CONFIG.birds.swoopAmplitude * canvasHeight,
      circleRadius: CONFIG.birds.circleRadius * scale,
      telegraphTime: CONFIG.birds.telegraphTime,
      hitboxScale: CONFIG.birds.hitboxScale,
      popForce: CONFIG.birds.popForce * scale,
      debrisCount: CONFIG.birds.debrisCount,
    },
    coins: {
      ...CONFIG.coins,
      radius: CONFIG.coins.radius * scale,
      rimWidth: CONFIG.coins.rimWidth * scale,
      driftSpeed: CONFIG.coins.driftSpeed * scale,
      bobAmplitude: CONFIG.coins.bobAmplitude * scale,
      magnetRange: CONFIG.coins.magnetRange * scale,
      magnetForce: CONFIG.coins.magnetForce * scale,
      collectScale: CONFIG.coins.collectScale,
    },
    background: {
      ...CONFIG.background,
      clouds: {
        ...CONFIG.background.clouds,
        minSize: CONFIG.background.clouds.minSize * canvasWidth,
        maxSize: CONFIG.background.clouds.maxSize * canvasWidth,
        minSpeed: CONFIG.background.clouds.minSpeed * scale,
        maxSpeed: CONFIG.background.clouds.maxSpeed * scale,
      },
      floatingParticles: {
        ...CONFIG.background.floatingParticles,
        sizeRange: [
          CONFIG.background.floatingParticles.sizeRange[0] * scale,
          CONFIG.background.floatingParticles.sizeRange[1] * scale,
        ],
        speedRange: [
          CONFIG.background.floatingParticles.speedRange[0] * scale,
          CONFIG.background.floatingParticles.speedRange[1] * scale,
        ],
      },
    },
    // Scale sprite config
    balloon: {
      ...CONFIG.balloon,
      radius: CONFIG.balloon.radius * scale,
      neckLength: CONFIG.balloon.neckLength * scale,
      knotRadius: CONFIG.balloon.knotRadius * scale,
      stringLength: CONFIG.balloon.stringLength * scale,
      bobAmplitude: CONFIG.balloon.bobAmplitude * scale,
      maxHorizontalSpeed: CONFIG.balloon.maxHorizontalSpeed * scale,
      horizontalAcceleration: CONFIG.balloon.horizontalAcceleration * scale,
      sprite: {
        ...CONFIG.balloon.sprite,
        targetWidth: CONFIG.balloon.sprite.targetWidth * scale,
        hitboxRadiusRatio: CONFIG.balloon.sprite.hitboxRadiusRatio,
        stringAttachOffset: CONFIG.balloon.sprite.stringAttachOffset,
      },
    },
  };
}

export default CONFIG;