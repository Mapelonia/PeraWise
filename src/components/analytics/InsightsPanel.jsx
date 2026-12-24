import { CircleCheck, Info, Lightbulb, OctagonAlert, TriangleAlert } from "lucide-react";
import Card from "../ui/Card";

const TONES = {
  danger: { icon: OctagonAlert, box: "bg-rose-50 dark:bg-rose-500/10", icn: "text-rose-600 dark:text-rose-400" },
  warning: { icon: TriangleAlert, box: "bg-amber-50 dark:bg-amber-500/10", icn: "text-amber-600 dark:text-amber-400" },
  positive: { icon: CircleCheck, box: "bg-emerald-50 dark:bg-emerald-500/10", icn: "text-emerald-600 dark:text-emerald-400" },
  neutral: { icon: Info, box: "bg-slate-50 dark:bg-navy-800/60", icn: "text-navy-500 dark:text-navy-300" },
};

export default function InsightsPanel({ insights }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2">
        <Lightbulb className="h-5 w-5 text-emerald-500" aria-hidden="true" />
        <h2 className="text-base font-semibold">Financial Insights</h2>
      </div>
      <p className="text-sm text-navy-500 dark:text-navy-300">Generated from your records for the selected period.</p>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {insights.map((i) => {
          const t = TONES[i.tone];
          const Icon = t.icon;
          return (
            <li key={i.id} className={`flex gap-3 rounded-2xl p-4 ${t.box}`}>
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${t.icn}`} aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">{i.title}</p>
                <p className="mt-0.5 text-sm text-navy-600 dark:text-navy-200">{i.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
