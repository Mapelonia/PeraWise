import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const push = useCallback((kind, message) => {
    const id = ++idRef.current;
    setToasts((t) => [...t.slice(-2), { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const api = useMemo(
    () => ({ success: (m) => push("success", m), error: (m) => push("error", m) }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6">
        {toasts.map((t) => {
          const Icon = t.kind === "success" ? CircleCheck : TriangleAlert;
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex animate-fade-up items-center gap-3 rounded-xl bg-navy-900 px-4 py-3 text-sm font-medium text-white shadow-card-hover dark:border dark:border-navy-700"
            >
              <Icon className={`h-5 w-5 ${t.kind === "success" ? "text-emerald-400" : "text-rose-400"}`} aria-hidden="true" />
              {t.message}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
