# NextGraph test image (not ready)
Use a real ngd broker and wallet, not a headless substitute for wallet consent.
Upstream source pinned for investigation: nextgraph-org/nextgraph-rs@f4ff2774b31f0eeac1353ed1ec2fdad0bf4b0b47.
The upstream Dockerfiles are development builds using old directory paths and unpinned clones. Do not publish these as a verified runtime.
Remaining: select a compatible released ngd binary (or build once centrally), configure registration/wallet origin and disposable identities, prove broker reconnect and consent, then publish an immutable image.
