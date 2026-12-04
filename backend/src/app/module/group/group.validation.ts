import { z } from 'zod';

const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;

const createGroupValidationSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Group name must be at least 2 characters long')
      .max(100, 'Group name must be at most 100 characters long'),
    description: z
      .string()
      .trim()
      .max(500, 'Description must be at most 500 characters long')
      .optional(),
  }),
});

const joinGroupValidationSchema = z.object({
  body: z.object({
    inviteCode: z
      .string()
      .trim()
      .min(4, 'Invite code is required')
      .max(32, 'Invalid invite code'),
  }),
});

const getGroupByIdValidationSchema = z.object({
  params: z.object({
    groupId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid group ID format'),
  }),
});

const updateGroupValidationSchema = z.object({
  params: z.object({
    groupId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid group ID format'),
  }),
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Group name must be at least 2 characters long')
      .max(100, 'Group name must be at most 100 characters long'),
    description: z
      .string()
      .trim()
      .max(500, 'Description must be at most 500 characters long')
      .optional(),
  }),
});

const groupIdParamValidationSchema = z.object({
  params: z.object({
    groupId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid group ID format'),
  }),
});

const transferAdminValidationSchema = z.object({
  params: z.object({
    groupId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid group ID format'),
  }),
  body: z
    .object({
      userId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid user ID format').optional(),
      newAdminId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid user ID format').optional(),
    })
    .refine((data) => Boolean(data.userId || data.newAdminId), {
      message: 'userId is required',
    })
    .transform((data) => ({
      userId: (data.userId ?? data.newAdminId) as string,
    })),
});

const removeMemberValidationSchema = z.object({
  params: z.object({
    groupId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid group ID format'),
    userId: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid user ID format'),
  }),
});

export const GroupValidation = {
  createGroupValidationSchema,
  joinGroupValidationSchema,
  getGroupByIdValidationSchema,
  updateGroupValidationSchema,
  groupIdParamValidationSchema,
  transferAdminValidationSchema,
  removeMemberValidationSchema,
};

export default GroupValidation;
