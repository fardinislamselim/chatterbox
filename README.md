# Chatterbox

Real-time group chat backend API built with Express, TypeScript, Socket.io, Prisma, and MongoDB.

## Features

- **JWT Authentication**: User registration, login, and protected profile retrieval (`bcryptjs` password hashing + `jsonwebtoken`).
- **Group Management**: Create groups with generated invite codes, join via invite code, rename/update, delete, transfer admin ownership, leave groups, and remove members.
- **Real-Time Messaging**: Authenticated Socket.io rooms per group (`group:<groupId>`), live message broadcasting (`message:new`), and system messages on membership changes.
- **Cursor-Based Message Pagination**: Retrieve message history with `cursor` and `limit` query parameters.
- **Typing Indicators**: `typing:start` and `typing:stop` events broadcasting `typing:update` to everyone in the group room except the typer (with automatic cleanup on room leave or disconnect).
- **Multi-Connection Presence Tracking**: In-memory socket store (`socket.store.ts`) tracking active socket IDs per user so `presence:update` marks a user offline only after their last open connection closes.
- **Request Validation & Error Handling**: Zod schema validation across REST endpoints and Socket.io payloads, plus centralized error formatting.

## Tech Stack

- **Runtime & Language**: Node.js, TypeScript (`NodeNext` ESM)
- **Web Framework**: Express 5
- **Real-Time**: Socket.io 4
- **Database & ORM**: MongoDB + Prisma
- **Validation & Auth**: Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`

## Project Structure

```text
chatterbox/
├── .gitignore
├── README.md
└── backend/
    ├── .env.example
    ├── package.json
    ├── tsconfig.json
    ├── prisma/
    │   └── schema.prisma
    └── src/
        ├── app.ts
        ├── server.ts
        └── app/
            ├── config/
            │   └── index.ts
            ├── constants/
            │   └── index.ts
            ├── error/
            │   ├── AppError.ts
            │   └── handleZodError.ts
            ├── helpers/
            │   └── jwtHelpers.ts
            ├── interface/
            │   └── index.ts
            ├── middleware/
            │   ├── auth.ts
            │   ├── globalErrorHandler.ts
            │   ├── notFound.ts
            │   └── validateRequest.ts
            ├── module/
            │   ├── auth/
            │   ├── group/
            │   └── message/
            ├── routes/
            │   └── index.ts
            ├── shared/
            │   └── prisma.ts
            └── utils/
                ├── catchAsync.ts
                ├── sendResponse.ts
                ├── socket.store.ts
                └── socket.ts
```

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** running as a replica set (required by Prisma MongoDB connector for transactions such as admin transfer)

## Setup Instructions

1. **Navigate to the backend directory:**

   ```bash
   cd backend
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure environment variables:**

   Create a `.env` file in `backend/` by copying `.env.example`:

   ```bash
   cp .env.example .env
   ```

   Update `.env` with your MongoDB connection string, JWT secret, and client URL.

4. **Generate Prisma client and push schema to MongoDB:**

   ```bash
   npm run prisma:generate
   npm run prisma:push
   ```

5. **Run the server:**

   - **Development (watch mode with `tsx`):**

     ```bash
     npm run dev
     ```

   - **Production build & start:**

     ```bash
     npm run build
     npm start
     ```

### Available Scripts (`backend/package.json`)

| Script | Command | Description |
| --- | --- | --- |
| `dev` | `tsx watch src/server.ts` | Start the development server with file watching |
| `build` | `tsc` | Compile TypeScript sources into `backend/dist/` |
| `start` | `node dist/server.js` | Run the compiled production server |
| `prisma:generate` | `prisma generate` | Generate Prisma Client from `prisma/schema.prisma` |
| `prisma:push` | `prisma db push` | Push the Prisma schema indexes and collections to MongoDB |

## Environment Variables

Configure these in `backend/.env` (see `backend/.env.example`):

