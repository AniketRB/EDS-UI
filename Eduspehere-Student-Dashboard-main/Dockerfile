FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_BASE_PROD_API_URL
ARG VITE_SCHOOL_APP_URL
ARG VITE_ENV=production

ENV VITE_BASE_PROD_API_URL=${VITE_BASE_PROD_API_URL}
ENV VITE_SCHOOL_APP_URL=${VITE_SCHOOL_APP_URL}
ENV VITE_ENV=${VITE_ENV}

RUN npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

