import { CategoryChart, DailyChart, PriorityChart, StatusChart } from './Charts.jsx';

export default function AnalyticsCharts({ stats }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DailyChart daily={stats.daily} className="lg:col-span-2" />
      <StatusChart data={stats.byStatus} />
      <PriorityChart data={stats.byPriority} />
      <div className="lg:col-span-2">
        <CategoryChart data={stats.byCategory} />
      </div>
    </div>
  );
}
