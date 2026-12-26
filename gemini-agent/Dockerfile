FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3002 HOST=0.0.0.0
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY deploy-entrypoint.sh ./deploy-entrypoint.sh
RUN sed -i 's/\r$//' deploy-entrypoint.sh && chmod +x deploy-entrypoint.sh
USER node
EXPOSE 3002
ENTRYPOINT ["/app/deploy-entrypoint.sh"]
