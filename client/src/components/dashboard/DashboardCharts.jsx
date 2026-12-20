import { DailyChart, PriorityChart, StatusChart } from './Charts.jsx';

export default function DashboardCharts({ stats }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <StatusChart data={stats.byStatus} />
      <PriorityChart data={stats.byPriority} />
      <DailyChart daily={stats.daily} className="lg:col-span-2" />
    </div>
  );
}
