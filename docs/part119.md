# Part 119 — Boot and recovery

Plymouth uses an estimated boot progress bar without numeric percentages. The compact logo, animation and bar fit a 320 × 240 logical screen. The safe graphics entry keeps verbose output and bypasses Plymouth.

On a newly installed system select **ElvoraOS (Recovery console)** in systemd-boot. Unlock encrypted storage if prompted, sign in with the normal account and run `elvora-recovery`. The console offers read-only service, kernel, storage and journal checks. Earlier logs require persistent journal storage and sufficient account privileges. Exit with Q. Restart with `systemctl reboot` to return to the default boot entry.

Recovery shares the installed kernel and root. If either is unusable, boot the live medium instead. This release does not retrofit loader entries on existing installations.
