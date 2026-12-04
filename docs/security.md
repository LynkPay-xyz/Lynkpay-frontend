# Security controls

- Payment creation and commitment send hashes to the backend. Creation secrets come from `crypto.getRandomValues` and are hashed using Web Crypto SHA-256.
- The claim URL carries an unpadded base64url fragment. The browser consumes it into memory and replaces the history entry with the fragment-free URL. Refresh recovery starts from the original private link. The sender’s copy is retained in tab memory until expiry or tab close.
- Browser persistence covers payment references, optional descriptions, known recipients, transaction hashes, deadlines, and display preferences. A claim secret or signed envelope must never enter browser storage or application logs.
- The configured RPC learns the secret when simulating a mature reveal. The Rust reveal endpoint receives a signed XDR envelope containing the secret. Keep bodies out of upstream proxy logs, debugging tools, tracing payloads, and telemetry. Never add analytics that capture URLs, canvas contents, forms, or transaction envelopes.
- Freighter controls signing credentials. LynkPay uses public account addresses and requests authorization for narrowly scoped transactions. The configured backend and RPC are trusted deployment dependencies.
- The app applies a no-referrer policy, frame embedding protection, MIME sniffing prevention, and sensitive route cache controls. Serve HTTPS for Web Crypto, clipboard interactions, and production wallet security.
- A copied link, exported QR, browser extension, clipboard tool, or messaging service may retain enough information to claim a payment. Only share the private link with the intended recipient.
