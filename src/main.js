/**
 * Balloon Climb - Main Game Entry Point
 * Level 1: Sunny Neighborhood & Low Sky
 */

import { CONFIG, getScaledConfig } from './config.js';
import { PhysicsEngine } from './physics.js';
import { BirdSpawner, CoinSpawner, ParticleSystem } from './entities.js';
import { AudioEngine } from './audio.js';
import { InputHandler } from './input.js';
import { HapticsManager } from './haptics.js';
import { Renderer } from './renderer.js';

// Make audio engine globally accessible for input unlock
window.audioEngine = null;

// ─── Game State ───
const gameState = {
  // Core
  running: false,
  started: false,
  gameOver: false,
  paused: false,
  levelComplete: false,

  // Entities
  balloon: null,
  birds: [],
  coins: [],
  particles: null,

  // Systems
  physics: null,
  renderer: null,
  audio: null,
  input: null,
  haptics: null,
  birdSpawner: null,
  coinSpawner: null,

  // Scaled config
  config: null,

  // Camera
  cameraY: 0,

  // Stats
  coins: 0,
  altitude: 0,
  bestAltitude: 0,
  altitudeMeters: 0,

  // Timing
  lastTime: 0,
  time: 0,
  deltaTime: 0,

  // UI
  touchHintShown: false,
  touchHintTimer: 0,
};

// ─── DOM Elements ───
const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadingBar = document.getElementById('loading-bar');
const gameOverlay = document.getElementById('game-overlay');
const playAgainBtn = document.getElementById('play-again-btn');
const touchHint = document.getElementById('touch-hint');
const keyboardHint = document.getElementById('keyboard-hint');

// HUD Elements
const hudCoins = document.getElementById('hud-coins');
const hudAltitude = document.getElementById('hud-altitude');
const hudBest = document.getElementById('hud-best');
const windArrow = document.getElementById('wind-arrow');
const windStreakLeft = document.getElementById('wind-streak-left');
const windStreakRight = document.getElementById('wind-streak-right');
const finalAltitude = document.getElementById('final-altitude');
const finalCoins = document.getElementById('final-coins');

// Level Complete Elements
const levelCompleteOverlay = document.getElementById('level-complete-overlay');
const levelCompleteReplayBtn = document.getElementById('level-complete-replay');
const levelCompleteCoins = document.getElementById('level-complete-coins');
const levelCompleteAltitude = document.getElementById('level-complete-altitude');
const levelCompleteBest = document.getElementById('level-complete-best');

// ─── Initialize Game ───
async function init() {
  try {
    updateLoading(10, 'Initializing config...');

    // Get actual canvas size
    resizeCanvas();
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;

    // Create scaled config
    gameState.config = getScaledConfig(canvasWidth, canvasHeight);
    const cfg = gameState.config;

    updateLoading(20, 'Creating physics engine...');
    gameState.physics = new PhysicsEngine(cfg);

    updateLoading(30, 'Creating renderer...');
    gameState.renderer = new Renderer(canvas, cfg);

    updateLoading(35, 'Loading balloon sprite...');
    try {
      await gameState.renderer.loadBalloonSprite();
    } catch (e) {
      console.warn('Sprite load failed, using procedural fallback:', e.message);
      // Continue with procedural rendering
    }

    updateLoading(40, 'Initializing audio...');
    gameState.audio = new AudioEngine(cfg);
    await gameState.audio.init();
    gameState.audio.startWindAmbient();
    window.audioEngine = gameState.audio;

    updateLoading(50, 'Setting up input...');
    gameState.input = new InputHandler(canvas, cfg);

    updateLoading(60, 'Initializing haptics...');
    gameState.haptics = new HapticsManager(cfg);
    await gameState.haptics.init();

    updateLoading(70, 'Creating entity spawners...');
    gameState.birdSpawner = new BirdSpawner(cfg);
    gameState.coinSpawner = new CoinSpawner(cfg);
    gameState.particles = new ParticleSystem(cfg);

    updateLoading(80, 'Loading best altitude...');
    loadBestAltitude();

    updateLoading(90, 'Starting game...');
    resetGame();

    updateLoading(100, 'Ready!');
    await delay(300);

    // Hide loading screen
    loadingScreen.classList.add('hidden');
    await delay(500);
    loadingScreen.style.display = 'none';

    // Show touch hint
    showTouchHint();

    // Start game loop
    gameState.running = true;
    gameState.lastTime = performance.now();
    requestAnimationFrame(gameLoop);

    // Bind UI events
    bindUIEvents();

    console.log('Balloon Climb - Level 1 initialized successfully!');

  } catch (error) {
    console.error('Failed to initialize game:', error);
    loadingScreen.innerHTML = `
      <div style="color: white; text-align: center; padding: 20px;">
        <h2>Failed to Load</h2>
        <p>${error.message}</p>
        <button onclick="location.reload()" style="margin-top: 16px; padding: 12px 24px; font-size: 16px; border-radius: 8px; border: none; background: #FF6B6B; color: white;">Retry</button>
      </div>
    `;
  }
}

