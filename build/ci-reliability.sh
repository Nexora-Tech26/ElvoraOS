#!/usr/bin/env bash
set -euo pipefail
out="${1:?output directory required}"
mkdir -p "$out"
docker image inspect elvora-dev --format '{{.Id}} {{.Architecture}}' > "$out/container.txt"
git rev-parse HEAD > "$out/commit.txt"
docker run --rm elvora-dev rpm -qa --qf '%{NAME}-%{VERSION}-%{RELEASE}.%{ARCH}\n' | LC_ALL=C sort > "$out/rpm-inventory.txt"
test -s "$out/rpm-inventory.txt"
(cd "$out"; sha256sum container.txt commit.txt rpm-inventory.txt foundation.log > SHA256SUMS; sha256sum -c SHA256SUMS)
