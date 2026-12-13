/**
 * Haptics Manager - Capacitor Haptics with Web Fallback
 * Provides tactile feedback for coin collection, balloon pop, wind gusts, bird near
 */

export class HapticsManager {
  constructor(scaledConfig) {
    this.config = scaledConfig;
    this.capacitorHaptics = null;
    this.enabled = this.config.haptics.enabled;
    this.initialized = false;
  }

  async init() {
    // Only try Capacitor Haptics if running in Capacitor environment
    // On web (GitHub Pages), bare specifier imports fail without import map
    if (window.Capacitor) {
      try {
        // Dynamic import for Capacitor - only works in Capacitor environment
        const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
        this.capacitorHaptics = { Haptics, ImpactStyle };
        this.initialized = true;
        console.log('Capacitor Haptics initialized');
        return;
      } catch (e) {
        console.warn('Capacitor Haptics import failed, using Web Vibration API fallback:', e);
      }
    } else {
      console.log('Web environment detected, using Web Vibration API for haptics');
    }

    // Fallback to Web Vibration API for web
    this.initialized = true;
  }

  async trigger(style) {
    if (!this.enabled) return;

    const styleMap = {
      light: 'light',
      medium: 'medium',
      heavy: 'heavy',
      selection: 'selection',
    };

    const impactStyle = styleMap[style] || 'light';

    // Try Capacitor first
    if (this.capacitorHaptics) {
      try {
        await this.capacitorHaptics.Haptics.impact({ style: this.capacitorHaptics.ImpactStyle[impactStyle.toUpperCase()] });
        return;
      } catch (e) {
        console.warn('Capacitor haptics failed, falling back:', e);
      }
    }

    // Web Vibration API fallback
    if ('vibrate' in navigator) {
      const duration = this.config.haptics.fallbackVibrationDuration;
      const patterns = {
        light: duration,
        medium: duration * 2,
        heavy: duration * 3,
        selection: duration * 0.5,
      };
      navigator.vibrate(patterns[impactStyle] || duration);
    }
  }

  // Convenience methods for game events
  async coin() {
    await this.trigger(this.config.haptics.styles.coin);
  }

  async pop() {
    await this.trigger(this.config.haptics.styles.pop);
  }

  async windGust() {
    await this.trigger(this.config.haptics.styles.windGust);
  }

  async birdNear() {
    await this.trigger(this.config.haptics.styles.birdNear);
  }

  async levelComplete() {
    await this.trigger('medium');
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }
}

export default HapticsManager;