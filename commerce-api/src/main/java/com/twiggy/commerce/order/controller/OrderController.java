
package com.twiggy.commerce.order.controller;

import java.math.BigDecimal;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.twiggy.commerce.order.dto.OrderPreviewResponse;
import com.twiggy.commerce.order.dto.OrderTrackingResponse;
import com.twiggy.commerce.order.entity.Order;
import com.twiggy.commerce.order.service.OrderService;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping("/preview")
    public OrderPreviewResponse previewOrder(Authentication authentication,
            @RequestParam(required = false) BigDecimal budget) {

        String userId = authentication.getName();

        return orderService.previewOrder(userId, budget);
    }

    @PostMapping
    public Order placeOrder(
            Authentication authentication,
            @RequestParam String confirmationToken) {

        String userId = authentication.getName();

        return orderService.placeOrder(userId, confirmationToken);
    }

    @GetMapping("/{orderId}/track")
    public OrderTrackingResponse trackOrder(
            Authentication authentication,
            @PathVariable Long orderId) {

        String userId = authentication.getName();

        return orderService.trackOrder(orderId, userId);
    }

    @PutMapping("/{orderId}/cancel")
    public Order cancelOrder(
            Authentication authentication,
            @PathVariable Long orderId) {

        String userId = authentication.getName();

        return orderService.cancelOrder(orderId, userId);
    }

    @PutMapping("/{orderId}/advance-status")
public Order advanceOrderStatus() {
    throw new ResponseStatusException(
            HttpStatus.FORBIDDEN,
            "Order status updates are restricted to restaurant operations"
    );
}

}
