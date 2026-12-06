import {
  ArrowLeftRight,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  Wallet,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "Dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "Transactions", label: "Transactions", icon: ArrowLeftRight },
  { id: "Reports", label: "Reports", icon: FileText },
  { id: "Accounts", label: "Accounts", icon: Wallet },
  { id: "Contacts", label: "Contacts", icon: Users },
];

export default function Sidebar({
  activePage,
  mobileMenuOpen,
  onToggleMobileMenu,
  onCloseMobileMenu,
  onNavigate,
  onLogout,
  businessName,
  accountLabel,
  businesses = [],
  activeBusinessId,
  onSelectBusiness,
}) {
  const avatarInitial = businessName.trim().charAt(0).toUpperCase() || "L";

  return (
    <>
      <header className="mobile-header print-hide">
        <div className="mobile-logo">
          <div className="logo-icon">Z</div>
          <span>Zyledger</span>
        </div>

        <div className="mobile-header-actions">
          <span className="mobile-page-badge">{activePage}</span>
          <button
            type="button"
            className="icon-button"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={onToggleMobileMenu}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="sidebar-backdrop" onClick={onCloseMobileMenu} />
      )}

      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <div className="logo">
            <div className="logo-icon">Z</div>
            <span>Zyledger</span>
          </div>

          <button
            type="button"
            className="close-button mobile-close-btn"
            aria-label="Close menu"
            onClick={onCloseMobileMenu}
          >
            <X size={20} />
          </button>
        </div>

        <p className="nav-label">MENU</p>

        <nav>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activePage === item.id ? "active" : ""}`}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className={`nav-item ${activePage === "Settings" ? "active" : ""}`}
            onClick={() => onNavigate("Settings")}
          >
            <Settings size={19} />
            Settings
          </button>

          <button
            type="button"
            className="nav-item logout-nav-item"
            onClick={onLogout}
          >
            <LogOut size={19} />
            Log out
          </button>

          {businesses.length > 1 && (
            <label className="business-switcher">
              <span>BUSINESS</span>
              <select
                value={activeBusinessId}
                onChange={(event) => onSelectBusiness(event.target.value)}
              >
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            className="profile profile-button"
            onClick={() => onNavigate("Settings")}
            title="Edit business profile in Settings"
          >
            <div className="avatar">{avatarInitial}</div>
            <div>
              <strong>{businessName}</strong>
              <small>{accountLabel}</small>
            </div>
          </button>

          <div className="founder-credit">
            <span className="founder-mark" aria-hidden="true">
              KZ
            </span>
            <div className="founder-copy">
              <span className="founder-kicker">Founded &amp; developed by</span>
              <span className="founder-name">Kabir Zylani Kabir</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
