FROM node:24-alpine

RUN apk add --no-cache python3 make g++ sqlite-dev libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma generate

EXPOSE 3000
CMD ["sh", "-c", "npm run db:deploy && npm run db:seed && npm run dev -- --hostname 0.0.0.0"]
