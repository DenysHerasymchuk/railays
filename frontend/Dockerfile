FROM node:24-alpine AS build
WORKDIR /app
# Same pnpm as the lockfile was written with.
RUN npm install -g pnpm@12.23.0
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --allow-build=esbuild
COPY . .
# The browser calls the API at this address, so it must be reachable from the host.
ARG VITE_API_URL=http://127.0.0.1:3000
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
