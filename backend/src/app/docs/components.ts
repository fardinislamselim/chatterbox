export const OBJECT_ID_EXAMPLE = '6751a1b2c3d4e5f60718293a';
export const OBJECT_ID_PATTERN = '^[a-fA-F0-9]{24}$';

export const successResponse = (
  description: string,
  dataSchema: Record<string, unknown>,
  messageExample?: string,
): Record<string, unknown> => ({
  description,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        required: ['success', 'data'],
        properties: {
          success: { type: 'boolean', example: true },
          message: {
            type: 'string',
            ...(messageExample ? { example: messageExample } : {}),
          },
          data: dataSchema,
        },
      },
    },
  },
});

export const errorResponse = (
  description: string,
  messageExample: string,
): Record<string, unknown> => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorResponse' },
      example: {
        success: false,
        message: messageExample,
        errorSources: [
          {
            path: '',
            message: messageExample,
          },
        ],
      },
    },
  },
});

export const components = {
  securitySchemes: {
    BearerAuth: {
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'JWT access token returned by /api/auth/register or /api/auth/login',
    },
  },
  parameters: {
    GroupIdParam: {
      name: 'groupId',
      in: 'path',
      required: true,
      description: '24-character MongoDB ObjectId of the group',
      schema: {
        type: 'string',
        pattern: OBJECT_ID_PATTERN,
        example: '6751a1b2c3d4e5f60718293b',
      },
    },
    UserIdParam: {
      name: 'userId',
      in: 'path',
      required: true,
      description: '24-character MongoDB ObjectId of the target user',
      schema: {
        type: 'string',
        pattern: OBJECT_ID_PATTERN,
        example: OBJECT_ID_EXAMPLE,
      },
    },
  },
  schemas: {
    ErrorSource: {
      type: 'object',
      required: ['path', 'message'],
      properties: {
        path: {
          oneOf: [{ type: 'string' }, { type: 'number' }],
          example: 'email',
        },
        message: {
          type: 'string',
          example: 'Please provide a valid email address',
        },
      },
    },
    ErrorResponse: {
      type: 'object',
      required: ['success', 'message', 'errorSources'],
      properties: {
        success: { type: 'boolean', example: false },
        message: { type: 'string', example: 'Validation Error' },
        errorSources: {
          type: 'array',
          items: { $ref: '#/components/schemas/ErrorSource' },
        },
        stack: {
          type: 'string',
          description: 'Included only when NODE_ENV is development',
        },
      },
    },
    UserSummary: {
      type: 'object',
      required: ['id', 'name', 'email', 'avatarUrl'],
      properties: {
        id: { type: 'string', example: OBJECT_ID_EXAMPLE },
        name: { type: 'string', example: 'Alice' },
        email: { type: 'string', format: 'email', example: 'alice@example.com' },
        avatarUrl: { type: 'string', nullable: true, example: null },
      },
    },
    User: {
      allOf: [
        { $ref: '#/components/schemas/UserSummary' },
        {
          type: 'object',
          required: ['createdAt', 'updatedAt'],
          properties: {
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      ],
    },
    AuthData: {
      type: 'object',
      required: ['user', 'accessToken'],
      properties: {
        user: { $ref: '#/components/schemas/User' },
        accessToken: {
          type: 'string',
          example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        },
      },
    },
    RegisterRequest: {
      type: 'object',
      required: ['name', 'email', 'password'],
      properties: {
        name: { type: 'string', minLength: 2, maxLength: 100, example: 'Alice' },
        email: { type: 'string', format: 'email', example: 'alice@example.com' },
        password: { type: 'string', minLength: 6, maxLength: 100, example: 'secret123' },
        avatarUrl: {
          type: 'string',
          format: 'uri',
          example: 'https://example.com/avatar.png',
        },
      },
    },
    LoginRequest: {
      type: 'object',
      required: ['email', 'password'],
      properties: {
        email: { type: 'string', format: 'email', example: 'alice@example.com' },
        password: { type: 'string', minLength: 1, example: 'secret123' },
      },
    },
    GroupRole: {
      type: 'string',
      enum: ['ADMIN', 'MEMBER'],
    },
    MessageType: {
      type: 'string',
      enum: ['TEXT', 'SYSTEM'],
    },
    GroupMember: {
      type: 'object',
      required: ['id', 'groupId', 'userId', 'role', 'joinedAt', 'user'],
      properties: {
        id: { type: 'string', example: '6751a1b2c3d4e5f60718293c' },
        groupId: { type: 'string', example: '6751a1b2c3d4e5f60718293b' },
        userId: { type: 'string', example: OBJECT_ID_EXAMPLE },
        role: { $ref: '#/components/schemas/GroupRole' },
        joinedAt: { type: 'string', format: 'date-time' },
        user: { $ref: '#/components/schemas/UserSummary' },
      },
    },
    GroupCounts: {
      type: 'object',
      required: ['members', 'messages'],
      properties: {
        members: { type: 'integer', example: 3 },
        messages: { type: 'integer', example: 12 },
      },
    },
    GroupBase: {
      type: 'object',
      required: [
        'id',
        'name',
        'description',
        'inviteCode',
        'createdById',
        'createdAt',
        'updatedAt',
        'createdBy',
        '_count',
      ],
      properties: {
        id: { type: 'string', example: '6751a1b2c3d4e5f60718293b' },
        name: { type: 'string', example: 'Engineering Team' },
        description: {
          type: 'string',
          nullable: true,
          example: 'Daily standups and architecture discussions',
        },
        inviteCode: { type: 'string', example: 'V1StGXR8_Z' },
        createdById: { type: 'string', example: OBJECT_ID_EXAMPLE },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
        createdBy: { $ref: '#/components/schemas/UserSummary' },
        _count: { $ref: '#/components/schemas/GroupCounts' },
      },
    },
    GroupSummary: {
      allOf: [
        { $ref: '#/components/schemas/GroupBase' },
        {
          type: 'object',
          required: ['members'],
          properties: {
            members: {
              type: 'array',
              items: {
                type: 'object',
                required: ['role', 'joinedAt'],
                properties: {
                  role: { $ref: '#/components/schemas/GroupRole' },
                  joinedAt: { type: 'string', format: 'date-time' },
                },
              },
            },
          },
        },
      ],
    },
    GroupDetails: {
      allOf: [
        { $ref: '#/components/schemas/GroupBase' },
        {
          type: 'object',
          required: ['members'],
          properties: {
            members: {
              type: 'array',
              items: { $ref: '#/components/schemas/GroupMember' },
            },
          },
        },
      ],
    },
    CreateGroupRequest: {
      type: 'object',
      required: ['name'],
      properties: {
        name: { type: 'string', minLength: 2, maxLength: 100, example: 'Engineering Team' },
        description: {
          type: 'string',
          maxLength: 500,
          example: 'Daily standups and architecture discussions',
        },
      },
    },
    UpdateGroupRequest: {
      type: 'object',
      required: ['name'],
      properties: {
        name: { type: 'string', minLength: 2, maxLength: 100, example: 'Platform Team' },
        description: {
          type: 'string',
          maxLength: 500,
          example: 'Updated group description',
        },
      },
    },
    JoinGroupRequest: {
      type: 'object',
      required: ['inviteCode'],
      properties: {
        inviteCode: { type: 'string', minLength: 4, maxLength: 32, example: 'V1StGXR8_Z' },
      },
    },
    TransferAdminRequest: {
      type: 'object',
      description: 'Provide either userId or newAdminId (at least one is required).',
      properties: {
        userId: {
          type: 'string',
          pattern: OBJECT_ID_PATTERN,
          example: '6751a1b2c3d4e5f60718293d',
        },
        newAdminId: {
          type: 'string',
          pattern: OBJECT_ID_PATTERN,
          example: '6751a1b2c3d4e5f60718293d',
        },
      },
    },
    Message: {
      type: 'object',
      required: ['id', 'content', 'type', 'groupId', 'senderId', 'createdAt', 'updatedAt', 'sender'],
      properties: {
        id: { type: 'string', example: '6751a2f0c3d4e5f60718294b' },
        content: { type: 'string', example: 'Hello everyone!' },
        type: { $ref: '#/components/schemas/MessageType' },
        groupId: { type: 'string', example: '6751a1b2c3d4e5f60718293b' },
        senderId: { type: 'string', nullable: true, example: OBJECT_ID_EXAMPLE },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
        sender: {
          nullable: true,
          allOf: [{ $ref: '#/components/schemas/UserSummary' }],
        },
      },
    },
    MessagesPageData: {
      type: 'object',
      required: ['messages', 'nextCursor', 'hasMore'],
      properties: {
        messages: {
          type: 'array',
          items: { $ref: '#/components/schemas/Message' },
        },
        nextCursor: {
          type: 'string',
          nullable: true,
          example: '6751a2f0c3d4e5f60718294b',
        },
        hasMore: { type: 'boolean', example: false },
      },
    },
  },
};
