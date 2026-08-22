import {
  Bell,
  ChevronDown,
  Menu,
  Search,
} from "lucide-react";

export function Topbar() {
  return (
    <header className="topbar">
      <button
        className="mobile-menu-button"
        type="button"
        aria-label="Open navigation"
      >
        <Menu size={19} />
      </button>

      <div className="breadcrumb">
        <span>Workspace</span>
        <span className="breadcrumb-separator">/</span>
        <strong>Dashboard</strong>
      </div>

      <div className="topbar-actions">
        <button className="search-button" type="button">
          <Search size={16} />
          <span>Search</span>
          <kbd>⌘ K</kbd>
        </button>

        <button
          className="icon-button"
          type="button"
          aria-label="Notifications"
        >
          <Bell size={18} />
          <span className="notification-dot" />
        </button>

        <button className="user-menu" type="button">
          <span className="user-avatar">F</span>
          <span className="user-name">Farhan</span>
          <ChevronDown size={14} />
        </button>
      </div>
    </header>
  );
}
