import { ArrowLeftRight } from "lucide-react";
import TransactionsView from "../components/transactions/TransactionsView";

export default function Transactions() {
  return (
    <TransactionsView
      title="Transactions"
      description="Every income and expense in one place."
      emptyIcon={ArrowLeftRight}
      emptyTitle="No transactions yet"
      emptyDescription="Add your first income or expense and it will show up here."
    />
  );
}
