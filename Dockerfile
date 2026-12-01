# Builds the Meirra MCP server from this repository, runs its tests, and runs it
# over stdio. It calls only the public Meirra API, with your own key:
#   docker build -t meirra-mcp .
#   docker run -i --rm -e MEIRRA_API_KEY meirra-mcp
FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --ignore-scripts --no-fund --no-audit
COPY src ./src
COPY test ./test
RUN npm test

FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/dist/src ./dist/src
USER node
CMD ["node", "dist/src/index.js"]
