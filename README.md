# AI Council — Multi-Agent Workspace

AI Council lets OpenAI, Gemini, and Claude work on the same problem in three modes:
- **Collaborative**: independent first-pass answers, then shared review and synthesis.
- **Debate**: independent answers followed by bounded critique rounds and a final synthesis.
- **Delegation**: OpenAI plans subtasks; Gemini and Claude work on assigned subtasks; OpenAI integrates.

It also includes Firebase Authentication, Firestore persistence, project memory, decision records, per-run provider status/usage, and a responsive dark UI.

> This is a complete runnable MVP foundation, not a claim of production certification. You must supply your own API keys and Firebase project credentials, run the build/tests in your environment, and review security/billing settings before public deployment.

## Requirements
- Node.js 20+
- Firebase project with Email/Password Authentication and Cloud Firestore
- OpenAI, Gemini, and Anthropic API keys

## Structure
```text
ai-council/
├── apps/
│   ├── server/       # Express API, provider adapters, orchestration, Firestore
│   └── web/          # React + Vite frontend
├── firestore.rules
├── render.yaml
└── README.md
```

## Local setup

### 1) Firebase
1. Create a Firebase project.
2. Enable Authentication → Email/Password.
3. Create a Cloud Firestore database.
4. Register a Web App and copy its config into `apps/web/.env`.
5. For local backend access, create a Firebase service-account key and set `GOOGLE_APPLICATION_CREDENTIALS` to its local path. Never commit that file.
6. Deploy `firestore.rules` using Firebase CLI or the Firebase Console.

### 2) Environment
Copy:
- `apps/server/.env.example` → `apps/server/.env`
- `apps/web/.env.example` → `apps/web/.env`

Fill the API keys, model IDs, Firebase project ID, and Firebase web config. Model availability depends on your provider account and region.

### 3) Install and run
From the repository root:
```bash
npm install
npm run dev
```
Web: http://localhost:5173  
API: http://localhost:8080

Build:
```bash
npm run typecheck
npm run build
```

## Render deployment
`render.yaml` defines a Node web service for the API. Configure its environment variables in Render. For Firebase Admin on Render, use a supported secret file for the service-account JSON and set `GOOGLE_APPLICATION_CREDENTIALS` to that mounted path, or use another secure credential injection method. Do not paste service-account JSON into source code.

Deploy the frontend separately (Firebase Hosting, Vercel, or static hosting). Set `VITE_API_URL` to the deployed API URL, and configure Firebase web values at build time.

## Security notes
- Provider keys are only read by the server.
- Every API route except `/health` requires a Firebase ID token.
- Firestore records are scoped to the authenticated user in API code and rules.
- Never commit `.env`, service-account JSON, or private keys.
- Add rate limiting, quotas, billing alerts, abuse monitoring, and stricter operational controls before exposing this publicly.
- The default per-run budget controls are intentionally conservative and should be tuned to provider pricing and use case.

## API
- `GET /health`
- `POST /api/council/run`
- `GET /api/conversations`
- `POST /api/conversations`
- `GET /api/conversations/:id`
- `POST /api/projects`
- `GET /api/projects`
- `GET /api/projects/:id/memory`
- `POST /api/projects/:id/memory`
- `DELETE /api/projects/:id/memory/:memoryId`
- `POST /api/projects/:id/decisions`

All `/api/*` endpoints require `Authorization: Bearer <Firebase ID token>`.

## Current limitations
- Responses are returned when the run finishes; streaming is not included in this first complete baseline.
- Uploaded file ingestion, vector search, team workspaces, subscription billing, and automated provider cost reconciliation are extension points.
- Token usage and cost are estimates where providers return token counts; exact billing should be reconciled against provider dashboards.
