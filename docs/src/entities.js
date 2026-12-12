/**
 * Game Entities - Birds, Coins, and Particle Effects
 */

import { CONFIG } from './config.js';

export class Bird {
  constructor(scaledConfig, spawnX, spawnY, pathType, size, colorScheme, direction) {
    this.config = scaledConfig;
    this.x = spawnX;
    this.y = spawnY;
    this.pathType = pathType;
    this.size = size;
    this.colorScheme = colorScheme;
    this.direction = direction; // 1 = right, -1 = left
    this.speed = this.config.birds.baseSpeed * (0.8 + Math.random() * 0.4) * (1 / (size / this.config.birds.minSize));
    this.life = 0;
    this.wingPhase = Math.random() * Math.PI * 2;
    this.telegraphing = true;
    this.telegraphTimer = this.config.birds.telegraphTime;
    this.telegraphVisible = true;
    this.telegraphFlashCount = 0;
    this.active = true;
    this.enteredScreen = false;
    this.pathParams = this.generatePathParams();
  }

  generatePathParams() {
    const cfg = this.config.birds;
    const screenW = this.config.viewport.designWidth;
    const screenH = this.config.viewport.designHeight;

    switch (this.pathType) {
      case 'swoop':
        return {
          amplitude: cfg.swoopAmplitude * screenH * (0.7 + Math.random() * 0.6),
          frequency: 0.002 + Math.random() * 0.003,
          centerX: this.x,
          startY: this.y,
        };
      case 'wave':
        return {
          amplitude: screenW * 0.25 * (0.5 + Math.random() * 0.5),
          frequency: cfg.waveFrequency * (0.7 + Math.random() * 0.6),
          centerY: this.y,
          phase: Math.random() * Math.PI * 2,
        };
      case 'circle':
        return {
          radius: cfg.circleRadius * (0.7 + Math.random() * 0.6),
          centerX: this.x,
          centerY: this.y,
          angle: 0,
          direction: this.direction,
        };
      default: // straight
        return {
          angle: (Math.random() - 0.5) * 0.5 * this.direction,
        };
    }
  }

  update(deltaTime, cameraY) {
    if (!this.active) return;

    const dt = deltaTime * 0.001;
    this.life += deltaTime;
    this.wingPhase += this.config.birds.wingFlapSpeed * dt * Math.PI * 2;

    // Telegraphing phase
    if (this.telegraphing) {
      this.telegraphTimer -= deltaTime;
      if (this.telegraphTimer <= 0) {
        this.telegraphing = false;
        this.telegraphVisible = true;
      } else {
        // Flash during telegraph
        const flashCycle = this.config.birds.telegraphFlashDuration * 2;
        this.telegraphVisible = (this.telegraphTimer % flashCycle) < this.config.birds.telegraphFlashDuration;
      }
    }

    // Movement based on path type
    const params = this.pathParams;
    const screenH = this.config.viewport.designHeight;

    switch (this.pathType) {
      case 'swoop':
        this.x = params.centerX + Math.sin(this.life * params.frequency * 1000) * params.amplitude * 0.5;
        this.y -= this.speed * dt * 0.6; // Slower vertical during swoop
        break;
      case 'wave':
        this.x += this.speed * this.direction * dt;
        this.y = params.centerY + Math.sin(this.life * params.frequency * 1000 + params.phase) * params.amplitude;
        break;
      case 'circle':
        params.angle += this.direction * this.speed * dt / params.radius;
        this.x = params.centerX + Math.cos(params.angle) * params.radius;
        this.y = params.centerY + Math.sin(params.angle) * params.radius;
        // Also move upward slowly
        params.centerY -= this.speed * 0.3 * dt;
        this.y = params.centerY + Math.sin(params.angle) * params.radius;
        break;
      default: // straight
        this.x += this.speed * this.direction * dt * 0.5;
        this.y -= this.speed * dt;
        // Slight curve
        this.x += Math.sin(this.life * 0.001) * 10 * dt * 1000;
        break;
    }

    // Check if bird entered visible screen area
    const screenTop = cameraY - screenH * 0.1;
    const screenBottom = cameraY + screenH * 1.1;
    const screenLeft = -screenH * 0.5;
    const screenRight = this.config.viewport.designWidth + screenH * 0.5;

    if (!this.enteredScreen && this.y < screenBottom && this.y > screenTop &&
        this.x > screenLeft && this.x < screenRight) {
      this.enteredScreen = true;
    }

    // Deactivate if far off screen
    if (this.enteredScreen && (this.y < screenTop - this.size || this.y > screenBottom + this.size ||
        this.x < screenLeft - this.size || this.x > screenRight + this.size)) {
      this.active = false;
    }
  }

