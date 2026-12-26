package com.twiggy.commerce.security;

import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {

    public static final String CUSTOMER = "CUSTOMER";
    public static final String EVALUATION = "EVALUATION";

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:3600000}") long expirationMs) {

        this.signingKey = Keys.hmacShaKeyFor(
                Decoders.BASE64.decode(secret)
        );

        this.expirationMs = expirationMs;
    }

    // Backward-compatible evaluation token generation
    public String generateToken(String userId) {
        return generateToken(userId, EVALUATION);
    }

    public String generateToken(String userId, String identityType) {

        if (!CUSTOMER.equals(identityType)
                && !EVALUATION.equals(identityType)) {
            throw new IllegalArgumentException("Invalid identity type.");
        }

        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);

        return Jwts.builder()
                .subject(userId)
                .claim("identityType", identityType)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(signingKey)
                .compact();
    }

    public Claims extractClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String extractUserId(String token) {
        return extractClaims(token).getSubject();
    }

    public String extractIdentityType(String token) {
        String identityType = extractClaims(token)
                .get("identityType", String.class);

        // Support older tokens created before identity types existed.
        return identityType == null ? EVALUATION : identityType;
    }

    public boolean isTokenValid(String token) {
        try {
            Claims claims = extractClaims(token);

            String identityType = claims.get("identityType", String.class);

            return claims.getSubject() != null
                    && (identityType == null
                        || CUSTOMER.equals(identityType)
                        || EVALUATION.equals(identityType));

        } catch (Exception exception) {
            return false;
        }
    }
}
