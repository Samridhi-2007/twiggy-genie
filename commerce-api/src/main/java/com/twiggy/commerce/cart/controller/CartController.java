
package com.twiggy.commerce.cart.controller;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.twiggy.commerce.cart.entity.CartItem;
import com.twiggy.commerce.cart.repository.CartItemRepository;
import com.twiggy.commerce.menu.entity.Dish;
import com.twiggy.commerce.menu.repository.DishRepository;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final DishRepository dishRepository;
    private final CartItemRepository cartItemRepository;

    public CartController(
            CartItemRepository cartItemRepository,
            DishRepository dishRepository) {

        this.cartItemRepository = cartItemRepository;
        this.dishRepository = dishRepository;
    }

    @GetMapping
    public List<CartItem> viewCart(Authentication authentication) {

        String userId = authentication.getName();

        return cartItemRepository.findByUserId(userId);
    }

    @PostMapping
    public CartItem addToCart(
            Authentication authentication,
            @Valid @RequestBody AddToCartRequest request) {

        String userId = authentication.getName();

        Dish dish = dishRepository.findById(request.getDishId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Dish not found"));

        List<CartItem> cartItems = cartItemRepository.findByUserId(userId);

        if (!cartItems.isEmpty()
                && !cartItems.get(0).getRestaurantId()
                        .equals(dish.getRestaurantId())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "You can add dishes from only one restaurant at a time");
        }

        CartItem item = cartItemRepository
                .findByUserIdAndDishId(userId, dish.getId())
                .orElseGet(CartItem::new);

        item.setUserId(userId);
        item.setDishId(dish.getId());
        item.setRestaurantId(dish.getRestaurantId());

        item.setQuantity(
                (item.getQuantity() == null ? 0 : item.getQuantity())
                        + request.getQuantity());

        item.setUnitPrice(dish.getPrice());

        return cartItemRepository.save(item);
    }

    @GetMapping("/total")
    public CartTotalResponse getCartTotal(Authentication authentication) {

        String userId = authentication.getName();

        List<CartItem> cartItems = cartItemRepository.findByUserId(userId);

        BigDecimal total = cartItems.stream()
                .map(item -> item.getUnitPrice()
                        .multiply(BigDecimal.valueOf(item.getQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new CartTotalResponse(total);
    }

    @DeleteMapping
public ResponseEntity<Map<String, String>> clearCart(
        Authentication authentication) {

    String userId = authentication.getName();

    cartItemRepository.deleteByUserId(userId);

    return ResponseEntity.ok(
        Map.of("message", "Cart cleared successfully")
    );
}
}
