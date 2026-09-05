import { updateAgent } from "@/api/agents";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Database,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe2,
  Layers3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import {
  createKnowledgeBase,
  createKnowledgeDocument,
  createKnowledgeSource,
  listKnowledgeBases,
  listKnowledgeDocuments,
  listKnowledgeSources,
  type KnowledgeBase,
  type KnowledgeDocument,
  type KnowledgeSource,
  type KnowledgeSourceType,
} from "@/api/knowledge";
import type { Agent } from "@/types/agent";

type Context = {
  agent: Agent;
  setAgent: (agent: Agent) => void;
  refreshIdeState: () => Promise<void>;
};

type ModalMode =
  | null
  | "knowledge-base"
  | "source"
  | "document";

const sourceTypeMeta: Record<
  KnowledgeSourceType,
  {
    label: string;
    description: string;
    icon: typeof FileText;
  }
> = {
  text: {
    label: "Text / FAQ",
    description: "Paste business rules, FAQs, or operational notes.",
    icon: FileText,
  },
  url: {
    label: "Website URL",
    description: "Connect a source URL for future ingestion.",
    icon: Globe2,
  },
  file: {
    label: "File",
    description: "Register a file source for document ingestion.",
    icon: Upload,
  },
  structured: {
    label: "Structured data",
    description: "Business records such as menus or service catalogs.",
    icon: Database,
  },
};

