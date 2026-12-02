# NextGraph broker image
The ELFA db-app-runner build uses Rust 1.90.0 and the pinned ELFA fork revision 05cfe6c4102710b4769c267caa5bfc34df10395b. This image reproduces the Linux build without embedding wallet or auth UI assets. It is a broker-only candidate, not full standalone NextGraph acceptance infrastructure.

Run on a disposable Linux CI runner with host networking, matching the original loopback-only broker:
```sh
docker run --rm --network host test-nextgraph --base /home/broker/state --local 14400 --no-ipv6 --registration-open --save-key --save-config
```
The initial admin invitation is sensitive; never publish raw daemon logs or bake state into the image. A wallet fixture must handle the invitation privately. Keep open registration restricted to loopback. For ELFA, a future wrapper can mount the broker state and preserve the existing setup-invitation contract. For standalone apps, provide the compatible wallet UI and test real consent separately. The source must be reachable by CI and redistribution rights checked before publication.
