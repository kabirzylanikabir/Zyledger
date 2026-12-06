FROM node:22-alpine

WORKDIR /app

RUN apk add --no-cache nginx

COPY package*.json ./

RUN npm ci

COPY . .

COPY nginx.conf /etc/nginx/http.d/default.conf

EXPOSE 8080

CMD ["sh", "-c", "npm run build && nginx -g 'daemon off;'"]