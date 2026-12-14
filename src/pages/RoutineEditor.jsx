import { useEffect, useState } from "react";
import { FiArrowDown, FiArrowUp, FiPlus, FiTrash2 } from "react-icons/fi";
import { Link, useNavigate, useParams } from "react-router-dom";

import { apiFetch } from "../api";
import PageHeader from "../components/PageHeader";
import {
    BODY_PART_OPTIONS,
    EMPTY_EXERCISE,
    moveItem,
    toRoutineForm,
    toRoutinePayload,
} from "./routineUtils";
import "../styles/pages/Routines.css";

const EMPTY_FORM = {
    title: "",
    description: "",
    visibility: "public",
    exercises: [{ ...EMPTY_EXERCISE }],
};

// Used for both /routines/new and /routines/:id/edit.
export default function RoutineEditor({ token }) {
    const { id } = useParams();
    const isEditing = Boolean(id);
    const navigate = useNavigate();
    const [form, setForm] = useState(EMPTY_FORM);
    const [loading, setLoading] = useState(isEditing);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isEditing) {
            return undefined;
        }

        let cancelled = false;

        apiFetch(`/routines/${id}`, { token })
            .then((routine) => {
                if (cancelled) {
                    return;
                }

                if (!routine.is_mine) {
                    setError("You can only edit your own routines.");
                    return;
                }

                setForm(toRoutineForm(routine));
            })
            .catch((requestError) => {
                if (!cancelled) {
                    setError(requestError.message);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [id, isEditing, token]);

    function updateField(event) {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    }

    function updateExercise(index, field, value) {
        setForm((current) => ({
            ...current,
            exercises: current.exercises.map((exercise, position) =>
                position === index ? { ...exercise, [field]: value } : exercise
            ),
        }));
    }

    function addExercise() {
        setForm((current) => ({
            ...current,
            exercises: [...current.exercises, { ...EMPTY_EXERCISE }],
        }));
    }

    function removeExercise(index) {
        setForm((current) => ({
            ...current,
            exercises: current.exercises.filter(
                (_, position) => position !== index
            ),
        }));
    }

    function moveExercise(index, step) {
        setForm((current) => ({
            ...current,
            exercises: moveItem(current.exercises, index, step),
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setSaving(true);
        setError("");

        try {
            const result = await apiFetch(
                isEditing ? `/routines/${id}` : "/routines",
                {
                    method: isEditing ? "PATCH" : "POST",
                    body: toRoutinePayload(form),
                    token,
                }
            );

            navigate(`/routines/${result.id}`);
        } catch (requestError) {
            setError(requestError.message);
            setSaving(false);
        }
    }

    const title = isEditing ? "Edit" : "New";

    return (
        <section className="routines-page" aria-labelledby="routine-editor-title">
            <PageHeader
                eyebrow="Routines"
                title={title}
                accent="Routine"
                titleId="routine-editor-title"
            />

            <div className="routines-content">
                {loading ? (
                    <div className="routine-skeleton" aria-label="Loading routine" />
                ) : (
                    <form className="routine-form" onSubmit={handleSubmit}>
                        <div className="routine-field">
                            <label htmlFor="routine-title">Title</label>
                            <input
                                id="routine-title"
                                name="title"
                                value={form.title}
                                onChange={updateField}
                                maxLength={80}
                                placeholder="Push Day"
                                required
                            />
                        </div>

                        <div className="routine-field">
                            <label htmlFor="routine-description">
                                Description
                            </label>
                            <textarea
                                id="routine-description"
                                name="description"
                                value={form.description}
                                onChange={updateField}
                                maxLength={500}
                                rows={3}
                                placeholder="What is this routine for?"
                            />
                        </div>

                        <div className="routine-field">
                            <label htmlFor="routine-visibility">
                                Who can see it
                            </label>
                            <select
                                id="routine-visibility"
                                name="visibility"
                                value={form.visibility}
                                onChange={updateField}
                            >
                                <option value="public">
                                    Public: anyone can view and copy
                                </option>
                                <option value="private">Private: only me</option>
                            </select>
                        </div>

                        <fieldset className="routine-exercises">
                            <legend>Exercises</legend>

                            {form.exercises.map((exercise, index) => {
                                const number = index + 1;

                                return (
                                    <div
                                        className="routine-exercise-row"
                                        key={index}
                                    >
                                        <span className="routine-exercise-number">
                                            {number}
                                        </span>

                                        <select
                                            aria-label={`Body part ${number}`}
                                            value={exercise.body_part}
                                            onChange={(event) =>
                                                updateExercise(index, "body_part", event.target.value)
                                            }
                                        >
                                            {BODY_PART_OPTIONS.map((option) => (
                                                <option key={option.value} value={option.value}>
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>

                                        <input
                                            className="routine-exercise-name"
                                            aria-label={`Exercise name ${number}`}
                                            placeholder="Bench Press"
                                            value={exercise.exercise_name}
                                            onChange={(event) =>
                                                updateExercise(index, "exercise_name", event.target.value)
                                            }
                                            required
                                        />

                                        <input
                                            aria-label={`Sets ${number}`}
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={exercise.sets}
                                            onChange={(event) =>
                                                updateExercise(index, "sets", event.target.value)
                                            }
                                            required
                                        />
                                        <input
                                            aria-label={`Reps ${number}`}
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={exercise.reps}
                                            onChange={(event) =>
                                                updateExercise(index, "reps", event.target.value)
                                            }
                                            required
                                        />
                                        <input
                                            aria-label={`Weight ${number}`}
                                            type="number"
                                            min="0"
                                            step="0.5"
                                            placeholder="kg"
                                            value={exercise.weight}
                                            onChange={(event) =>
                                                updateExercise(index, "weight", event.target.value)
                                            }
                                        />

                                        <div className="routine-row-buttons">
                                            <button
                                                type="button"
                                                aria-label={`Move exercise ${number} up`}
                                                onClick={() => moveExercise(index, -1)}
                                                disabled={index === 0}
                                            >
                                                <FiArrowUp aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Move exercise ${number} down`}
                                                onClick={() => moveExercise(index, 1)}
                                                disabled={index === form.exercises.length - 1}
                                            >
                                                <FiArrowDown aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Remove exercise ${number}`}
                                                onClick={() => removeExercise(index)}
                                                disabled={form.exercises.length === 1}
                                            >
                                                <FiTrash2 aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}

                            <button
                                type="button"
                                className="routine-secondary-button"
                                onClick={addExercise}
                                disabled={form.exercises.length >= 20}
                            >
                                <FiPlus aria-hidden="true" /> Add exercise
                            </button>
                        </fieldset>

                        {error && (
                            <p className="routine-notice is-error" role="alert">
                                {error}
                            </p>
                        )}

                        <div className="routine-form-actions">
                            <Link
                                className="routine-secondary-button"
                                to={isEditing ? `/routines/${id}` : "/routines"}
                            >
                                Cancel
                            </Link>
                            <button
                                type="submit"
                                className="routine-primary-button"
                                disabled={saving}
                            >
                                {saving ? "Saving..." : "Save routine"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </section>
    );
}
