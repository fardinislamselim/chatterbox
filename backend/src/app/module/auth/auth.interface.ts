export interface IRegisterPayload {
  name: string;
  email: string;
  password: string;
  avatarUrl?: string;
}

export interface ILoginPayload {
  email: string;
  password: string;
}

export interface IAuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAuthResponse {
  user: IAuthUser;
  accessToken: string;
}
