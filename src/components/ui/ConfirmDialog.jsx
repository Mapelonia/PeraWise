import { CircleHelp, TriangleAlert } from "lucide-react";
import Modal from "./Modal";
import Button from "./Button";

export default function ConfirmDialog({ open, title, message, confirmLabel = "Delete", variant = "danger", onConfirm, onCancel }) {
  const danger = variant === "danger";
  const Icon = danger ? TriangleAlert : CircleHelp;
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} data-autofocus>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="flex gap-4">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${danger ? "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="text-sm text-navy-600 dark:text-navy-200">{message}</div>
      </div>
    </Modal>
  );
}
