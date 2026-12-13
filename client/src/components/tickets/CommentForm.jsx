import { useState } from 'react';
import { Send } from 'lucide-react';
import { Textarea } from '../common/Textarea';

export const CommentForm = ({ onSubmit, submitting = false }) => {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      setError('Please enter a comment before sending.');
      return;
    }
    if (trimmed.length > 2000) {
      setError('Comment cannot exceed 2000 characters.');
      return;
    }
    setError('');
    const ok = await onSubmit(trimmed);
    if (ok) {
      setMessage('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <Textarea
        id="comment-message"
        label="Add a Reply"
        value={message}
        onChange={(e) => {
          setMessage(e.target.value);
          if (error) setError('');
        }}
        placeholder="Write your reply or update here..."
        rows={3}
        maxLength={2000}
        showCount
        error={error}
        disabled={submitting}
      />
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {submitting ? 'Sending...' : 'Post Reply'}
        </button>
      </div>
    </form>
  );
};
