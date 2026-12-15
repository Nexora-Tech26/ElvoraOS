#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
base="${ELVORA_BASE_IMAGE:?Set verified Fedora Silverblue bootc OCI image reference}"
[[ "$base" =~ @sha256:[a-f0-9]{64}$ ]] || { echo 'Base must be pinned by digest' >&2; exit 1; }
podman build --pull=always --build-arg "BASE_IMAGE=$base" -f image/atomic/Containerfile -t localhost/elvora-os:development .
podman run --rm --entrypoint /usr/bin/bootc localhost/elvora-os:development container lint
podman image inspect localhost/elvora-os:development --format '{{.Architecture}} {{.Id}}'
