export const BODY_PART_OPTIONS = [
    { value: "chest", label: "Chest" },
    { value: "shoulder", label: "Shoulder" },
    { value: "arm", label: "Arm" },
    { value: "leg", label: "Leg" },
    { value: "core", label: "Core" },
    { value: "back", label: "Back" },
];

export const EMPTY_EXERCISE = {
    body_part: "chest",
    exercise_name: "",
    sets: "3",
    reps: "10",
    weight: "",
};

export function getBodyPartLabel(value) {
    return (
        BODY_PART_OPTIONS.find((option) => option.value === value)?.label ||
        value
    );
}

// Today's date in the user's own time zone, e.g. "2026-12-14".
export function todayString(now = new Date()) {
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${now.getFullYear()}-${month}-${day}`;
}

// Form inputs hold text; the API wants numbers.
export function toRoutinePayload(form) {
    return {
        title: form.title.trim(),
        description: form.description.trim(),
        visibility: form.visibility,
        exercises: form.exercises.map((exercise) => ({
            body_part: exercise.body_part,
            exercise_name: exercise.exercise_name.trim(),
            sets: Number(exercise.sets),
            reps: Number(exercise.reps),
            weight: exercise.weight === "" ? 0 : Number(exercise.weight),
        })),
    };
}

// The API's routine -> what the edit form shows.
export function toRoutineForm(routine) {
    return {
        title: routine.title,
        description: routine.description || "",
        visibility: routine.visibility,
        exercises: routine.exercises.map((exercise) => ({
            body_part: exercise.body_part,
            exercise_name: exercise.exercise_name,
            sets: String(exercise.sets),
            reps: String(exercise.reps),
            weight: exercise.weight ? String(exercise.weight) : "",
        })),
    };
}

// Moves the item at `index` up (-1) or down (+1).
export function moveItem(items, index, step) {
    const target = index + step;

    if (target < 0 || target >= items.length) {
        return items;
    }

    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];

    return next;
}
