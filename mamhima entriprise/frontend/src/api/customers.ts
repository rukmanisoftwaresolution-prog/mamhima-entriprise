import { api } from './client';
import type { Customer, CustomerProfile, Page } from '../types/api';

export interface ListParams {
  q?: string;
  page?: number;
  size?: number;
}

export const listCustomers = async (params: ListParams): Promise<Page<Customer>> =>
  (await api.get<Page<Customer>>('/customers', { params })).data;

export const getCustomer = async (id: number): Promise<Customer> => (await api.get<Customer>(`/customers/${id}`)).data;

export const getCustomerProfile = async (id: number): Promise<CustomerProfile> =>
  (await api.get<CustomerProfile>(`/customers/${id}/profile`)).data;

export const saveCustomer = async (customer: Customer): Promise<Customer> =>
  customer.id
    ? (await api.put<Customer>(`/customers/${customer.id}`, customer)).data
    : (await api.post<Customer>('/customers', customer)).data;

export const deleteCustomer = async (id: number): Promise<void> => {
  await api.delete(`/customers/${id}`);
};
