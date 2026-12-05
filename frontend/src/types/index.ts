export type GroupRole = 'ADMIN' | 'MEMBER';

export type MessageType = 'TEXT' | 'SYSTEM';

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface GroupMember {
  id?: string;
  groupId?: string;
  userId?: string;
  role: GroupRole;
  joinedAt: string;
  user?: User;
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: User;
  members?: GroupMember[];
  _count?: {
    members: number;
    messages: number;
  };
}

export interface Message {
  id: string;
  content: string;
  type: MessageType;
  groupId: string;
  senderId: string | null;
  createdAt: string;
  updatedAt: string;
  sender?: User | null;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface PaginatedMessages {
  messages: Message[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ApiErrorSource {
  path: string | number;
  message: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  errorSources?: ApiErrorSource[];
}

export type SocketAckResponse<T = unknown> =
  | {
      success: true;
      data: T;
      message?: string;
    }
  | {
      success: false;
      message: string;
    };

export interface TypingUpdatePayload {
  groupId: string;
  userId: string;
  isTyping: boolean;
}

export interface PresenceUpdatePayload {
  userId: string;
  isOnline: boolean;
  lastSeen: string | null;
}

export interface MemberRemovedPayload {
  groupId: string;
  userId: string;
  removedBy: string;
}
