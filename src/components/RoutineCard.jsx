import { FiCopy, FiLock } from "react-icons/fi";
import { Link } from "react-router-dom";

import { getBodyPartLabel } from "../pages/routineUtils";

export default function RoutineCard({ routine, showAuthor = true }) {
    return (
        <Link className="routine-card" to={`/routines/${routine.id}`}>
            <div className="routine-card-top">
                <h3>{routine.title}</h3>
                {routine.visibility === "private" && (
                    <span className="routine-badge">
                        <FiLock aria-hidden="true" /> Private
                    </span>
                )}
            </div>

            {showAuthor && (
                <p className="routine-card-author">by {routine.author}</p>
            )}

            {routine.description && (
                <p className="routine-card-description">
                    {routine.description}
                </p>
            )}

            <div className="routine-card-meta">
                <span>
                    {routine.exercise_count}{" "}
                    {routine.exercise_count === 1 ? "exercise" : "exercises"}
                </span>
                {routine.copy_count > 0 && (
                    <span>
                        <FiCopy aria-hidden="true" /> {routine.copy_count}{" "}
                        {routine.copy_count === 1 ? "copy" : "copies"}
                    </span>
                )}
            </div>

            {routine.body_parts?.length > 0 && (
                <ul className="routine-chips" aria-label="Body parts">
                    {routine.body_parts.map((part) => (
                        <li key={part}>{getBodyPartLabel(part)}</li>
                    ))}
                </ul>
            )}
        </Link>
    );
}
