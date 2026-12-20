#!/usr/bin/env bash
# Install capabilities; do not touch any block devices or the host crypttab.
set -euo pipefail
[[ $# == 2 ]] || { echo "Usage: $0 ROOT OUTPUT" >&2; exit 2; }
root=$1 out=$2 base=image/ubuntu/encryption
sudo install -Dm644 "$base/elvora_encryption.py" "$root/usr/lib/python3/dist-packages/elvora_encryption.py"
sudo install -Dm755 "$base/elvora-encryption" "$root/usr/local/bin/elvora-encryption"
sudo install -Dm755 "$base/elvora-encryption-smoke" "$root/usr/local/libexec/elvora/encryption-smoke"
sudo install -Dm644 "$base/elvora-encryption-smoke.service" "$root/etc/systemd/system/elvora-encryption-smoke.service"
sudo chroot "$root" systemctl enable elvora-encryption-smoke.service
sudo chroot "$root" /usr/local/bin/elvora-encryption status > "$out/encryption-capabilities-build-host.json"
python3 - "$out/encryption-capabilities-build-host.json" <<'PY'
import json,sys
report=json.load(open(sys.argv[1]))
assert all(report["tools"].values()), report
assert report["execution_performed"] is False
PY
sudo chroot "$root" cryptsetup --version
sudo chroot "$root" systemd-cryptenroll --version
