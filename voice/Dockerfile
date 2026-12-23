# Reads texts aloud, see server.ts. Debian, as the library is built for glibc.
FROM node:24-bookworm-slim AS model
RUN apt-get update && apt-get install -y --no-install-recommends bzip2
ADD --checksum=sha256:82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427 \
	https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2 \
	/model.tar.bz2
RUN mkdir /model && tar -xjf /model.tar.bz2 -C /model --strip-components=1 --no-same-owner \
	&& ls -laR /model

FROM node:24-bookworm-slim AS packages
WORKDIR /voice
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends lame && rm -rf /var/lib/apt/lists/*
WORKDIR /voice
# One of the two is there, and the library looks for its parts in it.
ENV LD_LIBRARY_PATH=/voice/node_modules/sherpa-onnx-linux-x64:/voice/node_modules/sherpa-onnx-linux-arm64
# With the licence it comes under.
COPY --from=model /model /model
COPY --from=packages /voice/node_modules ./node_modules
COPY package.json *.ts ./
USER node
EXPOSE 8080
CMD ["node", "server.ts"]
