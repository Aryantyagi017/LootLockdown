FROM node:24-alpine
WORKDIR /app
COPY server ./server
COPY web ./web
COPY package.json ./
ENV PORT=8080 HOST=0.0.0.0
EXPOSE 8080
USER node
CMD ["node","server/index.js"]