  getHitbox() {
    // Return hitbox for collision detection
    return {
      x: this.x,
      y: this.y,
      radius: this.size * this.config.birds.hitboxScale,
      beakX: this.x + Math.cos(this.direction === 1 ? 0 : Math.PI) * this.size * 0.8,
      beakY: this.y,
    };
  }

  getBeakDangerZone() {
    // Returns the dangerous front portion of the bird
    const angle = this.direction === 1 ? 0 : Math.PI;
    return {
      x: this.x + Math.cos(angle) * this.size * 0.6,
      y: this.y,
      radius: this.size * this.config.birds.beakDangerZone,
      angle: angle,
    };
  }
}

export class Coin {
  constructor(scaledConfig, x, y, isBonus = false) {
    this.config = scaledConfig;
    this.x = x;
    this.y = y;
    this.isBonus = isBonus;
    this.radius = this.config.coins.radius;
    this.spinAngle = Math.random() * Math.PI * 2;
    this.bobPhase = Math.random() * Math.PI * 2;
    this.bobOffset = 0;
    this.driftOffset = 0;
    this.collected = false;
    this.collectTimer = 0;
    this.collectScale = 1;
    this.sparkles = [];
    this.value = isBonus ? this.config.coins.bonusValue : this.config.coins.baseValue;
    this.color = isBonus ? this.config.coins.bonusColor : this.config.coins.regularColor;
    this.rimColor = isBonus ? this.config.coins.bonusRimColor : this.config.coins.regularRimColor;
    this.active = true;
    this.magnetActive = false;
  }

  update(deltaTime, balloonX, balloonY, windStrength) {
    if (!this.active) return;

    const dt = deltaTime * 0.001;
    const cfg = this.config.coins;

    if (this.collected) {
      this.collectTimer += deltaTime;
      const progress = Math.min(this.collectTimer / cfg.collectEffectDuration, 1);
      this.collectScale = 1 + (cfg.collectScale - 1) * this.easeOutBack(progress);
      this.y -= 50 * dt * (1 - progress); // Float up while collecting
      this.alpha = 1 - progress;

      if (progress >= 1) {
        this.active = false;
      }
      return;
    }

    // Spin animation
    this.spinAngle += cfg.spinSpeed * dt * Math.PI * 2;

    // Bobbing
    this.bobPhase += cfg.bobFrequency * dt * Math.PI * 2;
    this.bobOffset = Math.sin(this.bobPhase) * cfg.bobAmplitude;

    // Wind drift
    this.driftOffset += windStrength * cfg.driftSpeed * dt;
    this.x += windStrength * cfg.driftSpeed * dt;

    // Magnetism - attract to balloon if close
    const dx = balloonX - this.x;
    const dy = balloonY - (this.y + this.bobOffset);
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < cfg.magnetRange && !this.magnetActive) {
      this.magnetActive = true;
    }

    if (this.magnetActive) {
      const force = cfg.magnetForce / (dist + 1);
      this.x += (dx / dist) * force * dt;
      this.y += (dy / dist) * force * dt;
    }

    // Update sparkles
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.life += deltaTime;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.alpha = 1 - s.life / s.maxLife;
      if (s.alpha <= 0) this.sparkles.splice(i, 1);
    }

    // Random sparkle spawn
    if (Math.random() < 0.02) {
      this.spawnSparkle();
    }
  }

  spawnSparkle() {
    const angle = Math.random() * Math.PI * 2;
    const dist = this.radius * (0.8 + Math.random() * 0.4);
    this.sparkles.push({
      x: this.x + Math.cos(angle) * dist,
      y: this.y + Math.sin(angle) * dist + this.bobOffset,
      vx: Math.cos(angle) * 30,
      vy: Math.sin(angle) * 30 - 20,
      alpha: 1,
      maxLife: this.config.coins.sparkleLifetime,
      life: 0,
      size: 2 + Math.random() * 3,
    });
  }

  collect() {
    if (this.collected) return false;
    this.collected = true;
    this.collectTimer = 0;

    // Burst sparkles
    for (let i = 0; i < this.config.coins.sparkleCount; i++) {
      const angle = (i / this.config.coins.sparkleCount) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 80 + Math.random() * 120;
      this.sparkles.push({
        x: this.x,
        y: this.y + this.bobOffset,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        alpha: 1,
        maxLife: this.config.coins.sparkleLifetime,
        life: 0,
        size: 3 + Math.random() * 4,
      });
    }

    return true;
  }

  easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
}

