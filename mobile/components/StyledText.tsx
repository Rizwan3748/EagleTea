import React from 'react';
import { Text, TextProps } from 'react-native';

/**
 * Custom Text component that prevents font scaling based on device accessibility settings.
 * This ensures consistent UI layout across all devices regardless of user's text size preferences.
 */
export function StyledText(props: TextProps) {
  const { style, allowFontScaling, ...otherProps } = props;
  
  return (
    <Text
      {...otherProps}
      style={style}
      allowFontScaling={allowFontScaling ?? false} // Disable font scaling by default
      maxFontSizeMultiplier={1.2} // Max 120% scaling if allowFontScaling is true
    />
  );
}

/**
 * Text component variant that allows font scaling (useful for content text)
 */
export function ScalableText(props: TextProps) {
  const { style, maxFontSizeMultiplier, ...otherProps } = props;
  
  return (
    <Text
      {...otherProps}
      style={style}
      allowFontScaling={true}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? 1.3} // Max 130% scaling
    />
  );
}
