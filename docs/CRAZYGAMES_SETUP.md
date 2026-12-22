# Loot Lockdown — CrazyGames Basic Launch preparation

This patch applies to the v0.3 Career release. It changes only the API server,
adds a CORS regression test, and adds this guide. Your existing web game and
career system remain unchanged. Use Node 20+ and the existing repository.

1. Back up / commit any pending changes. Extract the server-update ZIP into
   the existing repository root (the folder that already contains package.json).
2. Run `npm test` (on Windows use `npm pkg set "scripts.test=node --test"`
   if the old glob fails). Expected: 21 tests pass.
3. Commit and push to the connected GitHub branch. Wait for the Render deploy.
4. Check https://lootlockdown.onrender.com/api/health for version 0.3.1.
5. Upload the separate HTML5 ZIP to the CrazyGames portal (index.html must be
   at the root). Do not upload this server patch or the entire repository.

The CrazyGames game client plays CPU matches entirely in the browser. Friend
rooms use the existing Render API, with HTTPS CORS permitted on crazygames.com
and its subdomains. A different preview origin may need an additional exact
allowlist entry; do not change CORS to a wildcard. No iframe of Render itself is
needed. If a portal preview uses an unexpected origin, inspect the browser's
network console and report the exact Origin and failing route. The Free Render
instance may sleep, so friend room connections can be slow on first access.

Basic Launch has no ads. This client has a nonblocking SDK v3 bridge for
gameplay start/stop; it has no ad or account SDK integration. Login,
cross-device career persistence, server capacity and Full Launch readiness are
future work. Career progress remains in this browser's local storage. Do not
assume this is an approved release.

Preview tests: desktop Chrome load and play within 20 seconds; mobile Safari
and Chrome controls, read HUD and menu; another tester completes a full match;
two actual clients share a private room; movement, loot, shove, power and results
sync; leave/replay and inspect SDK/network errors. Confirm rights to all code,
art and sounds. Prepare original covers and listing details before review.
Official docs: https://docs.crazygames.com/
