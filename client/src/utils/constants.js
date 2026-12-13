export const TICKET_CATEGORIES = [
  'Technical Support',
  'Billing',
  'Account Issues',
  'General Inquiry',
  'Other',
];

export const TICKET_PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export const TICKET_STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export const STATUS_META = {
  open: {
    label: 'Open',
    classes: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20',
    dot: 'bg-blue-500',
    bar: 'bg-blue-500',
  },
  in_progress: {
    label: 'In Progress',
    classes: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
  },
  resolved: {
    label: 'Resolved',
    classes: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-500',
  },
  closed: {
    label: 'Closed',
    classes: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20',
    dot: 'bg-slate-400',
    bar: 'bg-slate-400',
  },
};

export const PRIORITY_META = {
  low: {
    label: 'Low',
    classes: 'bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-500/20',
    bar: 'bg-slate-400',
  },
  medium: {
    label: 'Medium',
    classes: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20',
    bar: 'bg-indigo-500',
  },
  high: {
    label: 'High',
    classes: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20',
    bar: 'bg-rose-500',
  },
};
