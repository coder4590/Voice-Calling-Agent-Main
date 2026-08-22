import { NavLink } from "react-router-dom";
import { ChevronDown, Command, Plus } from "lucide-react";
import { navigationGroups } from "@/navigation/navigation";

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">D</div>

        <div className="brand-copy">
          <strong>Devetroon</strong>
          <span>Voice</span>
        </div>
      </div>

      <button className="workspace-switcher" type="button">
        <span className="workspace-avatar">N</span>

        <span className="workspace-copy">
          <strong>Nom Nosh</strong>
          <span>Workspace</span>
        </span>

        <ChevronDown size={15} />
      </button>

      <nav className="sidebar-navigation" aria-label="Application navigation">
        {navigationGroups.map((group) => (
          <section className="navigation-group" key={group.label}>
            <div className="navigation-group-label">
              {group.label}
            </div>

            {group.items.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.href}
                  to={item.href}
                  end={item.href === "/app"}
                  className={({ isActive }) =>
                    `navigation-item${isActive ? " active" : ""}`
                  }
                >
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </section>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="create-button" type="button">
          <Plus size={16} />
          <span>New agent</span>
        </button>

        <div className="keyboard-hint">
          <Command size={13} />
          <span>K</span>
        </div>
      </div>
    </aside>
  );
}
