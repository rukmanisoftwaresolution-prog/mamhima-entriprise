import { api } from './client';
import type { CreateUserRequest, CurrentUser, LoginResponse, UpdateUserRequest, UserAccount } from '../types/api';

export const login = async (username: string, password: string): Promise<LoginResponse> =>
  (await api.post<LoginResponse>('/auth/login', { username, password })).data;

export const logout = async (): Promise<void> => {
  await api.post('/auth/logout');
};

export const fetchMe = async (): Promise<CurrentUser> => (await api.get<CurrentUser>('/auth/me')).data;

export const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
  await api.post('/auth/change-password', { currentPassword, newPassword });
};

export const forgotPassword = async (username: string): Promise<void> => {
  await api.post('/auth/forgot-password', { username });
};

export const listUsers = async (): Promise<UserAccount[]> => (await api.get<UserAccount[]>('/users')).data;

export const createUser = async (body: CreateUserRequest): Promise<UserAccount> =>
  (await api.post<UserAccount>('/users', body)).data;

export const updateUser = async (id: number, body: UpdateUserRequest): Promise<UserAccount> =>
  (await api.put<UserAccount>(`/users/${id}`, body)).data;

export const resetUserPassword = async (id: number, newPassword: string): Promise<void> => {
  await api.post(`/users/${id}/reset-password`, { newPassword });
};
