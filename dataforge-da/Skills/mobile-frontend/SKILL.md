---
name: mobile-frontend
description: Intentional mobile UI design and front-end engineering for Android (Jetpack Compose / Material 3), iOS (SwiftUI / UIKit), React Native, and Flutter. Use this skill whenever building, redesigning, polishing, or debugging mobile app screens, navigation, bottom sheets, mini-players, lists, animations, theming, dark mode, safe areas / window insets, touch targets, or mobile accessibility — even if the user only asks to "make this screen look better," "fix the layout," or "build a mobile UI."
---

# Mobile Front-End

Design and build mobile interfaces that feel native to the hand, distinct in character, and rock-solid under real device constraints. Unlike desktop web pages, mobile UI lives inside a tight viewport driven by thumbs, system gestures, dynamic keyboards, and notch/navigation-bar insets.

## 1. Establish a Concrete Design Plan First

Before writing screen code, draft a compact mobile design spec (in your notes or briefly in your plan):
- **Subject & Mood**: What is the app's world, primary user job, and visual personality? Avoid generic "crypto-dark" neon gradients or uniform SaaS-style rounded cards on every screen.
- **Color Tokens (4–6 named roles)**: Define Background, Surface, Elevated Surface, Primary Accent, On-Primary, and Muted/Secondary Text. On OLED dark themes, separate hierarchy via subtle tonal surface steps (`+4%` to `+8%` luminance) rather than heavy drop shadows.
- **Type Scale & Density**: Pick a clear hierarchy (Display/Page Title, Section Header, Body/Row Title, Caption/Metadata) with deliberate weights.
- **Navigation & Thumb-Zone Architecture**: Map top-level tabs (3–5 max), push routes, modal sheets, and persistent overlays (e.g., mini-player, FAB) so primary frequent actions sit comfortably in the lower half of the screen.

## 2. Core Mobile Engineering & Ergonomic Rules

### Touch Targets & Thumb Ergonomics
- Enforce a minimum **48dp (Android) / 44pt (iOS)** hit target on every interactive icon, pill, and row control (`minHeight` / `minWidth` or outer padding, even when the icon glyph is `20–24dp`).
- Place primary CTAs, search triggers, and playback/action controls within natural thumb reach; keep destructive or infrequent actions tucked into menus or top-bar overflow.
- Support natural gestures (pull-to-dismiss sheets, swipe-to-seek/skip where expected) without letting outer gesture detectors accidentally swallow inner button taps.

### Edge-to-Edge, Safe Areas & Overlays
- Respect **status bar, display cutout, gesture navigation bar, and IME (keyboard)** insets on every root container and scrollable list.
- Never hardcode bottom padding for a tab bar or mini-player: compute or pass the exact overlay height + navigation bar inset so the last list item scrolls cleanly above floating bars and mini-players.
- When the soft keyboard opens, ensure text inputs and submit buttons remain visible above it.

### Typography, Truncation & Content Density
- Avoid `maxLines = 1` on narrow tiles/cards (`120–160dp` wide) when titles carry identifying info (e.g., `"Because you played <Song>"` truncating to `"Because you playe..."`). Use `maxLines = 2` with `TextOverflow.Ellipsis` for tile titles and keep subtitles concise.
- Pair metadata cleanly (`Artist · 4:22`) and avoid stacked ALL-CAPS eyebrow labels or redundant badges on every row.
- Test with realistic long strings (multi-artist names, localized text, 200% font scaling) rather than 2-word placeholders.

### State Completeness (Every Screen)
Every data-backed mobile view must handle four states deliberately:
1. **Loading**: Lightweight skeleton/shimmer placeholders or quiet progress indicator matching final layout geometry (avoid full-screen blank flashes).
2. **Content**: Smooth virtualized scrolling (`LazyColumn`/`LazyRow`, `List`/`LazyVStack`, `FlashList`) with stable item `key`s and `contentType`s.
3. **Empty**: Clear, helpful explanation + single primary action (never a dead-end blank screen).
4. **Error / Offline**: Plain-language cause and an immediate **Retry** action without technical jargon or stack traces.

### Accessibility & Testability Semantics
- Give every icon-only button a clear `contentDescription` / `accessibilityLabel` (e.g., `"Pause"`, `"Shuffle play"`, `"Playlist options"`).
- **Merge semantics on clickable rows and cards** (`semantics(mergeDescendants = true)` in Compose, `.accessibilityElement(children: .combine)` in SwiftUI, `accessible={true}` in React Native) so TalkBack, VoiceOver, and UIAutomator tests can read and target the row by its visible title rather than seeing blank `View` containers.
- Maintain WCAG AA contrast (`>= 4.5:1` for body text, `>= 3:1` for large text and icons) across both light and dark themes.

### Motion & Performance
- Use spring-driven transitions for sheets, drawers, and interactive drags; keep non-interactive entrance animations minimal or omitted so returning to a tab feels instant.
- Never allocate heavy bitmaps, sort large lists, or perform I/O inside build/compose/body methods — hoist derived state and use stable keys to prevent dropped frames (`Choreographer: Skipped frames` / jank).

## 3. Platform References (Load Only What You Need)

Read the matching reference file before implementing platform-specific UI:
- **Android (Jetpack Compose & Material 3)**: [references/android-compose.md](references/android-compose.md) — `EdgeToEdge`, `WindowInsets`, `LazyColumn` keys, `semantics(mergeDescendants = true)`, `ModalBottomSheet`, mini-player/bottom-bar coordination.
- **iOS (SwiftUI & HIG)**: [references/ios-swiftui.md](references/ios-swiftui.md) — `NavigationStack`, `.safeAreaInset`, `@Observable`, `LazyVStack`, `.accessibilityElement`, Dynamic Type.
- **React Native & Flutter**: [references/react-native-flutter.md](references/react-native-flutter.md) — `SafeAreaProvider`, `FlashList`, `Reanimated`, `CustomScrollView`/`SliverList`, `Semantics`, `ThemeExtension`.

## 4. Visual & Structural Verification

After building or modifying mobile UI:
1. Verify layout at both standard phone width (`~360–412dp`) and larger font scale, checking for clipped text, overlapping mini-players/FABs, or unpadded bottom items.
2. Inspect the live UI hierarchy and screenshots (using `mobile-app-testing` on Android if available) to confirm zero overlapping elements, readable labels on clickable rows, and smooth frame pacing.
