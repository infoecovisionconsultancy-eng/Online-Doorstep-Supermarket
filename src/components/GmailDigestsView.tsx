import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Mail, RefreshCw, Search, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { GmailDigest } from '../shared/types';
import {
  clearGmailToken,
  googleLogout,
  googleSignInForGmail,
  initGmailAuth,
} from '../lib/firebaseAuth';
import {
  classifyEmailDigest,
  estimateReadingMinutes,
  stripHtmlToReadableText,
} from '../utils/commerce';

interface GmailHeader {
  name: string;
  value: string;
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function extractBodyText(payload?: GmailPart): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }
  if (payload.parts) {
    const plain = payload.parts.find((p) => p.mimeType === 'text/plain' && p.body?.data);
    if (plain?.body?.data) return decodeBase64Url(plain.body.data).trim();
    for (const part of payload.parts) {
      const nested = extractBodyText(part);
      if (nested) return nested;
    }
    const html = payload.parts.find((p) => p.mimeType === 'text/html' && p.body?.data);
    if (html?.body?.data) return stripHtmlToReadableText(decodeBase64Url(html.body.data));
  }
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlToReadableText(decodeBase64Url(payload.body.data));
  }
  if (payload.body?.data) {
    return stripHtmlToReadableText(decodeBase64Url(payload.body.data));
  }
  return '';
}

function parseSender(fromRaw: string): { name: string; email: string } {
  const match = fromRaw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/^"|"$/g, '').trim() || match[2].trim(),
      email: match[2].trim(),
    };
  }
  return { name: fromRaw.trim(), email: fromRaw.trim() };
}

