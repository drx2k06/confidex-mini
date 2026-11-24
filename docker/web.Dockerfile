FROM node:20-slim AS build
WORKDIR /app
COPY apps/web/package*.json ./
RUN npm install
COPY apps/web/ .
ARG VITE_API_BASE=http://localhost:8000/api
ARG VITE_WS_BASE=ws://localhost:8000/ws/security-events
ENV VITE_API_BASE=$VITE_API_BASE
ENV VITE_WS_BASE=$VITE_WS_BASE
RUN npm run build

FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
