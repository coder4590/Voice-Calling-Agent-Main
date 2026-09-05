import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/layouts/AppShell";
import { DashboardPage } from "@/pages/DashboardPage";
import { AgentsPage } from "@/pages/agents/AgentsPage";
import { CreateAgentPage } from "@/pages/agents/CreateAgentPage";
import { AgentWorkspacePage } from "@/pages/agents/AgentWorkspacePage";
import { AgentOverviewPage } from "@/pages/agents/AgentOverviewPage";
import { BehaviorPage } from "@/pages/agents/BehaviorPage";
import { VoiceLanguagePage } from "@/pages/agents/VoiceLanguagePage";
import { KnowledgePage } from "@/pages/agents/KnowledgePage";
import { ToolsPage } from "@/pages/agents/ToolsPage";
import { PhoneNumbersPage } from "@/pages/agents/PhoneNumbersPage";
import { TestingPage } from "@/pages/agents/TestingPage";
import { DeploymentsPage } from "@/pages/agents/DeploymentsPage";
import { CallsPage } from "@/pages/agents/CallsPage";
import { CallDetailsPage } from "@/pages/agents/CallDetailsPage";
import { TranscriptsPage } from "@/pages/agents/TranscriptsPage";
import { RecordingsPage } from "@/pages/agents/RecordingsPage";
import { OutcomesPage } from "@/pages/agents/OutcomesPage";
import { AnalyticsPage } from "@/pages/agents/AnalyticsPage";
import { UsagePage } from "@/pages/agents/UsagePage";
import { LogsPage } from "@/pages/agents/LogsPage";
import { SettingsPage } from "@/pages/agents/SettingsPage";
import { BusinessModulePage } from "@/pages/agents/BusinessModulePage";

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/app" replace />} />
        <Route path="/app" element={<DashboardPage />} />
        <Route path="/app/agents" element={<AgentsPage />} />
        <Route path="/app/agents/new" element={<CreateAgentPage />} />
        <Route path="/app/agents/:agentId" element={<AgentWorkspacePage />}>
          <Route index element={<AgentOverviewPage />} />
          <Route path="behavior" element={<BehaviorPage />} />
          <Route path="voice" element={<VoiceLanguagePage />} />
          <Route path="knowledge" element={<KnowledgePage />} />
          <Route path="tools" element={<ToolsPage />} />
          <Route path="phone-numbers" element={<PhoneNumbersPage />} />
          <Route path="testing" element={<TestingPage />} />
          <Route path="deployments" element={<DeploymentsPage />} />
          <Route path="calls" element={<CallsPage />} />
          <Route path="calls/:callId" element={<CallDetailsPage />} />
          <Route path="transcripts" element={<TranscriptsPage />} />
          <Route path="recordings" element={<RecordingsPage />} />
          <Route path="outcomes" element={<OutcomesPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="usage" element={<UsagePage />} />
          <Route path="logs" element={<LogsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="business/:module" element={<BusinessModulePage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}
