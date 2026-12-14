import { WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui';
import { t } from '@/i18n';
import { useWorksHere } from '@/lib/terminal';

/** What the server alone knows: without the internet there is nothing to show, and the page says so. */
export function ServerOnly({ children }: { children: ReactNode }) {
  if (!useWorksHere()) return children;
  return (
    <EmptyState
      className="min-h-[40vh]"
      icon={<WifiOff />}
      title={t('Откроется, когда появится интернет')}
      description={t('Этот список хранится на сервере.')}
    />
  );
}
