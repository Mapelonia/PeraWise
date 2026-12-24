import { LEVELS } from "./levels";

export default function StatusChip({ level }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${LEVELS[level].chip}`}>{LEVELS[level].label}</span>;
}
