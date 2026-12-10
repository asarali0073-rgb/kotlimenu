FROM node:20-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY common ./common
COPY restaurant-service ./restaurant-service
ENV NODE_ENV=production
EXPOSE 4002
4003
HEALTHCHECK --interval=20s --timeout=5s --start-period=30s CMD node -e "fetch('http://localhost:4002
4003/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "restaurant-service/index.js"]
