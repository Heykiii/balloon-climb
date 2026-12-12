/**
 * Physics Engine for Balloon Climb
 * Handles balloon dynamics, string physics, wind forces, and collision detection
 */

import { CONFIG } from './config.js';

export class PhysicsEngine {
  constructor(scaledConfig) {
    this.config = scaledConfig;
    this.time = 0;
    this.deltaTime = 0;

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
    };

    // String segments (verlet integration)
    this.stringSegments = [];
    this.stringSegmentCount = this.config.balloon.stringSegments;
    this.stringSegmentLength = this.config.balloon.stringLength / this.stringSegmentCount;

    // Sprite-based measurements
    this.spriteScale = 1; // Will be set by renderer
    this.spriteHitboxRadius = this.config.balloon.sprite.targetWidth * this.config.balloon.sprite.hitboxRadiusRatio;
    this.spriteStringAttachOffset = this.config.balloon.sprite.stringAttachOffset;

    // Wind state
    this.wind = {
      currentStrength: 0,
      targetStrength: 0,
      transitionStart: 0,
      transitionDuration: this.config.wind.transitionDuration,
      isTransitioning: false,
      ribbons: [],
      particles: [],
    };

    // Initialize string
    this.initString();
    this.initWindVisuals();
  }

  initString() {
    this.stringSegments = [];
    for (let i = 0; i <= this.stringSegmentCount; i++) {
      this.stringSegments.push({
        x: 0,
        y: 0,
        px: 0, // previous x (for verlet)
        py: 0, // previous y
        fixed: i === 0, // Top segment attached to balloon knot
      });
    }
  }

  initWindVisuals() {
    // Wind ribbons (curved translucent air streams)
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

  // ─── Wind System ───
  updateWind(deltaTime) {
    this.time += deltaTime;

    // Check for wind transition
    if (!this.wind.isTransitioning) {
      const timeSinceChange = this.time - this.wind.transitionStart;
      const nextChangeInterval = this.config.wind.changeIntervalMin +
        Math.random() * (this.config.wind.changeIntervalMax - this.config.wind.changeIntervalMin);

      if (timeSinceChange > nextChangeInterval) {
        this.startWindTransition();
      }
    } else {
      // Interpolate during transition
      const elapsed = this.time - this.wind.transitionStart;
      const progress = Math.min(elapsed / this.wind.transitionDuration, 1);

      // Smooth easing
      const eased = this.easeInOutCubic(progress);
      this.wind.currentStrength = this.lerp(this.wind.previousStrength, this.wind.targetStrength, eased);

      if (progress >= 1) {
        this.wind.isTransitioning = false;
        this.wind.currentStrength = this.wind.targetStrength;
      }
    }

    // Apply wind force to balloon
    const windForce = this.wind.currentStrength * this.config.wind.windForceMultiplier;
    this.balloon.vx += windForce * deltaTime * 0.001;

    // Apply wind inertia (balloon resists sudden changes)
    this.balloon.vx *= this.config.wind.windInertia;
  }

  startWindTransition() {
    this.wind.previousStrength = this.wind.currentStrength;
    this.wind.isTransitioning = true;
    this.wind.transitionStart = this.time;

    // Determine next wind state
    if (Math.random() < this.config.wind.gustProbability) {
      // Strong gust left or right
      const direction = Math.random() < 0.5 ? -1 : 1;
      this.wind.targetStrength = direction * (this.config.wind.calmThreshold +
        Math.random() * (this.config.wind.maxStrength - this.config.wind.calmThreshold));
    } else {
      // Calm
      this.wind.targetStrength = (Math.random() - 0.5) * this.config.wind.calmThreshold * 2;
    }

    this.wind.transitionDuration = this.config.wind.transitionDuration * (0.8 + Math.random() * 0.4);
  }

  // ─── Balloon Physics ───
  updateBalloon(deltaTime, inputX) {
    if (this.balloon.isPopped) {
      this.updatePopDebris(deltaTime);
      return;
    }

    const cfg = this.config.balloon;
    const dt = deltaTime * 0.001; // Convert to seconds

    // Horizontal movement from input
    if (inputX !== 0) {
      const accel = cfg.horizontalAcceleration * inputX * dt;
      this.balloon.vx += accel;
    }

    // Clamp horizontal velocity
    this.balloon.vx = Math.max(-cfg.maxHorizontalSpeed, Math.min(cfg.maxHorizontalSpeed, this.balloon.vx));

    // Apply horizontal drag
    this.balloon.vx *= cfg.horizontalDrag;

    // Vertical buoyancy
    this.balloon.vy -= cfg.buoyancyForce * dt * 1000; // Upward force
    this.balloon.vy += cfg.gravity * dt * 1000;       // Downward gravity

    // Clamp vertical velocity
    this.balloon.vy = Math.max(-cfg.terminalVelocity, Math.min(cfg.maxRiseSpeed, this.balloon.vy));

    // Update position
    this.balloon.x += this.balloon.vx * dt;
    this.balloon.y -= this.balloon.vy * dt; // Negative because y increases downward

    // Calculate tilt based on horizontal velocity and wind
    const targetTilt = (this.balloon.vx + this.wind.currentStrength * 50) * cfg.inertiaFactor;
    this.balloon.targetAngle = Math.max(-cfg.maxTilt, Math.min(cfg.maxTilt, targetTilt));

    // Smooth angle interpolation
    const angleDiff = this.balloon.targetAngle - this.balloon.angle;
    this.balloon.angle += angleDiff * 0.15;

    // Squash and stretch based on vertical acceleration
    const verticalAccel = (this.balloon.vy - (this.balloon.prevVy || this.balloon.vy)) / dt;
    this.balloon.prevVy = this.balloon.vy;

    const targetSquash = 1 - verticalAccel * 0.0001 * cfg.squashStretchAmount;
    const targetStretch = 1 + verticalAccel * 0.0001 * cfg.squashStretchAmount;

    this.balloon.squash += (targetSquash - this.balloon.squash) * cfg.squashStretchSpeed * dt;
    this.balloon.stretch += (targetStretch - this.balloon.stretch) * cfg.squashStretchSpeed * dt;

    // Clamp
    this.balloon.squash = Math.max(0.85, Math.min(1.15, this.balloon.squash));
    this.balloon.stretch = Math.max(0.85, Math.min(1.15, this.balloon.stretch));

    // Natural bobbing
    this.balloon.bobOffset = Math.sin(this.time * 0.001 * cfg.bobFrequency * Math.PI * 2) * cfg.bobAmplitude;

    // Update string (verlet integration)
    this.updateString(deltaTime);
  }

  updateString(deltaTime) {
    const cfg = this.config.balloon;
    const dt = deltaTime * 0.001;
    const segments = this.stringSegments;

    // Sprite-based knot attachment point
    // The sprite's knot is at stringAttachOffset from frame center
    const frameHalfW = cfg.sprite.targetWidth * 0.5;
    const frameHalfH = cfg.sprite.targetWidth * 0.5; // Roughly square
    const attachX = this.spriteStringAttachOffset.x * frameHalfW;
    const attachY = this.spriteStringAttachOffset.y * frameHalfH;

    // Rotate attachment point by balloon angle
    const cosA = Math.cos(this.balloon.angle);
    const sinA = Math.sin(this.balloon.angle);
    const knotX = this.balloon.x + (attachX * cosA - attachY * sinA);
    const knotY = this.balloon.y + (attachX * sinA + attachY * cosA);

    // Anchor first segment to balloon knot
    segments[0].x = knotX;
    segments[0].y = knotY;
    segments[0].px = knotX;
    segments[0].py = knotY;

    // Verlet integration for each segment
    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      const prev = segments[i - 1];

      // Store current position
      const tempX = seg.x;
      const tempY = seg.y;

      // Velocity = current - previous
      let vx = (seg.x - seg.px) * cfg.stringDamping;
      let vy = (seg.y - seg.py) * cfg.stringDamping;

      // Apply gravity
      vy += cfg.stringGravity * dt * 1000;

      // Apply wind influence (decreases down the string)
      const windInfluence = 1 - i / segments.length;
      vx += this.wind.currentStrength * this.config.wind.windForceMultiplier * windInfluence * 0.3 * dt;

      // Update position
      seg.px = tempX;
      seg.py = tempY;
      seg.x += vx;
      seg.y += vy;

      // Constraint: keep distance from previous segment
      const dx = seg.x - prev.x;
      const dy = seg.y - prev.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 0) {
        const correction = (dist - this.stringSegmentLength) / dist * 0.5 * cfg.stringStiffness;
        seg.x -= dx * correction;
        seg.y -= dy * correction;
      }
    }

    // Additional relaxation passes for stability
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

  // ─── Wind Visuals Update ───
  updateWindVisuals(deltaTime, cameraY) {
    const dt = deltaTime * 0.001;
    const screenHeight = this.config.viewport.designHeight;
    const screenWidth = this.config.viewport.designWidth;

    // Update ribbons
    for (const ribbon of this.wind.ribbons) {
      ribbon.phase += dt * 2 * this.config.wind.particleSpeed;
      // Ribbons flow with wind
      ribbon.x += this.wind.currentStrength * 30 * dt;

      // Wrap around screen horizontally
      if (ribbon.x > screenWidth * 1.5) ribbon.x = -screenWidth * 0.5;
      if (ribbon.x < -screenWidth * 0.5) ribbon.x = screenWidth * 1.5;

      // Keep ribbons in view vertically (relative to camera)
      const relativeY = ribbon.y - cameraY;
      if (relativeY > screenHeight * 1.2) {
        ribbon.y = cameraY - screenHeight * 0.2;
      } else if (relativeY < -screenHeight * 0.2) {
        ribbon.y = cameraY + screenHeight * 1.2;
      }
    }

    // Update particles
    for (const particle of this.wind.particles) {
      // Drift with wind
      particle.x += this.wind.currentStrength * particle.speed * dt;
      particle.y -= particle.speed * 0.5 * dt; // Gentle upward drift
      particle.rotation += particle.rotationSpeed * dt;
      particle.swayPhase += dt * 2;

      // Sway motion
      particle.x += Math.sin(particle.swayPhase) * 0.5 * dt * 1000;

      // Wrap horizontally
      if (particle.x > screenWidth * 1.5) particle.x = -screenWidth * 0.5;
      if (particle.x < -screenWidth * 0.5) particle.x = screenWidth * 1.5;

      // Recycle vertically
      const relativeY = particle.y - cameraY;
      if (relativeY > screenHeight * 1.5) {
        particle.y = cameraY - screenHeight * 0.5;
        particle.x = Math.random() * screenWidth * 2 - screenWidth * 0.5;
      } else if (relativeY < -screenHeight * 0.5) {
        particle.y = cameraY + screenHeight * 1.5;
        particle.x = Math.random() * screenWidth * 2 - screenWidth * 0.5;
      }
    }
  }

  // ─── Pop Physics ───
  triggerPop(collisionPoint) {
    this.balloon.isPopped = true;
    this.balloon.popTimer = this.config.birds.popDuration;

    // Create debris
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
        size: this.config.balloon.radius * (0.15 + Math.random() * 0.15),
        color: this.getBalloonColor(i),
        alpha: 1,
        lifetime: this.config.birds.debrisLifetime,
      });
    }

    // Add air puff particles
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
      debris.vy += 200 * dt; // Gravity
      debris.vx *= 0.99;     // Air resistance
      debris.rotation += debris.rotationSpeed * dt;
      debris.alpha = Math.max(0, debris.alpha - dt * (1000 / debris.lifetime));
    }

    // Remove dead debris
    this.balloon.popDebris = this.balloon.popDebris.filter(d => d.alpha > 0);
  }

  // ─── Collision Detection ───
  checkBirdCollision(bird) {
    if (this.balloon.isPopped) return false;

    // Use sprite-based hitbox (circular around round part of balloon, ignoring string)
    const balloonRadius = this.spriteHitboxRadius;
    const birdRadius = bird.size * this.config.birds.hitboxScale;

    // Balloon body collision (circular hitbox around round part only)
    const dx = bird.x - this.balloon.x;
    const dy = bird.y - this.balloon.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < balloonRadius + birdRadius) {
      // Check if collision is with beak danger zone
      const angleToBird = Math.atan2(dy, dx);
      const birdFacing = bird.direction > 0 ? 0 : Math.PI;
      const angleDiff = Math.abs(this.normalizeAngle(angleToBird - birdFacing));

      // More dangerous from front (beak)
      const dangerThreshold = this.config.birds.beakDangerZone * Math.PI;
      return angleDiff < dangerThreshold || dist < balloonRadius * 0.7;
    }

    // String collision (optional - user said ignore string for fair gameplay)
    // Disabled per requirements: "ignore the lower string for fair gameplay"
    // for (let i = 1; i < this.stringSegments.length; i++) { ... }

    return false;
  }

  checkCoinCollection(coin) {
    if (this.balloon.isPopped) return false;

    // Generous collection radius based on sprite size
    const balloonRadius = this.spriteHitboxRadius * 1.3;
    const dx = coin.x - this.balloon.x;
    const dy = coin.y - this.balloon.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    return dist < balloonRadius + coin.radius;
  }

  // ─── Camera ───
  getCameraY() {
    // Camera follows balloon with slight lag for smoothness
    const targetY = this.balloon.y - this.config.viewport.designHeight * 0.7;
    return targetY;
  }

  // ─── Helpers ───
  lerp(a, b, t) {
    return a + (b - a) * t;
  }

  easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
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
    this.initString();
    this.wind.currentStrength = 0;
    this.wind.targetStrength = 0;
    this.wind.isTransitioning = false;
    this.time = 0;
  }
}

export default PhysicsEngine;