package com.twiggy.commerce.order.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class OrderTrackingResponse {

    private Long orderId;
    private String status;
    private BigDecimal totalAmount;
    private LocalDateTime createdAt;

    public OrderTrackingResponse(
            Long orderId,
            String status,
            BigDecimal totalAmount,
            LocalDateTime createdAt) {

        this.orderId = orderId;
        this.status = status;
        this.totalAmount = totalAmount;
        this.createdAt = createdAt;
    }

    public Long getOrderId() {
        return orderId;
    }

    public String getStatus() {
        return status;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}