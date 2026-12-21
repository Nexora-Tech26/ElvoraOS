# Part 99 — Workspaces
The primary frame owns a compact numbered workspace rail at its upper-left.
It reads the real workspace count and active index from Meta.WorkspaceManager.
Buttons, arrow keys and discrete scroll select adjacent/native workspaces using
Workspace.activate; the existing GNOME compositor controls the workspace
transition and gestures. The active pill uses the Elvora actor motion driver,
which honors the animation preference. Its bounded view keeps the active
workspace visible; the overflow button opens the native overview.

The frame publishes the workspace rail's reserved vertical length, and the
taskbar calculates asymmetric margins to avoid overlap while staying centered
where possible. Switching primary transfers the rail; hotplug and disable
clean its signals with the frame. Existing GNOME topbar and app grid still
serve as migration controls. A workspace rail failure retains the native
overview.

The visual state is an early frame desktop: continuous palette-colored border,
legacy topbar, left-center native GTK/Shell app icons and temporary launcher
and folder controls, upper-left workspace selector. Calendar, control center,
Start, right controls and notch are not yet rebuilt. Local tests verify the
geometry/lifecycle with mocked GNOME objects; graphical verification remains
required.
