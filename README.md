# Unhosted app test suite

Shared real-backend and real-host browser acceptance infrastructure. App repositories own their builds and assertions; this repository owns host versions, provisioning and CI mechanics.

## Atomic Drive (first consumer: Inspektor)

Call the reusable Atomic workflow with the name of the uploaded bundle artifact, the bundle filename, and the path to an app-specific Playwright spec. The spec runs in the pinned Atomic Server E2E harness, using its real production frontend, server, fresh drive and iframe RPC. No mock host. The initial workflow builds from source; the next step is a prebuilt Docker Hub image.

## Roadmap

Nextcloud host, standalone remoteStorage, Solid, NextGraph, LWS and Atomic, then cloud-provider test accounts and IPFS/atproto as supported. Keep simulated tests separate. Never bake credentials into images. Publish tested immutable image tags to Docker Hub; reuse upstream images where appropriate.
