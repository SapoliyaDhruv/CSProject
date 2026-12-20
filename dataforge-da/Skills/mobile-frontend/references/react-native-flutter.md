# React Native & Flutter Reference

## React Native (Expo / RN)
- **Safe Areas**: Wrap the app in `SafeAreaProvider` (`react-native-safe-area-context`) and use `useSafeAreaInsets()` or `<SafeAreaView edges={['top', 'bottom']}>` instead of RN's built-in `SafeAreaView` (which is iOS-only and inconsistent on Android).
- **Lists**: Use `@shopify/flash-list` (`FlashList` with `estimatedItemSize`) or tuned `FlatList` (`keyExtractor`, `removeClippedSubviews`, memoized `renderItem`) for smooth 60/120fps scrolling.
- **Touch Targets & Gestures**: Set `hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}` on small icons so total hit area reaches `>= 44–48px`; use `Pressable` with `android_ripple` / pressed opacity feedback instead of legacy `TouchableOpacity`.
- **Accessibility**: Set `accessible={true}` and `accessibilityRole="button"` on composite rows, and `accessibilityLabel` on icon-only buttons.
- **Animations**: Run gesture and scroll-driven animations on the UI thread via `react-native-reanimated` (`useSharedValue`, `useAnimatedStyle`) + `react-native-gesture-handler`, never `Animated` JS-driven listeners for drag physics.

## Flutter
- **Safe Areas & Keyboard**: Use `SafeArea` (or `MediaQuery.paddingOf(context)`) and `Scaffold(resizeToAvoidBottomInset: true)` so bottom navigation, snackbars, and keyboards never obscure inputs or list tails.
- **Lists**: Prefer `ListView.builder` or `CustomScrollView` + `SliverList.builder` for long feeds; avoid `SingleChildScrollView` + `Column` for dynamic lists.
- **Theme Tokens**: Centralize custom semantic colors and spacing in a `ThemeExtension<T>` attached to `ThemeData.light()` / `ThemeData.dark()` instead of scattering raw hex colors in widgets.
- **Touch Targets & Semantics**: Material `IconButton` / `ListTile` enforces `48x48dp` automatically; for custom `GestureDetector` / `InkWell` widgets, wrap with `ConstrainedBox(constraints: BoxConstraints(minWidth: 48, minHeight: 48))` and `Semantics(button: true, label: ...)`.
- **Const & Rebuilds**: Use `const` constructors aggressively and scope `ValueListenableBuilder` / `Selector` tightly around animated or streaming leaves.
