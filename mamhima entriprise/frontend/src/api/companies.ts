import { api } from './client';
import type { Company } from '../types/api';

export const listCompanies = async (): Promise<Company[]> => (await api.get<Company[]>('/companies')).data;

export const saveCompany = async (company: Company): Promise<Company> =>
  company.id
    ? (await api.put<Company>(`/companies/${company.id}`, company)).data
    : (await api.post<Company>('/companies', company)).data;

export type CompanyImage = 'logo' | 'signature';

export const uploadCompanyImage = async (id: number, kind: CompanyImage, file: File): Promise<Company> => {
  const form = new FormData();
  form.append('file', file);
  return (await api.post<Company>(`/companies/${id}/${kind}`, form)).data;
};

export const deleteCompanyImage = async (id: number, kind: CompanyImage): Promise<Company> =>
  (await api.delete<Company>(`/companies/${id}/${kind}`)).data;
