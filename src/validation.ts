import { z } from 'zod';

export const textField = (label: string, maxLength: number) =>
  z.string().trim().min(1, `${label} is required.`).max(maxLength, `Maximum ${maxLength} characters.`);

export const moneyField = z
  .string()
  .trim()
  .regex(/^\d{1,12}(?:\.\d{1,2})?$/, 'Enter a non-negative amount with up to 2 decimal places.');

export const quantityField = z
  .string()
  .trim()
  .regex(/^\d{1,11}(?:\.\d{1,3})?$/, 'Enter a non-negative quantity with up to 3 decimal places.')
  .refine((value) => Number(value) > 0, 'Quantity must be greater than zero.');

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const productSchema = z.object({
  name: textField('Product name', 180),
  barcode: z.string().trim().max(100).optional(),
  categoryId: z.string().optional(),
  unit: textField('Unit', 40),
  averageCost: moneyField,
  sellingPrice: moneyField,
  reorderLevel: z
    .string()
    .trim()
    .regex(/^\d{1,11}(?:\.\d{1,3})?$/, 'Enter a valid quantity.'),
});

export const supplierSchema = z.object({
  name: textField('Supplier name', 180),
  contactName: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(50).optional(),
  email: z.union([z.literal(''), z.string().email('Enter a valid email address.')]).optional(),
  address: z.string().trim().max(255).optional(),
});

const receiptLineSchema = z.object({
  productId: z.string().min(1, 'Select a product.'),
  quantity: quantityField,
  unitCost: moneyField,
});

export const receiptSchema = z.object({
  supplierId: z.string().min(1, 'Select a supplier.'),
  invoiceReference: z.string().trim().max(100).optional(),
  items: z.array(receiptLineSchema).min(1, 'Add at least one product.').max(100, 'A receipt can contain at most 100 product lines.')
    .superRefine((items, context) => {
      const seen = new Set<string>();
      items.forEach((item, index) => {
        if (seen.has(item.productId)) {
          context.addIssue({
            code: 'custom',
            path: [index, 'productId'],
            message: 'A product can only appear once per receipt.',
          });
        }
        seen.add(item.productId);
      });
    }),
});

export const saleSchema = z.object({
  paymentMethod: z.enum(['cash', 'mobile_money', 'card', 'bank_transfer', 'credit']),
  customerId: z.string().optional(),
});

export const customerSchema = z.object({
  name: textField('Customer name', 180),
  customerType: z.enum(['individual', 'organization']),
  organizationName: z.string().trim().max(180).optional(),
  contactName: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(50).optional(),
  email: z.union([z.literal(''), z.string().email('Enter a valid email address.')]).optional(),
  billingAddress: z.string().trim().max(255).optional(),
  creditLimit: moneyField,
}).superRefine((customer, context) => {
  if (customer.customerType === 'organization' && !customer.organizationName?.trim()) {
    context.addIssue({ code: 'custom', path: ['organizationName'], message: 'Organization name is required.' });
  }
});

export const expenseSchema = z.object({
  category: textField('Category', 100),
  amount: moneyField,
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
  description: textField('Description', 500),
  paymentMethod: z.enum(['cash', 'mobile_money', 'card', 'bank_transfer']),
  externalReference: z.string().trim().max(120).optional(),
});
