import { PageHeader } from "@/components/page-header";
import { StatsView } from "@/features/admin/StatsView";
import { strings } from "@/lib/strings";

export default function StatsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title={strings.admin.statsTitle}
        subtitle={strings.admin.statsSubtitle}
      />
      <StatsView />
    </div>
  );
}
