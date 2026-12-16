import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Database, Loader2, Search, ShieldCheck, Sparkles, X } from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { fmtDateTime, money } from '../../lib'
import type { SemanticHit } from '../../types'
import { Button } from './button'
import { ModalDialog } from './ModalDialog'

export interface NavDestination {
  path: string
  label: string
  description: string
}

const PROMPTS_BY_ROLE: Record<string, string[]> = {
  customer: ['rent', 'salary', '5000', 'transfer'],
  teller: ['cash', 'deposit', '50000', 'withdrawal'],
  manager: ['approval', 'transfer', '50000', 'laptop'],
  compliance: ['high-risk', 'freeze', 'kyc', 'reversal'],
  auditor: ['audit', 'reversal', 'approval', 'login'],
  admin: ['role', 'session', 'eod', 'login'],
}

/**
 * Inline full-featured global search bar in the topbar with keyboard navigation ('/' & Escape),
 * multi-source filtering, instant search panel, and inline record detail inspection (no separate page).
 */
export function GlobalSearchBar({ destinations }: { destinations: NavDestination[] }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [sourceFilter, setSourceFilter] = useState<'auto' | 'transaction' | 'audit'>('auto')
  const [hits, setHits] = useState<SemanticHit[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [selectedHit, setSelectedHit] = useState<SemanticHit | null>(null)

  const canAuditAndTxn = user ? ['manager', 'compliance', 'auditor'].includes(user.role) : false
  const prompts = PROMPTS_BY_ROLE[user?.role ?? 'customer'] ?? PROMPTS_BY_ROLE.customer

  const resolveTypes = useCallback(
    (filter: 'auto' | 'transaction' | 'audit') => {
      if (user?.role === 'customer' || user?.role === 'teller') return 'transaction'
      if (user?.role === 'admin') return 'audit'
      return filter
    },
    [user?.role],
  )

  const runSearch = useCallback(
    async (rawQuery: string, filter: 'auto' | 'transaction' | 'audit') => {
      const cleaned = rawQuery.trim()
      if (cleaned.length < 2) {
        abortRef.current?.abort()
        setHits([])
        setSearching(false)
        setSearchError('')
        return
      }
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setSearching(true)
      setSearchError('')
      try {
        const res = await api.semanticSearch(cleaned, resolveTypes(filter), controller.signal, 12)
        if (!controller.signal.aborted) {
          setHits(res.results)
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError' && !controller.signal.aborted) {
          setHits([])
          setSearchError(err instanceof Error ? err.message : 'Search failed')
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false)
        }
      }
    },
    [resolveTypes],
  )

  // '/' focuses the inline topbar search bar; Escape closes dropdown.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement)?.tagName ?? '')
      ) {
        event.preventDefault()
        setOpen(true)
        inputRef.current?.focus()
      } else if (event.key === 'Escape' && open) {
        setOpen(false)
        inputRef.current?.blur()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  // Close dropdown when clicking outside the search bar container.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  // Debounced live search when typing inside the open search bar.
  useEffect(() => {
    if (!open) return
    const cleaned = query.trim()
    if (cleaned.length < 2) {
      abortRef.current?.abort()
      setHits([])
      setSearching(false)
      setSearchError('')
      return
    }
    const timer = window.setTimeout(() => {
      void runSearch(cleaned, sourceFilter)
    }, 150)
    return () => window.clearTimeout(timer)
  }, [open, query, sourceFilter, runSearch])

  const filteredRoutes = destinations.filter(
    (d) =>
      !query.trim() ||
      d.label.toLowerCase().includes(query.toLowerCase()) ||
      d.description.toLowerCase().includes(query.toLowerCase()),
  )

  function go(path: string) {
    setOpen(false)
    setSelectedHit(null)
    inputRef.current?.blur()
    navigate(path)
  }

  function contextRouteForHit(hit: SemanticHit): { path: string; label: string } {
    if (hit.source_type === 'audit') {
      if (user?.role === 'auditor') return { path: '/', label: 'Open Audit Trail' }
      if (user?.role === 'manager') return { path: '/', label: 'Open Approval Queue' }
      if (user?.role === 'admin') return { path: '/', label: 'Open Admin Console' }
      return { path: '/approvals-view', label: 'Open Approvals' }
    }
    if (user?.role === 'customer') return { path: '/activity', label: 'Open Statements' }
    if (user?.role === 'compliance' || user?.role === 'auditor') {
      return { path: '/risk', label: 'Open Risk Monitor' }
    }
    return { path: '/', label: 'Go to Dashboard' }
  }

  return (
    <>
      <div ref={containerRef} className="relative w-full max-w-2xl">
        <search>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setOpen(true)
              if (query.trim().length >= 2) {
                void runSearch(query, sourceFilter)
              } else if (filteredRoutes.length === 1) {
                go(filteredRoutes[0].path)
              }
            }}
            className={`group flex h-11 items-center gap-2.5 rounded-full border pl-2 pr-2.5 transition-all duration-150 ${
              open
                ? 'border-brand bg-surface shadow-[0_0_0_4px_rgba(217,72,38,0.12),0_12px_28px_-10px_rgba(22,23,29,0.14)]'
                : 'border-[#dad2c4] bg-[#f2ede4]/90 shadow-[inset_0_1px_2px_rgba(22,23,29,0.04)] hover:border-brand/60 hover:bg-surface'
            }`}
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d94826] to-[#ea580c] text-white shadow-soft transition-transform group-focus-within:scale-105"
            >
              {searching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
            </span>

            <input
              ref={inputRef}
              type="search"
              role="combobox"
              aria-expanded={open}
              aria-autocomplete="list"
              aria-label="Global search"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value)
                if (!open) setOpen(true)
              }}
              placeholder="Search transfers, pages, payees, or amounts…"
              className="dbi-search-input min-w-0 flex-1 bg-transparent px-1 text-xs sm:text-sm font-medium text-ink placeholder:font-normal placeholder:text-muted focus:outline-none"
            />

            {query.length > 0 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    abortRef.current?.abort()
                    setQuery('')
                    setHits([])
                    setSearchError('')
                    inputRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                {query.trim().length >= 2 && (
                  <button
                    type="submit"
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-brand px-3 text-[11px] font-semibold text-brand-ink shadow-soft transition-colors hover:bg-brand-hover"
                  >
                    Find
                  </button>
                )}
              </div>
            )}
          </form>
        </search>

        {open && (
          <div className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 max-h-[min(78dvh,36rem)] overflow-y-auto rounded-2xl border border-[#dad2c4] bg-surface shadow-float">
            <div className="h-0.5 w-full prism-gradient-bar" aria-hidden="true" />
            <div className="p-3.5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {query.trim().length < 2 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted mr-1">
                    Try
                  </span>
                  {prompts.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setQuery(label)
                        void runSearch(label, sourceFilter)
                      }}
                      className="rounded-full border border-line bg-surface-2/80 px-2.5 py-1 text-[11px] font-medium text-ink-2 transition-colors hover:border-brand/60 hover:bg-brand-soft hover:text-brand-text"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] font-medium text-muted">
                  Results for “<strong className="text-ink">{query.trim()}</strong>”
                </span>
              )}

              {canAuditAndTxn && (
                <div
                  role="group"
                  aria-label="Filter search source"
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-2 p-0.5"
                >
                  {(
                    [
                      ['auto', 'All'],
                      ['transaction', 'Transactions'],
                      ['audit', 'Audit'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSourceFilter(val)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        sourceFilter === val
                          ? 'bg-ink text-white'
                          : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredRoutes.length > 0 && (
              <div>
                <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                  Workspaces
                </p>
                <div className="grid gap-1 sm:grid-cols-2">
                  {filteredRoutes.slice(0, 6).map((dest) => (
                    <button
                      key={dest.path}
                      type="button"
                      onClick={() => go(dest.path)}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-surface-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-ink">{dest.label}</div>
                        <div className="truncate text-[11px] text-muted">{dest.description}</div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-muted shrink-0 ml-2" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {query.trim().length >= 2 && (
              <div>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                    <Sparkles className="h-3 w-3 text-brand-text" /> Activity Matches
                  </p>
                  {hits.length > 0 && (
                    <span className="text-[11px] font-mono text-muted">
                      {hits.length} found
                    </span>
                  )}
                </div>

                {searchError ? (
                  <p className="rounded-xl border border-accent-coral/30 bg-accent-coral-soft px-3 py-3 text-xs font-medium text-accent-coral">
                    {searchError}
                  </p>
                ) : searching && hits.length === 0 ? (
                  <p className="px-2 py-4 text-center text-xs text-muted">Searching records…</p>
                ) : hits.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-line bg-surface-2/40 px-3 py-4 text-center text-xs text-muted">
                    No matching transactions or records found for “{query.trim()}”.
                  </p>
                ) : (
                  <div className="grid gap-2">
                    {hits.map((hit) => {
                      const isAudit = hit.source_type === 'audit'
                      const pct = Math.max(0, Math.min(100, Math.round(hit.score * 100)))
                      return (
                        <button
                          key={`${hit.source_type}-${hit.source_id}`}
                          type="button"
                          onClick={() => {
                            setOpen(false)
                            setSelectedHit(hit)
                          }}
                          className="rounded-xl border border-line bg-surface-2/50 p-3 text-left transition-all hover:border-brand hover:bg-surface shadow-soft"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                isAudit
                                  ? 'bg-brand-soft text-brand-text'
                                  : 'bg-accent-cyan-soft text-accent-cyan'
                              }`}
                            >
                              {isAudit ? (
                                <ShieldCheck className="h-3 w-3" />
                              ) : (
                                <Database className="h-3 w-3" />
                              )}
                              {hit.title.replaceAll('_', ' ')}
                            </span>
                            <span className="font-mono text-[10px] font-bold text-ink-2 tabular-nums">
                              {pct}% match
                            </span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs text-ink-2">{hit.snippet}</p>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
        )}
      </div>

      {/* Inline Record Inspector Dialog — keeps search in-place without a separate page */}
      <ModalDialog
        open={Boolean(selectedHit)}
        onClose={() => setSelectedHit(null)}
        kicker={selectedHit?.source_type === 'audit' ? 'AUDIT RECORD' : 'TRANSACTION RECORD'}
        title={selectedHit ? selectedHit.title.replaceAll('_', ' ') : 'Record Details'}
        subtitle={
          selectedHit
            ? `${Math.max(0, Math.min(100, Math.round(selectedHit.score * 100)))}% search match`
            : undefined
        }
      >
        {selectedHit && (
          <div className="space-y-4">
            {typeof selectedHit.metadata.amount_paise === 'number' && (
              <div className="rounded-2xl border border-line bg-surface-2 p-4 text-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Amount
                </span>
                <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">
                  {money(selectedHit.metadata.amount_paise)}
                </p>
              </div>
            )}

            <p className="rounded-xl border border-line bg-surface px-3.5 py-3 text-xs leading-relaxed text-ink-2">
              {selectedHit.snippet}
            </p>

            <dl className="divide-y divide-line rounded-2xl border border-line bg-surface px-4 text-xs">
              <div className="flex justify-between py-2.5">
                <dt className="text-muted">Record ID</dt>
                <dd className="font-mono text-ink">{selectedHit.source_id}</dd>
              </div>
              {typeof (selectedHit.metadata.created_at ?? selectedHit.metadata.occurred_at) ===
                'string' && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-muted">Timestamp</dt>
                  <dd className="text-ink">
                    {fmtDateTime(
                      String(selectedHit.metadata.created_at ?? selectedHit.metadata.occurred_at),
                    )}
                  </dd>
                </div>
              )}
              {typeof selectedHit.metadata.status === 'string' && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-muted">Status</dt>
                  <dd className="capitalize font-semibold text-ink">
                    {selectedHit.metadata.status.replaceAll('_', ' ')}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setSelectedHit(null)}>
                Close
              </Button>
              <Button onClick={() => go(contextRouteForHit(selectedHit).path)}>
                {contextRouteForHit(selectedHit).label}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  )
}
