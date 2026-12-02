FROM rust:1.90.0-bookworm AS build
RUN apt-get update && apt-get install -y --no-install-recommends git clang libclang-dev libssl-dev pkg-config && rm -rf /var/lib/apt/lists/*
WORKDIR /src
ARG NEXTGRAPH_REV=05cfe6c4102710b4769c267caa5bfc34df10395b
RUN git init && git remote add origin https://git.elfaconsortium.eu/ELFA/nextgraph.git && git fetch --depth 1 origin "$NEXTGRAPH_REV" && git checkout --detach FETCH_HEAD && test "$(git rev-parse HEAD)" = "$NEXTGRAPH_REV"
RUN mkdir -p app/shell/dist-web engine/broker/auth/dist
ENV CARGO_BUILD_JOBS=2 CARGO_PROFILE_DEV_DEBUG=0 CXXFLAGS="-g0 -O0"
RUN cargo build --locked -p ngd
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libssl3 ca-certificates libstdc++6 && rm -rf /var/lib/apt/lists/* && useradd --create-home broker
COPY --from=build /src/target/debug/ngd /usr/local/bin/ngd
USER broker
WORKDIR /home/broker
ENTRYPOINT ["/usr/local/bin/ngd"]
