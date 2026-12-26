package com.twiggy.commerce.order.repository;

import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.twiggy.commerce.order.entity.Order;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findByUserIdOrderByCreatedAtDesc(String userId);
    Optional<Order> findByIdAndUserId(Long id, String userId);

    @Modifying
    @Query("update Order o set o.status = :next where o.status = :current and o.createdAt <= :cutoff")
    int advanceDueOrders(@Param("current") String current, @Param("next") String next,
                         @Param("cutoff") LocalDateTime cutoff);
}
