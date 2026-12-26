# houser with jam rooms, for any host that runs containers. from the project's folder: docker build -f deploy/Dockerfile -t houser .
FROM node:24-alpine
WORKDIR /houser

COPY package.json ./
COPY config config/
COPY src src/
COPY docs/*.md docs/
COPY deploy/*.cjs deploy/

# pack the page now, so a small machine does not have to on the first visit.
RUN find src -type f -exec gzip -k -9 {} +

USER node
ENV PORT=8080
EXPOSE 8080
CMD ["node", "deploy/server.cjs"]
