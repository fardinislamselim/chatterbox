import { OBJECT_ID_PATTERN, errorResponse, successResponse } from './components.js';

const bearerSecurity = [{ BearerAuth: [] }];

export const paths = {
  '/health': {
    get: {
      tags: ['Health'],
      summary: 'Server health check',
      description: 'Checks server availability, active environment, and current UTC timestamp.',
      responses: {
        200: successResponse(
          'Server is healthy',
          {
            type: 'object',
            required: ['status', 'environment', 'timestamp'],
            properties: {
              status: { type: 'string', example: 'ok' },
              environment: { type: 'string', example: 'production' },
              timestamp: { type: 'string', format: 'date-time' },
            },
          },
          'Server is healthy',
        ),
      },
    },
  },
  '/api/auth/register': {
    post: {
      tags: ['Auth'],
      summary: 'Register a new user',
      description: 'Creates a new user account and returns the user profile with a JWT access token.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/RegisterRequest' },
          },
        },
      },
      responses: {
        201: successResponse(
          'User registered successfully',
          { $ref: '#/components/schemas/AuthData' },
          'User registered successfully',
        ),
        400: errorResponse('Validation failed', 'Validation Error'),
        409: errorResponse('Email already registered', 'User with this email already exists'),
      },
    },
  },
  '/api/auth/login': {
    post: {
      tags: ['Auth'],
      summary: 'Log in an existing user',
      description: 'Authenticates a user with email and password and returns a JWT access token.',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/LoginRequest' },
          },
        },
      },
      responses: {
        200: successResponse(
          'User logged in successfully',
          { $ref: '#/components/schemas/AuthData' },
          'User logged in successfully',
        ),
        400: errorResponse('Validation failed', 'Validation Error'),
        401: errorResponse('Invalid credentials', 'Invalid email or password'),
      },
    },
  },
  '/api/auth/me': {
    get: {
      tags: ['Auth'],
      summary: 'Get authenticated user profile',
      description: 'Returns the profile of the currently authenticated user.',
      security: bearerSecurity,
      responses: {
        200: successResponse(
          'User profile retrieved successfully',
          { $ref: '#/components/schemas/User' },
          'User profile retrieved successfully',
        ),
        401: errorResponse('Missing or invalid token', 'You are not authorized'),
        404: errorResponse('User not found', 'User not found'),
      },
    },
  },
  '/api/groups': {
    post: {
      tags: ['Groups'],
      summary: 'Create a new group',
      description:
        'Creates a chat group with a unique 10-character invite code and assigns the creator as ADMIN.',
      security: bearerSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/CreateGroupRequest' },
          },
        },
      },
      responses: {
        201: successResponse(
          'Group created successfully',
          { $ref: '#/components/schemas/GroupDetails' },
          'Group created successfully',
        ),
        400: errorResponse('Validation failed', 'Validation Error'),
        401: errorResponse('Unauthorized', 'You are not authorized'),
      },
    },
    get: {
      tags: ['Groups'],
      summary: 'List my groups',
      description:
        'Lists all groups the authenticated user belongs to, ordered by updatedAt descending.',
      security: bearerSecurity,
      responses: {
        200: successResponse(
          'Groups retrieved successfully',
          {
            type: 'array',
            items: { $ref: '#/components/schemas/GroupSummary' },
          },
          'Groups retrieved successfully',
        ),
        401: errorResponse('Unauthorized', 'You are not authorized'),
      },
    },
  },
  '/api/groups/join': {
    post: {
      tags: ['Groups'],
      summary: 'Join a group using an invite code',
      description:
        'Adds the authenticated user as a MEMBER and broadcasts a SYSTEM message to the group room.',
      security: bearerSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/JoinGroupRequest' },
          },
        },
      },
      responses: {
        200: successResponse(
          'Joined group successfully',
          { $ref: '#/components/schemas/GroupDetails' },
          'Joined group successfully',
        ),
        400: errorResponse('Validation failed', 'Validation Error'),
        401: errorResponse('Unauthorized', 'You are not authorized'),
        404: errorResponse('Group not found', 'Invalid invite code or group not found'),
        409: errorResponse('Already a member', 'You are already a member of this group'),
      },
    },
  },
  '/api/groups/{groupId}': {
    get: {
      tags: ['Groups'],
      summary: 'Get group details',
      description: 'Retrieves full group details including members (members-only).',
      security: bearerSecurity,
      parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
      responses: {
        200: successResponse(
          'Group details retrieved successfully',
          { $ref: '#/components/schemas/GroupDetails' },
          'Group details retrieved successfully',
        ),
        400: errorResponse('Invalid group ID', 'Validation Error'),
        401: errorResponse('Unauthorized', 'You are not authorized'),
        403: errorResponse('Not a group member', 'You are not a member of this group'),
        404: errorResponse('Group not found', 'Group not found'),
      },
    },
    patch: {
      tags: ['Groups'],
      summary: 'Update group details',
      description: 'Updates group name and optional description (group ADMIN only).',
      security: bearerSecurity,
      parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/UpdateGroupRequest' },
          },
        },
      },
      responses: {
        200: successResponse(
          'Group updated successfully',
          { $ref: '#/components/schemas/GroupDetails' },
          'Group updated successfully',
        ),
        400: errorResponse('Validation failed', 'Validation Error'),
        401: errorResponse('Unauthorized', 'You are not authorized'),
        403: errorResponse('Forbidden', 'Only group admins can perform this action'),
        404: errorResponse('Group not found', 'Group not found'),
      },
    },
    delete: {
      tags: ['Groups'],
      summary: 'Delete a group',
      description:
        'Permanently deletes a group along with its memberships and messages (group ADMIN only).',
      security: bearerSecurity,
      parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
      responses: {
        200: successResponse(
          'Group deleted successfully',
          {
            type: 'object',
            required: ['id'],
            properties: {
              id: { type: 'string', example: '6751a1b2c3d4e5f60718293b' },
            },
          },
          'Group deleted successfully',
        ),
        400: errorResponse('Invalid group ID', 'Validation Error'),
        401: errorResponse('Unauthorized', 'You are not authorized'),
        403: errorResponse('Forbidden', 'Only group admins can perform this action'),
        404: errorResponse('Group not found', 'Group not found'),
      },
    },
  },
  '/api/groups/{groupId}/admin': {
    patch: {
      tags: ['Groups'],
      summary: 'Transfer admin role',
      description:
        'Transfers the ADMIN role to another group member and demotes the current admin to MEMBER (group ADMIN only).',
      security: bearerSecurity,
      parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/TransferAdminRequest' },
          },
        },
      },
      responses: {
        200: successResponse(
          'Admin role transferred successfully',
          { $ref: '#/components/schemas/GroupDetails' },
          'Admin role transferred successfully',
        ),
        400: errorResponse('Validation or self-transfer error', 'Validation Error'),
        401: errorResponse('Unauthorized', 'You are not authorized'),
        403: errorResponse('Forbidden', 'Only group admins can perform this action'),
        404: errorResponse('Target user or group not found', 'Target user is not a member of this group'),
      },
    },
  },
  '/api/groups/{groupId}/leave': {
    post: {
      tags: ['Groups'],
      summary: 'Leave a group',
      description:
        'Allows a non-admin member to leave the group, removes their sockets from the room, and emits a SYSTEM message.',
      security: bearerSecurity,
      parameters: [{ $ref: '#/components/parameters/GroupIdParam' }],
      responses: {
        200: successResponse(
          'Left group successfully',
          {
            type: 'object',
            required: ['groupId', 'userId'],
            properties: {
              groupId: { type: 'string', example: '6751a1b2c3d4e5f60718293b' },
              userId: { type: 'string', example: '6751a1b2c3d4e5f60718293a' },
            },
          },
          'Left group successfully',
        ),
        400: errorResponse(
          'Admin cannot leave directly',
          'Group admin cannot leave unless admin role is transferred or the group is deleted',
        ),
        401: errorResponse('Unauthorized', 'You are not authorized'),
        403: errorResponse('Not a member', 'You are not a member of this group'),
        404: errorResponse('Group not found', 'Group not found'),
      },
    },
  },
  '/api/groups/{groupId}/members/{userId}': {
    delete: {
      tags: ['Groups'],
      summary: 'Remove a member from a group',
      description:
        'Removes a non-admin member from the group, emits member:removed, disconnects their sockets from the room, and broadcasts a SYSTEM message (group ADMIN only).',
      security: bearerSecurity,
      parameters: [
        { $ref: '#/components/parameters/GroupIdParam' },
        { $ref: '#/components/parameters/UserIdParam' },
      ],
      responses: {
        200: successResponse(
          'Member removed successfully',
          {
            type: 'object',
            required: ['groupId', 'userId'],
            properties: {
              groupId: { type: 'string', example: '6751a1b2c3d4e5f60718293b' },
              userId: { type: 'string', example: '6751a1b2c3d4e5f60718293c' },
            },
          },
          'Member removed successfully',
        ),
        400: errorResponse('Invalid parameters or self-removal', 'Validation Error'),
        401: errorResponse('Unauthorized', 'You are not authorized'),
        403: errorResponse('Forbidden', 'Only group admins can perform this action'),
        404: errorResponse('Group or member not found', 'User is not a member of this group'),
      },
    },
  },
  '/api/groups/{groupId}/messages': {
    get: {
      tags: ['Messages'],
      summary: 'Get group message history',
      description:
        'Retrieves cursor-paginated messages for a group in chronological order (oldest to newest within the page).',
      security: bearerSecurity,
      parameters: [
        { $ref: '#/components/parameters/GroupIdParam' },
        {
          name: 'cursor',
          in: 'query',
          required: false,
          description: 'Message ObjectId cursor to fetch older messages before this message',
          schema: {
            type: 'string',
            pattern: OBJECT_ID_PATTERN,
            example: '6751a2f0c3d4e5f60718294b',
          },
        },
        {
          name: 'limit',
          in: 'query',
          required: false,
          description: 'Maximum number of messages to return (1-100, default 20)',
          schema: {
            type: 'integer',
            minimum: 1,
            maximum: 100,
            default: 20,
          },
        },
      ],
      responses: {
        200: successResponse(
          'Messages retrieved successfully',
          { $ref: '#/components/schemas/MessagesPageData' },
          'Messages retrieved successfully',
        ),
        400: errorResponse('Invalid group ID or query parameters', 'Validation Error'),
        401: errorResponse('Unauthorized', 'You are not authorized'),
        403: errorResponse('Not a group member', 'You are not a member of this group'),
        404: errorResponse('Group not found', 'Group not found'),
      },
    },
  },
};
