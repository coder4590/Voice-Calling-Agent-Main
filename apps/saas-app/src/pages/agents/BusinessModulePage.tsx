import {
  ArrowUpRight, BarChart3, ClipboardList, Layers3, Package,
  Plus, ShoppingCart, Sparkles, UsersRound,
} from "lucide-react";
import { useParams } from "react-router-dom";

type ModuleConfig = {
  title: string;
  kicker: string;
  description: string;
  icon: typeof ShoppingCart;
  metrics: [string, string][];
  primaryAction: string;
};

const modules: Record<string, ModuleConfig> = {
  menu: {
    title: "Menu & Dishes",
    kicker: "Business Operations / Menu",
    description: "Manage the structured menu knowledge the ordering agent can reason over during customer conversations.",
    icon: Layers3,
    metrics: [["Menu items", "0"], ["Categories", "0"], ["Unavailable", "0"]],
    primaryAction: "Add menu item",
  },
  orders: {
    title: "Orders",
    kicker: "Business Operations / Orders",
    description: "Track orders created through voice interactions from confirmation through completion.",
    icon: ShoppingCart,
    metrics: [["New", "0"], ["Preparing", "0"], ["Completed", "0"]],
    primaryAction: "Create test order",
  },
  kitchen: {
    title: "Kitchen",
    kicker: "Business Operations / Kitchen",
    description: "Operational queue for orders routed from the agent into the kitchen workflow.",
    icon: ClipboardList,
    metrics: [["Queued", "0"], ["Preparing", "0"], ["Ready", "0"]],
    primaryAction: "Open kitchen queue",
  },
  customers: {
    title: "Customers",
    kicker: "Business Operations / Customers",
    description: "Business customer context collected or updated through agent interactions.",
    icon: UsersRound,
    metrics: [["Customers", "0"], ["Returning", "0"], ["New today", "0"]],
    primaryAction: "Add customer",
  },
  automation: {
    title: "Order Automation",
    kicker: "Business Operations / Automation",
    description: "Define the handoff from a confirmed voice order into downstream business systems.",
    icon: Sparkles,
    metrics: [["Automations", "0"], ["Healthy", "0"], ["Failed", "0"]],
    primaryAction: "Create automation",
  },
  analytics: {
    title: "Business Analytics",
    kicker: "Business Operations / Analytics",
    description: "Business outcomes produced by this agent, beyond call-level analytics.",
    icon: BarChart3,
    metrics: [["Orders", "0"], ["Revenue", "0"], ["Conversion", "—"]],
    primaryAction: "View report",
  },
  promotions: {
    title: "Promotions",
    kicker: "Business Operations / Promotions",
    description: "Offers and promotional rules that the agent may surface during eligible customer conversations.",
    icon: Sparkles,
    metrics: [["Active", "0"], ["Scheduled", "0"], ["Expired", "0"]],
    primaryAction: "Create promotion",
  },
  inventory: {
    title: "Products & Inventory",
    kicker: "Business Operations / Inventory",
    description: "Availability and product state used by the order-taking workflow.",
    icon: Package,
    metrics: [["Products", "0"], ["Low stock", "0"], ["Unavailable", "0"]],
    primaryAction: "Add product",
  },
};

export function BusinessModulePage() {
  const { module } = useParams();
  const config = modules[module || "orders"] ?? modules.orders;
  const Icon = config.icon;

  return (
    <div className="page business-module-page">
      <section className="page-header compact">
        <div>
          <p className="eyebrow">{config.kicker}</p>
          <h2>{config.title}</h2>
          <p className="page-description">{config.description}</p>
        </div>
        <button className="primary-button" type="button">
          <Plus size={15} /> {config.primaryAction}
        </button>
      </section>

      <section className="business-operator-banner panel">
        <div className="business-module-icon"><Icon size={21} /></div>
        <div>
          <span className="panel-kicker">Agent Business IDE</span>
          <h3>Operational data belongs inside this agent workspace</h3>
          <p>
            The end state connects the voice workflow to the organization's
            business operation instead of treating the agent as an isolated call bot.
          </p>
        </div>
        <ArrowUpRight size={17} />
      </section>

      <section className="metrics-grid business-metrics">
        {config.metrics.map(([label, value]) => (
          <article className="metric-card" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>Live business metric</small>
          </article>
        ))}
      </section>

      <section className="business-workspace-grid">
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Workflow</span>
              <h2>Operational flow</h2>
            </div>
            <ShoppingCart size={18} />
          </div>
          <div className="business-flow">
            <div><b>Customer</b><span>Voice interaction</span></div>
            <div><b>Agent</b><span>Understands & validates</span></div>
            <div><b>Business system</b><span>Structured operation</span></div>
            <div><b>Operator</b><span>Receives live state</span></div>
          </div>
        </article>

        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-kicker">Activity</span>
              <h2>Recent activity</h2>
            </div>
            <ClipboardList size={18} />
          </div>
          <div className="empty-state">
            <div className="empty-icon"><ClipboardList size={20} /></div>
            <h3>No business activity yet</h3>
            <p>Operational events will appear here when the business integration is connected.</p>
          </div>
        </article>
      </section>
    </div>
  );
}
