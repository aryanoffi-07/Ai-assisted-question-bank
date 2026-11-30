export default function DashboardLayout({
  children,
  upcoming,
  activity,
  coverage,
}) {
  return (
    <div className="space-y-6">
      {children}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0">{upcoming}</div>
        <div className="lg:col-span-4 min-w-0">{activity}</div>
      </div>
      {coverage}
    </div>
  );
}
