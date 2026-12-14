import { useState } from "react";
import { FiCpu } from "react-icons/fi";

import { apiFetch } from "../api";
import "../styles/components/AiReviewCard.css";

const PERIODS = [
    { days: 7, label: "7 days" },
    { days: 14, label: "14 days" },
];

// AI weekly review. The server works out the facts and asks Groq
// for the words, so the API key never reaches the browser.
export default function AiReviewCard({ token }) {
    const [days, setDays] = useState(7);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleGenerate() {
        setLoading(true);
        setError("");

        try {
            const data = await apiFetch("/ai/weekly-review", {
                method: "POST",
                body: { days },
                token,
            });
            setResult(data);
        } catch (requestError) {
            setResult(null);
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    }

    function handleDaysChange(nextDays) {
        setDays(nextDays);
        setResult(null);
        setError("");
    }

    const facts = result?.facts;

    return (
        <section className="ai-review" aria-labelledby="ai-review-title">
            <div className="ai-review-head">
                <div>
                    <p className="ai-review-eyebrow">
                        <FiCpu aria-hidden="true" /> AI Coach
                    </p>
                    <h2 id="ai-review-title">AI Weekly Review</h2>
                </div>

                <div className="ai-review-actions">
                    <div
                        className="ai-review-periods"
                        role="group"
                        aria-label="Review period"
                    >
                        {PERIODS.map((period) => (
                            <button
                                key={period.days}
                                type="button"
                                className={
                                    period.days === days ? "is-active" : ""
                                }
                                aria-pressed={period.days === days}
                                disabled={loading}
                                onClick={() => handleDaysChange(period.days)}
                            >
                                {period.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        className="ai-review-generate"
                        disabled={loading}
                        onClick={handleGenerate}
                    >
                        {loading
                            ? "Generating..."
                            : result
                              ? "Generate again"
                              : "Generate"}
                    </button>
                </div>
            </div>

            <p className="ai-review-privacy">
                Your workout numbers are sent to an AI service. No name or
                email is sent.
            </p>

            {error && (
                <p className="ai-review-error" role="alert">
                    {error}
                </p>
            )}

            {loading && (
                <p className="ai-review-status" role="status">
                    Reviewing your last {days} days...
                </p>
            )}

            {!loading && result?.source === "empty" && (
                <p className="ai-review-status">
                    No workouts in the last {days} days. Log a workout first,
                    then generate your review.
                </p>
            )}

            {!loading && result?.review && (
                <div className="ai-review-result">
                    {result.source === "template" && (
                        <p className="ai-review-fallback" role="status">
                            AI is unavailable right now, so this is a basic
                            review.
                        </p>
                    )}

                    <dl className="ai-review-facts">
                        <div>
                            <dt>Sessions</dt>
                            <dd>{facts.sessions}</dd>
                        </div>
                        <div>
                            <dt>Sets</dt>
                            <dd>{facts.totalSets}</dd>
                        </div>
                        <div>
                            <dt>Volume</dt>
                            <dd>{facts.totalVolumeKg} kg</dd>
                        </div>
                        <div>
                            <dt>PRs</dt>
                            <dd>{facts.personalRecords.length}</dd>
                        </div>
                    </dl>

                    <p className="ai-review-summary">{result.review.summary}</p>

                    <h3>Suggestions</h3>
                    <ul className="ai-review-suggestions">
                        {result.review.suggestions.map((suggestion) => (
                            <li key={suggestion}>{suggestion}</li>
                        ))}
                    </ul>

                    {facts.bodyPartsMissed.length > 0 && (
                        <p className="ai-review-missed">
                            Not trained: {facts.bodyPartsMissed.join(", ")}
                        </p>
                    )}
                </div>
            )}
        </section>
    );
}
