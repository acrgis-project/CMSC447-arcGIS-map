FROM node:22-alpine
WORKDIR /server
COPY package*.json ./
RUN npm ci
COPY . .
USER node
CMD ["npm", "run", "dev"]
