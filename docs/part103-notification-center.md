# Part 103 — Notifications and connected surfaces
- A dedicated primary-screen bell above Control Center opens a Material Expressive notification frame attached to the top edge.
- GNOME MessageTray remains the source of truth: retained session notifications grouped by app, open/dismiss/native action buttons, system Do Not Disturb.
- Calendar now joins both the left and bottom frame, including tangent inward corners; window previews use the shared left-edge attachment when the frame has a usable dock lane.
- Native quick settings indicator is leased only when the custom control is visible. All quick settings releases it temporarily and preserves GNOME's native functionality. Native date/notifications fallbacks remain.
- Fixed Part 102's installation gate: background colors are allowed only for explicitly owned control/notification selectors, not global GNOME chrome.
- Privacy: no extra on-disk notification history. Dismissed messages are not retained, and list content is cleared on close/lock. Display cap is 64.
- Actual GNOME runtime and ISO acceptance require the GitHub Actions build and VM testing.
Next: Part 104 — compact mid-right Media & Display with volume and brightness.
