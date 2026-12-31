#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
dest=${1:?target directory}
mkdir -p "$dest"
cargo build --manifest-path compositor/Cargo.toml --target-dir "$dest/target" --release --no-default-features --bin elvora-de
install -m755 "$dest/target/release/elvora-de" "$dest/elvora-de"
strip "$dest/elvora-de"
timeout 20s python3 tests/part152-gate.py "$dest/elvora-de"
