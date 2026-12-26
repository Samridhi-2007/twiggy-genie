package com.twiggy.commerce.order.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.Optional;

import com.twiggy.commerce.cart.repository.CartItemRepository;
import com.twiggy.commerce.order.entity.Order;
import com.twiggy.commerce.order.entity.OrderConfirmation;
import com.twiggy.commerce.order.repository.OrderConfirmationRepository;
import com.twiggy.commerce.order.repository.OrderItemRepository;
import com.twiggy.commerce.order.repository.OrderRepository;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class OrderServiceOwnershipTest {

    @Mock
    private CartItemRepository cartItemRepository;

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private OrderItemRepository orderItemRepository;

    @Mock
    private OrderConfirmationRepository confirmationRepository;

    @InjectMocks
    private OrderService orderService;

    @Test
    void shouldRejectAnotherUsersConfirmationToken() {
        OrderConfirmation confirmation = new OrderConfirmation();
        confirmation.setUserId("owner-a");
        confirmation.setUsed(false);
        confirmation.setExpiresAt(LocalDateTime.now().plusMinutes(5));

        when(confirmationRepository.findByTokenForUpdate("token-a"))
                .thenReturn(Optional.of(confirmation));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> orderService.placeOrder("attacker-b", "token-a")
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verifyNoInteractions(cartItemRepository, orderRepository);
    }

    @Test
    void shouldRejectAlreadyUsedConfirmationToken() {
        OrderConfirmation confirmation = new OrderConfirmation();
        confirmation.setUserId("customer-a");
        confirmation.setUsed(true);
        confirmation.setExpiresAt(LocalDateTime.now().plusMinutes(5));

        when(confirmationRepository.findByTokenForUpdate("token-a"))
                .thenReturn(Optional.of(confirmation));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> orderService.placeOrder("customer-a", "token-a")
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(cartItemRepository, orderRepository);
    }

    @Test
    void shouldRejectExpiredConfirmationToken() {
        OrderConfirmation confirmation = new OrderConfirmation();
        confirmation.setUserId("customer-a");
        confirmation.setUsed(false);
        confirmation.setExpiresAt(LocalDateTime.now().minusMinutes(1));

        when(confirmationRepository.findByTokenForUpdate("token-a"))
                .thenReturn(Optional.of(confirmation));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> orderService.placeOrder("customer-a", "token-a")
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(cartItemRepository, orderRepository);
    }

    @Test
    void shouldNotAllowTrackingAnotherUsersOrder() {
        when(orderRepository.findByIdAndUserId(42L, "attacker-b"))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> orderService.trackOrder(42L, "attacker-b")
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    @Test
    void shouldNotAllowCancellingAnotherUsersOrder() {
        when(orderRepository.findByIdAndUserId(42L, "attacker-b"))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> orderService.cancelOrder(42L, "attacker-b")
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    @Test
    void shouldAllowCustomerToCancelTheirOwnPlacedOrder() {
        Order order = new Order();
        order.setId(42L);
        order.setUserId("customer-a");
        order.setStatus("PLACED");

        when(orderRepository.findByIdAndUserId(42L, "customer-a"))
                .thenReturn(Optional.of(order));

        when(orderRepository.save(order)).thenReturn(order);

        Order result = orderService.cancelOrder(42L, "customer-a");

        assertEquals("CANCELLED", result.getStatus());
        verify(orderRepository).save(order);
    }
}
