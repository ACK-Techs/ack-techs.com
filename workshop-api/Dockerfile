FROM node:24-bookworm-slim

WORKDIR /app
RUN install -d -m 0700 -o node -g node /data \
    && install -m 0600 -o node -g node /dev/null /data/.keep
COPY auth.ts contract.ts db.ts http.ts questions.ts schema.sql ./

ENV NODE_ENV=production WORKSHOP_DB_PATH=/data/workshop.sqlite
USER node
EXPOSE 8080
CMD ["node", "http.ts"]
