/**
 * Physics Engine for Balloon Climb - Level 1
 * Handles balloon dynamics, string physics, wind forces, collision detection,
 * updraft/downdraft pockets, and level progression.
 */

import { CONFIG, LEVEL_1_CONFIG } from './config.js';

export class PhysicsEngine {
  constructor(scaledConfig) {
    this.config = scaledConfig;
    this.time = 0;
    this.deltaTime = 0;

    // Level state
    this.levelComplete = false;
    this.levelCompleteTimer = 0;

    // Balloon state
    this.balloon = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      squash: 1,
      stretch: 1,
      bobOffset: 0,
      isPopped: false,
      popTimer: 0,
      popDebris: [],
      prevVy: 0,
    };

    // Altitude tracking (meters)
    this.startY = 0;
    this.currentAltitudeMeters = 0;
    this.maxAltitudeMeters = 0;

    // String segments (verlet integration)
    this.stringSegments = [];
    this.stringSegmentCount = this.config.balloon.stringSegments;
    this.stringSegmentLength = this.config.balloon.stringLength / this.stringSegmentCount;

    // Sprite-based measurements
    this.spriteHitboxRadius = this.config.balloon.sprite.targetWidth * this.config.balloon.sprite.hitboxRadiusRatio;
    this.spriteStringAttachOffset = this.config.balloon.sprite.stringAttachOffset;

    // Wind state
    this.wind = {
      currentStrength: 0,
      targetStrength: 0,
      transitionStart: 0,
      transitionDuration: this.config.wind.transitionDuration,
      isTransitioning: false,
      previousStrength: 0,
      // Updraft/downdraft pockets
      pocketActive: false,
      pocketStrength: 0,
      pocketTimer: 0,
      pocketDuration: this.config.wind.pocketDuration,
      ribbons: [],
      particles: [],
    };

