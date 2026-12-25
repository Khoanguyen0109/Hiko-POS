/** Supplier of one store, as returned by `GET /api/storage/supplier`. */
export interface Supplier {
  _id: string;
  name: string;
  code?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
  notes?: string;
  isActive: boolean;
}
