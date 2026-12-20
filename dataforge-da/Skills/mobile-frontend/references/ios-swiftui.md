# iOS (SwiftUI & HIG) Reference

## Navigation & Safe Area Insets
- Use `NavigationStack` with typed `NavigationPath` / `.navigationDestination(for:)` instead of deprecated `NavigationView`.
- Anchor persistent bottom bars, mini-players, or primary CTAs using `.safeAreaInset(edge: .bottom)` so `List` and `ScrollView` automatically adjust their scrollable bottom inset and never get covered.
- Do not hardcode status bar or home-indicator heights (`44pt` / `34pt`); rely on SwiftUI safe area layout guides.

## State & Performance
- Prefer `@Observable` (iOS 17+) or scoped `@StateObject` / `@ObservedObject` models so only views reading changed properties re-evaluate.
- Use `LazyVStack` / `LazyHStack` inside `ScrollView` (or `List`) with `Identifiable` items for large collections; avoid `VStack` for unbounded feeds.
- Keep `AsyncImage` / `KFImage` / `Nuke` views constrained with explicit `.frame(...)` and `.clipped()` so layout doesn't jump while images decode.

## Touch Targets, Dynamic Type & Accessibility
- Ensure interactive buttons/controls have at least `44x44pt` hit area via `.frame(minWidth: 44, minHeight: 44)` and `.contentShape(Rectangle())`.
- Group custom rows for VoiceOver using `.accessibilityElement(children: .combine)` while keeping trailing action buttons accessible via `.accessibilityAction` or separate accessibility elements.
- Support Dynamic Type: avoid fixed-height text frames that clip at `AX` sizes; pair `.lineLimit(2)` with `.minimumScaleFactor(0.9)` only where strictly needed.

## Materials, Color & Motion
- Leverage system semantic colors (`Color(.systemBackground)`, `Color(.secondarySystemBackground)`) or asset-catalog adaptive colors for seamless Light/Dark mode and high-contrast support.
- Use `.sensoryFeedback(...)` subtly on key confirmations/toggles and respect `@Environment(\.accessibilityReduceMotion)` before running custom spring/offset animations.
