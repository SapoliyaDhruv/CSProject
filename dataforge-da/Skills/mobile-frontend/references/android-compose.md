# Android (Jetpack Compose & Material 3) Reference

## Edge-to-Edge & WindowInsets
Enable edge-to-edge in `MainActivity` (`enableEdgeToEdge()`), then avoid double-consuming insets:
- Let `Scaffold` or root `Box` handle system bar padding, and pass `contentWindowInsets = WindowInsets(0)` to nested `Scaffold`s.
- For scrollable lists above a bottom bar and/or mini-player, pass dynamic bottom `PaddingValues` (`PaddingValues(bottom = bottomBarHeight + miniPlayerHeight + 16.dp)`) instead of wrapping the list in extra `Spacer` hacks.
- Use `Modifier.imePadding()` on screens with text inputs or bottom sheets containing forms.

## Lists & Recomposition Performance
- Always supply `key = { it.id }` and `contentType = { ... }` on `LazyColumn` / `LazyRow` items so Compose reuses compositions and animates insertions cleanly.
- Mark state holder classes `@Stable` or `@Immutable` and hoist lambda allocations (`remember(id) { { onClick(id) } }` or method references) inside long lists.
- Avoid reading frequently changing scroll/playback position (`positionMs`) high in the tree — read it inside the smallest leaf composable (e.g., progress bar / time label) via lambda or `derivedStateOf`.

## Clickable Rows & Semantics
Compose `Row(Modifier.clickable { ... })` does NOT automatically merge child `Text` semantics for UIAutomator (`text=""`) unless merged or tagged:
```kotlin
Row(
    modifier = Modifier
        .fillMaxWidth()
        .defaultMinSize(minHeight = 56.dp)
        .clickable(onClick = onClick)
        .semantics(mergeDescendants = true) {}
        .padding(horizontal = 16.dp, vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    // Artwork, Title, Subtitle
}
```
Keep standalone child `IconButton`s (like a trailing `MoreVert` menu or `Favorite` heart) AFTER or cleanly separated so their own click targets (`>= 48.dp`) remain independently focusable by TalkBack and UIAutomator.

## Tiles, Typography & Truncation
- For horizontal carousels (`136–156.dp` wide tiles), allow `maxLines = 2` on the primary title with `TextOverflow.Ellipsis` so descriptive names (`"Because you played ..."`) stay legible.
- Use `MaterialTheme.colorScheme` surface containers (`surfaceContainerLow`, `surfaceContainer`, `surfaceContainerHigh`) or explicit tonal palette tokens rather than pure `#000000` + harsh borders.

## Sheets & Gesture Conflict Prevention
- Use `ModalBottomSheet` (`rememberModalBottomSheetState(skipPartiallyExpanded = true)` for compact action sheets) so back-press and scrim tap dismiss predictably.
- When adding custom vertical/horizontal `pointerInput` drag gestures on a container (like a mini-player), leave child `IconButton`s clickable cleanly without parent `consume()` cancelling short taps.
