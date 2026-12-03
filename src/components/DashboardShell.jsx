// Kerangka dashboard: sidebar tab + area konten. Dipakai ketiga dashboard.
export default function DashboardShell({ title, tabs, active, onTab, children }) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <h3>{title}</h3>
        {tabs.map((t) => (
          <button key={t} className={t === active ? 'active' : ''} onClick={() => onTab(t)}>{t}</button>
        ))}
      </aside>
      <section className="main">{children}</section>
    </div>
  )
}