function formatDate(value: string) {
  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusClass(status: KnowledgeDocument["status"]) {
  return `knowledge-status ${status}`;
}

function statusLabel(status: KnowledgeDocument["status"]) {
  if (status === "processing") return "Indexing";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function KnowledgePage() {
  const {
    agent,
    setAgent,
    refreshIdeState,
  } = useOutletContext<Context>();
  const { agentId } = useParams();

  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [selectedBaseId, setSelectedBaseId] = useState("");
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [search, setSearch] = useState("");
  const [activePanel, setActivePanel] = useState<"sources" | "documents">(
    "sources",
  );
  const [modal, setModal] = useState<ModalMode>(null);

  const [baseName, setBaseName] = useState("");
  const [baseKey, setBaseKey] = useState("");
  const [baseDescription, setBaseDescription] = useState("");

  const [sourceType, setSourceType] =
    useState<KnowledgeSourceType>("text");
  const [sourceName, setSourceName] = useState("");
  const [sourceExternalKey, setSourceExternalKey] = useState("");

  const [documentSourceId, setDocumentSourceId] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [documentContent, setDocumentContent] = useState("");

  const [knowledgeMode, setKnowledgeMode] = useState(
    typeof agent.configuration.knowledgeMode === "string"
      ? agent.configuration.knowledgeMode
      : "business_reference",
  );

  const [searchLimit, setSearchLimit] = useState(
    typeof agent.configuration.knowledgeSearchLimit === "number"
      ? agent.configuration.knowledgeSearchLimit
      : 5,
  );

  const [minSimilarity, setMinSimilarity] = useState(
    typeof agent.configuration.knowledgeMinSimilarity === "number"
      ? agent.configuration.knowledgeMinSimilarity
      : 0.35,
  );

  const [knowledgeInstructions, setKnowledgeInstructions] = useState(
    typeof agent.configuration.knowledgeInstructions === "string"
      ? agent.configuration.knowledgeInstructions
      : "",
  );

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadBases() {
    setError(null);
    try {
      const bases = await listKnowledgeBases();
      setKnowledgeBases(bases);
      if (!selectedBaseId && bases[0]) {
        setSelectedBaseId(bases[0].id);
      } else if (
        selectedBaseId &&
        !bases.some((base) => base.id === selectedBaseId)
      ) {
        setSelectedBaseId(bases[0]?.id ?? "");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load knowledge bases.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadDetails(baseId: string) {
    setDetailLoading(true);
    setError(null);
    try {
      const [loadedSources, loadedDocuments] = await Promise.all([
        listKnowledgeSources(baseId),
        listKnowledgeDocuments(baseId),
      ]);
      setSources(loadedSources);
      setDocuments(loadedDocuments);
      if (!documentSourceId && loadedSources[0]) {
        setDocumentSourceId(loadedSources[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load knowledge data.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    void loadBases();
    // Initial agent workspace load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  useEffect(() => {
    if (!selectedBaseId) {
      setSources([]);
      setDocuments([]);
      return;
    }
    void loadDetails(selectedBaseId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBaseId]);

  const selectedBase = useMemo(
    () => knowledgeBases.find((base) => base.id === selectedBaseId) ?? null,
    [knowledgeBases, selectedBaseId],
  );

  const visibleSources = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sources;
    return sources.filter((source) =>
      `${source.name} ${source.sourceType} ${source.status}`
        .toLowerCase()
        .includes(query),
    );
  }, [sources, search]);

  const visibleDocuments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return documents;
    return documents.filter((document) =>
      `${document.title} ${document.status} ${document.mimeType ?? ""}`
        .toLowerCase()
        .includes(query),
    );
  }, [documents, search]);

  async function connectKnowledgeBase() {
    if (!selectedBaseId) {
      setError("Select a knowledge base first.");
      return;
    }

    const selected = knowledgeBases.find(
      (base) => base.id === selectedBaseId,
    );

    if (!selected) {
      setError("Selected knowledge base could not be found.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const result = await updateAgent(agent.id, {
        configuration: {
          ...agent.configuration,
          knowledgeBaseId: selected.id,
        },
      });

      setAgent(result.agent);
      await refreshIdeState();

      setNotice(
        `Knowledge base "${selected.name}" connected to this Agent.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to connect knowledge base.",
      );
    } finally {
      setSaving(false);
    }
  }

  function closeModal() {
    setModal(null);
    setError(null);
    setBaseName("");
    setBaseKey("");
    setBaseDescription("");
    setSourceName("");
    setSourceExternalKey("");
    setDocumentTitle("");
    setDocumentContent("");
  }

  async function submitKnowledgeBase() {
    if (!baseName.trim() || !baseKey.trim()) {
      setError("Name and key are required.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const created = await createKnowledgeBase({
        name: baseName,
        key: baseKey,
        description: baseDescription,
      });

      setKnowledgeBases((current) => [created, ...current]);
      setSelectedBaseId(created.id);
      setNotice(`Knowledge base "${created.name}" created.`);
      closeModal();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create knowledge base.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitSource() {
    if (!selectedBaseId || !sourceName.trim()) {
      setError("Source name is required.");
      return;
    }

    if (sourceType === "url" && !sourceExternalKey.trim()) {
      setError("Enter the source URL.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const created = await createKnowledgeSource({
        knowledgeBaseId: selectedBaseId,
        sourceType,
        name: sourceName,
        externalKey: sourceExternalKey,
      });

      setSources((current) => [created, ...current]);
      setDocumentSourceId(created.id);
      setNotice(`Source "${created.name}" created.`);
      closeModal();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create source.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitDocument() {
    if (!selectedBaseId || !documentSourceId || !documentTitle.trim()) {
      setError("Source and document title are required.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const created = await createKnowledgeDocument({
        knowledgeBaseId: selectedBaseId,
        sourceId: documentSourceId,
        title: documentTitle,
        mimeType: "text/plain",
        contentText: documentContent,
      });

      setDocuments((current) => [created, ...current]);
      setActivePanel("documents");
      setNotice(`Document "${created.title}" created.`);
      closeModal();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create document.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function refresh() {
    setRefreshing(true);
    setNotice(null);
    await loadBases();
    if (selectedBaseId) {
      await loadDetails(selectedBaseId);
    }
    setRefreshing(false);
  }

  return (
    <div className="page knowledge-workspace-page">
      <section className="page-header knowledge-page-header">
        <div>
          <p className="eyebrow">Agent workspace / Build</p>
          <div className="knowledge-title-row">
            <h2>Knowledge</h2>
            <span className="knowledge-agent-chip">
              <Sparkles size={12} />
              {agent.name}
            </span>
          </div>
          <p className="page-description">
            Curate the business information this agent can reference without
            putting the entire business database into every conversation.
          </p>
        </div>

        <div className="knowledge-header-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={refresh}
            disabled={refreshing}
          >
            {refreshing ? (
              <Loader2 className="spin" size={15} />
            ) : (
              <RefreshCw size={15} />
            )}
            Refresh
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={() => setModal("knowledge-base")}
          >
            <Plus size={15} />
            New knowledge base
          </button>
        </div>
      </section>

      {error && (
        <div className="form-error">
          <X size={16} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="success-banner">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      <section className="knowledge-summary-grid">
        <div className="panel knowledge-summary-card">
          <div className="knowledge-summary-icon">
            <Layers3 size={17} />
          </div>
          <div>
            <span>Knowledge bases</span>
            <strong>{knowledgeBases.length}</strong>
          </div>
        </div>

        <div className="panel knowledge-summary-card">
          <div className="knowledge-summary-icon">
            <FolderOpen size={17} />
          </div>
          <div>
            <span>Sources</span>
            <strong>{sources.length}</strong>
          </div>
        </div>

        <div className="panel knowledge-summary-card">
          <div className="knowledge-summary-icon">
            <FileText size={17} />
          </div>
          <div>
            <span>Documents</span>
            <strong>{documents.length}</strong>
          </div>
        </div>

        <div className="panel knowledge-summary-card">
          <div className="knowledge-summary-icon">
            <Sparkles size={17} />
          </div>
          <div>
            <span>Agent context</span>
            <strong>{selectedBase ? "Available" : "Not configured"}</strong>
          </div>
        </div>
      </section>

      <section className="knowledge-agent-connection panel">
        <div className="knowledge-agent-connection-copy">
          <span className="panel-kicker">
            Agent connection
          </span>

          <strong>
            {agent.configuration.knowledgeBaseId === selectedBaseId
              ? "Connected to this Agent"
              : "Knowledge base not connected"}
          </strong>

          <small>
            {agent.configuration.knowledgeBaseId === selectedBaseId
              ? "This knowledge base is part of the current Agent configuration."
              : "Connect this knowledge base to include it in the Agent configuration and create a new revision."}
          </small>
        </div>

        {agent.configuration.knowledgeBaseId === selectedBaseId ? (
          <span className="status-badge active">
            <span />
            Connected
          </span>
        ) : (
          <button
            className="primary-button"
            type="button"
            onClick={() => void connectKnowledgeBase()}
            disabled={saving || !selectedBaseId}
          >
            {saving ? "Connecting..." : "Connect to Agent"}
          </button>
        )}
      </section>

      <section className="knowledge-main-grid">
        <div className="panel knowledge-bases-panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Knowledge library</span>
              <h2>Your business knowledge</h2>
            </div>
            <BookOpen size={18} />
          </div>

          {loading ? (
            <div className="empty-state">
              <Loader2 className="spin" size={20} />
              <h3>Loading knowledge bases</h3>
            </div>
          ) : knowledgeBases.length === 0 ? (
            <div className="knowledge-empty">
              <div className="knowledge-empty-icon">
                <BookOpen size={22} />
              </div>
              <h3>Create your first knowledge base</h3>
              <p>
                Keep restaurant rules, menus, FAQs, policies, and other business
                reference information organized in one place.
              </p>
              <button
                className="primary-button"
                type="button"
                onClick={() => setModal("knowledge-base")}
              >
                <Plus size={15} />
                Create knowledge base
              </button>
            </div>
          ) : (
            <div className="knowledge-base-list">
              {knowledgeBases.map((base) => (
                <button
                  className={`knowledge-base-card ${
                    base.id === selectedBaseId ? "active" : ""
                  }`}
                  key={base.id}
                  type="button"
                  onClick={() => {
                    setSelectedBaseId(base.id);
                    setNotice(null);
                  }}
                >
                  <div className="knowledge-base-card-icon">
                    <Layers3 size={16} />
                  </div>
                  <div className="knowledge-base-card-copy">
                    <strong>{base.name}</strong>
                    <span>{base.key}</span>
                    <p>{base.description || "No description yet."}</p>
                  </div>
                  <div className="knowledge-base-card-meta">
                    <span className="knowledge-active-dot" />
                    {base.status}
                    <ChevronDown size={13} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="panel knowledge-detail-panel">
          <div className="panel-header knowledge-detail-header">
            <div>
              <span className="panel-kicker">
                {selectedBase ? "Selected knowledge base" : "Workspace"}
              </span>
              <h2>{selectedBase?.name ?? "Select a knowledge base"}</h2>
              {selectedBase && (
                <p className="knowledge-detail-description">
                  {selectedBase.description ||
                    "This knowledge base is ready for business sources."}
                </p>
              )}
            </div>
            {selectedBase && (
              <button
                className="secondary-button"
                type="button"
                onClick={() => setModal("source")}
              >
                <Plus size={15} />
                Add source
              </button>
            )}
          </div>

          {!selectedBase ? (
            <div className="knowledge-empty detail">
              <div className="knowledge-empty-icon">
                <Database size={22} />
              </div>
              <h3>No knowledge base selected</h3>
              <p>
                Create or select a knowledge base to manage the information
                available to this agent.
              </p>
            </div>
          ) : (
            <>
              <div className="knowledge-toolbar">
                <div className="knowledge-tabs">
                  <button
                    className={activePanel === "sources" ? "active" : ""}
                    type="button"
                    onClick={() => setActivePanel("sources")}
                  >
                    <FolderOpen size={14} />
                    Sources
                    <span>{sources.length}</span>
                  </button>
                  <button
                    className={activePanel === "documents" ? "active" : ""}
                    type="button"
                    onClick={() => setActivePanel("documents")}
                  >
                    <FileText size={14} />
                    Documents
                    <span>{documents.length}</span>
                  </button>
                </div>

                <label className="knowledge-search">
                  <Search size={14} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={
                      activePanel === "sources"
                        ? "Search sources..."
                        : "Search documents..."
                    }
                  />
                </label>
              </div>

              {detailLoading ? (
                <div className="empty-state knowledge-detail-loading">
                  <Loader2 className="spin" size={20} />
                  <h3>Refreshing knowledge</h3>
                </div>
              ) : activePanel === "sources" ? (
                visibleSources.length === 0 ? (
                  <div className="knowledge-empty detail">
                    <div className="knowledge-empty-icon">
                      <FolderOpen size={21} />
                    </div>
                    <h3>No sources yet</h3>
                    <p>
                      Add text, a URL, a file source, or structured business
                      data to begin building this knowledge base.
                    </p>
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => setModal("source")}
                    >
                      <Plus size={15} />
                      Add source
                    </button>
                  </div>
                ) : (
                  <div className="knowledge-table">
                    <div className="knowledge-table-head sources-grid">
                      <span>Source</span>
                      <span>Type</span>
                      <span>Status</span>
                      <span>Updated</span>
                    </div>
                    {visibleSources.map((source) => {
                      const Icon =
                        sourceTypeMeta[source.sourceType].icon;
                      return (
                        <div className="knowledge-table-row sources-grid" key={source.id}>
                          <div className="knowledge-name-cell">
                            <span className="knowledge-row-icon">
                              <Icon size={14} />
                            </span>
                            <div>
                              <strong>{source.name}</strong>
                              <small>
                                {source.externalKey || source.sourceType}
                              </small>
                            </div>
                          </div>
                          <span className="knowledge-muted">
                            {sourceTypeMeta[source.sourceType].label}
                          </span>
                          <span className={statusClass(source.status)}>
                            {source.status === "ready" ? (
                              <CheckCircle2 size={13} />
                            ) : source.status === "processing" ? (
                              <Clock3 size={13} />
                            ) : null}
                            {statusLabel(source.status)}
                          </span>
                          <span className="knowledge-muted">
                            {formatDate(source.updatedAt)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : visibleDocuments.length === 0 ? (
                <div className="knowledge-empty detail">
                  <div className="knowledge-empty-icon">
                    <FileText size={21} />
                  </div>
                  <h3>No documents yet</h3>
                  <p>
                    Create a text document under one of the sources in this
                    knowledge base.
                  </p>
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => setModal("document")}
                    disabled={sources.length === 0}
                  >
                    <Plus size={15} />
                    Add document
                  </button>
                </div>
              ) : (
                <div className="knowledge-table">
                  <div className="knowledge-table-head documents-grid">
                    <span>Document</span>
                    <span>Source</span>
                    <span>Status</span>
                    <span>Updated</span>
                  </div>
                  {visibleDocuments.map((document) => {
                    const source = sources.find(
                      (item) => item.id === document.sourceId,
                    );
                    return (
                      <div
                        className="knowledge-table-row documents-grid"
                        key={document.id}
                      >
                        <div className="knowledge-name-cell">
                          <span className="knowledge-row-icon">
                            <FileText size={14} />
                          </span>
                          <div>
                            <strong>{document.title}</strong>
                            <small>
                              {document.mimeType || "text/plain"}
                            </small>
                          </div>
                        </div>
                        <span className="knowledge-muted">
                          {source?.name || "Unknown source"}
                        </span>
                        <span className={statusClass(document.status)}>
                          {document.status === "ready" ? (
                            <CheckCircle2 size={13} />
                          ) : (
                            <Clock3 size={13} />
                          )}
                          {statusLabel(document.status)}
                        </span>
                        <span className="knowledge-muted">
                          {formatDate(document.updatedAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {selectedBase && (
        <section className="panel knowledge-configuration-panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Agent configuration</span>
              <h2>How this Agent uses knowledge</h2>
              <p className="knowledge-detail-description">
                Control what kind of business information the Agent should use
                and how retrieval behaves during conversations.
              </p>
            </div>
            <Sparkles size={18} />
          </div>

          <div className="knowledge-configuration-grid">
            <label className="form-field">
              <span>Knowledge purpose</span>
              <select
                value={knowledgeMode}
                onChange={(event) =>
                  setKnowledgeMode(event.target.value)
                }
              >
                <option value="business_reference">
                  Business Reference
                </option>
                <option value="menu_catalog">
                  Menu & Catalog
                </option>
                <option value="faqs_policies">
                  FAQs & Policies
                </option>
                <option value="general_reference">
                  General Reference
                </option>
              </select>
              <small>
                Defines the type of information this Agent should rely on.
              </small>
            </label>

            <label className="form-field">
              <span>Results per search</span>
              <select
                value={searchLimit}
                onChange={(event) =>
                  setSearchLimit(Number(event.target.value))
                }
              >
                <option value={3}>3 results</option>
                <option value={5}>5 results</option>
                <option value={8}>8 results</option>
                <option value={10}>10 results</option>
              </select>
              <small>
                Number of relevant knowledge chunks returned to the Agent.
              </small>
            </label>

            <label className="form-field">
              <span>Minimum relevance</span>
              <select
                value={minSimilarity}
                onChange={(event) =>
                  setMinSimilarity(Number(event.target.value))
                }
              >
                <option value={0.25}>Broad</option>
                <option value={0.35}>Balanced</option>
                <option value={0.45}>Strict</option>
                <option value={0.55}>Very strict</option>
              </select>
              <small>
                Higher values require stronger semantic matches.
              </small>
            </label>

            <label className="form-field knowledge-instructions-field">
              <span>Knowledge instructions</span>
              <textarea
                rows={4}
                value={knowledgeInstructions}
                onChange={(event) =>
                  setKnowledgeInstructions(event.target.value)
                }
                placeholder="Example: Use the knowledge base for restaurant policies, opening hours, delivery rules, and FAQs. Never invent information that is not present."
              />
              <small>
                Additional instructions for answering from retrieved knowledge.
              </small>
            </label>
          </div>

          <div className="knowledge-configuration-actions">
            <button
              className="primary-button"
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                setError(null);
                setNotice(null);

                try {
                  const result = await updateAgent(agent.id, {
                    configuration: {
                      ...agent.configuration,
                      knowledgeBaseId: selectedBase.id,
                      knowledgeMode,
                      knowledgeSearchLimit: searchLimit,
                      knowledgeMinSimilarity: minSimilarity,
                      knowledgeInstructions:
                        knowledgeInstructions.trim(),
                    },
                  });

                  setAgent(result.agent);
                  await refreshIdeState();

                  setNotice(
                    "Knowledge configuration saved to this Agent.",
                  );
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Failed to save knowledge configuration.",
                  );
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? "Saving..." : "Save knowledge configuration"}
            </button>
          </div>
        </section>
      )}

      {modal && (
        <div className="knowledge-modal-backdrop" role="presentation">
          <div className="knowledge-modal" role="dialog" aria-modal="true">
            <div className="knowledge-modal-header">
              <div>
                <span className="panel-kicker">
                  {modal === "knowledge-base"
                    ? "Knowledge library"
                    : modal === "source"
                      ? "Source configuration"
                      : "Document entry"}
                </span>
                <h3>
                  {modal === "knowledge-base"
                    ? "Create knowledge base"
                    : modal === "source"
                      ? "Add a source"
                      : "Add a document"}
                </h3>
              </div>
              <button
                className="icon-button"
                type="button"
                onClick={closeModal}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {modal === "knowledge-base" ? (
              <div className="knowledge-form">
                <label className="form-field">
                  <span>Name</span>
                  <input
                    autoFocus
                    value={baseName}
                    onChange={(event) => setBaseName(event.target.value)}
                    placeholder="Restaurant Knowledge"
                  />
                </label>
                <label className="form-field">
                  <span>Key</span>
                  <input
                    value={baseKey}
                    onChange={(event) => setBaseKey(event.target.value)}
                    placeholder="restaurant-knowledge"
                  />
                </label>
                <label className="form-field">
                  <span>Description <small>optional</small></span>
                  <textarea
                    rows={4}
                    value={baseDescription}
                    onChange={(event) =>
                      setBaseDescription(event.target.value)
                    }
                    placeholder="Menu, policies, FAQs, and business reference information."
                  />
                </label>
              </div>
            ) : modal === "source" ? (
              <div className="knowledge-form">
                <div className="source-type-grid">
                  {(Object.keys(sourceTypeMeta) as KnowledgeSourceType[]).map(
                    (type) => {
                      const Icon = sourceTypeMeta[type].icon;
                      return (
                        <button
                          className={`source-type-card ${
                            sourceType === type ? "active" : ""
                          }`}
                          type="button"
                          key={type}
                          onClick={() => setSourceType(type)}
                        >
                          <Icon size={17} />
                          <strong>{sourceTypeMeta[type].label}</strong>
                          <span>{sourceTypeMeta[type].description}</span>
                        </button>
                      );
                    },
                  )}
                </div>

                <label className="form-field">
                  <span>Source name</span>
                  <input
                    autoFocus
                    value={sourceName}
                    onChange={(event) => setSourceName(event.target.value)}
                    placeholder="Restaurant FAQ"
                  />
                </label>

                {sourceType === "url" && (
                  <label className="form-field">
                    <span>URL</span>
                    <input
                      value={sourceExternalKey}
                      onChange={(event) =>
                        setSourceExternalKey(event.target.value)
                      }
                      placeholder="https://example.com/faq"
                    />
                  </label>
                )}

                {sourceType !== "url" && (
                  <div className="knowledge-helper">
                    <Sparkles size={14} />
                    <span>
                      This batch registers the source boundary. Ingestion and
                      indexing will be connected in the next Knowledge backend
                      slice.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="knowledge-form">
                <label className="form-field">
                  <span>Source</span>
                  <select
                    autoFocus
                    value={documentSourceId}
                    onChange={(event) =>
                      setDocumentSourceId(event.target.value)
                    }
                  >
                    <option value="">Select a source</option>
                    {sources.map((source) => (
                      <option key={source.id} value={source.id}>
                        {source.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span>Document title</span>
                  <input
                    value={documentTitle}
                    onChange={(event) =>
                      setDocumentTitle(event.target.value)
                    }
                    placeholder="Delivery FAQ"
                  />
                </label>
                <label className="form-field">
                  <span>Content</span>
                  <textarea
                    rows={8}
                    value={documentContent}
                    onChange={(event) =>
                      setDocumentContent(event.target.value)
                    }
                    placeholder="Paste the actual business information here..."
                  />
                </label>
              </div>
            )}

            <div className="knowledge-modal-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={closeModal}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                className="primary-button"
                type="button"
                disabled={saving}
                onClick={
                  modal === "knowledge-base"
                    ? submitKnowledgeBase
                    : modal === "source"
                      ? submitSource
                      : submitDocument
                }
              >
                {saving ? <Loader2 className="spin" size={15} /> : <CheckCircle2 size={15} />}
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
