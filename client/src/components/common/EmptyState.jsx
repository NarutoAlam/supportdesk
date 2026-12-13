import { Inbox } from 'lucide-react';

export const EmptyState = ({
  icon: Icon = Inbox,
  title = 'No items found',
  description = 'There is nothing to display right now.',
  action = null,
}) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-4">
    <div className="h-11 w-11 rounded-full bg-slate-100 flex items-center justify-center mb-3">
      <Icon className="h-5 w-5 text-slate-400" />
    </div>
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 text-sm text-slate-500 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
