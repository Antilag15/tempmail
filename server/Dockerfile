FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY src ./src

# Run unprivileged; SMTP listens on 2525 inside the container and
# docker-compose maps host port 25 -> 2525.
USER node
EXPOSE 3000 2525
CMD ["node", "src/index.js"]
