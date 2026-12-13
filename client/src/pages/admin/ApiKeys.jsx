import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/ErrorState';
import { FormInput } from '../../components/common/FormInput';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useToast } from '../../context/ToastContext';
import { platformService } from '../../services/platform.service';
import { extractErrorMessage, formatDateTime } from '../../utils/formatters';

const ALL_SCOPES = [
  { value: 'tickets:read', label: 'tickets:read' },
  { value: 'tickets:write', label: 'tickets:write' },
  { value: 'comments:read', label: 'comments:read' },
  { value: 'comments:write', label: 'comments:write' },
];

const SNIPPETS = {
  'tickets:read': {
    method: 'GET',
    endpoint: '/api/v1/tickets',
    description: 'List tickets (supports ?status=, ?priority=, ?externalUserId=, ?email=, ?page=, ?limit=) or fetch one via /api/v1/tickets/:id.',
    curl: `curl -X GET "http://localhost:5000/api/v1/tickets?status=open&page=1&limit=20" \\
  -H "Authorization: Bearer YOUR_API_KEY"`,
    node: `const res = await fetch(
  'http://localhost:5000/api/v1/tickets?status=open&page=1&limit=20',
  {
    headers: {
      'Authorization': 'Bearer ' + process.env.SUPPORTDESK_API_KEY,
    },
  }
);
const data = await res.json();
console.log(data.data.tickets);`,
    python: `import requests

res = requests.get(
    "http://localhost:5000/api/v1/tickets",
    headers={"Authorization": "Bearer YOUR_API_KEY"},
    params={"status": "open", "page": 1, "limit": 20},
)
print(res.json()["data"]["tickets"])`,
  },
  'tickets:write': {
    method: 'POST',
    endpoint: '/api/v1/tickets',
    description: 'Create a ticket (supports Idempotency-Key) or update one via PATCH /api/v1/tickets/:id.',
    curl: `curl -X POST http://localhost:5000/api/v1/tickets \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: req-12345" \\
  -d '{
    "title": "Checkout error on mobile",
    "description": "Payment button spins forever on iOS Safari.",
    "category": "Technical Support",
    "priority": "high",
    "requesterName": "Jane Doe",
    "requesterEmail": "jane@customer.com",
    "externalUserId": "usr_9821"
  }'`,
    node: `const res = await fetch('http://localhost:5000/api/v1/tickets', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer ' + process.env.SUPPORTDESK_API_KEY,
    'Content-Type': 'application/json',
    'Idempotency-Key': 'req-12345',
  },
  body: JSON.stringify({
    title: 'Checkout error on mobile',
    description: 'Payment button spins forever on iOS Safari.',
    category: 'Technical Support',
    priority: 'high',
    requesterName: 'Jane Doe',
    requesterEmail: 'jane@customer.com',
    externalUserId: 'usr_9821',
  }),
});
const data = await res.json();
console.log(data.data.ticket.ticketNumber);`,
    python: `import requests

res = requests.post(
    "http://localhost:5000/api/v1/tickets",
    headers={
        "Authorization": "Bearer YOUR_API_KEY",
        "Idempotency-Key": "req-12345",
    },
    json={
        "title": "Checkout error on mobile",
        "description": "Payment button spins forever on iOS Safari.",
        "category": "Technical Support",
        "priority": "high",
        "requesterName": "Jane Doe",
        "requesterEmail": "jane@customer.com",
        "externalUserId": "usr_9821",
    },
)
print(res.json()["data"]["ticket"]["ticketNumber"])`,
  },
  'comments:read': {
    method: 'GET',
    endpoint: '/api/v1/tickets/:id/comments',
    description: 'Fetch all comments on a ticket in chronological order.',
    curl: `curl -X GET "http://localhost:5000/api/v1/tickets/TICKET_ID/comments" \\
  -H "Authorization: Bearer YOUR_API_KEY"`,
    node: `const res = await fetch(
  'http://localhost:5000/api/v1/tickets/TICKET_ID/comments',
  {
    headers: {
      'Authorization': 'Bearer ' + process.env.SUPPORTDESK_API_KEY,
    },
  }
);
const data = await res.json();
console.log(data.data.comments);`,
    python: `import requests

res = requests.get(
    "http://localhost:5000/api/v1/tickets/TICKET_ID/comments",
    headers={"Authorization": "Bearer YOUR_API_KEY"},
)
print(res.json()["data"]["comments"])`,
  },
  'comments:write': {
    method: 'POST',
    endpoint: '/api/v1/tickets/:id/comments',
    description: 'Post a new reply on a ticket from your application or customer.',
    curl: `curl -X POST "http://localhost:5000/api/v1/tickets/TICKET_ID/comments" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "message": "Customer confirmed the issue also happens on Wi-Fi."
  }'`,
    node: `const res = await fetch(
  'http://localhost:5000/api/v1/tickets/TICKET_ID/comments',
  {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + process.env.SUPPORTDESK_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: 'Customer confirmed the issue also happens on Wi-Fi.',
    }),
  }
);
const data = await res.json();
console.log(data.data.comment._id);`,
    python: `import requests

res = requests.post(
    "http://localhost:5000/api/v1/tickets/TICKET_ID/comments",
    headers={"Authorization": "Bearer YOUR_API_KEY"},
    json={"message": "Customer confirmed the issue also happens on Wi-Fi."},
)
print(res.json()["data"]["comment"]["_id"])`,
  },
};

