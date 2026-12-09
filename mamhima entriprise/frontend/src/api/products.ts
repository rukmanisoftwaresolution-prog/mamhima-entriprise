import { api } from './client';
import type { ListParams } from './customers';
import type { Page, Product } from '../types/api';

export const listProducts = async (params: ListParams): Promise<Page<Product>> =>
  (await api.get<Page<Product>>('/products', { params })).data;

export const saveProduct = async (product: Product): Promise<Product> =>
  product.id
    ? (await api.put<Product>(`/products/${product.id}`, product)).data
    : (await api.post<Product>('/products', product)).data;

export const deleteProduct = async (id: number): Promise<void> => {
  await api.delete(`/products/${id}`);
};
