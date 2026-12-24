import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { BudgetProvider } from "./context/BudgetContext";
import { CategoriesProvider } from "./context/CategoriesContext";
import { RecurringProvider } from "./context/RecurringContext";
import { SavingsProvider } from "./context/SavingsContext";
import { SettingsProvider } from "./context/SettingsContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { TransactionsProvider } from "./context/TransactionsContext";
import { migrateAllStorage } from "./lib/migrateStorage";
import "./index.css";

migrateAllStorage(); // move data saved under the old MyFinance name, before any provider reads it

// Order matters: categories load first (everything validates against them), and budgets/recurring need settings and transactions.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <CategoriesProvider>
          <SettingsProvider>
            <TransactionsProvider>
              <RecurringProvider>
                <SavingsProvider>
                  <BudgetProvider>
                    <BrowserRouter>
                      <App />
                    </BrowserRouter>
                  </BudgetProvider>
                </SavingsProvider>
              </RecurringProvider>
            </TransactionsProvider>
          </SettingsProvider>
        </CategoriesProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>
);
