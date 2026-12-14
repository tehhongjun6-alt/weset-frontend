import { useCallback, useEffect, useState } from "react";
import {
    FiCheck,
    FiCopy,
    FiEdit2,
    FiLink,
    FiLock,
    FiPlay,
    FiTrash2,
} from "react-icons/fi";
import { Link, useNavigate, useParams } from "react-router-dom";

import { apiFetch } from "../api";
import Avatar from "../components/Avatar";
import { getBodyPartLabel, todayString } from "./routineUtils";
import "../styles/pages/Routines.css";

export default function RoutineDetail({ token }) {
    const { id } = useParams();
    const navigate = useNavigate();
    const [routine, setRoutine] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const loadRoutine = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            setRoutine(await apiFetch(`/routines/${id}`, { token }));
        } catch (requestError) {
            setRoutine(null);
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    }, [id, token]);

    useEffect(() => {
        const timer = window.setTimeout(loadRoutine, 0);

        return () => window.clearTimeout(timer);
    }, [loadRoutine]);

    // Runs one button's request and shows its result or error.
    async function runAction(name, action) {
        setBusy(name);
        setError("");
        setNotice("");

        try {
            await action();
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setBusy("");
        }
    }

    function handleLogToday() {
        return runAction("log", async () => {
            const result = await apiFetch(`/routines/${id}/log`, {
                method: "POST",
                body: { workout_date: todayString() },
                token,
            });

            setNotice(
                `Logged ${result.logged} ${result.logged === 1 ? "exercise" : "exercises"} for today.`
            );
        });
    }

    function handleCopy() {
        return runAction("copy", async () => {
            const result = await apiFetch(`/routines/${id}/copy`, {
                method: "POST",
                token,
            });

            navigate(`/routines/${result.id}`);
        });
    }

    function handleDelete() {
        if (!window.confirm(`Delete "${routine.title}"? This cannot be undone.`)) {
            return undefined;
        }

        return runAction("delete", async () => {
            await apiFetch(`/routines/${id}`, { method: "DELETE", token });
            navigate("/routines");
        });
    }

    function handleShare() {
        return runAction("share", async () => {
            await navigator.clipboard.writeText(window.location.href);
            setNotice("Link copied. Send it to a friend.");
        });
    }

    if (loading) {
        return (
            <section className="routines-page">
                <div className="routines-content">
                    <div className="routine-skeleton" aria-label="Loading routine" />
                </div>
            </section>
        );
    }

    if (!routine) {
        return (
            <section className="routines-page">
                <div className="routines-content routine-empty">
                    <h1>Routine unavailable</h1>
                    <p>{error || "This routine could not be found."}</p>
                    <Link to="/routines">Back to routines</Link>
                </div>
            </section>
        );
    }

    const authorLink = routine.is_mine ? "/profile" : `/users/${routine.author_id}`;

    return (
        <section className="routines-page" aria-labelledby="routine-title">
            <div className="routines-content routine-detail">
                <Link className="routine-back" to="/routines">
                    ← All routines
                </Link>

                <header className="routine-detail-header">
                    <div>
                        <h1 id="routine-title">{routine.title}</h1>

                        <Link className="routine-detail-author" to={authorLink}>
                            <Avatar
                                className="routine-author-avatar"
                                username={routine.author}
                                avatarUrl={routine.author_avatar_url}
                            />
                            <span>{routine.author}</span>
                        </Link>

                        {routine.copied_from && (
                            <p className="routine-copied-from">
                                Copied from{" "}
                                <Link to={`/routines/${routine.copied_from.id}`}>
                                    {routine.copied_from.title}
                                </Link>{" "}
                                by {routine.copied_from.author}
                            </p>
                        )}

                        {routine.description && (
                            <p className="routine-detail-description">
                                {routine.description}
                            </p>
                        )}

                        <p className="routine-detail-meta">
                            {routine.visibility === "private" ? (
                                <span>
                                    <FiLock aria-hidden="true" /> Private
                                </span>
                            ) : (
                                <span>Public</span>
                            )}
                            {routine.copy_count > 0 && (
                                <span>
                                    {routine.copy_count}{" "}
                                    {routine.copy_count === 1 ? "copy" : "copies"}
                                </span>
                            )}
                        </p>
                    </div>

                    <div className="routine-detail-actions">
                        <button
                            type="button"
                            className="routine-primary-button"
                            onClick={handleLogToday}
                            disabled={Boolean(busy)}
                        >
                            <FiPlay aria-hidden="true" />
                            {busy === "log" ? "Logging..." : "Log today"}
                        </button>

                        {routine.is_mine ? (
                            <>
                                <Link
                                    className="routine-secondary-button"
                                    to={`/routines/${id}/edit`}
                                >
                                    <FiEdit2 aria-hidden="true" /> Edit
                                </Link>
                                <button
                                    type="button"
                                    className="routine-secondary-button is-danger"
                                    onClick={handleDelete}
                                    disabled={Boolean(busy)}
                                >
                                    <FiTrash2 aria-hidden="true" /> Delete
                                </button>
                            </>
                        ) : (
                            <button
                                type="button"
                                className="routine-secondary-button"
                                onClick={handleCopy}
                                disabled={Boolean(busy)}
                            >
                                <FiCopy aria-hidden="true" />
                                {busy === "copy" ? "Copying..." : "Copy to my routines"}
                            </button>
                        )}

                        {routine.visibility === "public" && (
                            <button
                                type="button"
                                className="routine-secondary-button"
                                onClick={handleShare}
                                disabled={Boolean(busy)}
                            >
                                <FiLink aria-hidden="true" /> Copy link
                            </button>
                        )}
                    </div>
                </header>

                {notice && (
                    <p className="routine-notice is-success" role="status">
                        <FiCheck aria-hidden="true" /> {notice}{" "}
                        {notice.startsWith("Logged") && (
                            <Link to="/workouts">View workouts</Link>
                        )}
                    </p>
                )}
                {error && (
                    <p className="routine-notice is-error" role="alert">
                        {error}
                    </p>
                )}

                <ol className="routine-exercise-list">
                    {routine.exercises.map((exercise) => (
                        <li key={exercise.id}>
                            <div>
                                <strong>{exercise.exercise_name}</strong>
                                <span>{getBodyPartLabel(exercise.body_part)}</span>
                            </div>
                            <p>
                                {exercise.sets} × {exercise.reps}
                                {exercise.weight > 0 && ` @ ${exercise.weight} kg`}
                            </p>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
