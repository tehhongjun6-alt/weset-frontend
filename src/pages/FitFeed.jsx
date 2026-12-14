import {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import { Link } from "react-router-dom";

import { apiFetch } from "../api";
import Avatar from "../components/Avatar";
import { getInitials } from "../components/avatarUtils";
import CreatePostModal from "../components/CreatePostModal";
import {
    formatRelativeTime,
    getFriendshipLabel,
} from "./feedUtils";
import "../styles/pages/Feed.css";

export default function FitFeed({ token }) {
    const [posts, setPosts] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sendingId, setSendingId] = useState(null);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [message, setMessage] = useState("");
    const [brokenImages, setBrokenImages] = useState(() => new Set());
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [editContent, setEditContent] = useState("");
    const [editVisibility, setEditVisibility] = useState("public");
    const [savingId, setSavingId] = useState(null);

    const friendshipByUserId = useMemo(
        () =>
            new Map(
                users.map((user) => [
                    user.id,
                    user.friendship_status,
                ])
            ),
        [users]
    );

    const loadFeed = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [userData, postData, usersData] = await Promise.all([
                apiFetch("/whoami", { token }),
                apiFetch("/posts", { token }),
                apiFetch("/users", { token }),
            ]);

            setCurrentUser(userData);
            setPosts(postData.posts);
            setHasMore(postData.has_more);
            setUsers(usersData);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        const initialLoad = window.setTimeout(loadFeed, 0);

        return () => window.clearTimeout(initialLoad);
    }, [loadFeed]);

    useEffect(() => {
        function openCreatePost() {
            setIsCreateOpen(true);
        }

        document.addEventListener(
            "weset:open-create-post",
            openCreatePost
        );

        return () => {
            document.removeEventListener(
                "weset:open-create-post",
                openCreatePost
            );
        };
    }, []);


    async function handleSendRequest(receiverId) {
        setSendingId(receiverId);
        setMessage("");
        setError("");

        try {
            await apiFetch("/friend-requests", {
                method: "POST",
                body: {
                    receiver_id: receiverId,
                },
                token,
            });

            setUsers((currentUsers) =>
                currentUsers.map((user) =>
                    user.id === receiverId
                        ? {
                            ...user,
                            friendship_status: "request-sent",
                        }
                        : user
                )
            );
            setMessage("Friend request sent.");
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSendingId(null);
        }
    }

    async function handleLoadMore() {
        const lastPost = posts[posts.length - 1];

        if (!lastPost) {
            return;
        }

        setLoadingMore(true);
        setActionError("");

        try {
            // The last post on screen is the cursor, so deleting posts
            // never breaks "load more".
            const postData = await apiFetch(
                `/posts?cursor=${lastPost.id}`,
                { token }
            );

            setPosts((currentPosts) => {
                const shownIds = new Set(
                    currentPosts.map((post) => post.id)
                );

                return [
                    ...currentPosts,
                    ...postData.posts.filter(
                        (post) => !shownIds.has(post.id)
                    ),
                ];
            });
            setHasMore(postData.has_more);
        } catch (requestError) {
            setActionError(requestError.message);
        } finally {
            setLoadingMore(false);
        }
    }

    function startEditing(post) {
        setEditingId(post.id);
        setEditContent(post.content);
        setEditVisibility(post.visibility);
        setMessage("");
        setActionError("");
    }

    function cancelEditing() {
        setEditingId(null);
    }

    async function handleSaveEdit(postId) {
        if (!editContent.trim()) {
            setActionError("Post content cannot be empty");
            return;
        }

        setSavingId(postId);
        setActionError("");

        try {
            const updated = await apiFetch(`/posts/${postId}`, {
                method: "PATCH",
                body: {
                    content: editContent,
                    visibility: editVisibility,
                },
                token,
            });

            setPosts((currentPosts) =>
                currentPosts.map((post) =>
                    post.id === postId
                        ? {
                            ...post,
                            content: updated.content,
                            visibility: updated.visibility,
                        }
                        : post
                )
            );
            setEditingId(null);
            setMessage("Post updated.");
        } catch (requestError) {
            setActionError(requestError.message);
        } finally {
            setSavingId(null);
        }
    }

    async function handleDelete(postId) {
        const confirmed = window.confirm(
            "Delete this post? This cannot be undone."
        );

        if (!confirmed) {
            return;
        }

        setSavingId(postId);
        setMessage("");
        setActionError("");

        try {
            await apiFetch(`/posts/${postId}`, {
                method: "DELETE",
                token,
            });

            setPosts((currentPosts) =>
                currentPosts.filter((post) => post.id !== postId)
            );
            setMessage("Post deleted.");
        } catch (requestError) {
            setActionError(requestError.message);
        } finally {
            setSavingId(null);
        }
    }

    function handleImageError(postId) {
        setBrokenImages((current) => {
            const next = new Set(current);
            next.add(postId);
            return next;
        });
    }

    return (
        <section className="fit-page" aria-label="WESET Fit feed">
            <header className="fit-mobile-header">
                <div>
                    <p className="fit-kicker">WESET</p>

                </div>
                <span className="fit-mobile-user" aria-label="Your profile">
                    {getInitials(currentUser?.username)}
                </span>
            </header>

            <div className="fit-feed" aria-live="polite">
                {message && (
                    <p className="fit-notice fit-notice-success">
                        {message}
                    </p>
                )}

                {actionError && (
                    <p className="fit-notice fit-notice-error" role="alert">
                        {actionError}
                    </p>
                )}

                {error && (
                    <div className="fit-state fit-error" role="alert">
                        <p>{error}</p>
                        <button type="button" onClick={loadFeed}>
                            Try again
                        </button>
                    </div>
                )}

                {loading && (
                    <div className="fit-state fit-loading">
                        <span className="fit-loading-mark" aria-hidden="true" />
                        <p>Loading your Fit feed...</p>
                    </div>
                )}

                {!loading && !error && posts.length === 0 && (
                    <div className="fit-state fit-empty">
                        <span className="fit-empty-mark" aria-hidden="true">
                            +
                        </span>
                        <h2>Your Fit feed is ready for its first post.</h2>
                        <p>
                            Use the Create button to share today's training.
                        </p>
                    </div>
                )}

                {!loading && !error && posts.map((post) => {
                    const isOwnPost = currentUser?.id === post.author_id;
                    const friendshipStatus =
                        friendshipByUserId.get(post.author_id) || "none";
                    const friendshipLabel =
                        getFriendshipLabel(friendshipStatus);
                    const canAddFriend = friendshipStatus === "none";
                    const imageIsBroken = brokenImages.has(post.id);
                    const profileLink = isOwnPost
                        ? "/profile"
                        : `/users/${post.author_id}`;

                    return (
                        <article
                            className={`fit-post${post.image_url ? "" : " is-text-only"}`}
                            key={post.id}
                        >
                            <header className="fit-post-header">
                                <Link
                                    to={profileLink}
                                    className="fit-avatar-link"
                                    tabIndex={-1}
                                    aria-hidden="true"
                                >
                                    <Avatar
                                        className="fit-avatar"
                                        username={post.author}
                                        avatarUrl={post.author_avatar_url}
                                    />
                                </Link>

                                <div className="fit-post-author">
                                    <Link
                                        to={profileLink}
                                        className="fit-author-link"
                                    >
                                        <strong>{post.author}</strong>
                                    </Link>
                                    <span>
                                        {formatRelativeTime(post.created_at)}
                                    </span>
                                </div>

                                {!isOwnPost && (
                                    <button
                                        type="button"
                                        className={`fit-friend-button is-${friendshipStatus}`}
                                        onClick={() =>
                                            handleSendRequest(post.author_id)
                                        }
                                        disabled={
                                            !canAddFriend ||
                                            sendingId === post.author_id
                                        }
                                    >
                                        {sendingId === post.author_id
                                            ? "Sending..."
                                            : friendshipLabel}
                                    </button>
                                )}

                                {isOwnPost && editingId !== post.id && (
                                    <div className="fit-post-actions">
                                        <button
                                            type="button"
                                            className="fit-action-button"
                                            onClick={() => startEditing(post)}
                                            disabled={savingId === post.id}
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            className="fit-action-button is-danger"
                                            onClick={() => handleDelete(post.id)}
                                            disabled={savingId === post.id}
                                        >
                                            {savingId === post.id
                                                ? "Deleting..."
                                                : "Delete"}
                                        </button>
                                    </div>
                                )}
                            </header>

                            {post.image_url && !imageIsBroken && (
                                <div className="fit-post-media">
                                    <img
                                        className="fit-post-image"
                                        src={post.image_url}
                                        alt={`Post by ${post.author}`}
                                        onError={() => handleImageError(post.id)}
                                    />
                                </div>
                            )}

                            {post.image_url && imageIsBroken && (
                                <div
                                    className="fit-image-error"
                                    role="img"
                                    aria-label={`Image unavailable for post by ${post.author}`}
                                >
                                    Image unavailable
                                </div>
                            )}

                            {editingId === post.id ? (
                                <form
                                    className="fit-edit-form"
                                    aria-label="Edit post"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        handleSaveEdit(post.id);
                                    }}
                                >
                                    <label htmlFor={`edit-content-${post.id}`}>
                                        Caption
                                    </label>
                                    <textarea
                                        id={`edit-content-${post.id}`}
                                        value={editContent}
                                        onChange={(event) =>
                                            setEditContent(event.target.value)
                                        }
                                        rows={3}
                                    />

                                    <label htmlFor={`edit-visibility-${post.id}`}>
                                        Who can see this
                                    </label>
                                    <select
                                        id={`edit-visibility-${post.id}`}
                                        value={editVisibility}
                                        onChange={(event) =>
                                            setEditVisibility(event.target.value)
                                        }
                                    >
                                        <option value="public">Public</option>
                                        <option value="friends-only">
                                            Friends only
                                        </option>
                                    </select>

                                    <div className="fit-edit-buttons">
                                        <button
                                            type="button"
                                            className="fit-action-button"
                                            onClick={cancelEditing}
                                            disabled={savingId === post.id}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="fit-friend-button"
                                            disabled={savingId === post.id}
                                        >
                                            {savingId === post.id
                                                ? "Saving..."
                                                : "Save"}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <div className="fit-post-caption">
                                    <p>
                                        <strong>{post.author}</strong>{" "}
                                        <span>{post.content}</span>
                                    </p>

                                    {isOwnPost && post.visibility === "friends-only" && (
                                        <span className="fit-visibility">
                                            Friends only
                                        </span>
                                    )}
                                </div>
                            )}
                        </article>
                    );
                })}

                {!loading && !error && hasMore && (
                    <button
                        type="button"
                        className="fit-load-more"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                    >
                        {loadingMore ? "Loading..." : "Load more"}
                    </button>
                )}
            </div>

            <CreatePostModal
                token={token}
                currentUser={currentUser}
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onCreated={loadFeed}
            />

        </section>
    );
}