| Variable | Required | Example / Default | Description |
| --- | --- | --- | --- |
| `PORT` | Yes | `5000` | HTTP and Socket.io server port |
| `NODE_ENV` | No (defaults to `development`) | `development` | Runtime environment (`development`, `production`, etc.) |
| `DATABASE_URL` | Required in `production` | `mongodb://localhost:27017/chatterbox?replicaSet=rs0` | MongoDB connection URI used by Prisma |
| `JWT_SECRET` | Required in `production` | `replace-with-a-strong-random-secret` | Secret key used to sign and verify JWT access tokens |
| `JWT_EXPIRES_IN` | Yes | `7d` | JWT expiration duration (passed to `jsonwebtoken`) |
| `CLIENT_URL` | Yes | `http://localhost:3000` | Allowed CORS origin for Express and Socket.io |

## REST API Endpoints

All API routes are mounted under `/api`, except `/health`.

### Response Format

**Success Response:**

```json
{
  "success": true,
  "message": "Descriptive success message",
  "data": {}
}
```

**Error Response:**

```json
{
  "success": false,
  "message": "Error summary",
  "errorSources": [
    {
      "path": "fieldName",
      "message": "Detailed error message"
    }
  ]
}
```

> In `development` mode, error responses also include a `stack` field.

### Authentication Header

Protected endpoints require a Bearer JWT in the `Authorization` header:

```http
Authorization: Bearer <accessToken>
```

---

### Health Check

#### `GET /health`

Check server availability and runtime status.

- **Auth required:** No
- **Response (`200 OK`):**

```json
{
  "success": true,
  "message": "Server is healthy",
  "data": {
    "status": "ok",
    "environment": "development",
    "timestamp": "2026-12-05T12:00:00.000Z"
  }
}
```

---

### Auth (`/api/auth`)

#### `POST /api/auth/register`

Register a new user account and receive a JWT access token.

- **Auth required:** No
- **Request Body:**
  - `name` (`string`, required, 2–100 chars)
  - `email` (`string`, required, valid email, lowercased)
  - `password` (`string`, required, 6–100 chars)
  - `avatarUrl` (`string`, optional, valid URL)
