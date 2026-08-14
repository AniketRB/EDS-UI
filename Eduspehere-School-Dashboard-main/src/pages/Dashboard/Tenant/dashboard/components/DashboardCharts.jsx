/* eslint-disable react/prop-types */
import { formatTenantGrowthScore } from "../../growth/utils/tenantGrowth.utils";

const tones = ["#6366f1", "#06b6d4", "#f97316", "#ec4899", "#84cc16"];

export const ClassGrowthChart = ({ rows = [] }) => {
  const visible = rows.slice(0, 7);
  const max = Math.max(100, ...visible.map((row) => Number(row.averageGrowthScore || 0)));

  return (
    <section className="insight-panel" aria-labelledby="class-growth-chart-title">
      <div className="insight-panel__heading">
        <div>
          <p className="insight-kicker">Growth distribution</p>
          <h2 id="class-growth-chart-title">Class performance</h2>
        </div>
        <span className="insight-legend"><i /> Average Growth</span>
      </div>
      {visible.length ? (
        <div className="bar-chart" role="img" aria-label="Average Growth score by class">
          {visible.map((row) => {
            const value = Number(row.averageGrowthScore || 0);
            return (
              <div className="bar-chart__row" key={row.id}>
                <span className="bar-chart__label" title={row.displayName}>{row.displayName}</span>
                <span className="bar-chart__track">
                  <span className="bar-chart__fill" style={{ width: `${Math.max(2, (value / max) * 100)}%` }} />
                </span>
                <strong>{formatTenantGrowthScore(row.averageGrowthScore)}</strong>
              </div>
            );
          })}
        </div>
      ) : <p className="insight-empty">Growth data will appear after the first class snapshot.</p>}
    </section>
  );
};

export const AlertMixChart = ({ alerts = [] }) => {
  const total = alerts.reduce((sum, item) => sum + Number(item.count || 0), 0);
  return (
    <section className="insight-panel" aria-labelledby="alert-mix-chart-title">
      <div className="insight-panel__heading">
        <div>
          <p className="insight-kicker">Attention mix</p>
          <h2 id="alert-mix-chart-title">Open workflows</h2>
        </div>
        <strong className="insight-total">{total}</strong>
      </div>
      <div className="stacked-chart" aria-label={`${total} open workflows`}>
        {alerts.filter((item) => item.count > 0).map((item, index) => (
          <span key={item.key} style={{ width: `${(item.count / total) * 100}%`, background: tones[index % tones.length] }} />
        ))}
      </div>
      <ul className="chart-key">
        {alerts.map((item, index) => (
          <li key={item.key}><i style={{ background: tones[index % tones.length] }} /><span>{item.label}</span><strong>{item.count}</strong></li>
        ))}
      </ul>
    </section>
  );
};

export const SubmissionChart = ({ submissions = {} }) => {
  const entries = Object.entries(submissions);
  const total = Math.max(1, entries.reduce((sum, [, value]) => sum + Number(value || 0), 0));
  return (
    <section className="insight-panel" aria-labelledby="submission-chart-title">
      <div className="insight-panel__heading">
        <div><p className="insight-kicker">Learning activity</p><h2 id="submission-chart-title">Response status</h2></div>
      </div>
      <div className="column-chart" role="img" aria-label="Student response status distribution">
        {entries.map(([label, value], index) => (
          <div className="column-chart__item" key={label}>
            <strong>{value}</strong>
            <span className="column-chart__track"><i style={{ height: `${Math.max(5, (value / total) * 100)}%`, background: tones[index % tones.length] }} /></span>
            <small>{label.toLowerCase()}</small>
          </div>
        ))}
      </div>
    </section>
  );
};
