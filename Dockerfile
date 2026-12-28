# MatriRaksha Copilot — Cloud Run container (zero runtime npm dependencies)
FROM node:24-slim

WORKDIR /app

# Copy only runtime files
COPY package.json ./
COPY src/ ./src/

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

# Non-root user provided by official node image
USER node

CMD ["node", "src/server.js"]
