
package com.twiggy.commerce.order.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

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
    public OrderPreviewResponse previewOrder(
            @RequestParam String userId) {

        return orderService.previewOrder(userId);
    }

    @PostMapping
    public Order placeOrder(
            @RequestParam String userId,
            @RequestParam String confirmationToken) {

        return orderService.placeOrder(userId, confirmationToken);
    }
    @GetMapping("/{orderId}/track")
public OrderTrackingResponse trackOrder(
        @PathVariable Long orderId,
        @RequestParam String userId) {

    return orderService.trackOrder(orderId, userId);
}
@PutMapping("/{orderId}/cancel")
public Order cancelOrder(
        @PathVariable Long orderId,
        @RequestParam String userId) {

    return orderService.cancelOrder(orderId, userId);
}
}
