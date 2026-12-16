#!/usr/bin/bash
set -euo pipefail
# Account infrastructure: create and remove an isolated, locked test account.
getent group wheel
test -r /etc/pam.d/system-auth
probe=elvora-ci-probe
if getent passwd "$probe"; then exit 1; fi
useradd -M -d /var/home/$probe -s /sbin/nologin "$probe"
trap 'userdel "$probe"' EXIT
getent passwd "$probe"
passwd -S "$probe" | grep -E ' (L|LK) '
userdel "$probe"
trap - EXIT
printf 'ELVORA_ACCOUNTS_OK\n'
# Network stack, without requiring internet connectivity.
systemctl is-active NetworkManager.service
nmcli general status
nmcli device status
printf 'ELVORA_NETWORK_OK\n'
# Audio is session-scoped: validate installed binaries and user units.
command -v pipewire
command -v wireplumber
test -f /usr/lib/systemd/user/pipewire.service
test -f /usr/lib/systemd/user/wireplumber.service
test -f /usr/lib/systemd/user/pipewire-pulse.service
printf 'ELVORA_AUDIO_COMPONENTS_OK\n'
command -v fwupdmgr
test -d /usr/lib/firmware
printf 'ELVORA_FIRMWARE_COMPONENTS_OK\n'
systemctl is-active systemd-journald.service
logger -t elvora-core-check 'foundation logging probe'
journalctl --sync
journalctl -b -t elvora-core-check --no-pager | grep -F 'foundation logging probe'
test -d /var/log/journal
printf 'ELVORA_LOGGING_OK\n'
grep -qx 'ID=fedora' /usr/lib/os-release
grep -qx 'ELVORA_PRODUCT_ID=elvora' /usr/lib/os-release
grep -qx 'ID_LIKE=fedora' /usr/lib/os-release
printf 'ELVORA_IDENTITY_OK\n'
printf 'ELVORA_CORE_OK\n'
