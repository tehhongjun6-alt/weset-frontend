export function getInitials(username = "") {
    return (
        username
            .trim()
            .split(/\s+/)
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase() || "W"
    );
}
