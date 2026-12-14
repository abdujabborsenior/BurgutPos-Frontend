import { CloudUpload, Clock, KeyRound, TriangleAlert, WifiOff, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { useTerminalStore, type TerminalStatus } from '@/lib/terminal';

/** A clock further off than this puts the orders made without the internet at a wrong time. */
const CLOCK_SKEW_MS = 2 * 60_000;

interface Notice {
  /** Put away by a click, it stays away until the program is opened again. */
  key?: string;
  tone: 'warning' | 'info' | 'danger';
  icon: ReactNode;
  title: string;
  text: string;
}

function noticeFor(status: TerminalStatus): Notice | null {
  if (status.state === 'offline')
    return {
      tone: 'warning',
      icon: <WifiOff />,
      title: t('Нет интернета — работа продолжается'),
      text: status.together
        ? t('Компьютеры ресторана работают вместе. Всё само уйдёт на сервер.')
        : status.pending
          ? t('Всё сохраняется на этом компьютере. Ещё не отправлено: {count}.', {
              count: status.pending,
            })
          : t('Всё сохраняется на этом компьютере и само уйдёт на сервер.'),
    };
  if (status.state === 'sending')
    return {
      tone: 'info',
      icon: <CloudUpload />,
      title: t('Интернет появился'),
      text: t('Сделанное без интернета отправляется на сервер…'),
    };
  if (status.trouble === 'send-failed')
    return {
      tone: 'danger',
      icon: <TriangleAlert />,
      title: t('Часть данных не отправлена: {count}', { count: status.pending }),
      text: t(
        'Они сохранены на этом компьютере. Обратитесь к разработчику и не удаляйте программу.',
      ),
    };
  if (status.trouble === 'program-old')
    return {
      key: 'program-old',
      tone: 'warning',
      icon: <TriangleAlert />,
      title: t('Обновите программу BurgutPOS на этом компьютере'),
      text: t('Пока она не обновлена, без интернета работать не получится.'),
    };
  if (Math.abs(status.clockSkewMs) > CLOCK_SKEW_MS)
    return {
      key: 'clock',
      tone: 'warning',
      icon: <Clock />,
      title: t('Часы компьютера показывают неверное время'),
      text: t(
        'Разница — {count} мин. Исправьте время, иначе заказы без интернета запишутся с ошибкой.',
        {
          count: Math.round(Math.abs(status.clockSkewMs) / 60_000),
        },
      ),
    };
  if (status.needsOwner)
    return {
      key: 'owner',
      tone: 'info',
      icon: <KeyRound />,
      title: t('Чтобы работать и без интернета'),
      text: t(
        'Пусть владелец один раз войдёт на этом компьютере под своим логином — дальше всё само.',
      ),
    };
  return null;
}

const TONES = {
  warning: 'border-warning-200 bg-warning-50 text-warning-700',
  info: 'border-brand-200 bg-brand-50 text-brand-900',
  danger: 'border-danger-200 bg-danger-50 text-danger-700',
} as const;

/** Where the work is done, when it is not simply «on the server». */
export function TerminalBanner() {
  const status = useTerminalStore((state) => state.status);
  const [closed, setClosed] = useState<string[]>([]);
  const notice = status && noticeFor(status);
  if (!notice || (notice.key && closed.includes(notice.key))) return null;
  return (
    <div
      role="status"
      className={cn(
        'flex shrink-0 items-center gap-3 border-b px-4 py-2 text-[13px] lg:px-6 [&>svg]:size-[18px] [&>svg]:shrink-0',
        TONES[notice.tone],
      )}
    >
      {notice.icon}
      <p className="min-w-0 flex-1">
        <span className="font-semibold">{notice.title}.</span> {notice.text}
      </p>
      {notice.key && (
        <button
          type="button"
          aria-label={t('Закрыть')}
          className="rounded-lg p-1 transition-colors hover:bg-white/70 [&>svg]:size-4"
          onClick={() => setClosed((keys) => [...keys, notice.key ?? ''])}
        >
          <X aria-hidden />
        </button>
      )}
    </div>
  );
}
