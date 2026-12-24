import { APP_NAME } from "../../config/app";

export default function Logo() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-md shadow-emerald-500/30">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 19V5h5.5a4.5 4.5 0 0 1 0 9H8" />
        </svg>
      </span>
      <span className="text-xl font-bold tracking-tight">{APP_NAME}</span>
    </div>
  );
}
