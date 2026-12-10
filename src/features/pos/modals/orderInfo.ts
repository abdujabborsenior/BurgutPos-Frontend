import { z } from 'zod';
import type { OrderType } from '@/api/types';
import { t } from '@/i18n';

const PHONE = /^\+?[0-9\s()-]{7,20}$/;

export const orderInfoSchema = (type: OrderType) =>
  z
    .object({
      customerName: z.string().trim().max(120, t('Не более 120 символов')),
      customerPhone: z
        .string()
        .trim()
        .refine((v) => !v || PHONE.test(v), t('Некорректный телефон')),
      deliveryAddress: z.string().trim().max(500, t('Не более 500 символов')),
      deliveryFee: z.number().min(0, t('Не может быть отрицательной')).nullable(),
      comment: z.string().trim().max(500, t('Не более 500 символов')),
    })
    .superRefine((data, ctx) => {
      if (type !== 'DELIVERY') return;
      if (!data.customerPhone)
        ctx.addIssue({
          code: 'custom',
          path: ['customerPhone'],
          message: t('Укажите телефон клиента'),
        });
      if (data.deliveryAddress.length < 3)
        ctx.addIssue({
          code: 'custom',
          path: ['deliveryAddress'],
          message: t('Укажите адрес доставки'),
        });
    });

export type OrderInfoValues = z.infer<ReturnType<typeof orderInfoSchema>>;

export const emptyOrderInfo: OrderInfoValues = {
  customerName: '',
  customerPhone: '',
  deliveryAddress: '',
  deliveryFee: null,
  comment: '',
};