export const ApiKeys = () => {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [scopes, setScopes] = useState(ALL_SCOPES.map((s) => s.value));
  const [creating, setCreating] = useState(false);

  const [revealedSecret, setRevealedSecret] = useState('');
  const [copied, setCopied] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);
  const [snippetScope, setSnippetScope] = useState('tickets:write');
  const [snippetTab, setSnippetTab] = useState('curl');
  const [snippetCopied, setSnippetCopied] = useState(false);

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await platformService.listApiKeys();
      setData(result);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load API keys.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const toggleScope = (scope) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast('Enter a descriptive key name (at least 2 characters).', 'error');
      return;
    }
    if (!scopes.length) {
      showToast('Select at least one permission scope.', 'error');
      return;
    }

    setCreating(true);
    try {
      const res = await platformService.createApiKey({
        name: name.trim(),
        keyType: 'secret',
        scopes,
      });
      setRevealedSecret(res.secretKey);
      setCopied(false);
      setName('');
      showToast('API key created. Copy it now!', 'success');
      loadKeys();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to create API key.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleRotate = async (id) => {
    try {
      const res = await platformService.rotateApiKey(id);
      setRevealedSecret(res.secretKey);
      setCopied(false);
      showToast('API key rotated. Copy the new secret now!', 'success');
      loadKeys();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to rotate API key.'), 'error');
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await platformService.revokeApiKey(revokeTarget.id);
      showToast('API key revoked.', 'success');
      setRevokeTarget(null);
      loadKeys();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to revoke key.'), 'error');
    } finally {
      setRevoking(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(revealedSecret);
    setCopied(true);
    showToast('Copied to clipboard.', 'success');
  };

  const activeCount = (data?.keys || []).filter((k) => k.status === 'active').length;

  return (
    <DashboardLayout title="API Keys & Settings">
      <div className="space-y-6">
        {loading ? (
          <LoadingSpinner label="Loading API settings..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadKeys} />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Organization</div>
                <div className="text-base font-semibold text-slate-900 mt-1">
                  {data?.organization?.name}
                </div>
                <div className="text-xs text-slate-400 font-mono mt-0.5">
                  {data?.organization?.slug}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Plan & Rate Limit</div>
                <div className="text-base font-semibold text-slate-900 capitalize mt-1">
                  {data?.organization?.plan} Plan
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {data?.quota?.rateLimitPerMin} req/min
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-medium text-slate-500">Active API Keys</div>
                <div className="text-base font-semibold text-slate-900 mt-1 tabular-nums">
                  {activeCount} / {data?.quota?.maxActiveKeys}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">SHA-256 hashed at rest</div>
              </div>
            </div>

            {revealedSecret && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-amber-900">
                      Copy your new secret API key now
                    </h3>
                    <p className="text-xs text-amber-800 mt-0.5">
                      For security, this key is stored only as a SHA-256 hash and will
                      never be shown again.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRevealedSecret('')}
                    className="text-xs font-medium text-amber-800 hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded-lg bg-white border border-amber-200 px-3 py-2 text-xs font-mono text-slate-900 break-all">
                    {revealedSecret}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">
                Create New Secret API Key
              </h2>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                  <FormInput
                    id="api-key-name"
                    label="Key Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Production Backend"
                    required
                  />
                  <div>
                    <button
                      type="submit"
                      disabled={creating}
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <Plus className="h-4 w-4" />
                      {creating ? 'Generating...' : 'Generate API Key'}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  {ALL_SCOPES.map((scope) => (
                    <label
                      key={scope.value}
                      className="inline-flex items-center gap-2 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={scopes.includes(scope.value)}
                        onChange={() => toggleScope(scope.value)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      {scope.label}
                    </label>
                  ))}
                </div>
              </form>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">Your API Keys</h2>
              </div>
              {!data?.keys?.length ? (
                <EmptyState
                  icon={KeyRound}
                  title="No API keys yet"
                  description="Generate your first API key above to start sending tickets from your app."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left">
                    <thead className="bg-slate-50/80">
                      <tr>
                        <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Name</th>
                        <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Prefix</th>
                        <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Scopes</th>
                        <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Status</th>
                        <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Last Used</th>
                        <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.keys.map((k) => (
                        <tr key={k.id}>
                          <td className="px-4 py-3 text-sm font-medium text-slate-900">{k.name}</td>
                          <td className="px-4 py-3 text-xs font-mono text-slate-600">{k.keyPrefix}</td>
                          <td className="px-4 py-3 text-xs font-mono text-slate-500">
                            {k.scopes.join(', ')}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                k.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {k.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                            {k.lastUsedAt ? formatDateTime(k.lastUsedAt) : 'Never'}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                            {k.status === 'active' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleRotate(k.id)}
                                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  Rotate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRevokeTarget(k)}
                                  className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Revoke
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4.5 w-4.5 text-slate-500" />
                  <h2 className="text-sm font-semibold text-slate-900">API Quickstart</h2>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    {['curl', 'node', 'python'].map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => {
                          setSnippetTab(tab);
                          setSnippetCopied(false);
                        }}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                          snippetTab === tab
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(
                        SNIPPETS[snippetScope][snippetTab]
                      );
                      setSnippetCopied(true);
                      showToast('Snippet copied.', 'success');
                      setTimeout(() => setSnippetCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    {snippetCopied ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {snippetCopied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {ALL_SCOPES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => {
                      setSnippetScope(s.value);
                      setSnippetCopied(false);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-mono font-medium transition-colors ${
                      snippetScope === s.value
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono font-semibold text-white">
                  {SNIPPETS[snippetScope].method}
                </span>
                <code className="font-mono text-slate-800">
                  {SNIPPETS[snippetScope].endpoint}
                </code>
                <span className="text-slate-500">
                  — {SNIPPETS[snippetScope].description}
                </span>
              </div>

              <pre className="rounded-lg bg-slate-900 text-slate-100 p-4 text-xs overflow-x-auto leading-relaxed">
                <code>{SNIPPETS[snippetScope][snippetTab]}</code>
              </pre>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke API key?"
        description={`Any integration using "${revokeTarget?.name}" (${revokeTarget?.keyPrefix}) will immediately receive 401 errors.`}
        confirmLabel="Revoke Key"
        loading={revoking}
        onConfirm={handleRevoke}
        onCancel={() => setRevokeTarget(null)}
      />
    </DashboardLayout>
  );
};
