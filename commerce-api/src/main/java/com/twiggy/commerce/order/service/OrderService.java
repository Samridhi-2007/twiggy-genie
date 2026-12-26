
package com.twiggy.commerce.order.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.twiggy.commerce.cart.entity.CartItem;
import com.twiggy.commerce.cart.service.CartFoodRules;
import com.twiggy.commerce.cart.repository.CartItemRepository;
import com.twiggy.commerce.order.dto.OrderPreviewResponse;
import com.twiggy.commerce.order.dto.OrderTrackingResponse;
import com.twiggy.commerce.order.entity.Order;
import com.twiggy.commerce.order.entity.OrderConfirmation;
import com.twiggy.commerce.order.entity.OrderItem;
import com.twiggy.commerce.order.repository.OrderConfirmationRepository;
import com.twiggy.commerce.order.repository.OrderItemRepository;
import com.twiggy.commerce.order.repository.OrderRepository;

@Service
public class OrderService {

    private final CartItemRepository cartItemRepository;
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final OrderConfirmationRepository confirmationRepository;
    private final CartFoodRules cartFoodRules;

    public OrderService(
            CartItemRepository cartItemRepository,
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            OrderConfirmationRepository confirmationRepository,
            CartFoodRules cartFoodRules) {

        this.cartItemRepository = cartItemRepository;
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.confirmationRepository = confirmationRepository;
        this.cartFoodRules = cartFoodRules;
    }

    @Transactional
    public OrderPreviewResponse previewOrder(String userId) {
        return previewOrder(userId, null);
    }

    @Transactional
    public OrderPreviewResponse previewOrder(String userId, BigDecimal budget) {

        List<CartItem> cartItems =
                cartItemRepository.findByUserId(userId);

        if (cartItems.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Cart is empty");
        }

        BigDecimal total = cartFoodRules.validate(userId, cartItems, budget);

        OrderConfirmation confirmation = new OrderConfirmation();

        String token = UUID.randomUUID().toString();

        confirmation.setConfirmationToken(token);
        confirmation.setUserId(userId);
        confirmation.setCartSnapshot(CartSnapshot.create(cartItems));
        confirmation.setTotalAmount(total);
        confirmation.setBudgetLimit(budget);
        confirmation.setExpiresAt(LocalDateTime.now().plusMinutes(5));
        confirmation.setUsed(false);
        confirmation.setCreatedAt(LocalDateTime.now());

        confirmationRepository.save(confirmation);

        return new OrderPreviewResponse(
                token,
                total,
                confirmation.getExpiresAt());
    }

    
@Transactional
public Order placeOrder(String userId, String confirmationToken) {

    OrderConfirmation confirmation = confirmationRepository
            .findByTokenForUpdate(confirmationToken)
            .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid confirmation token"));

    if (!confirmation.getUserId().equals(userId)) {
        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Confirmation does not belong to this user");
    }

    if (confirmation.getUsed()) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Confirmation token already used");
    }

    if (LocalDateTime.now().isAfter(confirmation.getExpiresAt())) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Confirmation token expired");
    }

    List<CartItem> cartItems = cartItemRepository.findByUserId(userId);

    if (cartItems.isEmpty()) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Cart is empty");
    }

    cartFoodRules.validate(userId, cartItems, confirmation.getBudgetLimit());

    String currentSnapshot = CartSnapshot.create(cartItems);

    if (!currentSnapshot.equals(confirmation.getCartSnapshot())) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Cart changed. Please preview again");
    }

    BigDecimal total = cartItems.stream()
            .map(item -> item.getUnitPrice()
                    .multiply(BigDecimal.valueOf(item.getQuantity())))
            .reduce(BigDecimal.ZERO, BigDecimal::add);

    if (total.compareTo(confirmation.getTotalAmount()) != 0) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Order total does not match preview");
    }

    Order order = new Order();
    order.setUserId(userId);
    order.setRestaurantId(cartItems.get(0).getRestaurantId());
    order.setTotalAmount(total);
    order.setStatus("PLACED");
    order.setCreatedAt(LocalDateTime.now());

    Order savedOrder = orderRepository.save(order);

    for (CartItem cartItem : cartItems) {
        OrderItem orderItem = new OrderItem();
        orderItem.setOrderId(savedOrder.getId());
        orderItem.setDishId(cartItem.getDishId());
        orderItem.setQuantity(cartItem.getQuantity());
        orderItem.setUnitPrice(cartItem.getUnitPrice());

        orderItemRepository.save(orderItem);
    }

    confirmation.setUsed(true);
    confirmationRepository.save(confirmation);

    cartItemRepository.deleteByUserId(userId);

    return savedOrder;
}
public OrderTrackingResponse trackOrder(Long orderId, String userId) {

    Order order = orderRepository.findByIdAndUserId(orderId, userId)
            .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Order not found"
            ));

    return new OrderTrackingResponse(
            order.getId(),
            order.getStatus(),
            order.getTotalAmount(),
            order.getCreatedAt()
    );
}
@Transactional
public Order cancelOrder(Long orderId, String userId) {

    Order order = orderRepository.findByIdAndUserId(orderId, userId)
            .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Order not found"
            ));

    if (!"PLACED".equals(order.getStatus())) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Order cannot be cancelled at this stage"
        );
    }

    order.setStatus("CANCELLED");

    return orderRepository.save(order);
}
@Transactional
public Order advanceOrderStatus(Long orderId) {

    Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Order not found"
            ));

    String nextStatus;

    switch (order.getStatus()) {
        case "PLACED":
            nextStatus = "ACCEPTED";
            break;

        case "ACCEPTED":
            nextStatus = "PREPARING";
            break;

        case "PREPARING":
            nextStatus = "OUT_FOR_DELIVERY";
            break;

        case "OUT_FOR_DELIVERY":
            nextStatus = "DELIVERED";
            break;

        default:
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Order cannot progress from status: " + order.getStatus()
            );
    }

    order.setStatus(nextStatus);

    return orderRepository.save(order);
}

}
