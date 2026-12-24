import { TrendingUp } from "lucide-react";
import TransactionsView from "../components/transactions/TransactionsView";

export default function Income() {
  return (
    <TransactionsView
      title="Income"
      description="Track where your money comes from."
      lockedType="income"
      emptyIcon={TrendingUp}
      emptyTitle="No income recorded"
      emptyDescription="Your allowance, salary and other earnings will be listed here."
    />
  );
}
