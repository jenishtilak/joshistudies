FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY package.json server.js index.html ./
COPY css ./css
COPY js ./js
COPY data ./data
COPY fonts ./fonts
EXPOSE 3000
CMD ["node", "server.js"]
