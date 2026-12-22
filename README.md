# Loot Lockdown — networked MVP v0.3.0

An original 2–6 player treasure-extraction party game with an authoritative Node server, a polished-styled Canvas browser client, and a Unity 6 landscape Android client source project targeting the same API.

**Status:** The server has passed independent-client integration tests. Browser code/model rendering has been tested without an actual browser. Unity and Android compilation have NOT been verified. This is an early multiplayer MVP, not a finished Play Store release.

## Fastest way to play on Windows
1. Extract the ZIP to D:/LootLockdown_v02 or another separate folder (keep the old v0.1 folder unchanged; stop its server first with Ctrl+C).
2. Install Node.js 20 or newer from https://nodejs.org/ if it isn't installed. No npm install or paid packages are required for the server.
3. Double-click START_GAME.cmd in the inner LootLockdown_v021 folder. Keep the server command window open.
4. Open http://localhost:8080 in Chrome or Edge if it doesn't open automatically.
5. Choose Golden Vault or Sunstone Temple, then select Practice vs CPU or enter a raider name and Create Room.
6. Open a second browser window (or a different browser) at the same address, choose another name, select Join Room, enter the five-character code.
7. Both players choose Ready, then the host selects Start Heist. This is actual networking through the Node process, not two local mock players.

## Play with friends on the same trusted Wi-Fi
- On your Windows host, run ipconfig and find the IPv4 address of the connected Wi-Fi adapter. Example only: 192.168.1.30. Do not assume that example is your address.
- From the other device, open http://YOUR_PC_IPV4:8080 in its browser, join the same room code.
- If Windows asks for firewall permission for Node, allow it only on your trusted private network if appropriate. Do not enable public network access or port-forward unencrypted HTTP.
- Host computer must stay on and the Node terminal must remain running.
- Some campus/guest networks isolate devices, so LAN connection may fail. Use a trusted private network or an appropriately configured HTTPS deployment.

## v0.3 — Raider Career
- Level up every 100 XP; each level gives 20 cosmetic coins.
- Server-observed match actions and extraction determine XP. Practice earns half XP.
- Three optional daily multiplayer missions (finish 2 heists, secure 300 loot, activate 3 powers). Rewards are cosmetic coins and daily progress resets at 00:00 UTC without penalties or streaks.
- Career screen and match summaries show XP, level, missions, stats and cosmetic skins. Existing local skins, coins and career counters are preserved.
- Career balances and receipts are browser-local demo data, not secure accounts or purchased currency. Existing Unity client remains compatible with server results but does not yet have the career UI. Deploy and test the updated browser build on real devices.
- See docs/V0.3_UPDATE.md for upgrading your existing Git repo in place.

## v0.2.1 — mobile action hotfix
- Two-thumb controls: action inputs are sent on pointer press, even during joystick movement.
- Larger buttons with explicit cooldown and ability state. Shove and ability acknowledgements come from the authoritative server.
- Collect a coloured S (shield), D (dash), or M (magnet) orb before activating Ability. A shove only hits a close, vulnerable opponent with a clear path.
- Existing Unity source is unchanged by this browser/server hotfix. Actual iPhone retesting is required.

## New in v0.2
- Sunstone Temple: a second arena with distinct walls, scanners and central shortcut. Select it on the home screen; hosts can change it in the lobby before every match. Changing arena clears human readiness.
- Sunstone Rush: exactly one rare 160-value, 10-weight treasure appears 38 seconds into the standard match, tracked on the minimap. Rival raiders can contest or steal it; only extraction banks its value.
- Browser minimap, pickup value feedback, Sunstone tracking, improved ability effects, and warm temple visuals.
- Same controls, room codes, local cosmetic progress, Node launch process and original arena.

## Controls
PC: WASD/arrows, Space to shove, E for power-up, F near a switch. Touch: drag the left play area, use buttons on the right. Automatically pick up loot if capacity permits.
- Loot value and carrying weight matter. A full bag slows movement.
- Shove an opponent at short range to spill some loot; cooldown and immunity prevent repeated stun-locks.
- Shield blocks a shove (or scanner hit), Dash boosts speed, Magnet expands pickup radius.
- Security scanners visibly warn before activating.
- Activate a nearby green switch to briefly lock/reopen the center shortcut.
- Hold inside a green extraction zone for approximately 1.35 seconds with loot to bank it and spectate.
- Gate A closes at 0:10; Gate B remains open until match end.
- Highest successfully extracted value wins; early extraction breaks ties. Unextracted bags do not count.
- At results, the host returns everyone to the rematch lobby.

## Run tests
From the project folder:
    npm test

The tests use the Node test runner and real independent HTTP agents; no third-party dependencies. The server runs on an ephemeral test port. Server session and rewards are authoritative **for the current match**, not long-term production account balances.

## Unity Android client
The Unity/ folder is a separate client project. It connects to the SAME Node server as the browser.
1. Install Unity Hub and Unity 6.0 LTS (project version 6000.0.58f1 or compatible patch). Add Android Build Support, Android SDK & NDK Tools, OpenJDK.
2. In Unity Hub select Add project from disk → LootLockdown_v021/Unity (contains Assets, Packages, ProjectSettings).
3. Import, then click Loot Lockdown → 01 - Set up client if necessary. Setup creates and opens the runtime scene.
4. Set landscape Game view (16:9) and press Play. Enter http://localhost:8080 for editor/local PC, or http://YOUR_PC_IPV4:8080 for a development Android build on the same Wi-Fi.
5. If input does not work, select Input Manager (Old) or Both under Player Settings → Active Input Handling and restart.
6. Test Unity-to-browser private room interoperability. Verify compile, movement, score, shove, extraction and rematch before building.
7. Select Loot Lockdown → 02 - Build Android development APK. For release after testing, use 03 - Build Android AAB and a properly configured HTTPS server.
8. Apply Assets/Art/AppIcon.png through Android Player Settings. Replace com.independentstudio.lootlockdown with your unique package name, configure signing privately.

Unity source uses UnityWebRequest and HTTP JSON snapshots rather than Netcode/Relay, so no networking package or account is needed for LAN testing. Unity development HTTP is allowed only in development builds; production HTTPS required. No APK/AAB has been generated here.

## Public internet deployment
Server code supports real HTTP network clients, and Dockerfile is included. You still need a running public HTTPS host with persistent process and configuration. The v0.2.1 public beta was deployed and tested by the owner; v0.3 is a local tested update awaiting deployment. See docs/DEPLOYMENT.md and do not expose the basic LAN HTTP service to the open internet without TLS, authentication and abuse protections.

## Included and pending
- Code: authoritative game simulation, room codes/ready/start, two-to-six human slots, practice CPUs, treasure value/weight, collection/drop/shove, shield/dash/magnet, scanner hazards, switch and extraction gates, synchronized timer, results/rematch, web renderer/UI, six local cosmetic colours, sound, Unity client source, developer icon, test and setup documentation.
- Pending: actual Unity compile/Android device and browser interaction QA; dedicated online hosting; production identities/persistence/security; real matchmaking/friend accounts; Duo and additional maps; polished 3D animations, richer effects, true device profiling; AdMob/Firebase/IAP configuration and Play Store release.
- Browser practice uses the local Node server with CPU opponents, not a standalone HTML or fully offline Unity release. The game has no actual ads or purchases.

See docs/QA.md for all 20 passing tests and precise limitations, and docs/V0.2_CHANGELOG.md for beta playtest priorities.
