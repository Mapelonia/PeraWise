import { TrendingDown } from "lucide-react";
import TransactionsView from "../components/transactions/TransactionsView";

export default function Expenses() {
  return (
    <TransactionsView
      title="Expenses"
      description="See where your money goes."
      lockedType="expense"
      emptyIcon={TrendingDown}
      emptyTitle="No expenses recorded"
      emptyDescription="Your spending will be listed here, with its category and payment method."
    />
  );
}
