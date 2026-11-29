import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type ToastAction = { label: string; run: () => void };
type ToastItem = { id: number; msg: string; action?: ToastAction };
type Show = (msg: string, action?: ToastAction) => void;
const Ctx = createContext<Show>(() => undefined);
export const useToast = (): Show => useContext(Ctx);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<ToastItem[]>([]);
  const n = useRef(0);
  const show = useCallback<Show>((msg, action) => {
    const id = ++n.current;
    setItems((x) => [...x.slice(-1), { id, msg, ...(action ? { action } : {}) }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), action ? 7000 : 3500);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="fp-toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="fp-toast" role="status">
            <span>{t.msg}</span>
            {t.action && (
              <button
                onClick={() => {
                  setItems((x) => x.filter((i) => i.id !== t.id));
                  t.action?.run();
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
};
