// React Native for the web, with one gap filled: it no longer passes on what a button says about itself
// (open, chosen, off), so screen readers would not hear it.
import { createElement, forwardRef } from 'react';
import { Pressable as Plain } from 'react-native-web';

export * from 'react-native-web';
export const Pressable = forwardRef(function Pressable({ accessibilityState: state, ...props }, ref) {
  const said = state ? { 'aria-expanded': state.expanded, 'aria-selected': state.selected, 'aria-checked': state.checked, 'aria-disabled': state.disabled || undefined } : {};
  return createElement(Plain, { ...said, ...props, ref });
});