export function GmailDigestsView() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [digests, setDigests] = useState<GmailDigest[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'all' | 'newsletter' | 'order' | 'saved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ods_saved_digests') || '[]');
    } catch {
      return [];
    }
  });
  const [readIds, setReadIds] = useState<string[]>([]);

  const fetchGmailMessages = useCallback(async (token: string) => {
    setLoadingFeed(true);
    setFeedError(null);
    try {
      const listRes = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25',
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (listRes.status === 401 || listRes.status === 403) {
        clearGmailToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice('Your Gmail session expired. Please sign in with Google again.');
        return;
      }
      if (!listRes.ok) {
        throw new Error(`Gmail returned status ${listRes.status}`);
      }
      const listData = (await listRes.json()) as { messages?: Array<{ id: string; threadId: string }> };
      const messageRefs = listData.messages ?? [];
      if (messageRefs.length === 0) {
        setDigests([]);
        setSelectedId(null);
        return;
      }

      const details = await Promise.all(
        messageRefs.slice(0, 20).map(async (ref) => {
          const dRes = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=full`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (!dRes.ok) return null;
          const d = (await dRes.json()) as {
            id: string;
            threadId: string;
            snippet?: string;
            labelIds?: string[];
            internalDate?: string;
            payload?: GmailPart & { headers?: GmailHeader[] };
          };
          const headers = d.payload?.headers ?? [];
          const getHeader = (name: string) =>
            headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';
          const sender = parseSender(getHeader('From'));
          const subject = getHeader('Subject') || '(No subject)';
          const rawBody = extractBodyText(d.payload);
          const bodyText = rawBody || d.snippet || '';
          const hasListUnsubscribe = Boolean(getHeader('List-Unsubscribe'));
          const dateMs = d.internalDate ? Number(d.internalDate) : Date.parse(getHeader('Date')) || Date.now();

          const digest: GmailDigest = {
            id: d.id,
            threadId: d.threadId,
            senderName: sender.name,
            senderEmail: sender.email,
            subject,
            snippet: d.snippet || '',
            dateIso: new Date(dateMs).toISOString(),
            bodyText,
            readingMinutes: estimateReadingMinutes(bodyText),
            category: classifyEmailDigest({
              subject,
              senderEmail: sender.email,
              snippet: d.snippet || '',
              hasListUnsubscribe,
            }),
            labelIds: d.labelIds ?? [],
            isUnread: (d.labelIds ?? []).includes('UNREAD'),
            listUnsubscribe: getHeader('List-Unsubscribe') || undefined,
          };
          return digest;
        })
      );

      const clean = details.filter((x): x is GmailDigest => Boolean(x));
      setDigests(clean);
      setSelectedId((prev) => (prev && clean.some((c) => c.id === prev) ? prev : clean[0]?.id ?? null));
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Unable to load Gmail messages.');
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        fetchGmailMessages(token);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [fetchGmailMessages]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignInForGmail();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      await fetchGmailMessages(result.accessToken);
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Allow pop-ups and try again.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await googleLogout();
    setUser(null);
    setAccessToken(null);
    setDigests([]);
    setSelectedId(null);
    setNeedsAuth(true);
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('ods_saved_digests', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const filteredDigests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return digests.filter((d) => {
      if (filterTab === 'newsletter' && d.category !== 'newsletter') return false;
      if (filterTab === 'order' && d.category !== 'order') return false;
      if (filterTab === 'saved' && !savedIds.includes(d.id)) return false;
      if (q) {
        return (
          d.subject.toLowerCase().includes(q) ||
          d.senderName.toLowerCase().includes(q) ||
          d.snippet.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [digests, filterTab, savedIds, searchQuery]);

  const selectedDigest = filteredDigests.find((d) => d.id === selectedId) ?? filteredDigests[0] ?? null;

  if (isCheckingAuth) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-[#55635B]">
        Checking Gmail connection…
      </section>
    );
  }

  // Signed-out Connect Gmail Screen — strictly zero mock Workspace data
  if (needsAuth) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E0E7E2] rounded-2xl p-8 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#F2F7F4] text-[#14452F] flex items-center justify-center mx-auto">
            <Mail className="w-6 h-6" />
          </div>
          <p className="mt-5 text-xs font-medium text-[#1F6E4A]">Gmail Reading Queue</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#14452F]">
            Read your subscribed digests in calm clarity.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#55635B] max-w-md mx-auto">
            Sign in with Google to let this app read your Gmail messages—strictly read-only and with your permission—so newsletters, weekly briefings, and grocery order confirmations appear in a clean magazine-style queue.
          </p>

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={handleSignIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isSigningIn ? 'Connecting…' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          </div>

          {authNotice && (
            <p className="mt-5 text-xs text-[#9A3412] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5 inline-block">
              {authNotice}
            </p>
          )}

          <p className="mt-6 text-xs text-[#55635B]">
            Read-only access · Tokens stay in memory only and are cleared when you sign out or reload.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E0E7E2]">
        <div>
          <p className="text-xs font-medium text-[#1F6E4A]">Connected to {user?.email}</p>
          <h1 className="font-display text-3xl font-bold text-[#14452F]">Digest Reading Queue</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loadingFeed}
            onClick={() => accessToken && fetchGmailMessages(accessToken)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E0E7E2] bg-white text-xs font-medium text-[#17201B] hover:border-[#14452F] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E0E7E2] bg-white text-xs font-medium text-[#55635B] hover:text-[#9A3412] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Disconnect</span>
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `All (${digests.length})` },
            { id: 'newsletter', label: `Newsletters (${digests.filter((d) => d.category === 'newsletter').length})` },
            { id: 'order', label: `Orders & Receipts (${digests.filter((d) => d.category === 'order').length})` },
            { id: 'saved', label: `Saved (${savedIds.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id as typeof filterTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                filterTab === tab.id ? 'bg-[#14452F] text-white' : 'bg-white border border-[#E0E7E2] text-[#55635B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-[#55635B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by sender or subject…"
            aria-label="Filter email digests"
            className="h-9 pl-9 pr-3 w-64 max-w-full rounded-lg border border-[#E0E7E2] bg-white text-xs"
          />
        </div>
      </div>

      {feedError && (
        <div className="mb-4 bg-[#FEF2F2] border border-[#FECACA] text-[#9A3412] rounded-xl p-4 flex items-center justify-between text-sm">
          <span>{feedError}</span>
          <button
            type="button"
            onClick={() => accessToken && fetchGmailMessages(accessToken)}
            className="font-semibold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loadingFeed ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 rounded-xl bg-white border border-[#E0E7E2] animate-pulse" />
            ))}
          </div>
          <div className="lg:col-span-8 h-96 rounded-2xl bg-white border border-[#E0E7E2] animate-pulse" />
        </div>
      ) : filteredDigests.length === 0 ? (
        <div className="bg-white border border-[#E0E7E2] rounded-2xl p-12 text-center">
          <p className="font-display text-lg font-semibold text-[#17201B]">No matching messages found</p>
          <p className="mt-1 text-sm text-[#55635B]">
            Your connected inbox returned zero messages matching this filter.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Queue list */}
          <div className="lg:col-span-4 space-y-2.5 max-h-[70vh] overflow-y-auto pr-1">
            {filteredDigests.map((d) => {
              const active = selectedDigest?.id === d.id;
              const isRead = readIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedId(d.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    active ? 'bg-[#F2F7F4] border-[#14452F]' : 'bg-white border-[#E0E7E2] hover:border-[#14452F]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#55635B]">
                    <span className="truncate font-medium text-[#17201B]">{d.senderName}</span>
                    <span className="shrink-0 tabular-nums">{d.readingMinutes} min</span>
                  </div>
                  <p className={`mt-1 text-sm leading-snug line-clamp-2 ${isRead ? 'font-normal text-[#55635B]' : 'font-semibold text-[#14452F]'}`}>
                    {d.subject}
                  </p>
                  <p className="mt-1 text-xs text-[#55635B] line-clamp-2">{d.snippet}</p>
                  <p className="mt-2 text-[11px] text-[#55635B]">
                    {d.category === 'newsletter' ? 'Newsletter' : d.category === 'order' ? 'Order & Receipt' : 'Inbox'} · {new Date(d.dateIso).toLocaleDateString()}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Calm Magazine Reader Pane */}
          {selectedDigest && (
            <article className="lg:col-span-8 bg-white border border-[#E0E7E2] rounded-2xl p-6 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-[#E0E7E2]">
                <div className="text-xs text-[#55635B]">
                  <span className="font-semibold text-[#17201B]">{selectedDigest.senderName}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{new Date(selectedDigest.dateIso).toLocaleString()}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{selectedDigest.readingMinutes} min read</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSave(selectedDigest.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      savedIds.includes(selectedDigest.id)
                        ? 'border-[#14452F] bg-[#F2F7F4] text-[#14452F]'
                        : 'border-[#E0E7E2] text-[#55635B]'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${savedIds.includes(selectedDigest.id) ? 'fill-[#14452F]' : ''}`} />
                    <span>{savedIds.includes(selectedDigest.id) ? 'Saved' : 'Save'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReadIds((prev) =>
                        prev.includes(selectedDigest.id) ? prev : [...prev, selectedDigest.id]
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E0E7E2] text-xs font-medium text-[#55635B] hover:text-[#14452F] cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{readIds.includes(selectedDigest.id) ? 'Read' : 'Mark read'}</span>
                  </button>
                </div>
              </div>

              <h2 className="mt-6 font-display text-2xl sm:text-3xl font-bold text-[#14452F] leading-tight">
                {selectedDigest.subject}
              </h2>

              <div className="mt-6 max-w-[68ch] text-[15px] leading-[1.75] text-[#17201B] whitespace-pre-wrap">
                {selectedDigest.bodyText || selectedDigest.snippet}
              </div>
            </article>
          )}
        </div>
      )}
    </section>
  );
}
