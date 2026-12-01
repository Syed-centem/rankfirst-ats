package com.rankfirst.ats.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {

    private final SecretKey signingKey;
    private final long accessExpirationMs;
    private final long refreshExpirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.access-expiration-ms}") long accessExpirationMs,
            @Value("${app.jwt.refresh-expiration-ms}") long refreshExpirationMs) {
        String padded = secret.length() >= 64 ? secret : (secret + "RankFirstATS_Default_Padding_Key_2026_Secure_Secret_0123456789").substring(0, 64);
        this.signingKey = Keys.hmacShaKeyFor(padded.getBytes(StandardCharsets.UTF_8));
        this.accessExpirationMs = accessExpirationMs;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    public String generateAccessToken(Long userId, String email, int tokenVersion) {
        return buildToken(userId, email, tokenVersion, "ACCESS", accessExpirationMs);
    }

    public String generateRefreshToken(Long userId, String email, int tokenVersion) {
        return buildToken(userId, email, tokenVersion, "REFRESH", refreshExpirationMs);
    }

    private String buildToken(Long userId, String email, int tokenVersion, String type, long ttlMs) {
        Date now = new Date();
        Date exp = new Date(now.getTime() + ttlMs);
        return Jwts.builder()
                .subject(email)
                .claim("uid", userId)
                .claim("ver", tokenVersion)
                .claim("type", type)
                .issuedAt(now)
                .expiration(exp)
                .signWith(signingKey)
                .compact();
    }

    public int extractTokenVersion(String token) {
        Integer ver = parseClaims(token).get("ver", Integer.class);
        return ver != null ? ver : 0;
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public String extractEmail(String token) {
        return parseClaims(token).getSubject();
    }

    public boolean isValidAccessToken(String token) {
        try {
            Claims claims = parseClaims(token);
            return "ACCESS".equals(claims.get("type", String.class))
                    && claims.getExpiration().after(new Date());
        } catch (Exception ex) {
            return false;
        }
    }

    public boolean isValidRefreshToken(String token) {
        try {
            Claims claims = parseClaims(token);
            return "REFRESH".equals(claims.get("type", String.class))
                    && claims.getExpiration().after(new Date());
        } catch (Exception ex) {
            return false;
        }
    }
}
