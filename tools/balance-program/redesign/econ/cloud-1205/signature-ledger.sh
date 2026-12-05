#!/usr/bin/env bash
# tools/balance-program/redesign/econ/cloud-1205/signature-ledger.sh — THE GOLD LEDGER WITH SIGNATURES (lane/cloud-balance-checks, 2026-12-05;
# 20-v030-the-roads.md gate 7: sinks burn 85 to 90% of minted with no castle). sinks/ledger.mjs read with the Signature sold to the store
# (--rarities rare,signature, at PIECE_VALUE.floorSharePm or a what-if floor) and N heroes of the four wearing a coin Signature at the coin
# bar's size (15 "C. The coin bar", 20 +- 6 coin steps). Prints each profile's day-180 line.
cd "$(dirname "$0")/../../../../.."
L=tools/balance-program/redesign/sinks/ledger.mjs
row() { local name=$1; shift; printf '%-58s' "$name"; node $L "$@" | awk '/^[a-zT]/{n=$1" "$2" "$3} /day 180/{sub(/\(coin.*/,""); printf "%s", (n ~ /^reference: REF/ ? " reference " : n ~ /buys the/ ? " | buys the hall " : n ~ /^full day/ ? " | store-fed " : n ~ /^THE SERVER/ ? " | the server mix " : "") ; if (n ~ /^reference: REF|buys the|^full day|^THE SERVER/) printf "%s", $4}' ; echo; }
row "Rares only (v0.3.0 today)"
row "Signatures sold at the floor 250" --rarities rare,signature
row "Signatures at a floor of 150" --rarities rare,signature --signature-floor-pm 150
row "Signatures at a floor of 100" --rarities rare,signature --signature-floor-pm 100
row "Signatures with no store bid" --rarities rare,signature --signature-floor-pm 0
row "floor 250, one coin piece a four (20 coin steps)" --rarities rare,signature --coin-pieces 1
row "floor 250, a coin piece on every hero" --rarities rare,signature --coin-pieces 4
row "floor 100, one coin piece a four" --rarities rare,signature --signature-floor-pm 100 --coin-pieces 1
row "floor 100, a coin piece on every hero" --rarities rare,signature --signature-floor-pm 100 --coin-pieces 4
row "floor 100, every hero, the coin bar at 14 steps" --rarities rare,signature --signature-floor-pm 100 --coin-pieces 4 --coin-steps 14
row "Very Rare too, floor 250 (the next patch)" --all-rarities
