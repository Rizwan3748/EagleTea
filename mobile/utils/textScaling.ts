import { PixelRatio } from 'react-native';

/**
 * Utility functions for making UI compatible with different text sizes
 * while maintaining good layout structure
 */

/**
 * Get current font scale from the system
 */
export const getFontScale = () => {
  return PixelRatio.getFontScale();
};

/**
 * Limit font size scaling to prevent extreme growth
 * @param fontSize - Base font size
 * @param maxScale - Maximum scale multiplier (default: 1.3 = 130%)
 */
export const scaledFontSize = (fontSize: number, maxScale: number = 1.3): number => {
  const scale = Math.min(getFontScale(), maxScale);
  return fontSize * scale;
};

/**
 * Check if large text is enabled
 */
export const isLargeTextEnabled = (): boolean => {
  return getFontScale() > 1.2;
};

/**
 * Get responsive padding based on font scale
 * Increases padding when text is larger to prevent cramping
 */
export const responsivePadding = (basePadding: number): number => {
  const scale = getFontScale();
  if (scale > 1.3) return basePadding * 1.2;
  if (scale > 1.1) return basePadding * 1.1;
  return basePadding;
};

/**
 * Get responsive line height multiplier
 */
export const getLineHeightMultiplier = (): number => {
  const scale = getFontScale();
  // Reduce line height multiplier for large text to save space
  if (scale > 1.3) return 1.2;
  if (scale > 1.1) return 1.3;
  return 1.4;
};
