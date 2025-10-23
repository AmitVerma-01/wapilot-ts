# Express TypeScript Backend

A modern Express.js backend built with TypeScript, featuring comprehensive development tools and best practices.

## Features

- 🚀 **Express.js** with TypeScript
- 🔒 **Security** with Helmet and CORS
- 📝 **Logging** with Morgan
- 🎨 **Code Formatting** with Prettier
- 🔍 **Linting** with ESLint
- 🪝 **Git Hooks** with Husky
- ⚡ **Fast Runtime** with Bun
- 🛡️ **Type Safety** with TypeScript
- 📦 **Validation** with Zod

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) (recommended) or Node.js 18+
- Git

### Installation

1. Clone the repository
2. Install dependencies:

   ```bash
   bun install
   ```

3. Copy environment variables:

   ```bash
   cp .env.example .env
   ```

4. Start development server:
   ```bash
   bun run dev
   ```

The server will start on `http://localhost:3000`

## Available Scripts

- `bun run dev` - Start development server with hot reload
- `bun run build` - Build for production
- `bun run start` - Start production server
- `bun run lint` - Run ESLint
- `bun run lint:fix` - Fix ESLint issues
- `bun run format` - Format code with Prettier
- `bun run format:check` - Check code formatting
- `bun run type-check` - Run TypeScript type checking

## API Endpoints

- `GET /` - API information
- `GET /api/health` - Health check
- `GET /api/hello` - Hello world endpoint

## Project Structure

```
src/
├── index.ts              # Main application entry
├── middleware/           # Express middleware
│   └── errorHandler.ts   # Global error handler
├── routes/              # API routes
│   └── index.ts         # Main routes
└── types/               # TypeScript type definitions
    └── index.ts         # Common types
```

## Development Tools

### Code Quality

- **ESLint**: Linting with TypeScript support
- **Prettier**: Code formatting
- **Husky**: Git hooks for pre-commit checks
- **lint-staged**: Run linters on staged files

### Git Hooks

Pre-commit hooks automatically:

- Run ESLint and fix issues
- Format code with Prettier
- Run type checking

## Environment Variables

Copy `.env.example` to `.env` and configure:

```env
PORT=3000
NODE_ENV=development
```

## Production Deployment

1. Build the application:

   ```bash
   bun run build
   ```

2. Start production server:
   ```bash
   bun run start
   ```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## License

MIT
