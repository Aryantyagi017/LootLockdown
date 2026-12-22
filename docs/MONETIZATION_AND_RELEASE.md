# Monetization and Android release plan

Ads intentionally remain disabled in this multiplayer MVP. User asked ads after core gameplay validation; there is no fake ad playback or fake rewarded payment.

## Integration milestones
1. Verify Unity compilation, native build, online rooms and device performance.
2. Import the supported official Google Mobile Ads Unity SDK, using its official guide: https://developers.google.com/admob/unity/quick-start
3. Add applicable UMP consent flow before ad requests: https://developers.google.com/admob/unity/privacy
4. Configure official test app and ad-unit IDs (not real production IDs) and a separate production configuration.
5. Implement a result-screen optional rewarded cosmetic coin boost using legitimate reward callback; make reward transaction idempotent. Before real purchases or durable competitive rewards use server-validated persistence. Do not insert ads mid-round, while teammates wait to start, or before player has chance to participate. Apply an interstitial cap (e.g. after at least 4 completed matches, subject to user testing and ad policy).
6. If SDK is offline or reward fails, return to normal gameplay. No ad can alter extraction outcome, carry capacity, shove power, matchmaking or competitive leaderboard.
7. Test all SDK reward/failure/consent states on Android; use valid ads only after compliance review. No estimated revenue is guaranteed.
8. Optional cosmetic purchases require current Play Billing setup and verified purchase receipts. No pay-to-win.

## Publishing checklist
- Verify name/identity and unique application ID, sign release securely and prepare required store assets.
- Follow current Play Console target API, testing and account requirements.
- Run closed test: https://support.google.com/googleplay/android-developer/answer/14151465
- Complete data safety, privacy policy, content rating, target audience and ad disclosures accurately.
- Profile actual devices and test real room sessions between remote networks.
- Verify user experience, bugs and security before requesting production access.
- Publish only with developer permission after release checks.

## Privacy draft (development, not publication)
The MVP server receives player display names, transient random session identifiers, room membership, movement/action requests and temporary match data; connections necessarily have network metadata such as IP addresses. Local client storage contains preferences, cosmetic demo balances and basic match records. The provided server stores room data in memory, not an external account database. It does not intentionally send analytics, ad data or payment information in this default build. Real hosting providers may retain infrastructure logs. The developer must adapt disclosures to the actually deployed host, services, SDKs, retention, applicable law and contact information. This is only a development draft, not a verified legal policy.
