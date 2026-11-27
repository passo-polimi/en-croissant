#!/usr/bin/env bash
set -euo pipefail

# Reproducible build script for Stockfish arm64-v8a with 16 KB ELF page alignment (Android 15+)
# Usage: NDK_HOME=/path/to/ndk/28.2.13676358 ./scripts/build-stockfish-android.sh [stockfish_src_dir]

NDK_HOME="${NDK_HOME:-${ANDROID_NDK_HOME:-}}"
if [ -z "$NDK_HOME" ]; then
  echo "ERROR: Set NDK_HOME or ANDROID_NDK_HOME" >&2
  exit 1
fi

SRC_DIR="${1:-/tmp/stockfish-src}"
if [ ! -d "$SRC_DIR/src" ]; then
  git clone --depth 1 --branch sf_17 https://github.com/official-stockfish/Stockfish.git "$SRC_DIR"
fi

HOST_TAG="linux-x86_64"
if [[ "${OSTYPE:-}" == "msys" || "${OSTYPE:-}" == "cygwin" || "${OS:-}" == "Windows_NT" ]]; then
  HOST_TAG="windows-x86_64"
fi

CXX="$NDK_HOME/toolchains/llvm/prebuilt/$HOST_TAG/bin/aarch64-linux-android35-clang++"
STRIP="$NDK_HOME/toolchains/llvm/prebuilt/$HOST_TAG/bin/llvm-strip"

make -C "$SRC_DIR/src" clean
make -C "$SRC_DIR/src" -j"$(nproc 2>/dev/null || echo 4)" build \
  ARCH=armv8-dotprod \
  COMP=ndk \
  CXX="$CXX" \
  EXTRACXXFLAGS="-fPIE" \
  EXTRALDFLAGS="-pie -Wl,-z,max-page-size=16384"

"$STRIP" --strip-debug "$SRC_DIR/src/stockfish"
cp "$SRC_DIR/src/stockfish" "src-tauri/gen/android/app/src/main/jniLibs/arm64-v8a/libstockfish.so"
echo "Built and copied libstockfish.so with 16 KB alignment."
