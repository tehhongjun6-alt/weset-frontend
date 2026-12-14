import { useCallback, useEffect, useState } from "react";
import { FiImage } from "react-icons/fi";
import { Navigate, useParams } from "react-router-dom";

import { apiFetch } from "../api";
import Avatar from "../components/Avatar";
import RoutineCard from "../components/RoutineCard";
import { getFriendshipLabel } from "./feedUtils";
import "../styles/pages/Profile.css";
import "../styles/pages/Routines.css";

export default function UserProfile({ token }) {
    const { id } = useParams();
    const [profile, setProfile] = useState(null);
    const [posts, setPosts] = useState([]);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [followBusy, setFollowBusy] = useState(false);
    const [friendBusy, setFriendBusy] = useState(false);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [routines, setRoutines] = useState([]);

    const loadPage = useCallback(async () => {
        setLoading(true);
        setError("");
        setActionError("");

        try {
            const [profileData, postData] = await Promise.all([
                apiFetch(`/users/${id}`, { token }),
                apiFetch(`/posts?author=${id}`, { token }),
            ]);

            setProfile(profileData);
            setPosts(postData.posts);
            setHasMore(postData.has_more);
        } catch (requestError) {
            setProfile(null);
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    }, [id, token]);

    useEffect(() => {
        const timer = window.setTimeout(loadPage, 0);

        return () => window.clearTimeout(timer);
    }, [loadPage]);

    // Their public routines. If this fails the rest of the page still works.
    useEffect(() => {
        let cancelled = false;

        apiFetch(`/routines?author=${id}`, { token })
            .then((data) => {
                if (!cancelled) {
                    setRoutines(data?.routines || []);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setRoutines([]);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [id, token]);

    async function handleLoadMore() {
        const lastPost = posts[posts.length - 1];

        if (!lastPost) return;

        setLoadingMore(true);
        setActionError("");

        try {
            const postData = await apiFetch(
                `/posts?author=${id}&cursor=${lastPost.id}`,
                { token }
            );

            setPosts((current) => [...current, ...postData.posts]);
            setHasMore(postData.has_more);
        } catch (requestError) {
            setActionError(requestError.message);
        } finally {
            setLoadingMore(false);
        }
    }

    async function handleFollowToggle() {
        setFollowBusy(true);
        setActionError("");

        try {
            const result = await apiFetch(`/users/${id}/follow`, {
                method: profile.is_following ? "DELETE" : "POST",
                token,
            });

            setProfile((current) => ({
                ...current,
                is_following: result.is_following,
                followers_count: result.followers_count,
            }));
        } catch (requestError) {
            setActionError(requestError.message);
        } finally {
            setFollowBusy(false);
        }
    }

    async function handleAddFriend() {
        setFriendBusy(true);
        setActionError("");

        try {
            await apiFetch("/friend-requests", {
                method: "POST",
                body: { receiver_id: id },
                token,
            });

            setProfile((current) => ({
                ...current,
                friendship_status: "request-sent",
            }));
        } catch (requestError) {
            setActionError(requestError.message);
        } finally {
            setFriendBusy(false);
        }
    }

    if (loading) {
        return (
            <section className="profile-page">
                <div className="profile-state">
                    <span className="profile-loader" />
                </div>
            </section>
        );
    }

    if (error || !profile) {
        return (
            <section className="profile-page">
                <div className="profile-state is-error">
                    <h1>Profile unavailable</h1>
                    <p>{error || "Profile not found."}</p>
                    <button type="button" onClick={loadPage}>
                        Try again
                    </button>
                </div>
            </section>
        );
    }

    // Your own profile lives on /profile, with your private workouts.
    if (profile.is_me) {
        return <Navigate to="/profile" replace />;
    }

    const canAddFriend = profile.friendship_status === "none";

    return (
        <section className="profile-page">
            <div className="profile-shell">
                <header className="profile-header">
                    <Avatar
                        className="profile-avatar"
                        username={profile.username}
                        avatarUrl={profile.avatar_url}
                    />

                    <div className="profile-identity">
                        <h1>{profile.username}</h1>
                        {profile.follows_you && (
                            <span className="profile-follows-you">
                                Follows you
                            </span>
                        )}
                        {profile.bio && (
                            <p className="profile-bio">{profile.bio}</p>
                        )}

                        <div className="profile-actions">
                            <button
                                type="button"
                                className={
                                    "profile-edit-button " +
                                    (profile.is_following
                                        ? "is-quiet"
                                        : "is-primary")
                                }
                                onClick={handleFollowToggle}
                                disabled={followBusy}
                            >
                                {profile.is_following ? "Unfollow" : "Follow"}
                            </button>

                            <button
                                type="button"
                                className="profile-edit-button is-quiet"
                                onClick={handleAddFriend}
                                disabled={!canAddFriend || friendBusy}
                            >
                                {friendBusy
                                    ? "Sending..."
                                    : getFriendshipLabel(
                                        profile.friendship_status
                                    )}
                            </button>
                        </div>
                    </div>

                    <div className="profile-counts">
                        <span>
                            <strong>{profile.followers_count}</strong>
                            {profile.followers_count === 1
                                ? " follower"
                                : " followers"}
                        </span>
                        <span>
                            <strong>{profile.following_count}</strong>
                            {" following"}
                        </span>
                    </div>
                </header>

                {actionError && (
                    <p className="profile-edit-error" role="alert">
                        {actionError}
                    </p>
                )}

                <div className="profile-content">
                    {routines.length > 0 && (
                        <section
                            className="profile-routines"
                            aria-labelledby="profile-routines-title"
                        >
                            <h2 id="profile-routines-title">Routines</h2>
                            <div className="routine-grid">
                                {routines.map((routine) => (
                                    <RoutineCard
                                        key={routine.id}
                                        routine={routine}
                                        showAuthor={false}
                                    />
                                ))}
                            </div>
                        </section>
                    )}

                    {posts.length === 0 ? (
                        <div className="profile-empty">
                            <FiImage aria-hidden="true" />
                            <h2>No posts yet</h2>
                            <p>
                                Posts {profile.username} shares with you
                                will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="profile-post-grid">
                            {posts.map((post) => (
                                <article
                                    className={
                                        "profile-post" +
                                        (post.image_url ? "" : " is-text")
                                    }
                                    key={post.id}
                                >
                                    {post.image_url ? (
                                        <img
                                            src={post.image_url}
                                            alt={"Post by " + profile.username}
                                        />
                                    ) : (
                                        <FiImage aria-hidden="true" />
                                    )}
                                    <div>
                                        <p>{post.content}</p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}

                    {hasMore && (
                        <button
                            type="button"
                            className="profile-load-more"
                            onClick={handleLoadMore}
                            disabled={loadingMore}
                        >
                            {loadingMore ? "Loading..." : "Load more"}
                        </button>
                    )}
                </div>
            </div>
        </section>
    );
}
