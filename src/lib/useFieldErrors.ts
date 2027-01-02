import { useEffect } from 'react';
import { typed, useFields } from '../stores/useFields';

/**
 * One error at a time, shown under the field it belongs to.
 *
 *   const { fail, field } = useFieldErrors(modalVisible);
 *   <Input label="Name *" value={name} {...field('name', setName)} />
 *   if (!name.trim()) return fail('name', 'Enter a name.');
 *
 * The error goes away when that field is edited, or when any `resetOn` value changes.
 */
export function useFieldErrors(...resetOn: unknown[]) {
  const [{ current }, { current: setCurrent }] = useFields(() => ({
    current: typed<{ name: string; message: string; key: number } | null>(null),
  }));

  // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller lists what resets the error
  useEffect(() => setCurrent(null), resetOn);

  const fail = (name: string, message: string) => setCurrent((prev) => ({ name, message, key: (prev?.key ?? 0) + 1 }));

  const field = (name: string, setValue: (value: string) => void) => {
    const mine = current?.name === name ? current : null;
    return {
      error: mine?.message,
      errorKey: mine?.key,
      onChangeText: (value: string) => {
        if (mine) setCurrent(null);
        setValue(value);
      },
    };
  };

  return { fail, field };
}