export class ParticleSystem {
  constructor(scaledConfig) {
    this.config = scaledConfig;
    this.particles = [];
  }

  addExplosion(x, y, color, count, speedRange, sizeRange, lifetime) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = speedRange[0] + Math.random() * (speedRange[1] - speedRange[0]);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]),
        alpha: 1,
        lifetime,
        age: 0,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 5,
        gravity: true,
      });
    }
  }

  addSparkles(x, y, color, count, lifetime) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 80;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        color,
        size: 2 + Math.random() * 4,
        alpha: 1,
        lifetime,
        age: 0,
        rotation: 0,
        rotationSpeed: 0,
        gravity: false,
      });
    }
  }

  update(deltaTime) {
    const dt = deltaTime * 0.001;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += deltaTime;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) p.vy += 200 * dt;
      p.vx *= 0.99;
      p.rotation += p.rotationSpeed * dt;
      p.alpha = 1 - p.age / p.lifetime;
      if (p.alpha <= 0) this.particles.splice(i, 1);
    }
  }

  render(ctx, cameraY) {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y - cameraY);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.size > 4) {
        // Draw small polygon for larger particles
        const sides = 5;
        for (let i = 0; i < sides; i++) {
          const a = (i / sides) * Math.PI * 2;
          const px = Math.cos(a) * p.size;
          const py = Math.sin(a) * p.size;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  clear() {
    this.particles = [];
  }
}

// Bird Spawner
export class BirdSpawner {
  constructor(scaledConfig) {
    this.config = scaledConfig;
    this.spawnTimer = this.config.birds.spawn.initialDelay;
    this.activeBirds = [];
  }

  update(deltaTime, cameraY, physicsEngine) {
    this.spawnTimer -= deltaTime;

    // Update existing birds
    for (let i = this.activeBirds.length - 1; i >= 0; i--) {
      const bird = this.activeBirds[i];
      bird.update(deltaTime, cameraY);
      if (!bird.active) {
        this.activeBirds.splice(i, 1);
      }
    }

    // Spawn new birds
    if (this.spawnTimer <= 0 && this.activeBirds.length < this.config.birds.spawn.maxActive) {
      this.spawnBird(cameraY);
      this.spawnTimer = this.config.birds.spawn.minInterval +
        Math.random() * (this.config.birds.spawn.maxInterval - this.config.birds.spawn.minInterval);
    }
  }

  spawnBird(cameraY) {
    const cfg = this.config.birds;
    const screenW = this.config.viewport.designWidth;
    const screenH = this.config.viewport.designHeight;

    // Choose path type
    const rand = Math.random();
    let cumulative = 0;
    let pathType = 'straight';
    for (let i = 0; i < cfg.pathTypes.length; i++) {
      cumulative += cfg.pathWeights[i];
      if (rand < cumulative) {
        pathType = cfg.pathTypes[i];
        break;
      }
    }

    // Size
    const size = cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize);

    // Color scheme
    const colorScheme = cfg.bodyColors[Math.floor(Math.random() * cfg.bodyColors.length)];

    // Direction and spawn position
    const direction = Math.random() < 0.5 ? -1 : 1;
    let spawnX, spawnY;

    switch (pathType) {
      case 'swoop':
        // Spawn from top, swoop down
        spawnX = screenW * (0.2 + Math.random() * 0.6);
        spawnY = cameraY - screenH * 0.2;
        break;
      case 'wave':
        // Spawn from side
        spawnX = direction === 1 ? -size * 2 : screenW + size * 2;
        spawnY = cameraY + screenH * (0.2 + Math.random() * 0.6);
        break;
      case 'circle':
        // Spawn from side, circle
        spawnX = direction === 1 ? -size * 2 : screenW + size * 2;
        spawnY = cameraY + screenH * (0.3 + Math.random() * 0.4);
        break;
      default:
        // Straight across
        spawnX = direction === 1 ? -size * 2 : screenW + size * 2;
        spawnY = cameraY + screenH * (0.1 + Math.random() * 0.8);
    }

    const bird = new Bird(this.config, spawnX, spawnY, pathType, size, colorScheme, direction);
    this.activeBirds.push(bird);
    return bird;
  }

  checkCollisions(physicsEngine) {
    for (const bird of this.activeBirds) {
      if (physicsEngine.checkBirdCollision(bird)) {
        return bird;
      }
    }
    return null;
  }

  getBirds() {
    return this.activeBirds;
  }

  reset() {
    this.activeBirds = [];
    this.spawnTimer = this.config.birds.spawn.initialDelay;
  }
}

