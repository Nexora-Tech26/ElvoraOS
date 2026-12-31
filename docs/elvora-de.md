# Elvora DE Foundation · P152

Elvora DE will run on Ubuntu on AMD64 and ARM64. The first public release
requires a usable Elvora desktop with no GNOME Shell session dependency.
Current ISO builds use GNOME for development and recovery.

## Architecture

The existing Rust compositor package now has two targets. The original
elvora-compositor target retains its Smithay rendering experiments and Weston
preview. The elvora-de target owns a Wayland display using wayland-server
and can be built without the preview or graphics stack. Keep window policy,
Frame 2.0, device handling and rendering separate from protocol dispatch.
Reuse Smithay for graphics and input integration as the backend grows.

## Running the probe

From a checkout with Cargo, Python 3 and binutils, run
`bash build/de-foundation.sh "$(mktemp -d)"`. On the development ISO run
`python3 /usr/local/share/elvora/de/probe.py /usr/local/bin/elvora-de`.
The probe starts an isolated temporary server, checks two simultaneous
client connections and reconnects. A callback requested on one surface
must fire only on that surface's commit, and only once.

For manual testing run `elvora-de --headless` in a private XDG_RUNTIME_DIR.
Use WAYLAND_DISPLAY=elvora-de-0 only for the test client. Stop with Ctrl+C.
Do not register this as a display-manager session.

Only wl_compositor v1, surface creation, frame acknowledgements and region
object lifetimes are available. Region geometry is ignored. A callback
acknowledges a headless commit, not a displayed frame. No shared-memory
buffers, xdg-shell, seats, outputs or desktop graphics yet. P153 will add
wl_shm buffer handling and test pixel contents without requiring a GPU.
