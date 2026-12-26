import DashboardLayout from '../../components/layout/DashboardLayout';
import AquaAIChatWidget from '../../components/ai/AquaAIChatWidget';

export default function AquaAdminAssistantPage() {
  return (
    <DashboardLayout
      title="AquaAI Admin Assistant"
      subtitle="Ask questions about campus drinking water complaints, urgent issues, building hotspots & inspections"
    >
      <div className="max-w-5xl mx-auto">
        <AquaAIChatWidget mode="embedded" role="admin" />
      </div>
    </DashboardLayout>
  );
}
