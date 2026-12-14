// Utilitaires partagés pour Barham Optic

/**
 * Échappe les caractères spéciaux HTML à l'affichage pour prévenir les failles XSS.
 */
export function escapeHTML(value) {
    if (value === null || value === undefined) return "";
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * Nettoie une URL d'image (autorise http(s), chemins relatifs et data:image/* uniquement).
 */
export function sanitizeImageSrc(url) {
    if (!url || typeof url !== "string") return "";
    const trimmed = url.trim();
    if (
        trimmed.startsWith("data:image/") ||
        trimmed.startsWith("https://") ||
        trimmed.startsWith("http://") ||
        (!trimmed.includes(":") && !trimmed.startsWith("//"))
    ) {
        return escapeHTML(trimmed);
    }
    return "";
}

/**
 * Parse un prix numérique (ex: "12 000" ou 12000) en entier sûr.
 */
export function parsePrice(value) {
    if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.round(value));
    const cleaned = String(value || "").replace(/\s+/g, "").match(/\d+/);
    return cleaned ? parseInt(cleaned[0], 10) : 0;
}
