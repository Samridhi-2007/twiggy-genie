package com.twiggy.commerce.order.service;

import java.time.LocalDateTime;

import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.twiggy.commerce.order.repository.OrderRepository;

@Component
@EnableScheduling
public class OrderStatusSimulator {
    private final OrderRepository orders;

    public OrderStatusSimulator(OrderRepository orders) {
        this.orders = orders;
    }

    @Scheduled(fixedDelayString = "${twiggy.simulator.tick-ms:10000}")
    @Transactional
    public void advanceDueOrders() {
        LocalDateTime now = LocalDateTime.now();
        // Work backwards so a single tick advances each order at most once.
        orders.advanceDueOrders("OUT_FOR_DELIVERY", "DELIVERED", now.minusSeconds(180));
        orders.advanceDueOrders("PREPARING", "OUT_FOR_DELIVERY", now.minusSeconds(120));
        orders.advanceDueOrders("ACCEPTED", "PREPARING", now.minusSeconds(60));
        orders.advanceDueOrders("PLACED", "ACCEPTED", now.minusSeconds(30));
    }
}
