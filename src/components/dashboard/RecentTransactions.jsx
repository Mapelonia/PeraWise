import { Link } from "react-router-dom";
import { Receipt } from "lucide-react";
import Card from "../ui/Card";
import EmptyState from "../ui/EmptyState";
import TransactionRow from "../transactions/TransactionRow";

export default function RecentTransactions({ transactions = [] }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-5 pb-2 pt-5">
        <h2 className="text-base font-semibold">Recent Transactions</h2>
        <Link
          to="/transactions"
          className="rounded-lg px-2 py-1 text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
        >
          View all
        </Link>
      </div>
      {transactions.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No transactions yet"
          description="Your latest income and expenses will show up here once you add them."
          className="py-14"
        />
      ) : (
        <ul className="divide-y divide-slate-200/70 dark:divide-navy-800">
          {transactions.map((t) => <TransactionRow key={t.id} transaction={t} />)}
        </ul>
      )}
    </Card>
  );
}
