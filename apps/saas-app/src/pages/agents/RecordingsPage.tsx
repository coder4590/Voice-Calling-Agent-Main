import { Settings2 } from "lucide-react";

export function RecordingsPage() {
  return (
    <div className="page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">Agent workspace</p>
          <h2>Recordings</h2>
          <p className="page-description">
            This is the production information-architecture boundary for Recordings.
            Its domain state and actions will connect to the existing control-plane service.
          </p>
        </div>
      </section>
      <section className="panel feature-placeholder">
        <div className="empty-icon"><Settings2 size={20} /></div>
        <h3>Recordings workspace</h3>
        <p>Navigation and page state are live. Domain integration is the next implementation layer.</p>
      </section>
    </div>
  );
}
