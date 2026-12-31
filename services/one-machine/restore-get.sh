#!/bin/sh
# services/one-machine/restore-get.sh — how a database being restored asks for its next change file: backup.mjs feed answers beside it.
# It only ends with the file, or when the store itself said there is none. An unreachable store is waited for: "none" would end the restore early.
f=/restore/wal/$1; rm -f "/restore/ask/$1.none"; : > "/restore/ask/$1"
while [ ! -e "$f" ]; do [ ! -e "/restore/ask/$1.none" ] || exit 1; sleep 0.05; done
cp "$f" "$2"