// Coin Spawner
export class CoinSpawner {
  constructor(scaledConfig) {
    this.config = scaledConfig;
    this.spawnTimer = 0;
    this.activeCoins = [];
    this.totalSpawned = 0;
  }

  update(deltaTime, cameraY, windStrength) {
    // Update existing coins
    for (let i = this.activeCoins.length - 1; i >= 0; i--) {
      const coin = this.activeCoins[i];
      // We'll update coins in the main loop with balloon position
      if (!coin.active) {
        this.activeCoins.splice(i, 1);
      }
    }

    // Spawn new coins
    this.spawnTimer -= deltaTime;
    if (this.spawnTimer <= 0) {
      this.spawnCoins(cameraY);
      this.spawnTimer = this.config.coins.spawn.minInterval +
        Math.random() * (this.config.coins.spawn.maxInterval - this.config.coins.spawn.minInterval);
    }
  }

  spawnCoins(cameraY) {
    const cfg = this.config.coins;
    const screenW = this.config.viewport.designWidth;
    const screenH = this.config.viewport.designHeight;
    const spawnY = cameraY - screenH * 0.5; // Spawn above camera

    // Check for cluster spawn
    const isCluster = Math.random() < cfg.spawn.clusterChance;
    const count = isCluster ?
      Math.floor(cfg.spawn.clusterSize.min + Math.random() * (cfg.spawn.clusterSize.max - cfg.spawn.clusterSize.min + 1)) :
      1;

    const baseX = screenW * (0.15 + Math.random() * 0.7);
    const baseY = spawnY - Math.random() * screenH * 0.3;

    for (let i = 0; i < count; i++) {
      let x, y;
      if (isCluster) {
        // Arrange in a curve
        const angle = (i / count) * Math.PI * 0.8 - Math.PI * 0.4;
        const radius = screenW * 0.15;
        x = baseX + Math.cos(angle) * radius;
        y = baseY + Math.sin(angle) * radius * 0.5;
      } else {
        x = baseX + (Math.random() - 0.5) * screenW * 0.3;
        y = baseY + (Math.random() - 0.5) * screenH * 0.2;
      }

      // Clamp to screen bounds
      x = Math.max(cfg.radius * 2, Math.min(screenW - cfg.radius * 2, x));
      y = Math.max(spawnY - screenH, Math.min(spawnY + screenH * 0.5, y));

      const isBonus = Math.random() < cfg.spawn.bonusNearBirds;
      const coin = new Coin(this.config, x, y, isBonus);
      this.activeCoins.push(coin);
      this.totalSpawned++;
    }
  }

  checkCollections(physicsEngine) {
    let collected = 0;
    let bonusCollected = 0;

    for (const coin of this.activeCoins) {
      if (!coin.collected && physicsEngine.checkCoinCollection(coin)) {
        if (coin.collect()) {
          collected += coin.value;
          if (coin.isBonus) bonusCollected++;
        }
      }
    }

    return { collected, bonusCollected };
  }

  updateCoins(deltaTime, balloonX, balloonY, windStrength) {
    for (const coin of this.activeCoins) {
      coin.update(deltaTime, balloonX, balloonY, windStrength);
    }
  }

  getCoins() {
    return this.activeCoins;
  }

  reset() {
    this.activeCoins = [];
    this.spawnTimer = 0;
    this.totalSpawned = 0;
  }
}

export { Bird, Coin, ParticleSystem, BirdSpawner, CoinSpawner };