function updateLoading(percent, text) {
  loadingBar.style.width = `${percent}%`;
  // Could add text update here
}

// ─── Game Loop ───
function gameLoop(currentTime) {
  if (!gameState.running) return;

  gameState.deltaTime = currentTime - gameState.lastTime;
  gameState.lastTime = currentTime;
  gameState.time += gameState.deltaTime;

  // Cap delta time (prevent huge jumps on tab switch)
  const dt = Math.min(gameState.deltaTime, 50);

  if (!gameState.paused && !gameState.gameOver) {
    update(dt);
  }

  render();

  requestAnimationFrame(gameLoop);
}

function update(dt) {
  const cfg = gameState.config;
  const physics = gameState.physics;

  // Get input
  const inputX = gameState.input.getInputX();

  // Update physics (includes wind, balloon, string, wind visuals, altitude, level complete check)
  physics.update(dt, inputX);

  // Update camera (follow balloon)
  gameState.cameraY = physics.getCameraY();

  // Get current altitude for spawners
  const currentAltitudeMeters = physics.currentAltitudeMeters;

  // Update spawners with altitude
  gameState.birdSpawner.update(dt, gameState.cameraY, physics, currentAltitudeMeters);
  gameState.coinSpawner.update(dt, gameState.cameraY, physics.wind.currentStrength, currentAltitudeMeters);
  gameState.coinSpawner.updateCoins(dt, physics.balloon.x, physics.balloon.y, physics.wind.currentStrength);

  // Check collisions
  const hitBird = gameState.birdSpawner.checkCollisions(physics);
  if (hitBird && !cfg.debug.invincible) {
    handlePop(hitBird);
    return;
  }

  // Check coin collections
  const { collected, bonusCollected } = gameState.coinSpawner.checkCollections(physics);
  if (collected > 0) {
    handleCoinCollect(collected, bonusCollected > 0);
  }

  // Update stats
  updateStats();

  // Check level completion
  if (physics.levelComplete && !gameState.levelComplete) {
    handleLevelComplete();
  }

  // Update audio ambient
  gameState.audio.updateAmbient(dt, gameState.cameraY);

  // Update touch hint timer
  if (!gameState.touchHintShown) {
    gameState.touchHintTimer += dt;
    if (gameState.touchHintTimer > cfg.game.touchHintDuration) {
      hideTouchHint();
    }
  }
}

function render() {
  const renderer = gameState.renderer;
  const physics = gameState.physics;

  // Calculate balloon screen position for touch indicator
  const balloonScreenX = physics.balloon.x;
  const balloonScreenY = physics.balloon.y - gameState.cameraY;
  gameState.input.balloonScreenX = balloonScreenX;
  gameState.input.balloonScreenY = balloonScreenY;

  renderer.render({
    time: gameState.time,
    cameraY: gameState.cameraY,
    balloon: physics.balloon,
    birds: gameState.birdSpawner.getBirds(),
    coins: gameState.coinSpawner.getCoins(),
    windStrength: physics.wind.currentStrength,
    windRibbons: physics.wind.ribbons,
    windParticles: physics.wind.particles,
  }, gameState.deltaTime, gameState.input);

  // Update HUD
  updateHUD();
}