- **Response (`201 Created`):**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "6751a1b2c3d4e5f60718293a",
      "name": "Alice",
      "email": "alice@example.com",
      "avatarUrl": null,
      "createdAt": "2026-12-05T12:00:00.000Z",
      "updatedAt": "2026-12-05T12:00:00.000Z"
    },
    "accessToken": "<jwt>"
  }
}
```

#### `POST /api/auth/login`

Authenticate an existing user and receive a JWT access token.

- **Auth required:** No
- **Request Body:**
  - `email` (`string`, required, valid email)
  - `password` (`string`, required)
- **Response (`200 OK`):** Returns `{ user, accessToken }` (without `password`).

#### `GET /api/auth/me`

Get the currently authenticated user's profile.

- **Auth required:** Yes
- **Response (`200 OK`):** Returns the authenticated user object (`id`, `name`, `email`, `avatarUrl`, `createdAt`, `updatedAt`).

---

### Groups (`/api/groups`)

All group endpoints require authentication.

#### `POST /api/groups`

Create a new chat group. The creator is automatically added as an `ADMIN` member with a unique 10-character `inviteCode`.

- **Request Body:**
  - `name` (`string`, required, 2–100 chars)
  - `description` (`string`, optional, max 500 chars)
- **Response (`201 Created`):** Returns the created group including `createdBy`, `members`, and `_count` (`members`, `messages`).

#### `GET /api/groups`

List all groups the authenticated user is a member of, ordered by `updatedAt` descending.

- **Response (`200 OK`):** Returns an array of groups with `createdBy`, current user's `members` entry (`role`, `joinedAt`), and `_count`.

#### `POST /api/groups/join`

Join an existing group using its invite code. Emits a `SYSTEM` `message:new` event (`"<name> joined the group"`) to the group room.

- **Request Body:**
  - `inviteCode` (`string`, required, 4–32 chars)
- **Response (`200 OK`):** Returns the full group details.

#### `GET /api/groups/:groupId`

Get full details for a group (members-only).

- **Path Params:** `groupId` (24-char MongoDB ObjectId)
- **Response (`200 OK`):** Returns group details with `createdBy`, ordered `members`, and `_count`.

#### `PATCH /api/groups/:groupId`

Update a group's name and optional description (`ADMIN` only).

- **Path Params:** `groupId` (ObjectId)
- **Request Body:**
  - `name` (`string`, required, 2–100 chars)
  - `description` (`string`, optional, max 500 chars)
- **Response (`200 OK`):** Returns the updated group details.

#### `DELETE /api/groups/:groupId`

Permanently delete a group and cascade-delete its memberships and messages (`ADMIN` only).

- **Path Params:** `groupId` (ObjectId)
- **Response (`200 OK`):** `{ "id": "<groupId>" }`

#### `PATCH /api/groups/:groupId/admin`

Transfer the `ADMIN` role to another existing group member and demote the current admin to `MEMBER` (`ADMIN` only).

- **Path Params:** `groupId` (ObjectId)
- **Request Body:**
  - `userId` (`string`, ObjectId) — or `newAdminId` (`string`, ObjectId); at least one is required.
- **Response (`200 OK`):** Returns the updated group details.

#### `POST /api/groups/:groupId/leave`

Leave a group (non-admin members only; admins must transfer admin or delete the group first). Forces the user's open sockets out of the group room and emits a `SYSTEM` `message:new` event (`"<name> left the group"`).

- **Path Params:** `groupId` (ObjectId)
- **Response (`200 OK`):** `{ "groupId": "<groupId>", "userId": "<userId>" }`

#### `DELETE /api/groups/:groupId/members/:userId`

Remove a non-admin member from the group (`ADMIN` only). Emits `member:removed` to the room and target user's sockets, removes the target user's sockets from the room, and emits a `SYSTEM` `message:new` event (`"<name> was removed from the group"`).

- **Path Params:** `groupId` (ObjectId), `userId` (ObjectId)
- **Response (`200 OK`):** `{ "groupId": "<groupId>", "userId": "<targetUserId>" }`

---

### Messages (`/api/groups/:groupId/messages`)

#### `GET /api/groups/:groupId/messages`

Retrieve paginated message history for a group (members-only). Messages in each page are returned in chronological order (`oldest -> newest`).

- **Auth required:** Yes
- **Path Params:** `groupId` (ObjectId)
- **Query Params:**
  - `cursor` (`string`, optional): Message ObjectId to paginate older messages before this message
  - `limit` (`number`, optional, integer `1–100`, default `20`): Number of messages to return
- **Response (`200 OK`):**

```json
{
  "success": true,
  "message": "Messages retrieved successfully",
  "data": {
    "messages": [
      {
        "id": "6751a2f0c3d4e5f60718294b",
        "content": "Hello everyone!",
        "type": "TEXT",
        "groupId": "6751a1b2c3d4e5f60718293b",
        "senderId": "6751a1b2c3d4e5f60718293a",
        "createdAt": "2026-12-05T12:05:00.000Z",
        "updatedAt": "2026-12-05T12:05:00.000Z",
        "sender": {
          "id": "6751a1b2c3d4e5f60718293a",
          "name": "Alice",
          "email": "alice@example.com",
          "avatarUrl": null
        }
      }
    ],
    "nextCursor": "6751a2f0c3d4e5f60718294b",
    "hasMore": false
  }
}
```

## Socket.io Event Documentation

### Connection & Authentication

Socket.io runs on the same HTTP server and port as Express (`CLIENT_URL` CORS enabled with credentials).

Clients must pass a valid JWT in `handshake.auth.token` (either the raw JWT or `"Bearer <jwt>"`):

```ts
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  auth: {
    token: accessToken,
  },
});
```

Connections with missing, invalid, or expired tokens are rejected during the handshake middleware.

### Standard Acknowledgement Format

Client-to-server events accept an optional acknowledgement callback returning:

```ts
type SocketAckResponse<T> =
  | { success: true; data: T; message?: string }
  | { success: false; message: string };
