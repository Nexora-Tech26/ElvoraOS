# GDM customization — Parts 84 and 85, integrated in Part 87

The system-installed extension declares the GNOME 50 gdm session mode only.
A GDM-specific dconf profile activates it, without modifying ordinary user
extension preferences or changing GDM authentication. Native authentication,
power menu, keyboard and accessibility remain GNOME-managed.

The widget shows the actual clock/date and reads NetworkManager and UPower
properties asynchronously over the local system bus. Unknown values are
omitted; no network names or credentials are displayed. On small screens the
decorative widget is hidden rather than obscuring login. The transition
respects the Shell animation preference. Styling is original Elvora branding
with tonal dark surfaces and Elvora Pixel (Silkscreen with Polish glyphs).

Source tests and the image build verify the profile, package contents, and
installed VM boot checks the configuration and safe entry. Real greeter
rendering, user selection, graphical login, accessibility and multi-monitor
visual validation remain required. The source checks do not claim a visual
pass.
