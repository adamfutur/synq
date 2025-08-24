# Synq - AI-Powered Social Media Platform

## Overview

Synq is a modern full-stack social media platform that focuses on AI-powered compatibility matching to help users form meaningful connections through friendship and romantic relationships. The platform combines traditional social media features (posts, feeds, messaging) with intelligent matching algorithms that analyze shared interests to calculate compatibility scores. Built as a prototype web application, Synq features a sleek dark-themed UI with neon accents and provides the foundation for future AI enhancements.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The client uses React with TypeScript and Vite as the build tool. The UI is built with shadcn/ui components providing a consistent design system with Tailwind CSS for styling. The application follows a modern React patterns approach:
- **Routing**: Uses Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state management and caching
- **Authentication**: Context-based auth provider with protected routes
- **Styling**: Tailwind CSS with custom dark theme and neon color palette
- **Component Library**: Radix UI primitives with custom shadcn/ui component wrappers

### Backend Architecture
The server is built with Express.js and TypeScript, following a RESTful API design:
- **Authentication**: Passport.js with local strategy using session-based authentication
- **Password Security**: Scrypt hashing with salt for secure password storage
- **Session Management**: Express-session with configurable storage backends
- **API Structure**: Organized routes for posts, users, messages, matches, and authentication
- **Error Handling**: Centralized error handling middleware with proper HTTP status codes

### Data Storage Architecture
The application uses PostgreSQL as the primary database with Drizzle ORM for type-safe database operations:
- **Schema Design**: Normalized database with tables for users, posts, likes, comments, messages, matches, and communities
- **ORM Integration**: Drizzle ORM with Zod schema validation for runtime type checking
- **Database Connection**: Neon Database serverless PostgreSQL for production deployment
- **Migrations**: Drizzle Kit for database schema migrations and version control

### Authentication and Authorization
Session-based authentication system with the following features:
- **User Registration**: Email and username validation with secure password hashing
- **Login System**: Username/password authentication with session persistence
- **Route Protection**: Client-side protected routes that redirect unauthenticated users
- **Session Storage**: Configurable session storage with support for PostgreSQL session store

### Matching Algorithm Architecture
Simple compatibility scoring system based on shared interests:
- **Interest Matching**: Calculates compatibility percentage based on common interests between users
- **Synq Score**: Dynamic scoring system that represents overall user compatibility potential
- **Match Suggestions**: Algorithm to suggest potential friends and romantic partners
- **Community Formation**: Auto-generation of micro-communities when users share interests

### Real-time Features Architecture
Foundation for real-time communication:
- **Message Storage**: Database schema supports private messaging between users
- **Chat Interface**: React components ready for Socket.io integration
- **Notification System**: UI components prepared for real-time notifications
- **WebSocket Ready**: Architecture supports future WebSocket implementation for live messaging

### Component Architecture
Modular component system organized by feature:
- **Layout Components**: Sidebar navigation with responsive design
- **Feed Components**: Post creation, post cards, and social interaction features  
- **Messaging Components**: Chat interface and conversation management
- **Matching Components**: Compatibility scoring display and match cards
- **Community Components**: Community discovery and management interfaces
- **Authentication Components**: Login, registration, and profile management forms

## External Dependencies

### Core Framework Dependencies
- **React 18**: Frontend framework with TypeScript support
- **Express.js**: Node.js web application framework for the backend API
- **Vite**: Frontend build tool with fast development server and optimized production builds
- **TypeScript**: Static type checking across the entire application stack

### Database and ORM
- **PostgreSQL**: Primary relational database (via Neon Database serverless)
- **Drizzle ORM**: Type-safe database toolkit with schema management
- **Drizzle Kit**: Database migration and introspection tooling

### Authentication and Security
- **Passport.js**: Authentication middleware with local strategy support
- **Express Session**: Session management with configurable storage backends
- **Connect PG Simple**: PostgreSQL session store for production deployment
- **Node.js Crypto**: Built-in cryptographic functions for password hashing

### UI and Styling
- **Tailwind CSS**: Utility-first CSS framework with custom theming
- **Radix UI**: Unstyled, accessible UI primitives for complex components
- **Shadcn/ui**: Pre-built component library built on Radix UI primitives
- **Lucide React**: Icon library for consistent iconography
- **Class Variance Authority**: Utility for managing component variants

### State Management and Data Fetching
- **TanStack React Query**: Server state management, caching, and synchronization
- **Wouter**: Lightweight client-side routing library
- **React Hook Form**: Form state management with validation
- **Hookform Resolvers**: Integration between React Hook Form and schema validation

### Development and Build Tools
- **ESBuild**: Fast JavaScript bundler for production server builds
- **PostCSS**: CSS processing with Tailwind CSS integration
- **Autoprefixer**: Automatic vendor prefixing for CSS
- **TSX**: TypeScript execution environment for development server

### Utility Libraries
- **Date-fns**: Modern date utility library for formatting and manipulation
- **Zod**: Schema validation library with TypeScript integration
- **Clsx/Tailwind Merge**: Utility functions for conditional CSS class management
- **Nanoid**: Unique ID generator for various application needs