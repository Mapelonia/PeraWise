import { useState } from "react";
import { FileDown, FileSpreadsheet } from "lucide-react";
import Button from "../ui/Button";
import { useToast } from "../../context/ToastContext";

export default function ExportButtons({ report }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);

  const run = async (kind) => {
    if (!report || busy) return;
    setBusy(kind);
    try {
      if (kind === "csv") {
        const { downloadReportCsv } = await import("../../lib/reportCsv");
        downloadReportCsv(report);
      } else {
        const { downloadReportPdf } = await import("../../lib/reportPdf"); // jsPDF loads only when needed
        downloadReportPdf(report);
      }
      toast.success(`${kind.toUpperCase()} report downloaded`);
    } catch (e) {
      console.error(e);
      toast.error(`Could not create the ${kind.toUpperCase()} report`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" icon={FileSpreadsheet} disabled={!report || busy !== null} onClick={() => run("csv")}>
        {busy === "csv" ? "Preparing…" : "Export CSV"}
      </Button>
      <Button variant="secondary" icon={FileDown} disabled={!report || busy !== null} onClick={() => run("pdf")}>
        {busy === "pdf" ? "Preparing…" : "Export PDF"}
      </Button>
    </div>
  );
}
