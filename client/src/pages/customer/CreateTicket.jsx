import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { FormInput } from '../../components/common/FormInput';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useToast } from '../../context/ToastContext';
import { ticketService } from '../../services/ticket.service';
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from '../../utils/constants';
import { extractErrorMessage, extractFieldErrors } from '../../utils/formatters';

export const CreateTicket = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'medium',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const validate = () => {
    const errors = {};
    const title = form.title.trim();
    const description = form.description.trim();

    if (title.length < 5) {
      errors.title = 'Title must be at least 5 characters.';
    } else if (title.length > 150) {
      errors.title = 'Title cannot exceed 150 characters.';
    }

    if (description.length < 10) {
      errors.description = 'Description must be at least 10 characters.';
    } else if (description.length > 3000) {
      errors.description = 'Description cannot exceed 3000 characters.';
    }

    if (!form.category) {
      errors.category = 'Please select a category.';
    }

    if (!form.priority) {
      errors.priority = 'Please select a priority.';
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setFormError('');
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const ticket = await ticketService.create({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
      });
      showToast(`Ticket ${ticket.ticketNumber} created!`, 'success');
      navigate(`/tickets/${ticket._id}`, { replace: true });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, 'Failed to create ticket.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Create Ticket">
      <div className="max-w-2xl space-y-5">
        <Link
          to="/tickets"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Tickets
        </Link>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Submit a new support request
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Provide clear details so our support team can resolve your issue quickly.
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <FormInput
              id="title"
              label="Ticket Title"
              value={form.title}
              onChange={updateField('title')}
              placeholder="e.g., Unable to download monthly invoice"
              maxLength={150}
              required
              error={fieldErrors.title}
              disabled={submitting}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                id="category"
                label="Category"
                value={form.category}
                onChange={updateField('category')}
                options={TICKET_CATEGORIES}
                placeholder="Select a category"
                required
                error={fieldErrors.category}
                disabled={submitting}
              />

              <Select
                id="priority"
                label="Priority"
                value={form.priority}
                onChange={updateField('priority')}
                options={TICKET_PRIORITIES}
                required
                error={fieldErrors.priority}
                disabled={submitting}
              />
            </div>

            <Textarea
              id="description"
              label="Description"
              value={form.description}
              onChange={updateField('description')}
              placeholder="Describe the issue, steps to reproduce, and any relevant details..."
              rows={6}
              maxLength={3000}
              showCount
              required
              error={fieldErrors.description}
              disabled={submitting}
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <Link
                to="/tickets"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};
