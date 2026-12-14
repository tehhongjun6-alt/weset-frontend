import { useCallback, useEffect, useState } from "react";
import { FiTrendingUp } from "react-icons/fi";
import { Link, useSearchParams } from "react-router-dom";
import {
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { apiFetch } from "../api";
import AiReviewCard from "../components/AiReviewCard";
import PageHeader from "../components/PageHeader";
import {
    PROGRESS_METRICS,
    formatNumber,
    formatShortDate,
    getProgressSummary,
} from "./progressUtils";
import "../styles/pages/Progress.css";

export default function Progress({ token }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const [exercises, setExercises] = useState([]);
    const [points, setPoints] = useState([]);
    const [metricKey, setMetricKey] = useState("max_weight");
    const [loadingList, setLoadingList] = useState(true);
    const [loadingChart, setLoadingChart] = useState(false);
    const [error, setError] = useState("");

    // The chosen exercise lives in the URL, e.g. /progress?exercise=Squat,
    // so the page can be refreshed or shared without losing it.
    const selected =
        searchParams.get("exercise") || exercises[0]?.exercise_name || "";

    const loadExercises = useCallback(async () => {
        setLoadingList(true);
        setError("");

        try {
            const data = await apiFetch("/workouts/progress", { token });
            setExercises(data.exercises);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoadingList(false);
        }
    }, [token]);

    const loadPoints = useCallback(async () => {
        if (!selected) {
            return;
        }

        setLoadingChart(true);
        setError("");

        try {
            const data = await apiFetch(
                `/workouts/progress?exercise=${encodeURIComponent(selected)}`,
                { token }
            );
            setPoints(data.points);
        } catch (requestError) {
            setPoints([]);
            setError(requestError.message);
        } finally {
            setLoadingChart(false);
        }
    }, [selected, token]);

    useEffect(() => {
        const timer = window.setTimeout(loadExercises, 0);

        return () => window.clearTimeout(timer);
    }, [loadExercises]);

    useEffect(() => {
        const timer = window.setTimeout(loadPoints, 0);

        return () => window.clearTimeout(timer);
    }, [loadPoints]);

    function handleExerciseChange(event) {
        setSearchParams({ exercise: event.target.value });
    }

    const metric = PROGRESS_METRICS.find((item) => item.key === metricKey);
    const summary = getProgressSummary(points);
    const chartData = points.map((point) => ({
        ...point,
        label: formatShortDate(point.date),
    }));

    return (
        <section className="progress-page" aria-labelledby="progress-title">
            <PageHeader
                eyebrow="Training"
                title="Your"
                accent="Progress"
                titleId="progress-title"
            />

            <div className="progress-content">
                {error && (
                    <p className="progress-notice" role="alert">
                        {error}
                    </p>
                )}

                {loadingList && (
                    <div
                        className="progress-skeleton"
                        aria-label="Loading progress"
                    />
                )}

                {!loadingList && exercises.length === 0 && !error && (
                    <div className="progress-empty">
                        <FiTrendingUp aria-hidden="true" />
                        <h2>No workouts yet</h2>
                        <p>Log a workout and your progress will show here.</p>
                        <Link to="/workouts">Go to Workouts</Link>
                    </div>
                )}

                {!loadingList && exercises.length > 0 && (
                    <>
                        <div className="progress-controls">
                            <label
                                className="progress-select"
                                htmlFor="progress-exercise"
                            >
                                <span>Exercise</span>
                                <select
                                    id="progress-exercise"
                                    value={selected}
                                    onChange={handleExerciseChange}
                                >
                                    {exercises.map((exercise) => (
                                        <option
                                            key={exercise.exercise_name}
                                            value={exercise.exercise_name}
                                        >
                                            {exercise.exercise_name} (
                                            {exercise.sessions})
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <div
                                className="progress-metrics"
                                role="group"
                                aria-label="Chart measure"
                            >
                                {PROGRESS_METRICS.map((item) => (
                                    <button
                                        key={item.key}
                                        type="button"
                                        className={
                                            item.key === metricKey
                                                ? "is-active"
                                                : ""
                                        }
                                        aria-pressed={item.key === metricKey}
                                        onClick={() => setMetricKey(item.key)}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {summary && (
                            <dl className="progress-stats">
                                <div>
                                    <dt>Best weight</dt>
                                    <dd>{formatNumber(summary.bestWeight)} kg</dd>
                                </div>
                                <div>
                                    <dt>Change</dt>
                                    <dd
                                        className={
                                            summary.weightChange > 0
                                                ? "is-up"
                                                : summary.weightChange < 0
                                                  ? "is-down"
                                                  : ""
                                        }
                                    >
                                        {summary.weightChange > 0 ? "+" : ""}
                                        {formatNumber(summary.weightChange)} kg
                                    </dd>
                                </div>
                                <div>
                                    <dt>Best volume</dt>
                                    <dd>{formatNumber(summary.bestVolume)} kg</dd>
                                </div>
                                <div>
                                    <dt>Sessions</dt>
                                    <dd>{summary.sessions}</dd>
                                </div>
                            </dl>
                        )}

                        <div className="progress-chart-card">
                            {loadingChart && (
                                <p className="progress-chart-message">
                                    Loading chart...
                                </p>
                            )}

                            {!loadingChart && points.length === 1 && (
                                <p className="progress-chart-message">
                                    Only one session so far. Train this
                                    exercise again to see your progress line.
                                </p>
                            )}

                            {!loadingChart && points.length > 1 && (
                                <div
                                    className="progress-chart"
                                    role="img"
                                    aria-label={`${metric.label} for ${selected} over ${points.length} sessions`}
                                >
                                    <ResponsiveContainer
                                        width="100%"
                                        height={320}
                                    >
                                        <LineChart
                                            data={chartData}
                                            margin={{
                                                top: 12,
                                                right: 16,
                                                bottom: 0,
                                                left: 0,
                                            }}
                                        >
                                            <CartesianGrid
                                                stroke="rgba(255,255,255,.07)"
                                                vertical={false}
                                            />
                                            <XAxis
                                                dataKey="label"
                                                stroke="#929ba7"
                                                tickLine={false}
                                                axisLine={false}
                                                fontSize={12}
                                            />
                                            <YAxis
                                                stroke="#929ba7"
                                                tickLine={false}
                                                axisLine={false}
                                                fontSize={12}
                                                width={48}
                                            />
                                            <Tooltip
                                                contentStyle={{
                                                    background: "#171d24",
                                                    border: "1px solid rgba(255,255,255,.1)",
                                                    borderRadius: 12,
                                                    color: "#f4f6f8",
                                                }}
                                                formatter={(value) => [
                                                    `${formatNumber(value)} ${metric.unit}`,
                                                    metric.label,
                                                ]}
                                            />
                                            <Line
                                                type="monotone"
                                                dataKey={metric.key}
                                                stroke="#b7f34a"
                                                strokeWidth={3}
                                                dot={{
                                                    r: 4,
                                                    fill: "#b7f34a",
                                                }}
                                                activeDot={{ r: 6 }}
                                            />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            )}
                        </div>

                        <AiReviewCard token={token} />
                    </>
                )}
            </div>
        </section>
    );
}
