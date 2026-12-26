
package com.twiggy.commerce.user.dto;

public record AuthResponse(
    String userId,
    String displayName,
    String email,
    String token,
    String tokenType
) {
}
