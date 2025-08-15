FROM node:18

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm@8.15.4

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --prod
RUN pnpm add framer-motion recharts @radix-ui/react-tabs

# Install dependencies with pnpm
RUN pnpm install --frozen-lockfile

# Install additional dependencies if needed
RUN pnpm add react-hot-toast framer-motion recharts

# Copy the rest of the application code
COPY . .

# Expose the port
EXPOSE 5173

# Start the application in development mode
CMD ["pnpm", "run", "dev"]