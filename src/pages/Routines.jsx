import { useCallback, useEffect, useState } from "react";
import { FiClipboard, FiPlus } from "react-icons/fi";
import { Link, useSearchParams } from "react-router-dom";

import { apiFetch } from "../api";
import PageHeader from "../components/PageHeader";
import RoutineCard from "../components/RoutineCard";
import "../styles/pages/Routines.css";

export default function Routines({ token }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const tab = searchParams.get("tab") === "discover" ? "discover" : "mine";
    const [routines, setRoutines] = useState([]);
    const [nextCursor, setNextCursor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState("");

    const loadRoutines = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const data = await apiFetch(
                tab === "discover" ? "/routines/discover" : "/routines",
                { token }
            );

            setRoutines(data.routines);
            setNextCursor(data.next_cursor ?? null);
        } catch (requestError) {
            setRoutines([]);
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    }, [tab, token]);

    useEffect(() => {
        const timer = window.setTimeout(loadRoutines, 0);

        return () => window.clearTimeout(timer);
    }, [loadRoutines]);

    async function handleLoadMore() {
        setLoadingMore(true);

        try {
            const data = await apiFetch(
                `/routines/discover?cursor=${nextCursor}`,
                { token }
            );

            setRoutines((current) => [...current, ...data.routines]);
            setNextCursor(data.next_cursor);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoadingMore(false);
        }
    }

    return (
        <section className="routines-page" aria-labelledby="routines-title">
            <PageHeader
                eyebrow="Training"
                title="Workout"
                accent="Routines"
                titleId="routines-title"
                action={
                    <Link className="routine-primary-button" to="/routines/new">
                        <FiPlus aria-hidden="true" />
                        <span>New routine</span>
                    </Link>
                }
            />

            <div className="routines-content">
                <div className="routine-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "mine"}
                        className={tab === "mine" ? "is-active" : ""}
                        onClick={() => setSearchParams({})}
                    >
                        My routines
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === "discover"}
                        className={tab === "discover" ? "is-active" : ""}
                        onClick={() => setSearchParams({ tab: "discover" })}
                    >
                        Discover
                    </button>
                </div>

                {error && (
                    <p className="routine-notice is-error" role="alert">
                        {error}
                    </p>
                )}

                {loading && (
                    <div className="routine-skeleton" aria-label="Loading routines" />
                )}

                {!loading && !error && routines.length === 0 && (
                    <div className="routine-empty">
                        <FiClipboard aria-hidden="true" />
                        {tab === "mine" ? (
                            <>
                                <h2>No routines yet</h2>
                                <p>
                                    Save a workout you repeat, or copy one
                                    from Discover.
                                </p>
                                <Link to="/routines/new">Create a routine</Link>
                            </>
                        ) : (
                            <>
                                <h2>Nothing to discover yet</h2>
                                <p>
                                    Public routines from other people will
                                    show up here.
                                </p>
                            </>
                        )}
                    </div>
                )}

                {!loading && routines.length > 0 && (
                    <div className="routine-grid">
                        {routines.map((routine) => (
                            <RoutineCard
                                key={routine.id}
                                routine={routine}
                                showAuthor={tab === "discover"}
                            />
                        ))}
                    </div>
                )}

                {tab === "discover" && nextCursor && !loading && (
                    <button
                        type="button"
                        className="routine-secondary-button routine-load-more"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                    >
                        {loadingMore ? "Loading..." : "Load more"}
                    </button>
                )}
            </div>
        </section>
    );
}
