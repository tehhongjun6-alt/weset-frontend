export const PROGRESS_METRICS = [
    { key: "max_weight", label: "Top weight", unit: "kg" },
    { key: "volume", label: "Volume", unit: "kg" },
    { key: "total_reps", label: "Reps", unit: "reps" },
];

// "2026-12-05" -> "Dec 5". The time is added so the date never shifts
// a day because of the time zone.
export function formatShortDate(date) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
    });
}

export function formatNumber(value) {
    return Number(value).toLocaleString("en-US", {
        maximumFractionDigits: 1,
    });
}

// The numbers shown above the chart.
export function getProgressSummary(points) {
    if (points.length === 0) {
        return null;
    }

    const first = points[0];
    const last = points[points.length - 1];

    return {
        sessions: points.length,
        bestWeight: Math.max(...points.map((point) => point.max_weight)),
        weightChange: last.max_weight - first.max_weight,
        bestVolume: Math.max(...points.map((point) => point.volume)),
    };
}
