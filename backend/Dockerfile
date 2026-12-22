FROM rust:1 AS build
WORKDIR /app
# Two build jobs keep memory use low on a laptop.
ENV CARGO_BUILD_JOBS=2
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release

FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/target/release/delay-api /usr/local/bin/delay-api
EXPOSE 3000
CMD ["delay-api"]
