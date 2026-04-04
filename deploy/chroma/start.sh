#!/bin/sh
set -e

PORT="${PORT:-8000}"
CHROMA_PATH="${CHROMA_PATH:-/data/chroma}"

mkdir -p "$CHROMA_PATH"

exec chroma run --host 0.0.0.0 --port "$PORT" --path "$CHROMA_PATH"

