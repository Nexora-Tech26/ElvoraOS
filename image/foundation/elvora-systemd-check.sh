#!/usr/bin/bash
set -euo pipefail
test "$(cat /proc/1/comm)" = systemd
systemctl show --property=Version --value
systemctl is-active local-fs.target
systemctl show elvora-boot-check.service --property=After,Requires
systemctl --failed --no-pager
systemd-analyze time || true
printf 'ELVORA_SYSTEMD_OK\n'
