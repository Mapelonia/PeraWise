import { Suspense, useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { NAV_ITEMS, SETTINGS_ITEM } from "../../config/navigation";
import { APP_NAME } from "../../config/app";
import { takeFlash } from "../../lib/backup";
import { useToast } from "../../context/ToastContext";
import ErrorBoundary from "../ui/ErrorBoundary";
import PageFallback from "../ui/PageFallback";
import Sidebar from "./Sidebar";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

const TITLES = Object.fromEntries([...NAV_ITEMS, SETTINGS_ITEM].map((i) => [i.path, i.label]));

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const toast = useToast();
  const mainRef = useRef(null);
  const menuButton = useRef(null);
  const closeButton = useRef(null);
  const firstRender = useRef(true);

  // Route change: close drawer, scroll to top, update the tab title, and move focus to the content for keyboard and screen reader users.
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
    document.title = `${TITLES[pathname] ?? "Dashboard"} · ${APP_NAME}`;
    if (firstRender.current) firstRender.current = false;
    else mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  // One-time message left by an action that reloaded the app (restore, delete all).
  useEffect(() => {
    const message = takeFlash();
    if (message) toast.success(message);
  }, [toast]);

  // Drawer: Escape closes, body scroll locked, focus moves in and returns to the menu button.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const opener = menuButton.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, [open]);

  return (
    <div className="min-h-screen">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-xl focus:bg-emerald-500 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white">
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/70 dark:border-navy-800 lg:block">
        <Sidebar />
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 py-3 backdrop-blur dark:border-navy-800 dark:bg-navy-900/80 lg:hidden">
        <button
          ref={menuButton}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          aria-haspopup="dialog"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-navy-600 transition-colors hover:bg-slate-100 dark:text-navy-200 dark:hover:bg-navy-800"
        >
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>
        <Logo />
        <ThemeToggle />
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="absolute inset-0 animate-fade-in bg-navy-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] animate-slide-in shadow-2xl">
            <button
              ref={closeButton}
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-lg text-navy-500 hover:bg-slate-100 dark:text-navy-200 dark:hover:bg-navy-800"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main id="main-content" ref={mainRef} tabIndex={-1} className="outline-none lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<PageFallback />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
}
