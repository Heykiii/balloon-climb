/**
 * Input Handler - Touch and Keyboard Controls
 * Designed for kids on mobile with comfortable finger offset
 */

export class InputHandler {
  constructor(canvas, scaledConfig) {
    this.canvas = canvas;
    this.config = scaledConfig;
    this.pointerId = null;
    this.startX = 0;
    this.startY = 0;
    this.currentX = 0;
    this.currentY = 0;
    this.isDragging = false;
    this.inputX = 0; // -1 to 1 normalized steering input

    // Keyboard fallback
    this.keys = {
      left: false,
      right: false,
    };

    // Touch offset - balloon follows finger with offset so thumb doesn't cover it
    this.touchOffsetY = -80; // Balloon appears above finger

    this.bindEvents();
  }

  bindEvents() {
    // Touch events
    this.canvas.addEventListener('pointerdown', this.onPointerDown.bind(this), { passive: true });
    this.canvas.addEventListener('pointermove', this.onPointerMove.bind(this), { passive: true });
    this.canvas.addEventListener('pointerup', this.onPointerUp.bind(this), { passive: true });
    this.canvas.addEventListener('pointercancel', this.onPointerUp.bind(this), { passive: true });
    this.canvas.addEventListener('pointerleave', this.onPointerUp.bind(this), { passive: true });

    // Keyboard events
    window.addEventListener('keydown', this.onKeyDown.bind(this));
    window.addEventListener('keyup', this.onKeyUp.bind(this));

    // Prevent context menu on long press
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  onPointerDown(e) {
    // Only handle primary touch (first finger)
    if (this.pointerId !== null) return;

    this.pointerId = e.pointerId;
    const rect = this.canvas.getBoundingClientRect();

    this.startX = e.clientX - rect.left;
    this.startY = e.clientY - rect.top;
    this.currentX = this.startX;
    this.currentY = this.startY;
    this.isDragging = true;

    // Calculate initial input based on horizontal position relative to canvas center
    this.updateInputFromTouch();

    // Trigger audio unlock on first interaction
    if (window.audioEngine) {
      window.audioEngine.resume();
    }
  }

  onPointerMove(e) {
    if (this.pointerId !== e.pointerId || !this.isDragging) return;

    const rect = this.canvas.getBoundingClientRect();
    this.currentX = e.clientX - rect.left;
    this.currentY = e.clientY - rect.top;

    this.updateInputFromTouch();
  }

  onPointerUp(e) {
    if (this.pointerId !== e.pointerId) return;

    this.pointerId = null;
    this.isDragging = false;
    this.inputX = 0;
  }

  updateInputFromTouch() {
    const canvasWidth = this.canvas.width;
    const centerX = canvasWidth / 2;

    // Input is based on horizontal distance from center
    // With a dead zone in the middle for easier straight flying
    const deadZone = canvasWidth * 0.15;
    const deltaX = this.currentX - centerX;

    if (Math.abs(deltaX) < deadZone) {
      this.inputX = 0;
    } else {
      // Normalize to -1 to 1, with sensitivity
      const maxDelta = centerX - deadZone;
      this.inputX = Math.max(-1, Math.min(1, (deltaX - Math.sign(deltaX) * deadZone) / maxDelta));
      this.inputX *= this.config.balloon.touchSensitivity;
    }
  }

  onKeyDown(e) {
    // Ignore if typing in input field
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.keys.left = true;
        e.preventDefault();
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.keys.right = true;
        e.preventDefault();
        break;
    }
    this.updateKeyboardInput();
  }

  onKeyUp(e) {
    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.keys.left = false;
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.keys.right = false;
        break;
    }
    this.updateKeyboardInput();
  }

  updateKeyboardInput() {
    let input = 0;
    if (this.keys.left) input -= 1;
    if (this.keys.right) input += 1;
    this.inputX = input * this.config.balloon.keyboardSensitivity;
  }

  getInputX() {
    return this.inputX;
  }

  isActive() {
    return this.isDragging || this.keys.left || this.keys.right;
  }

  // Get touch position for visual feedback (balloon follows finger with offset)
  getTouchPosition() {
    if (!this.isDragging) return null;
    return {
      x: this.currentX,
      y: this.currentY + this.touchOffsetY,
    };
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}

export default InputHandler;