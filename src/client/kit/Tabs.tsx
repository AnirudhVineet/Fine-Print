import type { ReactNode } from 'react';

export type TabDef<T extends string> = { id: T; label: string; icon: ReactNode };
export const Tabs = <T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: TabDef<T>[];
  value: T;
  onChange: (id: T) => void;
}) => (
  <div className="fp-tabs" role="tablist">
    {tabs.map((t) => (
      <button key={t.id} role="tab" aria-selected={t.id === value} className="fp-tab" onClick={() => onChange(t.id)}>
        {t.icon}
        {t.label}
      </button>
    ))}
  </div>
);
