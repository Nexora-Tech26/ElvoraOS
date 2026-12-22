# Part 114 — GDM layout and expressive motion
- Native GDM/PAM remains the sole authentication path; password masking is unchanged. Read-only date, time, network and battery widgets now have original Cairo shapes. Native prompt/button CSS has asymmetric geometry. The optional greeter spinner overlay follows the actual native busy actor when exposed by GNOME and falls back otherwise.
- Attached notification panel joins both the top and right frame edges with mirrored concave joins.
- Native accessible media sliders acquire a custom wavy Cairo track, animated phase and connected Sound/Display actions. Control Center icons have independent morphing Material shapes.
- Workspace switching draws a noninteractive randomized aperture on active workspace changes, including completed native gestures. It does not replace Mutter's animation or implement interactive gesture tracking. It is suppressed for reduced motion, fullscreen, lock and overview.
- This part does not change application source layouts, PAM or GDM authentication logic. Live compositor, hardware, and GDM appearance verification remains required. Part 115: safe expressive login widgets and calendar.
