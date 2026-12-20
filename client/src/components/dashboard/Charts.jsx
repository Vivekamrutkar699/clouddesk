import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PRIMARY, PRIORITY_COLORS, STATUS_COLORS } from '../../utils/chartColors.js';
import { CATEGORIES, PRIORITIES, STATUSES } from '../../utils/constants.js';
import { formatDay } from '../../utils/format.js';
import { ChartCard } from './ChartCard.jsx';

const HEIGHT = 224;
const AXIS = { fontSize: 12, fill: '#64748b' };
const labelled = (entries, labels) => entries.map((e) => ({ ...e, label: labels[e.key] }));

const Responsive = ({ children }) => (
  <ResponsiveContainer width="100%" height={HEIGHT} initialDimension={{ width: 320, height: HEIGHT }}>
    {children}
  </ResponsiveContainer>
);

export function StatusChart({ data }) {
  const rows = labelled(data, STATUSES);
  return (
    <ChartCard title="Tickets by status" rows={rows} emptyMessage="No tickets to show.">
      <Responsive>
        <PieChart accessibilityLayer={false}>
          <Pie data={rows} dataKey="count" nameKey="label" innerRadius="58%" outerRadius="85%" rootTabIndex={-1} isAnimationActive={false}>
            {rows.map((row) => (
              <Cell key={row.key} fill={STATUS_COLORS[row.key]} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </Responsive>
      {/* A written legend, so colour is not the only clue. */}
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: STATUS_COLORS[row.key] }} />
            {row.label}: {row.count}
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

function Bars({ title, rows, colorFor }) {
  return (
    <ChartCard title={title} rows={rows} emptyMessage="No tickets to show.">
      <Responsive>
        <BarChart data={rows} margin={{ top: 20, right: 4, left: -28 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} interval={0} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: '#f1f5f9' }} />
          <Bar dataKey="count" name="Tickets" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {rows.map((row) => (
              <Cell key={row.key} fill={colorFor(row.key)} />
            ))}
            <LabelList dataKey="count" position="top" fontSize={12} />
          </Bar>
        </BarChart>
      </Responsive>
    </ChartCard>
  );
}

export const PriorityChart = ({ data }) => (
  <Bars title="Tickets by priority" rows={labelled(data, PRIORITIES)} colorFor={(key) => PRIORITY_COLORS[key]} />
);

export const CategoryChart = ({ data }) => (
  <Bars title="Tickets by category" rows={labelled(data, CATEGORIES)} colorFor={() => PRIMARY} />
);

export function DailyChart({ daily, className }) {
  const rows = daily.days.map((d) => ({ ...d, label: formatDay(d.date) }));
  return (
    <ChartCard
      title="Tickets created, last 7 days"
      description={`Days are counted in ${daily.timezone}.`}
      rows={rows}
      emptyMessage="No tickets were created in the last 7 days."
      className={className}
    >
      <Responsive>
        <AreaChart data={rows} margin={{ top: 8, right: 12, left: -28 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} />
          <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip />
          <Area dataKey="count" name="Created" stroke={PRIMARY} strokeWidth={2} fill={PRIMARY} fillOpacity={0.12} isAnimationActive={false} />
        </AreaChart>
      </Responsive>
    </ChartCard>
  );
}
