import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Edit3,
  History,
  Mail,
  Tag,
  Trash2,
  User as UserIcon,
  UserCheck,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ErrorState } from '../../components/common/ErrorState';
import { FormInput } from '../../components/common/FormInput';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { CommentForm } from '../../components/tickets/CommentForm';
import { CommentList } from '../../components/tickets/CommentList';
import { PriorityBadge } from '../../components/tickets/PriorityBadge';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ticketService } from '../../services/ticket.service';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../../utils/constants';
import {
  extractErrorMessage,
  extractFieldErrors,
  formatDateTime,
} from '../../utils/formatters';

export const TicketDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';
  const backPath = isAdmin ? '/admin/tickets' : '/tickets';

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [updatingAdminField, setUpdatingAdminField] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'medium',
  });
  const [editErrors, setEditErrors] = useState({});
  const [editSaving, setEditSaving] = useState(false);

  const refreshActivity = useCallback(async () => {
    try {
      const activityData = await ticketService.getActivity(id);
      setActivity(activityData);
    } catch {
      // Non-blocking secondary feed
    }
  }, [id]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ticketData, commentsData, activityData] = await Promise.all([
        ticketService.getById(id),
        ticketService.getComments(id),
        ticketService.getActivity(id).catch(() => []),
      ]);
      setTicket(ticketData);
      setComments(commentsData);
      setActivity(activityData);
      setEditForm({
        title: ticketData.title,
        description: ticketData.description,
        category: ticketData.category,
        priority: ticketData.priority,
      });

      if (isAdmin) {
        const adminList = await ticketService.listAdmins();
        setAdmins(adminList);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load ticket details.'));
    } finally {
      setLoading(false);
    }
  }, [id, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddComment = async (message) => {
    setCommentSubmitting(true);
    try {
      const created = await ticketService.addComment(id, message);
      setComments((prev) => [...prev, created]);
      setTicket((prev) =>
        prev ? { ...prev, updatedAt: new Date().toISOString() } : prev
      );
      refreshActivity();
      showToast('Reply posted.', 'success');
      return true;
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to post reply.'), 'error');
      return false;
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    setUpdatingAdminField('status');
    try {
      const updated = await ticketService.updateStatus(id, newStatus);
      setTicket(updated);
      refreshActivity();
      showToast('Ticket status updated.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update status.'), 'error');
    } finally {
      setUpdatingAdminField('');
    }
  };

  const handlePriorityChange = async (newPriority) => {
    setUpdatingAdminField('priority');
    try {
      const updated = await ticketService.updatePriority(id, newPriority);
      setTicket(updated);
      refreshActivity();
      showToast('Ticket priority updated.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update priority.'), 'error');
    } finally {
      setUpdatingAdminField('');
    }
  };

  const handleAssignChange = async (adminId) => {
    setUpdatingAdminField('assign');
    try {
      const updated = await ticketService.assign(id, adminId || null);
      setTicket(updated);
      refreshActivity();
      showToast(
        updated.assignedTo ? 'Ticket assigned.' : 'Ticket unassigned.',
        'success'
      );
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to assign ticket.'), 'error');
    } finally {
      setUpdatingAdminField('');
    }
  };

  const validateEdit = () => {
    const errors = {};
    if (editForm.title.trim().length < 5) {
      errors.title = 'Title must be at least 5 characters.';
    } else if (editForm.title.trim().length > 150) {
      errors.title = 'Title cannot exceed 150 characters.';
    }
    if (editForm.description.trim().length < 10) {
      errors.description = 'Description must be at least 10 characters.';
    } else if (editForm.description.trim().length > 3000) {
      errors.description = 'Description cannot exceed 3000 characters.';
    }
    if (!editForm.category) {
      errors.category = 'Please select a category.';
    }
    return errors;
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const errors = validateEdit();
    setEditErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setEditSaving(true);
    try {
      const updated = await ticketService.update(id, {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        category: editForm.category,
        priority: editForm.priority,
      });
      setTicket(updated);
      setEditing(false);
      setEditErrors({});
      refreshActivity();
      showToast('Ticket updated successfully.', 'success');
    } catch (err) {
      const fields = extractFieldErrors(err);
      if (Object.keys(fields).length > 0) {
        setEditErrors(fields);
      }
      showToast(extractErrorMessage(err, 'Failed to update ticket.'), 'error');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await ticketService.remove(id);
      showToast('Ticket deleted.', 'success');
      navigate(backPath, { replace: true });
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to delete ticket.'), 'error');
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const hasAdminComment = comments.some((c) => c.author?.role === 'admin');
  const canEdit = isAdmin || ticket?.status === 'open';
  const canDelete =
    isAdmin ||
    (ticket?.status === 'open' && !ticket?.assignedTo && !hasAdminComment);

  return (
    <DashboardLayout title={ticket ? ticket.ticketNumber : 'Ticket Details'}>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {isAdmin ? 'All Tickets' : 'My Tickets'}
          </Link>

          {ticket && (
            <div className="flex items-center gap-2">
              {canEdit && !editing && (
                <button
                  type="button"
                  onClick={() => {
                    setEditErrors({});
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading ticket..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                {editing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-4" noValidate>
                    <FormInput
                      id="edit-title"
                      label="Title"
                      value={editForm.title}
                      onChange={(e) => {
                        setEditForm((p) => ({ ...p, title: e.target.value }));
                        if (editErrors.title) setEditErrors((p) => ({ ...p, title: '' }));
                      }}
                      maxLength={150}
                      required
                      error={editErrors.title}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Select
                        id="edit-category"
                        label="Category"
                        value={editForm.category}
                        onChange={(e) => {
                          setEditForm((p) => ({ ...p, category: e.target.value }));
                          if (editErrors.category)
                            setEditErrors((p) => ({ ...p, category: '' }));
                        }}
                        options={TICKET_CATEGORIES}
                        required
                        error={editErrors.category}
                      />
                      <Select
                        id="edit-priority"
                        label="Priority"
                        value={editForm.priority}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, priority: e.target.value }))
                        }
                        options={TICKET_PRIORITIES}
                        required
                        error={editErrors.priority}
                      />
                    </div>
                    <Textarea
                      id="edit-description"
                      label="Description"
                      value={editForm.description}
                      onChange={(e) => {
                        setEditForm((p) => ({ ...p, description: e.target.value }));
                        if (editErrors.description)
                          setEditErrors((p) => ({ ...p, description: '' }));
                      }}
                      rows={5}
                      maxLength={3000}
                      showCount
                      required
                      error={editErrors.description}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(false);
                          setEditErrors({});
                          setEditForm({
                            title: ticket.title,
                            description: ticket.description,
                            category: ticket.category,
                            priority: ticket.priority,
                          });
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={editSaving}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {editSaving ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <span className="font-mono text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                        {ticket.ticketNumber}
                      </span>
                      <TicketStatusBadge status={ticket.status} />
                      <PriorityBadge priority={ticket.priority} />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900">
                      {ticket.title}
                    </h2>
                    <div className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {ticket.description}
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Conversation ({comments.length})
                  </h3>
                </div>

                <CommentList comments={comments} />

                <div className="pt-4 border-t border-slate-100">
                  <CommentForm
                    onSubmit={handleAddComment}
                    submitting={commentSubmitting}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {isAdmin && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Manage Ticket
                  </h3>
                  <Select
                    id="admin-status"
                    label="Status"
                    value={ticket.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    options={TICKET_STATUSES}
                    disabled={updatingAdminField === 'status'}
                  />
                  <Select
                    id="admin-priority"
                    label="Priority"
                    value={ticket.priority}
                    onChange={(e) => handlePriorityChange(e.target.value)}
                    options={TICKET_PRIORITIES}
                    disabled={updatingAdminField === 'priority'}
                  />
                  <Select
                    id="admin-assign"
                    label="Assigned Administrator"
                    value={ticket.assignedTo?._id || ''}
                    onChange={(e) => handleAssignChange(e.target.value)}
                    placeholder="Unassigned"
                    options={admins.map((a) => ({ value: a._id, label: a.name }))}
                    disabled={updatingAdminField === 'assign'}
                  />
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">Details</h3>
                <dl className="space-y-3 text-sm">
                  <div className="flex items-start gap-2.5">
                    <Tag className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-xs text-slate-500">Category</dt>
                      <dd className="font-medium text-slate-800">
                        {ticket.category}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <UserCheck className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-xs text-slate-500">Assigned To</dt>
                      <dd className="font-medium text-slate-800">
                        {ticket.assignedTo?.name || 'Unassigned'}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Calendar className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-xs text-slate-500">Created</dt>
                      <dd className="font-medium text-slate-800">
                        {formatDateTime(ticket.createdAt)}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Calendar className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <dt className="text-xs text-slate-500">Last Updated</dt>
                      <dd className="font-medium text-slate-800">
                        {formatDateTime(ticket.updatedAt)}
                      </dd>
                    </div>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  {ticket.source === 'api' ? 'API Requester' : 'Customer Information'}
                </h3>
                <div className="flex items-center gap-2.5 text-sm">
                  <UserIcon className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="font-medium text-slate-800">
                    {ticket.customer?.name || ticket.requesterName || 'External User'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-sm">
                  <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="text-slate-600 break-all">
                    {ticket.customer?.email || ticket.requesterEmail || '—'}
                  </span>
                </div>
                {ticket.externalUserId && (
                  <p className="text-xs text-slate-500 font-mono">
                    External ID: {ticket.externalUserId}
                  </p>
                )}
              </div>

              {activity.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <History className="h-4 w-4 text-slate-400" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Activity Log
                    </h3>
                  </div>
                  <ul className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {activity.map((entry) => (
                      <li
                        key={entry._id}
                        className="border-l-2 border-indigo-200 pl-3 py-0.5"
                      >
                        <p className="text-xs font-medium text-slate-800">
                          {entry.details}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {entry.actor?.name || 'System'} ·{' '}
                          {formatDateTime(entry.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete ticket?"
        description="This will permanently delete the ticket and all associated comments. This action cannot be undone."
        confirmLabel="Delete Ticket"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </DashboardLayout>
  );
};
