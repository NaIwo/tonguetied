# Reads texts aloud, see server.ts. Debian, as the library is built for glibc.
FROM node:24-bookworm-slim AS model
RUN apt-get update && apt-get install -y --no-install-recommends bzip2
ADD --checksum=sha256:82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427 \
	https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2 \
	/model.tar.bz2
RUN mkdir /model && tar -xjf /model.tar.bz2 -C /model --strip-components=1 --no-same-owner

FROM node:24-bookworm-slim AS packages
WORKDIR /voice
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

FROM node:24-bookworm-slim
RUN apt-get update \
	&& apt-get install -y --no-install-recommends lame \
	&& rm -rf /var/lib/apt/lists/*
WORKDIR /voice
# One of the two is there, and the library looks for its own parts in it.
ENV LD_LIBRARY_PATH=/voice/node_modules/sherpa-onnx-linux-x64:/voice/node_modules/sherpa-onnx-linux-arm64
COPY --from=model /model /model
# LICENSE is about the code. The model itself has rules for its use, which go wherever it goes.
COPY LICENSE-MODEL /model/
COPY --from=packages /voice/node_modules ./node_modules
COPY package.json program.ts server.ts service.ts sound.ts ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --start-interval=1s \
	CMD ["node", "-e", "fetch('http://127.0.0.1:8080/health').then(({ ok }) => process.exit(ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.ts"]
