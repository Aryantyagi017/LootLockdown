# Multiplayer deployment and security

## Architecture decision
The MVP uses a single long-running Node 20+ process and authoritative server simulation (~30 ticks/s), with browser/Unity clients submitting bounded movement/action requests and receiving snapshots approximately 8–11 times/s plus round-trip latency. The server, not clients, determines ownership, loot, collisions, powers, score, extraction and results. Each human session has its own random token. There is no player-host simulation advantage or host migration requirement; lobby control can transfer to a remaining participant.

This was selected instead of a paid realtime networking SDK because the authoring environment has no Unity Editor, package downloads or managed-service credentials. The real transport was tested via separate HTTP agents. It is an appropriate first LAN MVP, not an optimized global real-time networking stack. Full snapshots, polling and lack of client-side prediction mean distant players may notice latency and traffic. Replace with delta/quantized snapshots and a production real-time transport/prediction after measuring.

## Local server
    node server/index.js
Environment variables: HOST (default 0.0.0.0), PORT (default 8080).
Restrict to loopback with HOST=127.0.0.1 when no LAN testing is needed.
Use trusted LAN only for plain HTTP; keep tokens private.

## Optional container
    docker build -t loot-lockdown .
    docker run --rm -p 127.0.0.1:8080:8080 loot-lockdown
This loopback binding is suitable behind an HTTPS reverse proxy on the same host. For a trusted LAN only, bind an appropriate private interface. Docker build requires access to the base image registry; not run in authoring environment.

## Internet hosting (future, requires user approval and a hosting account)
- Select a provider supporting persistent Node processes or containers, not a static hosting service or stateless short-lived function.
- Estimate CPU/RAM/egress from real six-client profiling. Hosting, traffic and domain costs vary; no provider cost is promised. Local hosting is free of service subscriptions but still uses your own device and network.
- Route one HTTPS origin to the Node server (port 8080 internally). Use valid TLS; do not bypass certificate verification. Keep raw HTTP inaccessible publicly. Example architecture: HTTPS reverse proxy → private Node process.
- Start the process using a supervisor, configure health checks at /api/health, restart policy and resource limits. Do not allow scale-out without shared/partitioned room state: current rooms are in process memory.
- Set browser URL to HTTPS deployment domain; set Unity server URL to same HTTPS origin. Share invite links from that origin or share code. Test between two devices on genuinely different networks before calling internet multiplayer verified.
- Do not expose a development server via router port-forwarding, unauthenticated arbitrary admin endpoints, or transport without encryption.
- Production requirements: authenticated player identity, moderation if user-generated content is added, persistent progress verified on server, robust abuse prevention, origin review, capacity and per-identity quotas, logging with token redaction, metrics, secure service configuration, updated dependencies, privacy policy, graceful upgrades, penetration testing.
- The MVP tokens expire on disconnection/inactivity and rooms are ephemeral. Never use match tokens as long-term accounts. In-memory progress is destroyed on process restart. Cosmetic coins in clients are local demonstration balances and should not be treated as secure purchased currency.
- Node server has request limits and authoritative validations for local testing; these are not a full anti-cheat/security audit.

No external hosting account has been accessed, charged or deployed.
