package com.twiggy.commerce.order.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.twiggy.commerce.order.entity.OrderItem;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    List<OrderItem> findByOrderId(Long orderId);
}