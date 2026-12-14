import { useState } from "react";

import "../styles/components/Avatar.css";
import { getInitials } from "./avatarUtils";

// Shows the profile picture, or the user's initials when there is none
// (or when the picture fails to load).
export default function Avatar({ username, avatarUrl, className = "" }) {
    const [failedUrl, setFailedUrl] = useState(null);
    const showImage = avatarUrl && failedUrl !== avatarUrl;

    return (
        <span
            className={`weset-avatar ${className}`.trim()}
            aria-hidden="true"
        >
            {showImage ? (
                <img
                    src={avatarUrl}
                    alt=""
                    onError={() => setFailedUrl(avatarUrl)}
                />
            ) : (
                getInitials(username)
            )}
        </span>
    );
}
