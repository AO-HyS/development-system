---
name: mobile-native
description: Make a web app feel native on phones — CSS and viewport meta-tag fixes for sticky hover, tap flash, 100vh, input zoom, keyboard resize, tap delay, overscroll, notch safe areas, text selection, touch-action, and theme-color. For web motion use `emil-animate`; for React Native use `animate-expo`.
---

# Feeling Native On Mobile

Platform-layer fixes (viewport, touch, scroll, safe areas, keyboard, browser chrome) that separate a web app that feels installed from one that feels like a website. Emulation misses most of these — **real hardware is the bar**; state honestly what was verified in code vs on a physical phone.

## Hard Rules

1. **Media queries over device sniffing:** use `(hover: hover)`, `(pointer: fine)`, `env()`, `dvh` — never user-agent or width heuristics for touch.
2. **Never disable zoom:** `user-scalable=no` and `maximum-scale=1` fail accessibility; set `16px` input font size instead.
3. **Apply where the reason holds:** `user-select: none` belongs on controls, never on readable body text.

## Symptom → Fix

| Problem | Fix |
| --- | --- |
| Hover stuck after tap | Wrap `:hover` in `@media (hover: hover) and (pointer: fine)` (Tailwind v4 does this by default) |
| Gray/blue tap flash | `html { -webkit-tap-highlight-color: transparent; }` + explicit `:active` state |
| Wrong height under URL bar | `height: 100dvh` (app shells/drawers) or `min-height: 100svh` (heroes, no scroll shift) |
| On-screen keyboard wrecks layout | `<meta name="viewport" content="..., interactive-widget=resizes-content">` |
| iOS zooms into focused input | `input, textarea, select { font-size: 16px; }` (or under `@media (pointer: coarse)`) + `inputmode`/`enterkeyhint` |
| Laggy taps (300ms / release-only) | `touch-action: manipulation` on buttons/links + `:active` (`transform: scale(0.97)`, `100ms ease-out`) / `pointerdown` |
| Pull-to-refresh hijacks app scroll | `html, body { overscroll-behavior: none; }` + inner scrollables `overscroll-behavior: contain;` (never non-passive `touchmove`) |
| Content cut off by notch/home bar | `viewport-fit=cover` + `env(safe-area-inset-top/bottom, 0px)` on fixed headers, bars, sheets |
| Long-press selects control labels | `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;` on controls only |
| Horizontal carousel scrolls page | `touch-action: pan-y` on horizontal tracks (`pan-x` on vertical sheet handles; `none` only on full custom gestures), or native `scroll-snap-type: x mandatory` |
| Mismatched status bar | Dual `<meta name="theme-color" media="(prefers-color-scheme: light|dark)">` + `<meta name="color-scheme" content="light dark">` matching top header |

## Mobile Floor Baseline

Ship this baseline on mobile-facing web apps (drop root `overscroll-behavior: none` only on document sites where pull-to-refresh is desired):

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0a" />
<meta name="color-scheme" content="light dark" />
```

```css
html {
  -webkit-tap-highlight-color: transparent;
  -webkit-text-size-adjust: 100%;
  overscroll-behavior: none;
}
input, textarea, select { font-size: 16px; }
button, a, [role="button"] { touch-action: manipulation; }
button, [role="button"], .tab, .chip, .drag-handle {
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
@media (hover: hover) and (pointer: fine) {
  /* all :hover rules live here */
}
```

## Real Hardware Check

Connect a real phone (USB / LAN IP, Safari Web Inspector or `chrome://inspect`) to verify sticky hover, tap delay, rubber-banding, notch insets, and on-screen keyboard resize (`interactive-widget=resizes-content`). Report briefly what changed and what still requires real hardware confirmation.
