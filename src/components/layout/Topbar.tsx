import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HandCoins,
  KeyRound,
  LayoutGrid,
  LogOut,
  Maximize,
  Menu,
  Minimize,
  MonitorCog,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCw,
  ShoppingBag,
  TriangleAlert,
  Truck,
  UserRound,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { type CSSProperties, useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { qk } from '@/api/keys';
import { posApi } from '@/api/pos.api';
import { shiftsApi } from '@/api/shifts.api';
import { syncApi } from '@/api/sync.api';
import type { OrderType } from '@/api/types';
import { Avatar, CountChip, DropdownMenu, IconButton } from '@/components/ui';
import { ChangePasswordModal } from '@/features/auth/ChangePasswordModal';
import { signOut } from '@/features/auth/session';
import { useFullscreen } from '@/hooks/useFullscreen';
import { useScrollEdges } from '@/hooks/useScrollEdges';
import { t } from '@/i18n';
import { cn } from '@/lib/cn';
import { isDesktop, openDesktopSettings } from '@/lib/desktop';
import { formatTime } from '@/lib/format';
import { CONFLICT_READERS, EXPENSE_READERS, Permission, SHIFT_READERS } from '@/lib/permissions';
import { formatId } from '@/lib/numbers';
import { useAuthStore, useCan, useExclusiveMode } from '@/stores/auth.store';
import { usePresenceStore } from '@/stores/presence.store';
import { useUiStore } from '@/stores/ui.store';
import { languageMenuItems } from './languageMenu';
import { PresenceModal } from './PresenceModal';
import { Logo } from './Sidebar';

const CHANNELS: { type: OrderType; label: string; to: string; icon: React.ReactNode }[] = [
  { type: 'TABLE', label: t('Столы'), to: '/pos/tables', icon: <LayoutGrid /> },
  { type: 'TAKEAWAY', label: t('С собой'), to: '/pos/takeaway', icon: <ShoppingBag /> },
  { type: 'DELIVERY', label: t('Доставка'), to: '/pos/delivery', icon: <Truck /> },
  { type: 'HALL', label: t('Зал'), to: '/pos/hall', icon: <UtensilsCrossed /> },
];

const tabClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'inline-flex h-10 shrink-0 scroll-mx-10 items-center gap-2 rounded-xl px-3.5 text-[13.5px] font-semibold transition-colors duration-150 [&>svg]:size-4',
    isActive
      ? 'bg-brand-900 text-white shadow-[0_6px_16px_-8px_rgb(29_26_107/0.9)]'
      : 'text-ink-600 hover:bg-white hover:text-ink-900 hover:shadow-card',
  );

/** Width of the fade at an end of the tab strip that hides more tabs. */
const FADE = 48;

