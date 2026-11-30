FROM node:24-alpine
WORKDIR /app
COPY package.json server.mjs build.mjs ./
COPY public ./public
RUN node build.mjs
ENV NODE_ENV=production PORT=3000 WEB_ROOT=dist
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