    // Initialize string and wind visuals
    this.initString();
    this.initWindVisuals();
  }

  initString() {
    this.stringSegments = [];
    for (let i = 0; i <= this.stringSegmentCount; i++) {
      this.stringSegments.push({
        x: 0,
        y: 0,
        px: 0,
        py: 0,
        fixed: i === 0,
      });
    }
  }

  initWindVisuals() {
    // Wind ribbons
    this.wind.ribbons = [];
    for (let i = 0; i < this.config.wind.ribbonCount; i++) {
      this.wind.ribbons.push({
        x: (Math.random() - 0.5) * this.config.viewport.designWidth * 2,
        y: Math.random() * this.config.viewport.designHeight * 1.5,
        length: Math.random() * this.config.wind.ribbonLength + this.config.wind.ribbonLength * 0.3,
        width: Math.random() * 3 + 2,
        phase: Math.random() * Math.PI * 2,
        opacity: this.config.wind.ribbonOpacity * (0.5 + Math.random() * 0.5),
        curvature: (Math.random() - 0.5) * 0.5,
      });
    }

    // Floating particles (leaves, dandelion seeds)
    this.wind.particles = [];
    for (let i = 0; i < this.config.wind.particleCount; i++) {
      this.wind.particles.push({
        x: Math.random() * this.config.viewport.designWidth * 2 - this.config.viewport.designWidth * 0.5,
        y: Math.random() * this.config.viewport.designHeight * 2,
        size: this.config.background.floatingParticles.sizeRange[0] +
              Math.random() * (this.config.background.floatingParticles.sizeRange[1] - this.config.background.floatingParticles.sizeRange[0]),
        speed: this.config.background.floatingParticles.speedRange[0] +
               Math.random() * (this.config.background.floatingParticles.speedRange[1] - this.config.background.floatingParticles.speedRange[0]),
        opacity: this.config.background.floatingParticles.opacityRange[0] +
                 Math.random() * (this.config.background.floatingParticles.opacityRange[1] - this.config.background.floatingParticles.opacityRange[0]),
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: this.config.background.floatingParticles.rotationSpeedRange[0] +
                       Math.random() * (this.config.background.floatingParticles.rotationSpeedRange[1] - this.config.background.floatingParticles.rotationSpeedRange[0]),
        type: this.config.background.floatingParticles.types[Math.floor(Math.random() * this.config.background.floatingParticles.types.length)],
        swayPhase: Math.random() * Math.PI * 2,
        swayAmplitude: 10 + Math.random() * 20,
      });
    }
  }

  // ─── Main Update ───
  update(deltaTime, inputX) {
    this.deltaTime = deltaTime;
    this.time += deltaTime;
    const dt = deltaTime * 0.001;

    if (this.balloon.isPopped) {
      this.updatePopDebris(deltaTime);
      return;
    }

    if (this.levelComplete) {
      this.levelCompleteTimer += deltaTime;
      // Keep balloon rising slowly during completion
      this.balloon.vy = -this.config.balloon.baseRiseSpeed * 0.3;
      this.balloon.y += this.balloon.vy * dt;
      this.updateAltitude();
      return;
    }

    // Update wind system (includes pockets)
    this.updateWind(deltaTime);

    // Update balloon physics
    this.updateBalloon(deltaTime, inputX);

    // Update string physics
    this.updateString(deltaTime);

    // Update wind visuals
    this.updateWindVisuals(deltaTime);

    // Update altitude
    this.updateAltitude();

    // Check level completion
    this.checkLevelComplete();
  }

  // ─── Wind System with Pockets ───
  updateWind(deltaTime) {
    const dt = deltaTime * 0.001;

    // Handle wind transitions
    if (!this.wind.isTransitioning) {
      const timeSinceChange = this.time - this.wind.transitionStart;
      const nextChangeInterval = this.config.wind.changeIntervalMin +
        Math.random() * (this.config.wind.changeIntervalMax - this.config.wind.changeIntervalMin);

      if (timeSinceChange > nextChangeInterval) {
        this.startWindTransition();
      }
    } else {
      const elapsed = this.time - this.wind.transitionStart;
      const progress = Math.min(elapsed / this.wind.transitionDuration, 1);
      const eased = this.easeInOutCubic(progress);
      this.wind.currentStrength = this.lerp(this.wind.previousStrength, this.wind.targetStrength, eased);

      if (progress >= 1) {
        this.wind.isTransitioning = false;
        this.wind.currentStrength = this.wind.targetStrength;

        // Chance to spawn an updraft/downdraft pocket after wind settles
        if (Math.random() < this.config.wind.pocketChance) {
          this.triggerPocket();
        }
      }
    }

    // Handle active pocket
    if (this.wind.pocketActive) {
      this.wind.pocketTimer -= deltaTime;
      if (this.wind.pocketTimer <= 0) {
        this.wind.pocketActive = false;
        this.wind.pocketStrength = 0;
      }
    }

    // Apply wind force to balloon
    const windForce = this.wind.currentStrength * this.config.wind.windForceMultiplier;
    this.balloon.vx += windForce * dt;

    // Apply pocket vertical force
    if (this.wind.pocketActive) {
      const pocketForce = this.wind.pocketStrength * this.config.balloon.baseRiseSpeed * 0.5;
      this.balloon.vy += pocketForce * dt;
    }

    // Wind inertia
    this.balloon.vx *= this.config.wind.windInertia;
  }

  startWindTransition() {
    this.wind.previousStrength = this.wind.currentStrength;
    this.wind.isTransitioning = true;
    this.wind.transitionStart = this.time;

    if (Math.random() < this.config.wind.gustProbability) {
      const direction = Math.random() < 0.5 ? -1 : 1;
      this.wind.targetStrength = direction * (this.config.wind.calmThreshold +
        Math.random() * (this.config.wind.maxStrength - this.config.wind.calmThreshold));
    } else {
      this.wind.targetStrength = (Math.random() - 0.5) * this.config.wind.calmThreshold * 2;
    }

    this.wind.transitionDuration = this.config.wind.transitionDuration * (0.8 + Math.random() * 0.4);
  }

  triggerPocket() {
    this.wind.pocketActive = true;
    this.wind.pocketDuration = this.config.wind.pocketDuration;
    this.wind.pocketTimer = this.wind.pocketDuration;
    // Updraft (positive) or downdraft (negative)
    this.wind.pocketStrength = (Math.random() < 0.6 ? 1 : -1) * this.config.wind.pocketStrength;
  }

  // ─── Balloon Physics ───
  updateBalloon(deltaTime, inputX) {
    const cfg = this.config.balloon;
    const dt = deltaTime * 0.001;

    // Horizontal input
    if (inputX !== 0) {
      const accel = cfg.horizontalAcceleration * inputX * dt;
      this.balloon.vx += accel;
    }

    // Clamp horizontal velocity
    this.balloon.vx = Math.max(-cfg.maxHorizontalSpeed, Math.min(cfg.maxHorizontalSpeed, this.balloon.vx));

    // Horizontal drag
    this.balloon.vx *= cfg.horizontalDrag;

    // Vertical buoyancy
    this.balloon.vy -= cfg.buoyancyForce * dt * 1000;
    this.balloon.vy += cfg.gravity * dt * 1000;

    // Clamp vertical velocity
    this.balloon.vy = Math.max(-cfg.terminalVelocity, Math.min(cfg.maxRiseSpeed, this.balloon.vy));

    // Update position (y decreases as we go up)
    this.balloon.x += this.balloon.vx * dt;
    this.balloon.y -= this.balloon.vy * dt;

    // Tilt based on horizontal velocity and wind
    const effectiveHorizontalVel = this.balloon.vx + this.wind.currentStrength * 50;
    const targetTilt = effectiveHorizontalVel * cfg.inertiaFactor;
    this.balloon.targetAngle = Math.max(-cfg.maxTilt, Math.min(cfg.maxTilt, targetTilt));

    // Smooth angle interpolation
    const angleDiff = this.balloon.targetAngle - this.balloon.angle;
    this.balloon.angle += angleDiff * 0.15;

    // Squash and stretch
    const verticalAccel = (this.balloon.vy - this.balloon.prevVy) / dt;
    this.balloon.prevVy = this.balloon.vy;

    const targetSquash = 1 - verticalAccel * 0.0001 * cfg.squashStretchAmount;
    const targetStretch = 1 + verticalAccel * 0.0001 * cfg.squashStretchAmount;

    this.balloon.squash += (targetSquash - this.balloon.squash) * cfg.squashStretchSpeed * dt;
    this.balloon.stretch += (targetStretch - this.balloon.stretch) * cfg.squashStretchSpeed * dt;

    this.balloon.squash = Math.max(0.85, Math.min(1.15, this.balloon.squash));
    this.balloon.stretch = Math.max(0.85, Math.min(1.15, this.balloon.stretch));

    // Natural bobbing
    this.balloon.bobOffset = Math.sin(this.time * 0.001 * cfg.bobFrequency * Math.PI * 2) * cfg.bobAmplitude;
  }

  updateString(deltaTime) {
    const cfg = this.config.balloon;
    const dt = deltaTime * 0.001;
    const segments = this.stringSegments;

    // Sprite-based knot attachment point
    const frameHalfW = cfg.sprite.targetWidth * 0.5;
    const frameHalfH = cfg.sprite.targetWidth * 0.5;
    const attachX = this.spriteStringAttachOffset.x * frameHalfW;
    const attachY = this.spriteStringAttachOffset.y * frameHalfH;

    const cosA = Math.cos(this.balloon.angle);
    const sinA = Math.sin(this.balloon.angle);
    const knotX = this.balloon.x + (attachX * cosA - attachY * sinA);
    const knotY = this.balloon.y + (attachX * sinA + attachY * cosA);

    segments[0].x = knotX;
    segments[0].y = knotY;
    segments[0].px = knotX;
    segments[0].py = knotY;

    // Verlet integration
    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      const prev = segments[i - 1];

      const tempX = seg.x;
      const tempY = seg.y;

      let vx = (seg.x - seg.px) * cfg.stringDamping;
      let vy = (seg.y - seg.py) * cfg.stringDamping;

      vy += cfg.stringGravity * dt * 1000;

      const windInfluence = 1 - i / segments.length;
      vx += this.wind.currentStrength * this.config.wind.windForceMultiplier * windInfluence * 0.3 * dt;

      seg.px = tempX;
      seg.py = tempY;
      seg.x += vx;
      seg.y += vy;

      // Distance constraint
      const dx = seg.x - prev.x;
      const dy = seg.y - prev.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 0) {
        const correction = (dist - this.stringSegmentLength) / dist * 0.5 * cfg.stringStiffness;
        seg.x -= dx * correction;
        seg.y -= dy * correction;
      }
    }

    // Relaxation passes
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 1; i < segments.length; i++) {
        const seg = segments[i];
        const prev = segments[i - 1];

        const dx = seg.x - prev.x;
        const dy = seg.y - prev.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 0) {
          const correction = (dist - this.stringSegmentLength) / dist * cfg.stringStiffness;
          if (!seg.fixed) {
            seg.x -= dx * correction * 0.5;
            seg.y -= dy * correction * 0.5;
          }
        }
      }
    }
  }

  updateWindVisuals(deltaTime) {
    const dt = deltaTime * 0.001;
    const screenHeight = this.config.viewport.designHeight;
    const screenWidth = this.config.viewport.designWidth;

    // Ribbons flow with wind
    for (const ribbon of this.wind.ribbons) {
      ribbon.phase += dt * 2 * this.config.wind.particleSpeed;
      ribbon.x += this.wind.currentStrength * 25 * dt;

      if (ribbon.x > screenWidth * 1.5) ribbon.x = -screenWidth * 0.5;
      if (ribbon.x < -screenWidth * 0.5) ribbon.x = screenWidth * 1.5;
    }

    // Particles drift
    for (const particle of this.wind.particles) {
      particle.x += this.wind.currentStrength * particle.speed * dt;
      particle.y -= particle.speed * 0.4 * dt;
      particle.rotation += particle.rotationSpeed * dt;
      particle.swayPhase += dt * 2;
      particle.x += Math.sin(particle.swayPhase) * 0.5 * dt * 1000;

      if (particle.x > screenWidth * 1.5) particle.x = -screenWidth * 0.5;
      if (particle.x < -screenWidth * 0.5) particle.x = screenWidth * 1.5;
    }
  }

  // ─── Altitude Tracking ───
  updateAltitude() {
    const altitudePx = this.startY - this.balloon.y;
    this.currentAltitudeMeters = Math.max(0, altitudePx * this.config.altitudeToMeters);
    this.maxAltitudeMeters = Math.max(this.maxAltitudeMeters, this.currentAltitudeMeters);
  }

  checkLevelComplete() {
    if (this.currentAltitudeMeters >= this.config.levelAltitudeMeters) {
      this.levelComplete = true;
      this.levelCompleteTimer = 0;
    }
  }

  // ─── Pop Physics ───
  triggerPop(collisionPoint) {
    this.balloon.isPopped = true;
    this.balloon.popTimer = this.config.birds.popDuration;

    this.balloon.popDebris = [];
    const debrisCount = this.config.birds.debrisCount;

    for (let i = 0; i < debrisCount; i++) {
      const angle = (i / debrisCount) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 100 + Math.random() * 200;
      this.balloon.popDebris.push({
        x: this.balloon.x,
        y: this.balloon.y,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 50,
        vy: Math.sin(angle) * speed + (Math.random() - 0.5) * 50 - 100,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 10,
        size: this.config.balloon.sprite.targetWidth * (0.12 + Math.random() * 0.12),
        color: this.getBalloonColor(i),
        alpha: 1,
        lifetime: this.config.birds.debrisLifetime,
      });
    }

    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 150;
      this.balloon.popDebris.push({
        x: collisionPoint.x,
        y: collisionPoint.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: 0,
        rotationSpeed: 0,
        size: 8 + Math.random() * 12,
        color: 'rgba(255, 255, 255, 0.6)',
        alpha: 0.8,
        lifetime: 400,
        isAirPuff: true,
      });
    }
  }

  getBalloonColor(index) {
    const colors = ['#FF6B6B', '#E17055', '#FF8C69', '#FFB3B3', '#D63031', '#C0392B'];
    return colors[index % colors.length];
  }

  updatePopDebris(deltaTime) {
    const dt = deltaTime * 0.001;
    this.balloon.popTimer -= deltaTime;

    for (const debris of this.balloon.popDebris) {
      debris.x += debris.vx * dt;
      debris.y += debris.vy * dt;
      debris.vy += 200 * dt;
      debris.vx *= 0.99;
      debris.rotation += debris.rotationSpeed * dt;
      debris.alpha = Math.max(0, debris.alpha - dt * (1000 / debris.lifetime));
    }

    this.balloon.popDebris = this.balloon.popDebris.filter(d => d.alpha > 0);
  }

  // ─── Collision Detection ───
  checkBirdCollision(bird) {
    if (this.balloon.isPopped || this.levelComplete) return false;

    const balloonRadius = this.spriteHitboxRadius;
    const birdRadius = bird.size * this.config.birds.hitboxScale;

    const dx = bird.x - this.balloon.x;
    const dy = bird.y - this.balloon.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < balloonRadius + birdRadius) {
      const angleToBird = Math.atan2(dy, dx);
      const birdFacing = bird.direction > 0 ? 0 : Math.PI;
      const angleDiff = Math.abs(this.normalizeAngle(angleToBird - birdFacing));

      const dangerThreshold = this.config.birds.beakDangerZone * Math.PI;
      return angleDiff < dangerThreshold || dist < balloonRadius * 0.7;
    }

    return false;
  }

  checkCoinCollection(coin) {
    if (this.balloon.isPopped || this.levelComplete) return false;

    const balloonRadius = this.spriteHitboxRadius * 1.3;
    const dx = coin.x - this.balloon.x;
    const dy = coin.y - this.balloon.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    return dist < balloonRadius + coin.radius;
  }

  // ─── Camera ───
  getCameraY() {
    // Camera follows balloon, keeping it in upper portion
    return this.balloon.y - this.config.viewport.designHeight * 0.7;
  }

  // ─── Reset ───
  reset(startX, startY) {
    this.balloon = {
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      angle: 0,
      targetAngle: 0,
      squash: 1,
      stretch: 1,
      bobOffset: 0,
      isPopped: false,
      popTimer: 0,
      popDebris: [],
      prevVy: 0,
    };

    this.startY = startY;
    this.currentAltitudeMeters = 0;
    this.maxAltitudeMeters = 0;
    this.levelComplete = false;
    this.levelCompleteTimer = 0;

    this.initString();

    this.wind.currentStrength = 0;
    this.wind.targetStrength = 0;
    this.wind.isTransitioning = false;
    this.wind.pocketActive = false;
    this.wind.pocketStrength = 0;
    this.wind.pocketTimer = 0;
    this.time = 0;
  }

  // ─── Helpers ───
  lerp(a, b, t) { return a + (b - a) * t; }
  easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }
}

export default PhysicsEngine;