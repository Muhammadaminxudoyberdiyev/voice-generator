import { PageHeader } from "@/components/page-header";
import { UsersTable } from "@/features/admin/UsersTable";
import { strings } from "@/lib/strings";

export default function UsersPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title={strings.admin.usersTitle}
        subtitle={strings.admin.usersSubtitle}
      />
      <UsersTable />
    </div>
  );
}
