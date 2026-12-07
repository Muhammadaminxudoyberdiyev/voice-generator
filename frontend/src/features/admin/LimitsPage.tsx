import { PageHeader } from "@/components/page-header";
import { LimitsView } from "@/features/admin/LimitsView";
import { strings } from "@/lib/strings";

export default function LimitsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title={strings.admin.limitsTitle}
        subtitle={strings.admin.limitsSubtitle}
      />
      <LimitsView />
    </div>
  );
}
