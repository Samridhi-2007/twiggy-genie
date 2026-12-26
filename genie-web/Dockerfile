FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV VITE_COMMERCE_API_URL=/api VITE_GENIE_AGENT_URL=/genie-api
RUN npm run build

FROM nginx:1.28-alpine
ENV PORT=10000
COPY --from=build /app/dist /usr/share/nginx/html
COPY deploy/default.conf.template /etc/nginx/templates/default.conf.template
EXPOSE 10000
