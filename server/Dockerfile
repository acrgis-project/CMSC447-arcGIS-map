FROM node:22-alpine
WORKDIR /server
COPY package*.json ./
RUN npm ci
COPY . .
RUN mkdir -p /server/photos && chown node:node /server/photos
USER node
CMD ["npm", "run", "dev"]
