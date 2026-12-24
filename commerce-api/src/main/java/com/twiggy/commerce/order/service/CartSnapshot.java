package com.twiggy.commerce.order.service;

import java.util.List;
import java.util.stream.Collectors;

import com.twiggy.commerce.cart.entity.CartItem;

public class CartSnapshot {

    public static String create(List<CartItem> items) {

        return items.stream()
                .sorted((a, b) -> a.getDishId().compareTo(b.getDishId()))
                .map(item -> item.getDishId() + ":"
                        + item.getQuantity() + ":"
                        + item.getUnitPrice() + ":"
                        + item.getRestaurantId())
                .collect(Collectors.joining("|"));
    }
}