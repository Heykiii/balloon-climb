/**
 * Balloon Sprite Manager
 * Handles loading and frame selection from balloon_sprites.png sprite sheet
 * Sprite sheet: 864x1152, 3 cols x 4 rows = 288x288 per frame
 */

export class BalloonSprite {
  constructor() {
    this.image = null;
    this.loaded = false;
    this.frameWidth = 288;
    this.frameHeight = 288;
    this.cols = 3;
    this.rows = 4;

    // Frame mapping based on sprite sheet analysis
    this.frames = {
      idle: { row: 0, col: 1 },      // Top center - 67.9% opaque
      tiltLeft: { row: 1, col: 0 },  // Row 1, left - 40.5% opaque
      tiltRight: { row: 1, col: 2 }, // Row 1, right - 40.2% opaque
      // Pop animation frames (4 stages)
      pop: [
        { row: 1, col: 1 },  // 32.3% - Pop stage 1: balloon distorting
        { row: 2, col: 0 },  // 28.3% - Pop stage 2: left burst
        { row: 2, col: 2 },  // 28.1% - Pop stage 3: right burst
        { row: 3, col: 1 },  // 21.6% - Pop stage 4: final dissolve
      ],
    };
  }

  async load() {
    // Try multiple possible paths for GitHub Pages compatibility
    const paths = [
      'assets/balloon_sprites.png',
      './assets/balloon_sprites.png',
      '/balloon-climb/assets/balloon_sprites.png',
    ];

    for (const path of paths) {
      try {
        await this.tryLoad(path);
        return this;
      } catch (e) {
        console.warn(`Failed to load from ${path}:`, e.message);
      }
    }
    throw new Error('Failed to load balloon_sprites.png from all paths');
  }

  tryLoad(path) {
    return new Promise((resolve, reject) => {
      this.image = new Image();
      this.image.onload = () => {
        this.loaded = true;
        console.log(`Balloon sprite loaded from ${path}: ${this.image.width}x${this.image.height}`);
        resolve(this);
      };
      this.image.onerror = () => reject(new Error(`Failed to load from ${path}`));
      this.image.src = path;
    });
  }

  /**
   * Draw a specific frame at position with rotation and scale
   */
  drawFrame(ctx, frameKey, x, y, options = {}) {
    if (!this.loaded || !this.image) return;

    const {
      scale = 1,
      rotation = 0,
      alpha = 1,
      anchorX = 0.5,
      anchorY = 0.5,
      flipX = false,
    } = options;

    const frame = this.frames[frameKey];
    if (!frame) return;

    // Handle pop animation array
    const frameData = Array.isArray(frame) ? frame[0] : frame;
    const sx = frameData.col * this.frameWidth;
    const sy = frameData.row * this.frameHeight;
    const sw = this.frameWidth;
    const sh = this.frameHeight;

    const dw = sw * scale;
    const dh = sh * scale;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (rotation !== 0) ctx.rotate(rotation);
    if (flipX) ctx.scale(-1, 1);
    ctx.translate(-dw * anchorX, -dh * anchorY);

    // Draw with slight smoothing for better quality at small sizes
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.image, sx, sy, sw, sh, 0, 0, dw, dh);

    ctx.restore();
  }

  /**
   * Draw pop animation frame by index (0-3)
   */
  drawPopFrame(ctx, popIndex, x, y, options = {}) {
    if (!this.loaded || !this.image) return;
    if (popIndex < 0 || popIndex >= this.frames.pop.length) return;

    const frame = this.frames.pop[popIndex];
    const {
      scale = 1,
      rotation = 0,
      alpha = 1,
      anchorX = 0.5,
      anchorY = 0.5,
    } = options;

    const sx = frame.col * this.frameWidth;
    const sy = frame.row * this.frameHeight;
    const sw = this.frameWidth;
    const sh = this.frameHeight;

    const dw = sw * scale;
    const dh = sh * scale;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (rotation !== 0) ctx.rotate(rotation);
    ctx.translate(-dw * anchorX, -dh * anchorY);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.image, sx, sy, sw, sh, 0, 0, dw, dh);

    ctx.restore();
  }

  /**
   * Get the appropriate frame key based on balloon state
   */
  getFrameKey(balloon, windStrength) {
    if (balloon.isPopped) return 'pop';

    // Determine tilt based on horizontal velocity and wind
    const effectiveTilt = balloon.angle + (windStrength * 0.3);
    const tiltThreshold = 0.15; // ~8.5 degrees

    if (effectiveTilt < -tiltThreshold) return 'tiltLeft';
    if (effectiveTilt > tiltThreshold) return 'tiltRight';
    return 'idle';
  }

  /**
   * Calculate render scale to achieve target pixel width on screen
   * Target: 50-65px wide on design resolution (432px wide)
   */
  getRenderScale(targetWidthPx, designWidth) {
    // Frame is 288px wide in sprite sheet
    // At design resolution (432px), we want balloon ~55px wide
    // Scale = targetWidth / frameWidth
    return targetWidthPx / this.frameWidth;
  }
}

// Singleton instance
export const balloonSprite = new BalloonSprite();
export default BalloonSprite;