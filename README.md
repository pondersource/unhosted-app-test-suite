# Unhosted app test suite

Shared real-backend and real-host browser acceptance infrastructure. App repositories own their builds and assertions; this repository owns host versions, provisioning and CI mechanics.

## Atomic Drive (first consumer: Inspektor)

Call the reusable Atomic workflow with the name of the uploaded bundle artifact, the bundle filename, and the path to an app-specific Playwright spec. The spec runs in the pinned Atomic Server E2E harness, using its real production frontend, server, fresh drive and iframe RPC. No mock host. The initial workflow builds from source; the next step is a prebuilt Docker Hub image.

## Roadmap

Nextcloud host, standalone remoteStorage, Solid, NextGraph, LWS and Atomic, then cloud-provider test accounts and IPFS/atproto as supported. Keep simulated tests separate. Never bake credentials into images. Publish tested immutable image tags to Docker Hub; reuse upstream images where appropriate.

## Stand-in for rs.js

[rs-stub](rs-stub) replaces rs.js in the browser tests of the apps, so most of them need no storage server. The apps carry a copy of [rs-stub/kit](rs-stub/kit); its [README](rs-stub/kit/README.md) says how to use it. `npm ci && npx playwright install chromium && npm test` in `rs-stub` runs the same steps on the stand-in and on the real rs.js, and compares the answers.
