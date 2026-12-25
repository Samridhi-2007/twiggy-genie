export function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            error: "Missing or invalid Authorization header",
        });
    }
    const token = authHeader.substring(7).trim();
    if (!token) {
        return res.status(401).json({
            error: "Bearer token is required",
        });
    }
    // Forward the token to Commerce API for cryptographic verification.
    res.locals.authToken = token;
    next();
}
//# sourceMappingURL=authMiddleware.js.map