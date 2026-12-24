package com.twiggy.commerce.cart.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import com.twiggy.commerce.cart.entity.CartItem;
public interface CartItemRepository extends JpaRepository<CartItem, Long> {

    List<CartItem> findByUserId(String userId);
    Optional<CartItem> findByUserIdAndDishId(String userId, String dishId);
    @Transactional
    void deleteByUserId(String userId);

}