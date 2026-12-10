import type {
  CashOperationType,
  DishUnit,
  ExpenseKind,
  IngredientUnit,
  OrderStatus,
  OrderType,
  PaymentMethodType,
  PaySchedule,
  ShiftStatus,
  StockLocation,
  StockMovementType,
} from '@/api/types';
import { t, tc } from '@/i18n';
import { plural } from './format';

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  TABLE: t('Стол'),
  TAKEAWAY: t('С собой'),
  DELIVERY: t('Доставка'),
  HALL: t('Зал'),
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  OPEN: t('Открыт'),
  PAID: t('Оплачен'),
  CANCELLED: t('Отменён'),
  MERGED: t('Объединён'),
  EXPENSE: t('Расход сотрудника'),
};

export const DISH_UNIT_LABELS: Record<DishUnit, string> = {
  PCS: t('шт'),
  PORTION: t('порц.'),
  KG: t('кг'),
  L: t('л'),
};

export const DISH_UNIT_OPTIONS: { value: DishUnit; label: string }[] = [
  { value: 'PCS', label: t('Штука (шт)') },
  { value: 'PORTION', label: t('Порция (порц.)') },
  { value: 'KG', label: t('Килограмм (кг)') },
  { value: 'L', label: t('Литр (л)') },
];

export const FRACTIONAL_DISH_UNITS: DishUnit[] = ['KG', 'L'];

export const INGREDIENT_UNIT_LABELS: Record<IngredientUnit, string> = {
  KG: t('кг'),
  G: t('г'),
  L: t('л'),
  ML: t('мл'),
  PCS: t('шт'),
};

export const INGREDIENT_UNIT_OPTIONS: { value: IngredientUnit; label: string }[] = [
  { value: 'KG', label: t('Килограмм (кг)') },
  { value: 'G', label: t('Грамм (г)') },
  { value: 'L', label: t('Литр (л)') },
  { value: 'ML', label: t('Миллилитр (мл)') },
  { value: 'PCS', label: t('Штука (шт)') },
];

export const PAYMENT_TYPE_LABELS: Record<PaymentMethodType, string> = {
  CASH: t('Наличные'),
  CARD: t('Банковская карта'),
  ONLINE: t('Онлайн-оплата'),
  OTHER: t('Другое'),
};

export const LOCATION_LABELS: Record<StockLocation, string> = {
  SALE: t('В продаже'),
  WAREHOUSE: t('На складе'),
};

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  RECEIPT: t('Приход'),
  RECEIPT_CANCEL: t('Отмена прихода'),
  SALE: t('Продажа'),
  SALE_RETURN: t('Возврат'),
  TRANSFER: t('Перемещение'),
  WRITE_OFF: t('Списание'),
  ADJUSTMENT: t('Инвентаризация'),
  EXPENSE: t('Расход компании'),
  EXPENSE_RETURN: t('Отмена расхода'),
};

export const SHIFT_STATUS_LABELS: Record<ShiftStatus, string> = {
  OPEN: t('Открыта'),
  CLOSED: t('Закрыта'),
};

export const CASH_OPERATION_LABELS: Record<CashOperationType, string> = {
  IN: t('Приход'),
  OUT: tc('касса', 'Расход'),
};

export const EXPENSE_KIND_LABELS: Record<ExpenseKind, string> = {
  COMPANY: t('Расход компании'),
  STAFF: t('Расход сотрудника'),
  SALARY: t('Зарплата'),
  OWNER: t('Расход шефа'),
};

export const PAY_SCHEDULE_LABELS: Record<PaySchedule, string> = {
  DAILY: t('Ежедневно'),
  DAYS: t('Раз в N дней'),
  MONTHLY: t('Раз в месяц'),
};

/** «ежедневно» / «раз в 20 дней» / «раз в месяц» — a schedule in a sentence. */
export const describePaySchedule = (schedule: PaySchedule, periodDays: number | null) =>
  schedule === 'DAILY'
    ? t('ежедневно')
    : schedule === 'MONTHLY'
      ? t('раз в месяц')
      : t('раз в {count} {unit}', {
          count: periodDays ?? '?',
          unit: plural(periodDays ?? 0, ['день', 'дня', 'дней']),
        });

/** Any stock unit — of a dish or of an ingredient — as it reads after a number. */
export const STOCK_UNIT_LABELS: Record<DishUnit | IngredientUnit, string> = {
  ...INGREDIENT_UNIT_LABELS,
  ...DISH_UNIT_LABELS,
};