function updateStats() {
  const physics = gameState.physics;
  const cfg = gameState.config;

  // Altitude in meters (positive going up)
  const startY = cfg.viewport.designHeight * 0.85;
  const altitudePx = startY - physics.balloon.y;
  gameState.altitude = Math.max(0, altitudePx);
  gameState.altitudeMeters = Math.floor(gameState.altitude * cfg.game.altitudeToMeters);

  // Best altitude
  if (gameState.altitudeMeters > gameState.bestAltitude) {
    gameState.bestAltitude = gameState.altitudeMeters;
    saveBestAltitude();
  }
}

function updateHUD() {
  const maxCoins = gameState.config.maxCoins || 35;
  hudCoins.textContent = `${gameState.coins}/${maxCoins}`;
  hudAltitude.textContent = `${gameState.altitudeMeters}m`;
  hudBest.textContent = `${gameState.bestAltitude}m`;

  // Wind indicator
  const wind = gameState.physics.wind.currentStrength;
  const calmThreshold = gameState.config.wind.calmThreshold;

  windArrow.classList.remove('left', 'right', 'calm');
  windStreakLeft.classList.remove('active');
  windStreakRight.classList.remove('active');

  if (wind < -calmThreshold) {
    windArrow.classList.add('left');
    windStreakLeft.classList.add('active');
  } else if (wind > calmThreshold) {
    windArrow.classList.add('right');
    windStreakRight.classList.add('active');
  } else {
    windArrow.classList.add('calm');
  }
}

// ─── Event Handlers ───
function handleCoinCollect(value, isBonus) {
  gameState.coins += value;
  gameState.audio.playCoin(isBonus);
  gameState.haptics.coin();

  // Visual feedback could be added here (particle burst at coin location)
}

function handleLevelComplete() {
  gameState.levelComplete = true;
  gameState.paused = true;

  // Play level complete audio (major chord arpeggio)
  gameState.audio.playLevelComplete();

  // Level complete haptic (medium)
  gameState.haptics.levelComplete?.();

  // Update stats one final time
  updateStats();

  // Show level complete screen
  showLevelComplete();
}

function showLevelComplete() {
  const coinProgress = gameState.coinSpawner.getProgress();

  levelCompleteCoins.textContent = `${coinProgress.collected}/${coinProgress.max}`;
  levelCompleteAltitude.textContent = `${gameState.altitudeMeters}m`;
  levelCompleteBest.textContent = `${gameState.bestAltitude}m`;

  levelCompleteOverlay.classList.add('visible');
}

function handlePop(bird) {
  const physics = gameState.physics;
  const collisionPoint = { x: bird.x, y: bird.y };

  physics.triggerPop(collisionPoint);
  gameState.audio.playPop();
  gameState.haptics.pop();

  gameState.gameOver = true;
  gameState.paused = true;

  // Show game over after delay
  setTimeout(() => {
    showGameOver();
  }, gameState.config.game.gameOverDelay);
}

function showGameOver() {
  finalAltitude.textContent = `${gameState.altitudeMeters}m`;
  finalCoins.textContent = gameState.coins;
  gameOverlay.classList.add('visible');
}