```

---

### Client -> Server Events

#### `group:join`

Join the Socket.io room (`group:<groupId>`) for a group after verifying membership in the database.

- **Payload:** `string` (`groupId`) or `{ groupId: string }`
- **Ack `data`:** `{ groupId: string, room: string, role: "ADMIN" | "MEMBER" }`

#### `group:leave`

Leave the Socket.io room (`group:<groupId>`). If the socket was actively marked as typing in that room, it automatically emits `typing:update` with `isTyping: false` to the remaining room members.

- **Payload:** `string` (`groupId`) or `{ groupId: string }`
- **Ack `data`:** `{ groupId: string, room: string }`

#### `message:send`

Validate membership and message content (1–1000 chars after trim), persist a `TEXT` message in MongoDB, and broadcast `message:new` to everyone in `group:<groupId>`.

- **Payload:** `{ groupId: string, content: string }`
- **Ack `data`:** Persisted message object (with `sender` profile fields)

#### `typing:start`

Notify other members in the group room that the authenticated user started typing. Requires the socket to have joined `group:<groupId>` first.

- **Payload:** `string` (`groupId`) or `{ groupId: string }`
- **Side Effect:** Emits `typing:update` with `{ groupId, userId, isTyping: true }` to everyone in the room except the typer.
- **Ack `data`:** `{ groupId: string, userId: string, isTyping: true }`

#### `typing:stop`

Notify other members in the group room that the authenticated user stopped typing. Requires the socket to have joined `group:<groupId>` first.

- **Payload:** `string` (`groupId`) or `{ groupId: string }`
- **Side Effect:** Emits `typing:update` with `{ groupId, userId, isTyping: false }` to everyone in the room except the typer.
- **Ack `data`:** `{ groupId: string, userId: string, isTyping: false }`

---

### Server -> Client Events

#### `message:new`

Emitted to all sockets in `group:<groupId>` whenever a `TEXT` message is sent via `message:send` or a `SYSTEM` message is triggered by group membership actions (`join`, `leave`, `removeMember`).

- **Payload:**

```json
{
  "id": "6751a2f0c3d4e5f60718294b",
  "content": "Hello everyone!",
  "type": "TEXT",
  "groupId": "6751a1b2c3d4e5f60718293b",
  "senderId": "6751a1b2c3d4e5f60718293a",
  "createdAt": "2026-12-05T12:05:00.000Z",
  "updatedAt": "2026-12-05T12:05:00.000Z",
  "sender": {
    "id": "6751a1b2c3d4e5f60718293a",
    "name": "Alice",
    "email": "alice@example.com",
    "avatarUrl": null
  }
}
```

#### `typing:update`

Emitted to everyone in `group:<groupId>` **except the typing socket** when `typing:start` or `typing:stop` is received (or `isTyping: false` automatically on `group:leave` / `disconnecting` if the socket was still typing).

- **Payload:**

```json
{
  "groupId": "6751a1b2c3d4e5f60718293b",
  "userId": "6751a1b2c3d4e5f60718293a",
  "isTyping": true
}
```

#### `presence:update`

Broadcast when a user transitions online or offline. Active socket IDs per user are tracked in `backend/src/app/utils/socket.store.ts`, so:
- Opening a user's **first** socket connection emits `isOnline: true` (`lastSeen: null`).
- Opening or closing additional tabs/connections while at least one socket remains open does **not** mark the user offline.
- Closing the user's **last** open connection emits `isOnline: false` with an ISO 8601 `lastSeen` timestamp.

- **Payload:**

```json
{
  "userId": "6751a1b2c3d4e5f60718293a",
  "isOnline": false,
  "lastSeen": "2026-12-05T12:15:30.000Z"
}
```

#### `member:removed`

Emitted to the group room and all active sockets of the removed user when an admin removes them via `DELETE /api/groups/:groupId/members/:userId`, before forcing their sockets out of the room.

- **Payload:**

```json
{
  "groupId": "6751a1b2c3d4e5f60718293b",
  "userId": "6751a1b2c3d4e5f60718293c",
  "removedBy": "6751a1b2c3d4e5f60718293a"
}
```
