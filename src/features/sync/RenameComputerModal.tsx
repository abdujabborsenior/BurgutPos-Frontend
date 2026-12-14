import { useMutation } from '@tanstack/react-query';
import { MonitorSmartphone } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/http';
import { syncApi, type ComputerView } from '@/api/sync.api';
import { Button, Input, Modal } from '@/components/ui';
import { t } from '@/i18n';
import { invalidateScopes } from '@/lib/realtime';

/** `computer = null` closes the modal. */
export function RenameComputerModal({
  computer,
  onClose,
}: {
  computer: ComputerView | null;
  onClose: () => void;
}) {
  // The last computer stays on the screen while the modal fades.
  const [shown, setShown] = useState(computer);
  const [name, setName] = useState('');
  if (computer !== null && computer !== shown) {
    setShown(computer);
    setName(computer.name);
  }

  const rename = useMutation({
    mutationFn: (input: { no: number; name: string }) => syncApi.rename(input.no, input.name),
    onSuccess: () => {
      toast.success(t('Название сохранено'));
      invalidateScopes('sync');
      onClose();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const ready = name.trim().length > 0;

  return (
    <Modal
      open={computer !== null}
      onClose={onClose}
      locked={rename.isPending}
      icon={<MonitorSmartphone />}
      title={t('Компьютер {letter}', { letter: shown?.letter ?? '' })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={rename.isPending}>
            {t('Отмена')}
          </Button>
          <Button type="submit" form="computer-form" loading={rename.isPending} disabled={!ready}>
            {t('Сохранить')}
          </Button>
        </>
      }
    >
      <form
        id="computer-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (shown && ready) rename.mutate({ no: shown.no, name: name.trim() });
        }}
      >
        <Input
          label={t('Название')}
          value={name}
          maxLength={60}
          autoFocus
          placeholder={t('Например: Касса у входа')}
          onChange={(event) => setName(event.target.value)}
        />
      </form>
    </Modal>
  );
}
