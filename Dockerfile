FROM node:22-alpine
WORKDIR /app
COPY package.json index.js data.json ./
USER node
ENTRYPOINT ["node", "index.js"]
