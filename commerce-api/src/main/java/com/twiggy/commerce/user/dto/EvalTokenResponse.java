package com.twiggy.commerce.user.dto;

public record EvalTokenResponse(
    String userId,
    String token,
    String tokenType
) {
}