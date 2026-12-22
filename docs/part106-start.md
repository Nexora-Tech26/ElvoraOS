# Part 106 — Elvora Start

A 72×34 logical-pixel Elvora logo button is centered on the bottom edge.
It opens the original Material Expressive attached surface with inward
joins and shared motion; the second logo button inside closes Start.
The initial view lists installed apps alphabetically; typing groups ranked
results into Apps, Settings, and Files & folders.

- Apps activate through Shell.AppSystem or their installed desktop entries;
  hidden apps do not appear in the normal app list.
- Settings search uses real GNOME panel desktop IDs and match keywords.
  Only installed panels appear; selecting one activates that panel.
- Files search uses GNOME's registered, enabled Nautilus search provider.
  Queries are sent only to that provider, and only native file URIs are listed.
  Provider availability, indexing coverage and user privacy settings govern
  results. No new disk index, external search service, or simulated files.
- Debounced cancellable queries, stale result rejection, bounded search
  results, loading/empty/error states, keyboard navigation and Escape.
- Mutter's native overlay-key signal is leased while the primary Start is
  visible; restoration on disable, lock, overview, fullscreen and failure
  preserves the native fallback. Sticky Keys is respected. Super combinations
  continue to use normal Shell handling. The former taskbar launcher island
  is hidden on the monitor with Start when another island remains; a fallback
  launcher stays on layouts without the replacement. GNOME overview and
  Super combinations still exist for recovery and workspace management.
- Mutual exclusion with all prior panels, outside-click and app activation
  close, theme-aware styling and primary-monitor lifecycle.
- Part 104 build 50992440820 and Part 105 build 50993203368 both succeeded.
- Local tests cover geometry, matching, direct activation, file provider
  privacy and errors, stale queries, Super lease and monitor lifecycle.
  Native GNOME visual/keyboard/real file indexing testing remains outstanding.

Next: Part 107 — top-left Elvora System Menu replacing Kiwi.
