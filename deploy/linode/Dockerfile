# Punchy runtime for the existing Linode. Build ON the Linode (see deploy.sh).
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx prisma generate && npm run build
ENV NODE_ENV=production PORT=3001 HOSTNAME=0.0.0.0
EXPOSE 3001
CMD ["npm", "run", "start", "--", "-p", "3001"]
