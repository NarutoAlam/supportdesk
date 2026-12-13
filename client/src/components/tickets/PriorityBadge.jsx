import { PRIORITY_META } from '../../utils/constants';

export const PriorityBadge = ({ priority }) => {
  const meta = PRIORITY_META[priority] || PRIORITY_META.medium;
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${meta.classes}`}
    >
      {meta.label}
    </span>
  );
};
