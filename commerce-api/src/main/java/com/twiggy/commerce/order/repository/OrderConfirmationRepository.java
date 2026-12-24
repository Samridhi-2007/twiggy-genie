package com.twiggy.commerce.order.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.twiggy.commerce.order.entity.OrderConfirmation;

import jakarta.persistence.LockModeType;

public interface OrderConfirmationRepository
        extends JpaRepository<OrderConfirmation, Long> {

    Optional<OrderConfirmation> findByConfirmationToken(
            String confirmationToken);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM OrderConfirmation c WHERE c.confirmationToken = :token")
    Optional<OrderConfirmation> findByTokenForUpdate(
            @Param("token") String token);
}