import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { apiFetch } from "../api";
import Avatar from "../components/Avatar";
import { createStorageClient } from "../supabaseStorage";
import "../styles/pages/Profile.css";

const BIO_MAX_LENGTH = 160;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const AVATAR_MAX_SIZE = 1024 * 1024;

export default function EditProfile({ token }) {
    const navigate = useNavigate();
    const [profile, setProfile] = useState(null);
    const [username, setUsername] = useState("");
    const [bio, setBio] = useState("");
    const [avatarFile, setAvatarFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [removeAvatar, setRemoveAvatar] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        apiFetch("/whoami", { token })
            .then((data) => {
                if (!active) return;
                setProfile(data);
                setUsername(data.username);
                setBio(data.bio || "");
            })
            .catch((requestError) => {
                if (active) setError(requestError.message);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [token]);

    // Free the temporary preview URL when it changes or the page closes.
    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    function handleAvatarChange(event) {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) return;

        if (!AVATAR_TYPES.includes(file.type)) {
            setError("Choose a JPG, PNG or WebP image.");
            return;
        }

        if (file.size > AVATAR_MAX_SIZE) {
            setError("Choose an image smaller than 1 MB.");
            return;
        }

        setError("");
        setAvatarFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setRemoveAvatar(false);
    }

    function handleRemoveAvatar() {
        setAvatarFile(null);
        setPreviewUrl(null);
        setRemoveAvatar(true);
    }

    async function uploadAvatar() {
        const extension = avatarFile.type.split("/")[1];
        // A new file name each time, so browsers never show the old picture.
        const avatarPath = `${profile.id}/${Date.now()}.${extension}`;
        const storageClient = createStorageClient(token);
        const { error: uploadError } = await storageClient.storage
            .from("avatars")
            .upload(avatarPath, avatarFile, {
                contentType: avatarFile.type,
                upsert: false,
            });

        if (uploadError) {
            throw new Error(uploadError.message);
        }

        return avatarPath;
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setSaving(true);
        setError("");

        try {
            const changes = {};

            if (username.trim() !== profile.username) {
                changes.username = username.trim();
            }

            if (bio.trim() !== (profile.bio || "")) {
                changes.bio = bio.trim();
            }

            if (avatarFile) {
                changes.avatar_path = await uploadAvatar();
            } else if (removeAvatar && profile.avatar_url) {
                changes.avatar_path = null;
            }

            if (Object.keys(changes).length > 0) {
                await apiFetch("/me", {
                    method: "PATCH",
                    body: changes,
                    token,
                });
            }

            navigate("/profile");
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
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

    if (!profile) {
        return (
            <section className="profile-page">
                <div className="profile-state is-error">
                    <h1>Profile unavailable</h1>
                    <p>{error || "Profile not found."}</p>
                </div>
            </section>
        );
    }

    const shownAvatarUrl = removeAvatar
        ? null
        : previewUrl || profile.avatar_url;

    return (
        <section className="profile-page">
            <form
                className="profile-shell profile-edit"
                aria-label="Edit profile"
                onSubmit={handleSubmit}
            >
                <h1>Edit profile</h1>

                <div className="profile-edit-avatar">
                    <Avatar
                        className="profile-avatar"
                        username={username}
                        avatarUrl={shownAvatarUrl}
                    />

                    <div className="profile-edit-avatar-actions">
                        <label className="profile-edit-button">
                            Change photo
                            <input
                                type="file"
                                accept={AVATAR_TYPES.join(",")}
                                onChange={handleAvatarChange}
                                hidden
                            />
                        </label>

                        {shownAvatarUrl && (
                            <button
                                type="button"
                                className="profile-edit-button is-quiet"
                                onClick={handleRemoveAvatar}
                            >
                                Remove photo
                            </button>
                        )}
                    </div>
                </div>

                <div className="profile-edit-field">
                    <label htmlFor="profile-username">Username</label>
                    <input
                        id="profile-username"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        minLength={3}
                        maxLength={30}
                        pattern="[A-Za-z0-9_.]+"
                        title="Letters, numbers, _ or ."
                        required
                    />
                    <small>3 to 30 letters, numbers, _ or .</small>
                </div>

                <div className="profile-edit-field">
                    <label htmlFor="profile-bio">Bio</label>
                    <textarea
                        id="profile-bio"
                        value={bio}
                        onChange={(event) => setBio(event.target.value)}
                        maxLength={BIO_MAX_LENGTH}
                        rows={3}
                        placeholder="Tell people what you train for."
                    />
                    <small>
                        {bio.length}/{BIO_MAX_LENGTH}
                    </small>
                </div>

                {error && (
                    <p className="profile-edit-error" role="alert">
                        {error}
                    </p>
                )}

                <div className="profile-edit-buttons">
                    <Link className="profile-edit-button is-quiet" to="/profile">
                        Cancel
                    </Link>
                    <button
                        type="submit"
                        className="profile-edit-button is-primary"
                        disabled={saving}
                    >
                        {saving ? "Saving..." : "Save"}
                    </button>
                </div>
            </form>
        </section>
    );
}
