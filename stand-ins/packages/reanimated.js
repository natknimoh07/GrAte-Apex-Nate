// What GrAte Apex's pieces use from react-native-reanimated, done with CSS transitions: the browser moves
// things by itself and Nate stays small. A value set plainly jumps; withTiming and withSpring glide.
import { createElement, forwardRef, useEffect, useReducer, useRef, useSyncExternalStore } from 'react';
import { View } from 'react-native';

const GLIDE = Symbol('glide');
const glide = (to, ms, curve, done) => ({ [GLIDE]: true, to: to?.[GLIDE] ? to.to : to, ms, curve, done });
export const withTiming = (to, { duration = 300 } = {}, done) => glide(to, duration, 'cubic-bezier(0.2, 0.7, 0.2, 1)', done);
export const withSpring = (to, _spring, done) => glide(to, 360, 'cubic-bezier(0.16, 1, 0.3, 1)', done);
export const withRepeat = (to) => to;
export const runOnJS = (work) => work;

const passes = () => (t) => t;
export const Easing = { in: passes, out: passes, inOut: passes, bezier: passes, cubic: passes(), quad: passes() };

class Shared {
  constructor(first) { this.now = first; this.how = null; this.listeners = new Set(); }
  get value() { reading?.add(this); return this.now; }
  set value(next) {
    const glides = Boolean(next?.[GLIDE]);
    this.now = glides ? next.to : next;
    this.how = glides ? { ms: next.ms, curve: next.curve } : null;
    this.listeners.forEach((listener) => listener());
    if (glides && next.done) setTimeout(() => next.done(true), next.ms);
  }
  set(next) { this.value = next; }
  get() { return this.value; }
}
let reading = null;

export function useSharedValue(first) {
  const box = useRef(null);
  box.current ??= new Shared(first);
  return box.current;
}

export function useAnimatedStyle(work) {
  const [, again] = useReducer((n) => n + 1, 0);
  const used = new Set();
  const before = reading;
  reading = used;
  const style = work();
  reading = before;
  const list = [...used];
  useEffect(() => {
    list.forEach((item) => item.listeners.add(again));
    return () => list.forEach((item) => item.listeners.delete(again));
  }, list);
  const how = list.find((item) => item.how)?.how;
  const names = Object.keys(style).map((name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)).join(', ');
  return { ...style, transitionProperty: how ? names : 'none', transitionDuration: `${how?.ms ?? 0}ms`, transitionTimingFunction: how?.curve ?? 'linear' };
}

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
export const useReducedMotion = () => useSyncExternalStore((listener) => { calm.addEventListener('change', listener); return () => calm.removeEventListener('change', listener); }, () => calm.matches);

export default { View: forwardRef((props, ref) => createElement(View, { ...props, ref })) };
