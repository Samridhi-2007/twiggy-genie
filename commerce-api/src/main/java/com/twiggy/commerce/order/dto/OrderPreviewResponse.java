package com.twiggy.commerce.order.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class OrderPreviewResponse {

    private String confirmationToken;
    private BigDecimal totalAmount;
    private LocalDateTime expiresAt;

    public OrderPreviewResponse(
            String confirmationToken,
            BigDecimal totalAmount,
            LocalDateTime expiresAt) {
        this.confirmationToken = confirmationToken;
        this.totalAmount = totalAmount;
        this.expiresAt = expiresAt;
    }

    public String getConfirmationToken() {
        return confirmationToken;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public LocalDateTime getExpiresAt() {
        return expiresAt;
    }
}