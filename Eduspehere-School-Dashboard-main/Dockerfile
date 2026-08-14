FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_PROD_API_URL
ARG VITE_STUDENT_PORTAL_URL
ARG VITE_ENV=production

ENV VITE_PROD_API_URL=${VITE_PROD_API_URL}
ENV VITE_STUDENT_PORTAL_URL=${VITE_STUDENT_PORTAL_URL}
ENV VITE_ENV=${VITE_ENV}

RUN npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
