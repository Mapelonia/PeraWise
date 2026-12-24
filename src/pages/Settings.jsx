import PageHeader from "../components/ui/PageHeader";
import { AppearanceSection, FinanceSection } from "../components/settings/AppearanceAndFinance";
import { BudgetSection } from "../components/settings/BudgetSection";
import { CategoriesSection } from "../components/settings/CategoriesSection";
import { DataSection } from "../components/settings/DataSection";
import { PrivacySection } from "../components/settings/PrivacySection";

export default function Settings() {
  return (
    <div className="animate-fade-up">
      <PageHeader title="Settings" description="Personalize PeraWise and manage your data." />
      <div className="space-y-4">
        <AppearanceSection />
        <FinanceSection />
        <CategoriesSection />
        <BudgetSection />
        <DataSection />
        <PrivacySection />
      </div>
    </div>
  );
}
