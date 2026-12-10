import { ArrowLeft, ShoppingCart } from 'lucide-react';
import { Link } from 'react-router';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';

/** The right-hand panel of the order screen (and of a meal in «Расходы»). */
export function PanelShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <aside
      className={cn(
        'border-ink-150/80 shadow-card flex min-h-0 w-full flex-col rounded-2xl border bg-white lg:w-[420px] lg:shrink-0 xl:w-[460px]',
        className,
      )}
    >
      {children}
    </aside>
  );
}

export function PanelHeader({
  title,
  subtitle,
  back,
  right,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  back: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="border-ink-100 flex items-start gap-3 border-b px-5 py-4">
      <Link
        to={back}
        aria-label={t('Назад')}
        className="text-ink-500 hover:bg-ink-100 hover:text-ink-900 mt-0.5 rounded-lg p-1.5 transition-colors"
      >
        <ArrowLeft className="size-[18px]" />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="text-ink-900 truncate text-[17px] font-bold tracking-[-0.01em] uppercase">
          {title}
        </h1>
        {subtitle && <div className="text-ink-500 mt-0.5 text-xs">{subtitle}</div>}
      </div>
      {right}
    </div>
  );
}

export function EmptyCart({
  title = t('Заказ пуст'),
  hint = t('Выберите блюда в меню слева — они появятся здесь.'),
}: {
  title?: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <span className="bg-ink-100 text-ink-400 flex size-12 items-center justify-center rounded-2xl">
        <ShoppingCart className="size-6" />
      </span>
      <p className="text-ink-700 mt-3 text-sm font-semibold">{title}</p>
      <p className="text-ink-500 mt-1 max-w-[220px] text-xs">{hint}</p>
    </div>
  );
}
