import { api, fetchBlob } from './client';
import type { AuditLog, Dashboard, Page, ReportParams, ReportTable, ReportType } from '../types/api';

export const getDashboard = async (): Promise<Dashboard> => (await api.get<Dashboard>('/dashboard')).data;

const cleanParams = (params: ReportParams): Record<string, unknown> =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null));

export const getReport = async (type: ReportType, params: ReportParams): Promise<ReportTable> =>
  (await api.get<ReportTable>(`/reports/${type}`, { params: cleanParams(params) })).data;

export const exportReport = async (type: ReportType, format: 'xlsx' | 'pdf', params: ReportParams): Promise<Blob> =>
  fetchBlob(`/reports/${type}/export`, { ...cleanParams(params), format });

export const listAuditLogs = async (params: { q?: string; page?: number; size?: number }): Promise<Page<AuditLog>> =>
  (await api.get<Page<AuditLog>>('/audit-logs', { params })).data;
