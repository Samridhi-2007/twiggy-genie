package com.twiggy.commerce.user.dto;

public record AuthenticatedUserResponse(
        String userId,
        String identityType
) {}
