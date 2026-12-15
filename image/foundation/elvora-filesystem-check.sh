#!/usr/bin/bash
set -euo pipefail
for path in / /var /usr; do
  findmnt --target "$path" --noheadings --output TARGET,SOURCE,FSTYPE,OPTIONS
done
test "$(findmnt -n -o FSTYPE --target /var)" = btrfs
test -d /var/home
test "$(readlink -f /home)" = /var/home
test "$(findmnt -n -o FSTYPE --target /var/home)" = btrfs
probe="$(mktemp /var/tmp/elvora-fs-check.XXXXXX)"
trap 'rm -f "$probe"' EXIT
printf 'elvora-filesystem-test\n' > "$probe"
sync "$probe"
grep -qx elvora-filesystem-test "$probe"
printf 'ELVORA_FILESYSTEM_OK\n'
