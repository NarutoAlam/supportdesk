export const FilterDropdown = ({ label, value, onChange, options, allLabel = 'All' }) => (
  <select
    aria-label={label}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
  >
    <option value="all">{allLabel}</option>
    {options.map((opt) => {
      const val = typeof opt === 'string' ? opt : opt.value;
      const text = typeof opt === 'string' ? opt : opt.label;
      return (
        <option key={val} value={val}>
          {text}
        </option>
      );
    })}
  </select>
);
