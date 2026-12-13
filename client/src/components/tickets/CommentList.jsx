import { MessageSquare } from 'lucide-react';
import { formatDateTime, getInitials } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';

export const CommentList = ({ comments = [] }) => {
  if (!comments.length) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No replies yet"
        description="Start the conversation by adding a comment below."
      />
    );
  }

  return (
    <div className="space-y-4">
      {comments.map((comment) => {
        const isAdmin = comment.author?.role === 'admin';
        return (
          <div
            key={comment._id}
            className={`rounded-xl border p-4 ${
              isAdmin
                ? 'border-indigo-100 bg-indigo-50/40'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                    isAdmin
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {getInitials(comment.author?.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {comment.author?.name || 'User'}
                    </span>
                    <span
                      className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        isAdmin
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isAdmin ? 'Admin' : 'Customer'}
                    </span>
                  </div>
                </div>
              </div>
              <time className="text-xs text-slate-500 whitespace-nowrap">
                {formatDateTime(comment.createdAt)}
              </time>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed pl-10">
              {comment.message}
            </p>
          </div>
        );
      })}
    </div>
  );
};
