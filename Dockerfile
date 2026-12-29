# MatriRaksha Copilot — production Node container
FROM node:24-slim

WORKDIR /app

# Install production dependencies (pg)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy runtime files
COPY src/ ./src/

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

# Non-root user provided by official node image
USER node

CMD ["node", "src/server.js"]
