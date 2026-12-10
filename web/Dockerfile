FROM node:20-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
# service addresses inside the Docker network (used by the Next.js rewrites at build time)
ENV AUTH_SERVICE_URL=http://auth-service:4001 \
    RESTAURANT_SERVICE_URL=http://restaurant-service:4002 \
    MENU_SERVICE_URL=http://menu-service:4003 \
    NOTIFICATION_SERVICE_URL=http://notification-service:4004
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD node -e "fetch('http://localhost:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npm", "start"]
