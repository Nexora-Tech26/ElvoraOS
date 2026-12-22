# Part 112 — Material feedback and focus

- `feedback.slider(label, lower, upper, step, value)`: a native GTK scale
  with visible value, validated range, keyboard control and accessible label.
- `theme.progress(label)`: a native progress bar with interruptible bounded
  interpolation, determinate and indeterminate modes, and a static status
  when animation is disabled. Neither mode simulates task completion.
- `theme.status_view()`: ready, working, complete and error states use text
  and distinct icons, with a crossfade and accessible announcement where
  supported. State updates do not move keyboard focus.
- `feedback.confirmation(...)`: a native libadwaita alert; cancellation is
  both the default and close response, and the callback resolves once.
  Destructive responses retain libadwaita's native appearance.
- Opt-in scoped CSS adds expressive corner states, contrast-checked progress
  fill and visible keyboard focus. Reduced motion disables animation timers
  and transitions; callbacks are removed on unmap or theme disposal.

The Feedback gallery page includes actual adjustable progress and sample
activity, success/error and reset confirmation. These demonstrations do
not modify system settings or install anything. Existing GTK applications
retain their native layouts until the later application migration parts.

The CI gallery self-test checks the real native controls, response policy,
reduced motion and lifecycle. The display-free gate checks numeric validation,
motion continuity, semantic states, contrast and ISO integration.

Next: Part 113 — complete component gallery and reduced-motion/contrast
regression coverage.
