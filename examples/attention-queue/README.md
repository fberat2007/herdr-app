# Attention Queue for Herdr App

An optional side panel for deciding which waiting terminal to inspect first.
Open **demo.html** locally for a Turkish, offline walkthrough with synthetic data.

## Install

Copy only main.js, queue.js and mod.json into a new directory
~/.config/herdr-app/mods/attention-queue/ under your Herdr App home.
Do not replace an existing mod. The panel docks on the right on first discovery.
Run `herdr-app check ~/.config/herdr-app/mods/attention-queue` if the Herdr CLI is installed.
Select a listed terminal to focus it or a pane-less child to peek. No input is sent.

## Policy

1. Count only blocked live members under the highest visible ancestor. A missing parent
   ends the path. A cycle uses its lexicographically smallest address. A family
   is a navigation aid, not proof of causal dependency.
2. Prefer more waiting members, then the oldest uninterrupted observed wait,
   then root address. From five minutes onward, overdue groups come first,
   oldest first. This changes display order only. It cannot guarantee service.
3. Mark three or more observed blocked entries in the inclusive last 120 seconds.
   Initial blocked observation counts once. Continuous blockage does not repeat.
   A repeat is a prompt to review, not a diagnosis.

The bundled agents mod already supports trees and priority. This example adds
blocked-only family counts, an age override and a rolling transition signal.
As in that mod, an unlisted terminal reporting error counts as blocked.
The panel reads status and relationship metadata only. No network or persistence.
The clock starts at first observation. Reloading resets history. Transitions between
renders can be missed. The timer refreshes elapsed labels every five seconds.
Thresholds are design choices, not experimentally optimal values.

## Reproduce

Run `node --test queue.test.mjs` from this folder with Node.js 24. No dependencies.
The demo embeds queue.js without module exports for offline use.
For a host smoke test, open a waiting agent, check focus on click, confirm that
resuming work clears the row and inspect a pane-less child with peek.

[Mod API](https://github.com/herdrdev/herdr-app/blob/3b155aa71d8945d8fc3c5fbeb2be9ac711ce7885/defaults/AGENTS.md) |
[Existing agent panel](https://github.com/herdrdev/herdr-app/blob/3b155aa71d8945d8fc3c5fbeb2be9ac711ce7885/defaults/mods/agents/main.js)
