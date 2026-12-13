import { Link } from 'react-router-dom';
import { formatDate } from '../../utils/formatters';
import { PriorityBadge } from './PriorityBadge';
import { TicketStatusBadge } from './TicketStatusBadge';

export const TicketTable = ({
  tickets,
  basePath = '/tickets',
  showCustomer = false,
}) => (
  <div className="overflow-x-auto">
    <table className="min-w-full divide-y divide-slate-200 text-left">
      <thead className="bg-slate-50/80">
        <tr>
          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Ticket
          </th>
          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Title
          </th>
          {showCustomer && (
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Customer
            </th>
          )}
          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Category
          </th>
          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Priority
          </th>
          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Status
          </th>
          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Created
          </th>
          <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Updated
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 bg-white">
        {tickets.map((ticket) => (
          <tr
            key={ticket._id}
            className="hover:bg-slate-50/80 transition-colors"
          >
            <td className="px-4 py-3.5 text-sm font-mono font-medium text-indigo-600 whitespace-nowrap">
              <div className="flex items-center gap-1.5">
                <Link
                  to={`${basePath}/${ticket._id}`}
                  className="hover:underline"
                >
                  {ticket.ticketNumber}
                </Link>
                {ticket.source === 'api' && (
                  <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-sans font-semibold uppercase text-violet-700">
                    API
                  </span>
                )}
              </div>
            </td>
            <td className="px-4 py-3.5 text-sm font-medium text-slate-900 max-w-xs truncate">
              <Link
                to={`${basePath}/${ticket._id}`}
                className="hover:text-indigo-600 transition-colors"
              >
                {ticket.title}
              </Link>
            </td>
            {showCustomer && (
              <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
                <div className="font-medium text-slate-800">
                  {ticket.customer?.name || ticket.requesterName || 'API Requester'}
                </div>
                <div className="text-xs text-slate-400">
                  {ticket.customer?.email || ticket.requesterEmail || ticket.externalUserId || ''}
                </div>
              </td>
            )}
            <td className="px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
              {ticket.category}
            </td>
            <td className="px-4 py-3.5 whitespace-nowrap">
              <PriorityBadge priority={ticket.priority} />
            </td>
            <td className="px-4 py-3.5 whitespace-nowrap">
              <TicketStatusBadge status={ticket.status} />
            </td>
            <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
              {formatDate(ticket.createdAt)}
            </td>
            <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
              {formatDate(ticket.updatedAt)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