/** Fades the tabs out at each end that hides more of them. */
function fadeMask(start: boolean, end: boolean): CSSProperties | undefined {
  if (!start && !end) return undefined;
  const image = `linear-gradient(to right, ${start ? `transparent, #000 ${FADE}px` : '#000'}, ${
    end ? `#000 calc(100% - ${FADE}px), transparent` : '#000'
  })`;
  return { maskImage: image, WebkitMaskImage: image };
}

/**
 * Scrolls the tab strip by mouse. Keyboard users need none: a focused tab is
 * scrolled into view by the browser.
 */
function StripArrow({ side, onClick }: { side: 'start' | 'end'; onClick: () => void }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={side === 'start' ? t('Прокрутить влево') : t('Прокрутить вправо')}
      onClick={onClick}
      className={cn(
        'absolute top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-ink-150 bg-white text-ink-600 shadow-card transition-colors hover:border-ink-300 hover:text-ink-900 [&>svg]:size-4',
        side === 'start' ? 'left-0' : 'right-0',
      )}
    >
      {side === 'start' ? <ChevronLeft aria-hidden /> : <ChevronRight aria-hidden />}
    </button>
  );
}

function ChannelTabs() {
  const { data } = useQuery({ queryKey: qk.counters, queryFn: posApi.counters, refetchInterval: 60_000 });
  const canExpenses = useCan(EXPENSE_READERS, 'any');
  // Longer languages and narrow screens hide some tabs: the strip then fades
  // at that end, shows an arrow and keeps the current tab in view.
  const { ref: stripRef, start, end, scrollPage } = useScrollEdges<HTMLElement>();
  const { pathname } = useLocation();
  useEffect(() => {
    stripRef.current
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [pathname, stripRef]);
  return (
    <div className="relative min-w-0">
      <nav
        ref={stripRef}
        aria-label={t('Каналы заказов')}
        className="flex min-w-0 items-center gap-1.5 overflow-x-auto scrollbar-none"
        style={fadeMask(start, end)}
      >
        {CHANNELS.map((channel) => (
          <NavLink key={channel.type} to={channel.to} className={tabClass}>
            {({ isActive }) => (
              <>
                {channel.icon}
                <span>{channel.label}</span>
                {(data?.[channel.type] ?? 0) > 0 && <CountChip value={data?.[channel.type] ?? 0} active={isActive} />}
              </>
            )}
          </NavLink>
        ))}
        {canExpenses && (
          <NavLink to="/pos/expenses" className={tabClass}>
            <HandCoins />
            <span>{t('Расходы')}</span>
          </NavLink>
        )}
      </nav>
      {start && <StripArrow side="start" onClick={() => scrollPage(-1)} />}
      {end && <StripArrow side="end" onClick={() => scrollPage(1)} />}
    </div>
  );
}

function ShiftIndicator() {
  const navigate = useNavigate();
  const canView = useCan(SHIFT_READERS, 'any');
  const { data: shift, isLoading } = useQuery({ queryKey: qk.shiftStatus, queryFn: shiftsApi.status, refetchInterval: 120_000 });
  if (isLoading) return null;
  const open = Boolean(shift);
  return (
    <button
      type="button"
      disabled={!canView}
      onClick={() => navigate('/shifts/current')}
      title={
        open
          ? t('Смена №{id} открыта в {time}', {
              id: formatId(shift?.id),
              time: formatTime(shift?.openedAt),
            })
          : t('Смена не открыта')
      }
      className={cn(
        'hidden h-10 items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors 2xl:inline-flex',
        open
          ? 'border-success-200 bg-success-50 text-success-700 hover:bg-success-100'
          : 'border-warning-200 bg-warning-50 text-warning-700 hover:bg-warning-100',
        !canView && 'cursor-default',
      )}
    >
      <span className={cn('size-2 rounded-full', open ? 'bg-success-500' : 'animate-pulse bg-warning-500')} />
      {open ? t('Смена №{id}', { id: formatId(shift?.id) }) : t('Смена закрыта')}
    </button>
  );
}

/** «Расхождения»: shown only while something waits to be looked at. */
function ConflictsButton() {
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: qk.openConflicts,
    queryFn: syncApi.openConflicts,
    refetchInterval: 5 * 60_000,
  });
  if (!data?.open) return null;
  return (
    <IconButton
      label={t('Расхождения: {count}', { count: data.open })}
      icon={<TriangleAlert />}
      variant="outline"
      round
      badge={data.open}
      className="text-warning-600 [&>span]:bg-warning-500"
      onClick={() => navigate('/settings/conflicts')}
    />
  );
}

function PresenceButton() {
  const users = usePresenceStore((state) => state.users);
  const connected = usePresenceStore((state) => state.connected);
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        label={
          connected
            ? t('Подключённые пользователи')
            : t('Нет связи с сервером в реальном времени')
        }
        icon={<Users />}
        variant="outline"
        round
        badge={connected ? users.length || undefined : '!'}
        className={cn(!connected && '[&>span]:bg-warning-500')}
        onClick={() => setOpen(true)}
      />
      <PresenceModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function Topbar({ hasNavigation = true }: { hasNavigation?: boolean }) {
  const user = useAuthStore((state) => state.user);
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const setMobileSidebar = useUiStore((state) => state.setMobileSidebar);
  const canPos = useCan(Permission.PosAccess);
  const canSettleConflicts = useCan(CONFLICT_READERS, 'any');
  const exclusive = useExclusiveMode();
  const queryClient = useQueryClient();
  const fetching = useIsFetching();
  const fullscreen = useFullscreen();
  const navigate = useNavigate();
  const [passwordOpen, setPasswordOpen] = useState(false);

  const logout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-[72px] shrink-0 items-center gap-3 bg-ink-50/85 px-4 backdrop-blur-md lg:px-6">
      {hasNavigation ? (
        <>
      <IconButton
        className="lg:hidden"
        label={t('Открыть меню')}
        icon={<Menu />}
        variant="outline"
        round
        onClick={() => setMobileSidebar(true)}
      />
      <IconButton
        className="hidden lg:inline-flex"
        label={collapsed ? t('Развернуть меню') : t('Свернуть меню')}
        icon={collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        variant="outline"
        round
        onClick={toggleSidebar}
      />
        </>
      ) : (
        <span className="hidden sm:block">
          <Logo collapsed />
        </span>
      )}

      <div className="min-w-0 flex-1">{canPos && <ChannelTabs />}</div>

      <div className="flex shrink-0 items-center gap-2">
        {canPos && <ShiftIndicator />}
        <IconButton
          label={t('Обновить данные')}
          icon={<RotateCw className={cn(fetching > 0 && 'animate-spin')} />}
          variant="outline"
          round
          onClick={() => void queryClient.invalidateQueries()}
        />
        {fullscreen.supported && (
          <IconButton
            className="hidden sm:inline-flex"
            label={
              fullscreen.active ? t('Выйти из полноэкранного режима') : t('Полноэкранный режим')
            }
            icon={fullscreen.active ? <Minimize /> : <Maximize />}
            variant="outline"
            round
            onClick={() => void fullscreen.toggle()}
          />
        )}
        {canSettleConflicts && <ConflictsButton />}
        {!exclusive && <PresenceButton />}

        <DropdownMenu
          trigger={
            <button
              type="button"
              className="ml-1 flex h-11 items-center gap-2.5 rounded-full border border-ink-150 bg-white py-1 pr-3 pl-1 shadow-card transition-colors hover:border-ink-300"
            >
              <Avatar name={user?.fullName} />
              <span className="hidden min-w-0 text-left md:block">
                <span className="block max-w-[150px] truncate text-[13px] leading-tight font-semibold text-ink-900">
                  {user?.fullName}
                </span>
                <span className="block max-w-[150px] truncate text-[11px] leading-tight text-ink-500">
                  {user?.isSuperadmin
                    ? user.fullName === 'Суперадмин' // i18n-ignore — stored name, data
                      ? user.login
                      : t('Суперадмин')
                    : (user?.role?.name ?? '—')}
                </span>
              </span>
              <ChevronDown className="hidden size-4 text-ink-400 md:block" />
            </button>
          }
          items={[
            {
              label: t('Я'),
              icon: <UserRound />,
              onClick: () => navigate('/me'),
              hidden: Boolean(exclusive),
            },
            {
              label: t('Сменить пароль'),
              icon: <KeyRound />,
              onClick: () => setPasswordOpen(true),
              hidden: user?.isSuperadmin,
            },
            // The language lives here, not as its own button: the order
            // channels need the width of the topbar.
            ...languageMenuItems({ separatorBefore: !exclusive || !user?.isSuperadmin }),
            {
              // Printers of this computer, connection, backups: the desktop program's own window.
              label: t('Настройки программы'),
              icon: <MonitorCog />,
              onClick: openDesktopSettings,
              hidden: !isDesktop(),
              separatorBefore: true,
            },
            {
              label: t('Выйти из системы'),
              icon: <LogOut />,
              onClick: () => void logout(),
              danger: true,
              separatorBefore: true,
            },
          ]}
        />
        <button
          type="button"
          onClick={() => void logout()}
          className="hidden h-11 items-center gap-2 rounded-full bg-danger-50 pr-1.5 pl-4 text-[13px] font-semibold text-danger-700 transition-colors hover:bg-danger-100 2xl:inline-flex"
        >
          {t('Выход')}
          <span className="flex size-8 items-center justify-center rounded-full bg-danger-600 text-white">
            <LogOut className="size-4" />
          </span>
        </button>
      </div>
      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </header>
  );
}