function resetGame() {
  const cfg = gameState.config;
  const startX = cfg.viewport.designWidth / 2;
  const startY = cfg.viewport.designHeight * 0.85;

  gameState.physics.reset(startX, startY);
  gameState.birdSpawner.reset();
  gameState.coinSpawner.reset();
  gameState.particles.clear();

  gameState.coins = 0;
  gameState.altitude = 0;
  gameState.altitudeMeters = 0;
  gameState.gameOver = false;
  gameState.levelComplete = false;
  gameState.paused = false;
  gameState.started = true;
  gameState.cameraY = startY - cfg.viewport.designHeight * 0.7;

  // Hide overlays
  gameOverlay.classList.remove('visible');
  levelCompleteOverlay.classList.remove('visible');

  // Show touch hint again
  showTouchHint();
  gameState.touchHintTimer = 0;
  gameState.touchHintShown = false;
}

function showTouchHint() {
  touchHint.classList.remove('hidden');
  gameState.touchHintShown = true;
}

function hideTouchHint() {
  touchHint.classList.add('hidden');
}

// ─── UI Events ───
function bindUIEvents() {
  playAgainBtn.addEventListener('click', () => {
    gameState.audio.resume();
    gameState.haptics.selection?.();
    resetGame();
  });

  levelCompleteReplayBtn.addEventListener('click', () => {
    gameState.audio.resume();
    gameState.haptics.selection?.();
    resetGame();
  });

  // Keyboard hint for desktop
  if (window.matchMedia('(pointer: fine)').matches) {
    keyboardHint.style.display = 'block';
  }

  // Prevent pull-to-refresh on mobile
  document.body.addEventListener('touchmove', (e) => {
    if (e.target === canvas) e.preventDefault();
  }, { passive: false });

  // Handle visibility change
  document.addEventListener('visibilitychange', () => {
    gameState.paused = document.hidden;
    if (document.hidden) {
      gameState.audio.stopWindAmbient();
    } else {
      gameState.audio.startWindAmbient();
      gameState.audio.resume();
    }
  });

  // Window resize
  window.addEventListener('resize', () => {
    resizeCanvas();
    const cfg = getScaledConfig(canvas.width, canvas.height);
    gameState.config = cfg;
    gameState.physics.config = cfg;
    gameState.renderer.resize(canvas.width, canvas.height);
    gameState.birdSpawner.config = cfg;
    gameState.coinSpawner.config = cfg;
  });
}

function resizeCanvas() {
  const container = document.getElementById('game-container');
  const rect = container.getBoundingClientRect();

  // Maintain 9:16 aspect ratio
  const targetAspect = 9 / 16;
  let width = rect.width;
  let height = rect.height;

  const currentAspect = width / height;
  if (currentAspect > targetAspect) {
    width = height * targetAspect;
  } else {
    height = width / targetAspect;
  }

  // Apply device pixel ratio for crisp rendering
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  // Scale context for high DPI
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ─── Persistence ───
function saveBestAltitude() {
  try {
    localStorage.setItem('balloonClimbBestAltitude', gameState.bestAltitude.toString());
  } catch (e) {
    console.warn('Could not save best altitude:', e);
  }
}

function loadBestAltitude() {
  try {
    const saved = localStorage.getItem('balloonClimbBestAltitude');
    if (saved) {
      gameState.bestAltitude = parseInt(saved, 10) || 0;
    }
  } catch (e) {
    console.warn('Could not load best altitude:', e);
  }
}

// ─── Utility ───
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── Capacitor Integration ───
// Listen for Capacitor ready
document.addEventListener('DOMContentLoaded', () => {
  // Check if running in Capacitor
  if (window.Capacitor) {
    console.log('Running in Capacitor environment');

    // Handle Android back button
    document.addEventListener('backbutton', () => {
      if (gameState.gameOver) {
        resetGame();
      } else {
        gameState.paused = !gameState.paused;
      }
    });

    // Status bar styling for Android
    if (window.Capacitor.Plugins.StatusBar) {
      window.Capacitor.Plugins.StatusBar.setStyle({ style: 'dark' });
      window.Capacitor.Plugins.StatusBar.setBackgroundColor({ color: '#87CEEB' });
    }
  }

  init();
});

// ─── Export for debugging ───
window.gameState = gameState;
window.CONFIG = CONFIG;

export { gameState, init };