import { useState } from 'react';
import { PageHeader } from '../../shared/components/PageHeader';
import { Tabs } from '../../shared/components/Tabs';
import { AccessRequestsTab } from './AccessRequestsTab';
import { CreateInstitutionTab } from './CreateInstitutionTab';
import { InstitutionsTab } from './InstitutionsTab';

type PlatformTabId = 'requests' | 'create' | 'institutions';

const PLATFORM_TABS = [
  { id: 'requests', label: 'Access Requests' },
  { id: 'create', label: 'Create Institution' },
  { id: 'institutions', label: 'Institutions' },
];

export function PlatformAdminPage() {
  const [activeTab, setActiveTab] = useState<PlatformTabId>('requests');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Platform Admin"
        subtitle="Review institutional access requests, onboard new institutions, and manage tenant status."
      />

      <Tabs
        items={PLATFORM_TABS}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as PlatformTabId)}
      />

      {activeTab === 'requests' && <AccessRequestsTab />}
      {activeTab === 'create' && <CreateInstitutionTab />}
      {activeTab === 'institutions' && <InstitutionsTab />}
    </div>
  );
}
