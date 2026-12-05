FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci

# from quem???
COPY . .
RUN npm run build


#from mesmo?
FROM nginx:alpine AS nginx
COPY --from=build /app/dist/esteira-frontend/browser /usr/share/nginx/html
EXPOSE 80
