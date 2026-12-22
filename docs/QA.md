# Verification report — MVP v0.3.0

## Executed tests (Node 24)
20 tests passed, no failures:
1. Host and ready requirements, two-real-player minimum, six-player room cap.
2. Exclusive authoritative pickup, speed normalization, client value manipulation rejected, tokens absent in other players' snapshots.
3. Shove spilling, cooldown, repeated-shove immunity, shield protection, dropped-loot victim exclusion.
4. Bag capacity, extraction, authoritative result ranking and rematch.
5. Six distinct spawns and reachable routes to both gates.
6. Host departure, transfer of lobby control, no fabricated winner.
7. Two independent HTTP agents created/joined one room with distinct tokens, moved and picked up loot, observed remote movement, successfully extracted, received identical authoritative results, returned to rematch lobby; invalid token rejected. Agents ran on the same machine through actual local network sockets, NOT separate physical phones or public internet.
8. Six independent real network sessions joined; seventh rejected; host transfer observed.
9. Controlled server encounter fixture: real network shove changed victim bag from 75 to 50, both clients agreed on dropped item, repeated action sequence did not duplicate drop.

10. Both arena layouts: six clear distinct spawns, valid nearby starter treasure, reachability to both extraction gates and the rare loot spawn.
11. Host-only arena selection, invalid map rejection, readiness reset, lockout during active match.
12. Sunstone single spawn, value/weight, carry, extraction and next-round reset on both maps.
13. Two independent local HTTP clients: host map selection and readiness reset; matching map geometry and authoritative rare-loot state.

14. Simulated two-thumb pointer inputs through actual browser client code: movement remains held, second pointer triggers shove/ability once, compatibility clicks do not duplicate actions, both actions confirmed by server state.
15. Shove miss acknowledgement and missing-power hint.

Network shove regression additionally checks the server-confirmed dash, remote dash state and per-player action acknowledgement.

16. Existing local profile coins, skin and statistics survive career migration.
17. Match receipts prevent repeated awards, level and mission bonuses are awarded once.
18. UTC reset and practice exclusion for multiplayer missions; disconnected results receive no award.
19. XP computed from server-observed actions, extraction, victory and Sunstone; practice half XP.
20. Mocked browser engine: career page, cosmetics navigation, progression results and duplicate snapshot protection.

Repeat with npm test.

## Web client verification
- JS syntax checks passed.
- HTTP server returned home, CSS, JS, progression.js, icon and health data successfully.
- Client script executed through home, lobby, match HUD, results with mocked DOM and @napi-rs/canvas renderer. Both arena debug frames rendered and visually inspected, including minimap and Sunstone marker. Optional repeat: install @napi-rs/canvas as development dependency and run node tools/render-smoke.cjs.
- An actual Chromium binary was unavailable for v0.3 testing. v0.2.1 live deployment and two online clients had been tested previously. Full CSS rendering, actual browser clicks, mobile touch, browser audio and device performance were not verified.

## Unity and native release
Unity Editor/Android SDK were not installed. Source/JSON structure checks passed, but compiler and editor scene generation did not run. Unity-to-browser networking, Android APK/AAB, touch controls, native audio, rendering, permission settings, mobile performance are unverified. Before release verify on Windows with the provided instructions. No native build, real public deployment, account registration, AdMob/Firebase/IAP integration or revenue is claimed.

## Known limitations and priorities
- Server simulation is authoritative; transport is JSON polling instead of optimized realtime streaming. Remote/high latency not measured; full snapshots can be bandwidth-heavy.
- Current room state and match results are ephemeral. Cosmetic balances are device-local demos, not secure real-world purchases. No leaderboard/account authentication persistence.
- Network validation is MVP-grade, not full anti-cheat or production security.
- Browser preview is 2.5D Canvas; Unity source implements procedural 3D models. Commercial visual polish, additional arenas, motion capture/advanced animation, proper onboarding, ability variations, public matchmaking/Duo/tournaments remain future work.
- Practice CPUs run on same server and are identified as bots. No internet needed if local Node server is already running, but no fully serverless practice mode.
- Core matches use two selectable arena layouts, with randomized treasure positions and timed scanners. No actual user retention evidence.
- No ads or monetization live; optional future release checklist supplied.
- Project title is provisional; availability unverified.

## First human beta test
1. Play with two friends in different browser tabs, then two phones on same trusted Wi-Fi. Verify both see same timer, positions, treasure, shoves, drops and result.
2. Test 3–6-player lobby, slow network, app background, host leaving, reconnect/room expiry.
3. Record actual human experience: round length, extraction percentage, rematch rate, unfair interactions, difficult navigation.
4. Tune loot distribution, carry penalties, shove cooldown, scanner and gate timing. A human playtest should decide whether the gameplay is genuinely engaging.
5. Compile Unity and test Unity-to-browser interoperability on real devices.
6. Deploy a secure test HTTPS server with approval and test actual geographically separate devices.
7. Only then integrate compliant ads, polish and prepare a Play Store beta.
