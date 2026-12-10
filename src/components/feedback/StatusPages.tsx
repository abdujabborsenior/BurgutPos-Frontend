import { Compass, ShieldOff } from 'lucide-react';
import { Link } from 'react-router';
import { Button, EmptyState } from '@/components/ui';
import { t } from '@/i18n';

export function NotFoundPage() {
  return (
    <EmptyState
      className="min-h-[60vh]"
      icon={<Compass />}
      title={t('Страница не найдена')}
      description={t('Возможно, ссылка устарела или страница была перемещена.')}
      action={
        <Link to="/">
          <Button>{t('На главную')}</Button>
        </Link>
      }
    />
  );
}

export function ForbiddenPage() {
  return (
    <EmptyState
      className="min-h-[60vh]"
      icon={<ShieldOff />}
      title={t('Нет доступа')}
      description={t('У вашей роли нет прав на этот раздел. Обратитесь к администратору.')}
      action={
        <Link to="/">
          <Button variant="secondary">{t('На главную')}</Button>
        </Link>
      }
    />
  );
}
