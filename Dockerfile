# Use lightweight Node image
FROM node:18-slim

# Create working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --production

# Copy app files
COPY . .

# Expose the port
EXPOSE 80

# Start the addon

CMD ["node", "server.js"]
