import { Text, TextInput } from 'react-native';

/**
 * Global configuration for text scaling limits
 * This prevents UI from breaking when users have XXL system text sizes
 * 
 * Apply this at app startup to set defaults for ALL Text and TextInput components
 */

// Set very strict limits to prevent UI breaking with XXL text
const TEXT_SCALE_LIMITS = {
  // For UI elements (buttons, labels, navigation)
  ui: 1.1,        // Max 110% scaling
  
  // For content (paragraphs, descriptions)
  content: 1.15,  // Max 115% scaling
  
  // For critical UI (tabs, very constrained spaces)
  critical: 1.0,  // No scaling
};

// Configure Text component defaults
interface TextDefaults {
  allowFontScaling?: boolean;
  maxFontSizeMultiplier?: number;
}

const defaultTextProps: TextDefaults = {
  allowFontScaling: true,
  maxFontSizeMultiplier: TEXT_SCALE_LIMITS.ui, // 1.1 for all text by default
};

// Apply defaults to Text component
// @ts-ignore - defaultProps exists at runtime in React Native
if (!Text.defaultProps) {
  // @ts-ignore
  Text.defaultProps = {};
}
// @ts-ignore
Object.assign(Text.defaultProps, defaultTextProps);

// Apply defaults to TextInput component
// @ts-ignore
if (!TextInput.defaultProps) {
  // @ts-ignore
  TextInput.defaultProps = {};
}
// @ts-ignore
Object.assign(TextInput.defaultProps, defaultTextProps);

export { TEXT_SCALE_LIMITS };
export default TEXT_SCALE_LIMITS;
