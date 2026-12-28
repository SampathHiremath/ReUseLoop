import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { fetchMatchingRequests, fetchRecommendedResources } from '../api/matching';
import MatchScoreBadge from '../components/MatchScoreBadge';
import { formatPriceLabel } from '../utils/resourceMeta';

export default function RecommendedPage() {
  const [tab, setTab] = useState('resources');
  const [recommendations, setRecommendations] = useState([]);
  const [matchingRequests, setMatchingRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const [recData, reqData] = await Promise.all([
        fetchRecommendedResources(),
        fetchMatchingRequests(),
      ]);
      setRecommendations(recData.results || []);
      setMatchingRequests(reqData.results || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage px-3 py-1 text-xs font-semibold text-emerald-brand">
            <Sparkles className="h-3.5 w-3.5" />
            100-Point Rule-Based Matching Engine
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-forest">Smart Matches</h1>
          <p className="mt-1 text-sm text-muted">
            Transparent weighted scoring across category (25), keywords (20), location (20), quantity (15), sharing type (10), and budget (10).
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/requests/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light"
          >
            <Plus className="h-4 w-4" />
            Post Need
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-2 border-b border-sage-border pb-3">
        <button
          type="button"
          onClick={() => setTab('resources')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'resources' ? 'bg-forest text-white' : 'bg-white text-muted hover:text-forest'
          }`}
        >
          Recommended Resources ({recommendations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'requests' ? 'bg-forest text-white' : 'bg-white text-muted hover:text-forest'
          }`}
        >
          Matching Requests for My Listings ({matchingRequests.length})
        </button>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl border border-sage-border bg-white px-4 py-2.5 text-xs text-muted">
        <Info className="h-4 w-4 shrink-0 text-emerald-brand" />
        Scores are calculated transparently in Python from live MySQL records using weighted deterministic rules (no black-box AI).
      </div>

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-muted">
          <RefreshCw className="h-4 w-4 animate-spin text-emerald-brand" />
          Calculating matches...
        </div>
      ) : tab === 'resources' ? (
        recommendations.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-sage-border bg-white p-14 text-center">
            <h2 className="text-lg font-bold text-forest">No resource recommendations yet</h2>
            <p className="mt-1 text-sm text-muted">
              Post a resource need on the Request Board so we can rank matching listings for you.
            </p>
            <Link
              to="/requests/new"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Post What You Need
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {recommendations.map((entry) => (
              <div
                key={`${entry.resource.id}-${entry.request.id}`}
                className="flex flex-col gap-4 rounded-2xl border border-sage-border bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-muted">
                      For your request: <span className="font-semibold text-charcoal">{entry.request.title}</span>
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-forest">{entry.resource.title}</h3>
                    <p className="text-xs text-muted">
                      {entry.resource.category_name} &bull; {entry.resource.city}, {entry.resource.state}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-forest px-3 py-1 text-xs font-bold text-lime-brand">
                    {formatPriceLabel(entry.resource)}
                  </span>
                </div>

                <MatchScoreBadge match={entry.match} />

                <div className="mt-auto flex items-center justify-between text-xs">
                  <span className="text-muted">
                    {entry.resource.quantity_available} {entry.resource.unit} available &bull; {entry.resource.condition_display}
                  </span>
                  <Link
                    to={`/resources/${entry.resource.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-forest hover:text-emerald-brand"
                  >
                    View Resource
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )
      ) : matchingRequests.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-sage-border bg-white p-14 text-center">
          <h2 className="text-lg font-bold text-forest">No matching open requests yet</h2>
          <p className="mt-1 text-sm text-muted">
            When users post needs matching your active listings, they will appear here automatically.
          </p>
          <Link
            to="/resources/new"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Add a Resource
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {matchingRequests.map((entry) => (
            <div
              key={`${entry.resource_request.id}-${entry.resource.id}`}
              className="flex flex-col gap-4 rounded-2xl border border-sage-border bg-white p-5 shadow-sm"
            >
              <div>
                <p className="text-[11px] font-medium text-muted">
                  Matches your listing: <span className="font-semibold text-charcoal">{entry.resource.title}</span>
                </p>
                <h3 className="mt-1 text-lg font-bold text-forest">{entry.resource_request.title}</h3>
                <p className="text-xs text-muted">
                  Needs {entry.resource_request.quantity_required} {entry.resource_request.unit} in {entry.resource_request.city}, {entry.resource_request.state}
                </p>
              </div>

              <MatchScoreBadge match={entry.match} />

              <div className="mt-auto flex items-center justify-between text-xs">
                <span className="text-muted">
                  Posted by {entry.resource_request.requester_name}
                </span>
                <Link
                  to="/requests"
                  className="inline-flex items-center gap-1 font-semibold text-forest hover:text-emerald-brand"
                >
                  Open Request Board
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
