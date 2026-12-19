#!/bin/sh
set -eu
mkdir -p .runtime
swiftc -parse-as-library -target arm64-apple-macos26.0 apps/worker/Decision.swift -o .runtime/decision
