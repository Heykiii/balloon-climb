/**
 * Renderer - Handles all drawing for Balloon Climb
 * Semi-realistic art style with gradients, shadows, parallax, and effects
 */

import { CONFIG } from './config.js';
import { balloonSprite } from './balloon_sprite.js';

export class Renderer {
  constructor(canvas, scaledConfig) {
    this.canvas = canvas;
    this.config = scaledConfig;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });

    // Offscreen canvases for static background layers (performance)
    this.backgroundCache = null;
    this.backgroundCacheValid = false;
    this.lastCameraY = 0;

    // Gradient caches
    this.gradients = {};
    this.initGradients();

    // Animation state
    this.time = 0;
    this.sunAngle = 0;

    // Balloon sprite state
    this.balloonSpriteLoaded = false;
    this.popFrameIndex = 0;
    this.popFrameTimer = 0;
    this.popFrameDuration = 150; // ms per pop frame
  }

  async loadBalloonSprite() {
    try {
      await balloonSprite.load();
      this.balloonSpriteLoaded = true;
      console.log('Balloon sprite sheet loaded successfully');
    } catch (e) {
      console.warn('Failed to load balloon sprite, using procedural fallback:', e);
      this.balloonSpriteLoaded = false;
    }
  }

  initGradients() {
    const ctx = this.ctx;
    const cfg = this.config;

    // Balloon body gradient (will be recreated per frame with rotation)
    // Sky gradient
    this.gradients.sky = this.createSkyGradient();

    // Sun gradient
    this.gradients.sun = ctx.createRadialGradient(0, 0, 0, 0, 0, cfg.background.sky.sunRadius * cfg.viewport.designHeight);
    this.gradients.sun.addColorStop(0, cfg.background.sky.sunColor);
    this.gradients.sun.addColorStop(0.5, cfg.background.sky.sunGlowColor + '80');
    this.gradients.sun.addColorStop(1, cfg.background.sky.sunGlowColor + '00');

    // Coin gradients
    this.gradients.coinRegular = this.createCoinGradient(cfg.coins.regularColor, cfg.coins.regularRimColor);
    this.gradients.coinBonus = this.createCoinGradient(cfg.coins.bonusColor, cfg.coins.bonusRimColor);

    // Bird gradients (per color scheme)
    this.gradients.birds = {};
    cfg.birds.bodyColors.forEach((scheme, i) => {
      this.gradients.birds[i] = {
        body: this.createBirdBodyGradient(scheme.primary, scheme.secondary),
        wing: this.createBirdWingGradient(scheme.primary, scheme.secondary),
        accent: scheme.accent,
      };
    });
  }

  createSkyGradient() {
    const ctx = this.ctx;
    const cfg = this.config.background.sky;
    const h = this.config.viewport.designHeight;

    const grad = ctx.createLinearGradient(0, h, 0, 0);
    cfg.stops.forEach(stop => {
      grad.addColorStop(stop.offset, stop.color);
    });
    return grad;
  }

  createCoinGradient(mainColor, rimColor) {
    const ctx = this.ctx;
    const r = this.config.coins.radius;
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.2, mainColor);
    grad.addColorStop(0.7, mainColor);
    grad.addColorStop(1, rimColor);
    return grad;
  }

  createBirdBodyGradient(primary, secondary) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(-1, -1, 1, 1);
    grad.addColorStop(0, primary);
    grad.addColorStop(0.5, secondary);
    grad.addColorStop(1, primary);
    return grad;
  }

  createBirdWingGradient(primary, secondary) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 1, 0);
    grad.addColorStop(0, secondary);
    grad.addColorStop(0.5, primary);
    grad.addColorStop(1, secondary + '80');
    return grad;
  }

  // ─── Main Render ───
  render(gameState, deltaTime = 16, inputHandler = null) {
    const ctx = this.ctx;
    const cfg = this.config;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cameraY = gameState.cameraY;

    this.time = gameState.time;
    this.deltaTime = deltaTime;

    // Clear
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(0, 0, w, h);

    // Save context for camera transform
    ctx.save();
    ctx.translate(0, -cameraY);

    // Render order: far to near
    this.renderSky(ctx, cameraY);
    this.renderSun(ctx, cameraY);
    this.renderSunbeams(ctx, cameraY);
    this.renderClouds(ctx, cameraY);
    this.renderWindParticles(ctx, cameraY, gameState.windParticles);
    this.renderBackgroundLayers(ctx, cameraY);
    this.renderWindRibbons(ctx, cameraY, gameState.windRibbons);
    this.renderBirds(ctx, gameState.birds);
    this.renderCoins(ctx, gameState.coins);
    this.renderBalloon(ctx, gameState.balloon);
    this.renderString(ctx, gameState.balloon);
    this.renderPopDebris(ctx, gameState.balloon);

    ctx.restore();

    // Render touch indicator (screen space, no camera transform)
    if (inputHandler && inputHandler.isDragging) {
      this.renderTouchIndicator(ctx, inputHandler, cameraY);
    }

    // HUD is rendered in HTML overlay, not canvas
  }

  // ─── Sky & Atmosphere ───
  renderSky(ctx, cameraY) {
    const w = this.config.viewport.designWidth;
    const h = this.config.viewport.designHeight;

    // Sky gradient fills entire world
    ctx.fillStyle = this.gradients.sky;
    ctx.fillRect(0, cameraY - h * 2, w, h * 4);
  }

  renderSun(ctx, cameraY) {
    const cfg = this.config.background.sky;
    const w = this.config.viewport.designWidth;
    const h = this.config.viewport.designHeight;

    const sunX = w * cfg.sunPosition.x;
    const sunY = cameraY + h * cfg.sunPosition.y;
    const sunR = h * cfg.sunRadius;
    const glowR = h * cfg.sunGlowRadius;

    // Sun glow
    const glowGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, glowR);
    glowGrad.addColorStop(0, cfg.sunGlowColor + '40');
    glowGrad.addColorStop(0.5, cfg.sunGlowColor + '15');
    glowGrad.addColorStop(1, cfg.sunGlowColor + '00');

    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Sun disk
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
    sunGrad.addColorStop(0, '#FFFFFF');
    sunGrad.addColorStop(0.3, cfg.sunColor);
    sunGrad.addColorStop(1, '#FFD700');

    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Sun sparkles
    this.renderSunSparkles(ctx, sunX, sunY, sunR);
  }

  renderSunSparkles(ctx, x, y, radius) {
    const time = this.time * 0.001;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + time * 0.3;
      const dist = radius * (1.2 + Math.sin(time * 2 + i) * 0.1);
      const size = 2 + Math.sin(time * 3 + i) * 1.5;

      ctx.fillStyle = `rgba(255, 255, 255, ${0.6 + Math.sin(time * 4 + i) * 0.3})`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  renderSunbeams(ctx, cameraY) {
    const cfg = this.config.background.sunbeams;
    const w = this.config.viewport.designWidth;
    const h = this.config.viewport.designHeight;
    const sunX = w * this.config.background.sky.sunPosition.x;
    const sunY = cameraY + h * this.config.background.sky.sunPosition.y;

    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(this.time * cfg.rotationSpeed);

    for (let i = 0; i < cfg.count; i++) {
      const angle = (i / cfg.count) * Math.PI * 2;
      const width = (0.15 + Math.random() * cfg.widthVariance) * h;
      const length = h * cfg.maxLength;

      const beamGrad = ctx.createLinearGradient(0, 0, 0, length);
      beamGrad.addColorStop(0, `rgba(255, 255, 220, ${cfg.opacity})`);
      beamGrad.addColorStop(1, 'rgba(255, 255, 220, 0)');

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(angle) * width * 0.5, length);
      ctx.lineTo(Math.sin(angle + 0.01) * width * 0.5, length);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  renderClouds(ctx, cameraY) {
    const cfg = this.config.background.clouds;
    const w = this.config.viewport.designWidth;
    const h = this.config.viewport.designHeight;

    if (!this.clouds) {
      this.initClouds();
    }

    for (const cloud of this.clouds) {
      // Parallax
      const parallaxX = (cameraY * cloud.parallax) % (w + cloud.width * 2) - cloud.width;
      const x = cloud.baseX + parallaxX;
      const y = cameraY + cloud.baseY;

      // Only render if potentially visible
      if (y + cloud.height < cameraY - h * 0.1 || y > cameraY + h * 1.1) continue;

      ctx.save();
      ctx.globalAlpha = cloud.opacity;
      ctx.translate(x, y);

      // Draw cloud puffs
      for (const puff of cloud.puffs) {
        const puffGrad = ctx.createRadialGradient(puff.x, puff.y, 0, puff.x, puff.y, puff.r);
        puffGrad.addColorStop(0, 'rgba(255,255,255,0.9)');
        puffGrad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.fillStyle = puffGrad;
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  initClouds() {
    const cfg = this.config.background.clouds;
    const w = this.config.viewport.designWidth;
    const h = this.config.viewport.designHeight;

    this.clouds = [];
    for (let i = 0; i < cfg.count; i++) {
      const width = cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize);
      const height = width * (0.4 + Math.random() * 0.3);
      const puffCount = Math.floor(cfg.puffCount.min + Math.random() * (cfg.puffCount.max - cfg.puffCount.min + 1));

      const puffs = [];
      for (let p = 0; p < puffCount; p++) {
        puffs.push({
          x: (Math.random() - 0.5) * width * 0.8,
          y: (Math.random() - 0.5) * height * 0.6,
          r: (width * 0.15 + Math.random() * width * 0.2) * (0.7 + p * 0.1),
        });
      }

      this.clouds.push({
        baseX: Math.random() * w * 2 - w * 0.5,
        baseY: cameraY - h * (0.1 + Math.random() * 0.5),
        width,
        height,
        puffs,
        opacity: cfg.opacityRange[0] + Math.random() * (cfg.opacityRange[1] - cfg.opacityRange[0]),
        speed: cfg.minSpeed + Math.random() * (cfg.maxSpeed - cfg.minSpeed),
        parallax: 0.02 + Math.random() * 0.08, // Different parallax per cloud
      });
    }
  }

  renderFloatingParticles(ctx, cameraY) {
    const particles = this.config.background.floatingParticles;

    // We'll use the wind particles from physics engine
    // This is handled in physics, just render them here if passed
  }

  // ─── Background Layers (Parallax) ───
  renderBackgroundLayers(ctx, cameraY) {
    const layers = this.config.background.layers;
    const w = this.config.viewport.designWidth;
    const h = this.config.viewport.designHeight;

    for (const layer of layers) {
      this.renderParallaxLayer(ctx, layer, cameraY, w, h);
    }
  }

  renderParallaxLayer(ctx, layer, cameraY, w, h) {
    const parallaxY = cameraY * layer.speed;
    const layerTop = h * layer.yStart;
    const layerBottom = h * layer.yEnd;

    ctx.save();

    switch (layer.name) {
      case 'hills':
        this.renderHills(ctx, layer, parallaxY, layerTop, layerBottom, w, h);
        break;
      case 'distantTrees':
        this.renderDistantTrees(ctx, layer, parallaxY, layerTop, layerBottom, w, h);
        break;
      case 'neighborhood':
        this.renderNeighborhood(ctx, layer, parallaxY, layerTop, layerBottom, w, h);
        break;
      case 'ground':
        this.renderGround(ctx, layer, parallaxY, layerTop, layerBottom, w, h);
        break;
    }

    ctx.restore();
  }

  renderHills(ctx, layer, parallaxY, top, bottom, w, h) {
    const hillCount = layer.hillCount;
    const baseY = bottom * h;

    for (let i = 0; i < hillCount; i++) {
      const hillWidth = w / hillCount * (1.2 + Math.sin(i * 1.7) * 0.3);
      const hillHeight = h * (layer.hillHeightRange[0] + Math.random() * (layer.hillHeightRange[1] - layer.hillHeightRange[0]));
      const x = (i / hillCount) * w * 1.5 - w * 0.25;
      const y = baseY - hillHeight * 0.5;

      const hillGrad = ctx.createLinearGradient(0, y, 0, y + hillHeight);
      layer.colorStops.forEach((color, idx) => {
        hillGrad.addColorStop(idx / (layer.colorStops.length - 1), color);
      });

      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.bezierCurveTo(
        x + hillWidth * 0.2, y,
        x + hillWidth * 0.8, y,
        x + hillWidth, baseY
      );
      ctx.closePath();
      ctx.fill();
    }
  }

  renderDistantTrees(ctx, layer, parallaxY, top, bottom, w, h) {
    for (let i = 0; i < layer.treeCount; i++) {
      const x = (i / layer.treeCount) * w * 1.3 - w * 0.15 + Math.sin(i * 2.3) * 20;
      const treeW = layer.treeWidthRange[0] + Math.random() * (layer.treeWidthRange[1] - layer.treeWidthRange[0]);
      const treeH = layer.treeHeightRange[0] + Math.random() * (layer.treeHeightRange[1] - layer.treeHeightRange[0]);
      const y = bottom * h - treeH * 0.3;

      const sway = Math.sin(this.time * 0.001 * layer.swaySpeed + i) * layer.swayAmount;

      ctx.fillStyle = layer.color;
      ctx.globalAlpha = layer.opacity;
      ctx.beginPath();
      ctx.moveTo(x + sway, y);
      ctx.lineTo(x - treeW * 0.5 + sway, y - treeH);
      ctx.lineTo(x + treeW * 0.5 + sway, y - treeH);
      ctx.closePath();
      ctx.fill();
    }
  }

  renderNeighborhood(ctx, layer, parallaxY, top, bottom, w, h) {
    // Houses
    for (let i = 0; i < layer.houseCount; i++) {
      const houseW = layer.houseWidthRange[0] + Math.random() * (layer.houseWidthRange[1] - layer.houseWidthRange[0]);
      const houseH = layer.houseHeightRange[0] + Math.random() * (layer.houseHeightRange[1] - layer.houseHeightRange[0]);
      const x = (i / layer.houseCount) * w * 1.2 - w * 0.1 + Math.sin(i * 1.9) * 30;
      const groundY = bottom * h;
      const y = groundY - houseH;

      // Wall
      const wallColor = layer.wallColors[i % layer.wallColors.length];
      ctx.fillStyle = wallColor;
      ctx.fillRect(x, y, houseW, houseH * 0.7);

      // Roof
      const roofColor = layer.roofColors[i % layer.roofColors.length];
      ctx.fillStyle = roofColor;
      ctx.beginPath();
      ctx.moveTo(x - 5, y + houseH * 0.7);
      ctx.lineTo(x + houseW * 0.5, y - houseH * 0.3);
      ctx.lineTo(x + houseW + 5, y + houseH * 0.7);
      ctx.closePath();
      ctx.fill();

      // Windows
      ctx.fillStyle = '#FFF8DC';
      const winSize = Math.min(houseW, houseH) * 0.12;
      for (let wx = 0; wx < 2; wx++) {
        for (let wy = 0; wy < 2; wy++) {
          if (Math.random() > 0.3) {
            ctx.fillRect(
              x + houseW * 0.15 + wx * houseW * 0.4,
              y + houseH * 0.1 + wy * houseH * 0.25,
              winSize, winSize
            );
          }
        }
      }

      // Door
      if (i % 2 === 0) {
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(x + houseW * 0.4, y + houseH * 0.7 - houseH * 0.25, houseW * 0.2, houseH * 0.25);
      }
    }

    // Trees in neighborhood
    for (let i = 0; i < layer.treeCount; i++) {
      const x = (i / layer.treeCount) * w * 1.4 + w * 0.1 + Math.sin(i * 3.1) * 40;
      const treeW = layer.treeWidthRange[0] + Math.random() * (layer.treeWidthRange[1] - layer.treeWidthRange[0]);
      const treeH = layer.treeHeightRange[0] + Math.random() * (layer.treeHeightRange[1] - layer.treeHeightRange[0]);
      const groundY = bottom * h;
      const y = groundY - treeH * 0.2;

      const sway = Math.sin(this.time * 0.001 * 1.2 + i * 1.5) * 5;

      // Trunk
      ctx.fillStyle = '#8B4513';
      ctx.fillRect(x + sway - treeW * 0.08, y + treeH * 0.6, treeW * 0.16, treeH * 0.4);

      // Foliage (multiple layers for depth)
      layer.foliageColors.forEach((color, ci) => {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.8 - ci * 0.15;
        ctx.beginPath();
        ctx.arc(x + sway, y + treeH * 0.5 - ci * 10, treeW * 0.5 - ci * 5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // Grass
    const grassY = bottom * h;
    const grassGrad = ctx.createLinearGradient(0, grassY - 30, 0, grassY);
    layer.grassColors.forEach((color, i) => {
      grassGrad.addColorStop(i / (layer.grassColors.length - 1), color);
    });
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, grassY - 30, w, 30);

    // Fence
    ctx.strokeStyle = '#DEB887';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let fx = -50; fx < w + 50; fx += layer.fencePostSpacing) {
      const postY = grassY - 20 + Math.sin(fx * 0.1) * 3;
      ctx.beginPath();
      ctx.moveTo(fx, grassY);
      ctx.lineTo(fx, postY);
      ctx.stroke();
    }
    // Fence rails
    ctx.lineWidth = 2;
    for (let ry = 0; ry < 2; ry++) {
      ctx.beginPath();
      ctx.moveTo(-50, grassY - 8 - ry * 10);
      ctx.lineTo(w + 50, grassY - 8 - ry * 10);
      ctx.stroke();
    }
  }

  renderGround(ctx, layer, parallaxY, top, bottom, w, h) {
    const grassY = bottom * h;

    // Grass blades
    for (let i = 0; i < layer.grassBladeCount; i++) {
      const x = (i / layer.grassBladeCount) * w * 1.5 - w * 0.25;
      const bladeH = layer.grassHeightRange[0] + Math.random() * (layer.grassHeightRange[1] - layer.grassHeightRange[0]);
      const color = layer.grassColors[Math.floor(Math.random() * layer.grassColors.length)];
      const sway = Math.sin(this.time * 0.001 * 3 + x * 0.02) * 3;

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(x + sway, grassY);
      ctx.quadraticCurveTo(x + sway + 5, grassY - bladeH, x + sway, grassY - bladeH * 0.7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // ─── Wind Visuals ───
  renderWindRibbons(ctx, cameraY, windRibbons) {
    const ribbons = windRibbons || this.windRibbons;
    if (!ribbons) return;

    const windStrength = this.config.wind?.currentStrength || 0;

    for (const ribbon of ribbons) {
      const opacity = ribbon.opacity * Math.abs(windStrength) * 2;
      if (opacity < 0.02) continue;

      ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
      ctx.lineWidth = ribbon.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      const segments = 10;
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const x = ribbon.x + Math.sin(ribbon.phase + t * Math.PI * 2 + ribbon.curvature * t * 2) * ribbon.length * t * 0.3;
        const y = ribbon.y - t * ribbon.length;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  renderWindParticles(ctx, cameraY, particles) {
    if (!particles) return;

    for (const particle of particles) {
      ctx.save();
      ctx.globalAlpha = particle.opacity;
      ctx.translate(particle.x, particle.y - cameraY);
      ctx.rotate(particle.rotation);

      // Draw based on particle type
      if (particle.type === 'dandelion') {
        // Dandelion seed - small cross shape
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-particle.size, 0);
        ctx.lineTo(particle.size, 0);
        ctx.moveTo(0, -particle.size);
        ctx.lineTo(0, particle.size);
        ctx.stroke();
      } else if (particle.type === 'leaf') {
        // Leaf - simple ellipse
        ctx.fillStyle = 'rgba(139, 100, 50, 0.7)';
        ctx.beginPath();
        ctx.ellipse(0, 0, particle.size * 0.6, particle.size * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Petal - small circle
        ctx.fillStyle = 'rgba(255, 200, 200, 0.6)';
        ctx.beginPath();
        ctx.arc(0, 0, particle.size * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // ─── Balloon Rendering ───
  renderBalloon(ctx, balloon) {
    const cfg = this.config.balloon;
    const x = balloon.x;
    const y = balloon.y + (balloon.bobOffset || 0);
    const angle = balloon.angle || 0;
    const windStrength = this.config.wind?.currentStrength || 0;

    // Handle pop animation
    if (balloon.isPopped) {
      this.renderPopAnimation(ctx, balloon, x, y, angle);
      return;
    }

    // Reset pop animation state when not popped
    this.popFrameIndex = 0;
    this.popFrameTimer = 0;

    // Use sprite if loaded, otherwise fallback to procedural
    if (this.balloonSpriteLoaded) {
      this.renderBalloonSprite(ctx, balloon, x, y, angle, windStrength);
    } else {
      this.renderBalloonProcedural(ctx, balloon, x, y, angle);
    }
  }

  renderBalloonSprite(ctx, balloon, x, y, angle, windStrength) {
    const cfg = this.config.balloon;
    const spriteCfg = cfg.sprite;

    // Calculate render scale to achieve target width
    const targetWidth = spriteCfg.targetWidth;
    const scale = targetWidth / spriteCfg.frameWidth;

    // Determine frame based on balloon state and wind
    const frameKey = balloonSprite.getFrameKey(balloon, windStrength);

    // Apply squash/stretch to sprite scale
    const squash = balloon.squash || 1;
    const stretch = balloon.stretch || 1;
    const scaleX = scale * squash;
    const scaleY = scale * stretch;

    // Draw shadow (subtle, below balloon)
    ctx.save();
    ctx.globalAlpha = 0.04;
    ctx.translate(x, y + targetWidth * 0.15);
    ctx.rotate(angle);
    ctx.scale(scaleX * 1.1, scaleY * 0.2);
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(0, 0, spriteCfg.frameWidth * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw balloon sprite
    balloonSprite.drawFrame(ctx, frameKey, x, y, {
      scale: scale,
      rotation: angle,
      anchorX: 0.5,
      anchorY: 0.5,
      // Apply squash/stretch via custom transform
      customTransform: (ctx) => {
        ctx.scale(squash, stretch);
      }
    });
  }

  renderBalloonProcedural(ctx, balloon, x, y, angle) {
    // Original procedural rendering as fallback
    const cfg = this.config.balloon;
    const r = cfg.radius * (balloon.squash || 1);
    const rY = cfg.radius * (balloon.stretch || 1);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.3, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Balloon body gradient
    const bodyGrad = ctx.createRadialGradient(
      -r * 0.3, -rY * 0.35, 0,
      0, 0, r * 1.2
    );
    bodyGrad.addColorStop(0, '#FFB3B3');
    bodyGrad.addColorStop(0.2, '#FF6B6B');
    bodyGrad.addColorStop(0.6, '#E17055');
    bodyGrad.addColorStop(1, '#C0392B');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -rY);
    ctx.bezierCurveTo(r * 1.05, -rY * 0.3, r * 1.05, rY * 0.4, 0, rY * 0.9);
    ctx.bezierCurveTo(-r * 1.05, rY * 0.4, -r * 1.05, -rY * 0.3, 0, -rY);
    ctx.fill();

    // Subsurface glow
    const glowGrad = ctx.createRadialGradient(
      -r * 0.2, -rY * 0.3, 0,
      0, 0, r * 0.8
    );
    glowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
    glowGrad.addColorStop(0.5, 'rgba(255, 180, 180, 0.15)');
    glowGrad.addColorStop(1, 'rgba(255, 107, 107, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.moveTo(0, -rY * 0.9);
    ctx.bezierCurveTo(r * 0.9, -rY * 0.2, r * 0.9, rY * 0.3, 0, rY * 0.8);
    ctx.bezierCurveTo(-r * 0.9, rY * 0.3, -r * 0.9, -rY * 0.2, 0, -rY * 0.9);
    ctx.fill();

    // Highlight
    const highlightGrad = ctx.createRadialGradient(
      -r * 0.4, -rY * 0.45, 0,
      -r * 0.4, -rY * 0.45, r * 0.5
    );
    highlightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
    highlightGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.2)');
    highlightGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = highlightGrad;
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -rY * 0.35, r * 0.45, rY * 0.35, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Rim light
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.beginPath();
    ctx.arc(r * 0.7, rY * 0.2, r * 0.2, Math.PI, 0);
    ctx.fill();

    // Neck
    const neckY = rY * 0.9;
    const neckGrad = ctx.createLinearGradient(-cfg.neckLength * 0.5, neckY, cfg.neckLength * 0.5, neckY);
    neckGrad.addColorStop(0, '#C0392B');
    neckGrad.addColorStop(0.5, '#E17055');
    neckGrad.addColorStop(1, '#C0392B');
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.moveTo(-cfg.neckLength * 0.5, neckY);
    ctx.lineTo(-cfg.neckLength * 0.3, neckY + cfg.neckLength);
    ctx.lineTo(cfg.neckLength * 0.3, neckY + cfg.neckLength);
    ctx.lineTo(cfg.neckLength * 0.5, neckY);
    ctx.closePath();
    ctx.fill();

    // Knot
    const knotY = neckY + cfg.neckLength;
    const knotGrad = ctx.createRadialGradient(-cfg.knotRadius * 0.3, knotY - cfg.knotRadius * 0.3, 0, 0, knotY, cfg.knotRadius);
    knotGrad.addColorStop(0, '#E17055');
    knotGrad.addColorStop(0.5, '#C0392B');
    knotGrad.addColorStop(1, '#8B0000');
    ctx.fillStyle = knotGrad;
    ctx.beginPath();
    ctx.arc(0, knotY, cfg.knotRadius, 0, Math.PI * 2);
    ctx.fill();

    // Knot highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(-cfg.knotRadius * 0.3, knotY - cfg.knotRadius * 0.3, cfg.knotRadius * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  renderPopAnimation(ctx, balloon, x, y, angle) {
    if (!this.balloonSpriteLoaded) {
      // Fallback to procedural pop debris
      this.renderPopDebris(ctx, balloon);
      return;
    }

    // Advance pop animation frame
    this.popFrameTimer += this.deltaTime || 16;
    if (this.popFrameTimer >= this.popFrameDuration) {
      this.popFrameTimer = 0;
      this.popFrameIndex = Math.min(this.popFrameIndex + 1, balloonSprite.frames.pop.length - 1);
    }

    const cfg = this.config.balloon;
    const spriteCfg = cfg.sprite;
    const targetWidth = spriteCfg.targetWidth;
    const scale = targetWidth / spriteCfg.frameWidth;

    // Draw pop frame with slight expansion and fade
    const progress = this.popFrameIndex / (balloonSprite.frames.pop.length - 1);
    const popScale = scale * (1 + progress * 0.3);
    const popAlpha = 1 - progress * 0.7;

    // Draw debris from physics as well
    this.renderPopDebris(ctx, balloon);

    // Draw main pop sprite frame
    balloonSprite.drawPopFrame(ctx, this.popFrameIndex, x, y, {
      scale: popScale,
      rotation: angle,
      alpha: popAlpha,
      anchorX: 0.5,
      anchorY: 0.5,
    });
  }

  renderString(ctx, balloon) {
    const segments = balloon.stringSegments;
    if (!segments || segments.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw string as curved line through segments
    ctx.strokeStyle = '#5D4E37';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(segments[0].x, segments[0].y);

    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      const prev = segments[i - 1];
      // Quadratic curve to midpoint for smoothness
      const midX = (prev.x + seg.x) * 0.5;
      const midY = (prev.y + seg.y) * 0.5;
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }

    // Last segment to end
    const last = segments[segments.length - 1];
    const prev = segments[segments.length - 2];
    ctx.quadraticCurveTo(prev.x, prev.y, last.x, last.y);
    ctx.stroke();

    // Subtle highlight on string
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(segments[0].x, segments[0].y);
    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      const prev = segments[i - 1];
      const midX = (prev.x + seg.x) * 0.5;
      const midY = (prev.y + seg.y) * 0.5;
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
    ctx.stroke();

    ctx.restore();
  }

  // ─── Birds ───
  renderBirds(ctx, birds) {
    for (const bird of birds) {
      if (!bird.active || bird.telegraphing && !bird.telegraphVisible) continue;
      this.renderBird(ctx, bird);
    }
  }

  renderBird(ctx, bird) {
    const size = bird.size;
    const scheme = bird.colorScheme;
    const grads = this.gradients.birds[bird.colorIndex || 0] || this.gradients.birds[0];
    const direction = bird.direction;
    const wingPhase = bird.wingPhase;
    const wingAngle = Math.sin(wingPhase) * Math.PI * 0.4; // Wing flap angle

    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.scale(direction, 1); // Flip for direction

    // Body
    ctx.fillStyle = grads.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.6, size * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = grads.body;
    ctx.beginPath();
    ctx.arc(size * 0.55, -size * 0.1, size * 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = '#FFA500';
    ctx.beginPath();
    ctx.moveTo(size * 0.8, -size * 0.05);
    ctx.lineTo(size * 1.1, 0);
    ctx.lineTo(size * 0.8, size * 0.05);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.fillStyle = '#1A1A2E';
    ctx.beginPath();
    ctx.arc(size * 0.65, -size * 0.15, size * 0.07, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlight
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(size * 0.68, -size * 0.18, size * 0.03, 0, Math.PI * 2);
    ctx.fill();

    // Wings
    ctx.fillStyle = grads.wing;
    // Left wing
    ctx.save();
    ctx.translate(-size * 0.1, -size * 0.05);
    ctx.rotate(wingAngle);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.5, size * 0.2, -Math.PI * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right wing
    ctx.save();
    ctx.translate(-size * 0.1, -size * 0.05);
    ctx.rotate(-wingAngle);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.5, size * 0.2, Math.PI * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tail feathers
    ctx.fillStyle = scheme.secondary;
    ctx.beginPath();
    ctx.moveTo(-size * 0.5, -size * 0.1);
    ctx.lineTo(-size * 0.8, -size * 0.25);
    ctx.lineTo(-size * 0.6, 0);
    ctx.lineTo(-size * 0.8, size * 0.25);
    ctx.lineTo(-size * 0.5, size * 0.1);
    ctx.closePath();
    ctx.fill();

    // Telegraphing indicator (exclamation mark or flash)
    if (bird.telegraphing && bird.telegraphVisible) {
      ctx.fillStyle = '#FF3B30';
      ctx.font = `bold ${size * 0.4}px Arial`;
      ctx.textAlign = 'center';
      ctx.fillText('!', size * 0.1, -size * 1.2);
    }

    ctx.restore();
  }

  // ─── Coins ───
  renderCoins(ctx, coins) {
    for (const coin of coins) {
      if (!coin.active) continue;
      this.renderCoin(ctx, coin);
    }
  }

  renderCoin(ctx, coin) {
    const x = coin.x;
    const y = coin.y + coin.bobOffset;
    const r = coin.radius * coin.collectScale;
    const spin = coin.spinAngle;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Math.cos(spin), 1); // 3D spin effect
    ctx.rotate(spin * 0.1); // Slight rotation

    // Coin shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.1, r * 0.8, r * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coin body
    const grad = coin.isBonus ? this.gradients.coinBonus : this.gradients.coinRegular;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Rim
    ctx.strokeStyle = coin.rimColor;
    ctx.lineWidth = coin.config.coins.rimWidth * coin.collectScale;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.stroke();

    // Inner detail (dollar sign or pattern)
    ctx.fillStyle = coin.isBonus ? '#FFA500' : '#B8860B';
    ctx.font = `bold ${r * 0.7}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, r * 0.05);

    // Sparkles
    for (const sparkle of coin.sparkles) {
      ctx.save();
      ctx.translate(sparkle.x - x, sparkle.y - y);
      ctx.globalAlpha = sparkle.alpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, sparkle.size * coin.collectScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // ─── Pop Debris ───
  renderPopDebris(ctx, balloon) {
    if (!balloon.popDebris || balloon.popDebris.length === 0) return;

    for (const debris of balloon.popDebris) {
      ctx.save();
      ctx.globalAlpha = debris.alpha;
      ctx.translate(debris.x, debris.y);
      ctx.rotate(debris.rotation);

      if (debris.isAirPuff) {
        // Air puff - soft circle
        const puffGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, debris.size);
        puffGrad.addColorStop(0, debris.color);
        puffGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = puffGrad;
        ctx.beginPath();
        ctx.arc(0, 0, debris.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Rubber piece
        const pieceGrad = ctx.createLinearGradient(-debris.size, -debris.size, debris.size, debris.size);
        pieceGrad.addColorStop(0, debris.color);
        pieceGrad.addColorStop(1, '#8B0000');

        ctx.fillStyle = pieceGrad;
        ctx.beginPath();
        // Irregular polygon for rubber piece
        const sides = 5 + Math.floor(Math.random() * 3);
        for (let i = 0; i < sides; i++) {
          const angle = (i / sides) * Math.PI * 2;
          const radius = debris.size * (0.7 + Math.random() * 0.3);
          const px = Math.cos(angle) * radius;
          const py = Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  renderTouchIndicator(ctx, inputHandler, cameraY) {
    const touchPos = inputHandler.getTouchPosition();
    if (!touchPos) return;

    const ctx = this.ctx;
    const x = touchPos.x;
    const y = touchPos.y;

    // Draw a subtle circle at finger position to show touch area
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = '#FF6B6B';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.arc(x, y, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small dot at exact touch point
    ctx.fillStyle = 'rgba(255, 107, 107, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();

    // Line from touch to balloon (visual guide)
    const balloonScreenX = inputHandler.balloonScreenX || 0;
    const balloonScreenY = inputHandler.balloonScreenY || 0;
    if (balloonScreenX && balloonScreenY) {
      ctx.strokeStyle = 'rgba(255, 107, 107, 0.2)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(balloonScreenX, balloonScreenY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // ─── Resize ───
  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
    // Recreate gradients on resize
    this.initGradients();
    this.backgroundCacheValid = false;
  }
}

export default Renderer;