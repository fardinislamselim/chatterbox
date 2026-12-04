import type { GroupRole } from '../../constants/index.js';

export interface ICreateGroupPayload {
  name: string;
  description?: string;
}

export interface IUpdateGroupPayload {
  name: string;
  description?: string;
}

export interface IJoinGroupPayload {
  inviteCode: string;
}

export interface ITransferAdminPayload {
  userId: string;
}

export interface IGroupUserSummary {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

export interface IGroupMemberItem {
  id: string;
  groupId: string;
  userId: string;
  role: GroupRole;
  joinedAt: Date;
  user: IGroupUserSummary;
}
