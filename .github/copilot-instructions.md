# Interview Preparation Platform - Project Instructions

## Project Overview
Full-stack web application for interview preparation with audio/video recording, simulated AI analysis, and professional dashboard for tracking performance.

## Stack
- **Frontend**: Next.js 14+ with React, TypeScript, Tailwind CSS
- **Backend**: Express.js with Node.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT-based with bcrypt hashing
- **File Storage**: Local uploads (expandable to cloud)
- **UI Framework**: Shadcn/ui components on top of Tailwind CSS

## Project Structure
```
mini_proj2/
├── frontend/               # Next.js application
│   ├── src/app/           # App router directory
│   ├── src/components/    # Reusable components
│   ├── src/lib/          # Utilities and helpers
│   └── package.json
├── backend/               # Express application
│   ├── src/controllers/  # Route controllers
│   ├── src/models/       # Database models
│   ├── src/routes/       # API routes
│   ├── src/middleware/   # Express middleware
│   ├── src/services/     # Business logic
│   ├── src/analysis/     # AI analysis simulation layer
│   └── package.json
└── docker-compose.yml     # MongoDB + services orchestration
```

## Key Features
1. User Authentication (Signup/Login)
2. Audio/Video Recording & Upload
3. Simulated Analysis Engine (ready for AI integration)
4. Performance Dashboard
5. Session History & Analytics
6. Professional Modern UI

## AI Integration Readiness
The analysis module is structured to accept real AI models:
- `services/analysis/audioAnalysis.ts`
- `services/analysis/videoAnalysis.ts`
- `services/analysis/feedbackGenerator.ts`

These functions currently return simulated results but are designed to integrate actual ML/AI solutions.

## Development Workflow
1. Initialize frontend with Next.js
2. Initialize backend with Express
3. Set up MongoDB connection
4. Implement authentication flow
5. Create core UI pages and components
6. Implement recording/upload features
7. Build analysis simulation layer
8. Create dashboard and session management
9. Add professional styling and animations
10. Test end-to-end workflow
