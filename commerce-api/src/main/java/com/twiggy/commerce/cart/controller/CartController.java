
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
import com.twiggy.commerce.cart.service.CartFoodRules;
import com.twiggy.commerce.cart.service.FoodConstraintException;
import com.twiggy.commerce.menu.entity.Dish;
import com.twiggy.commerce.menu.repository.DishRepository;
import com.twiggy.commerce.menu.service.FoodPreferenceRules;
import com.twiggy.commerce.restaurant.service.RestaurantAvailability;
import com.twiggy.commerce.user.UserProfileRepository;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final DishRepository dishRepository;
    private final UserProfileRepository profiles;
    private final FoodPreferenceRules foodRules;
    private final RestaurantAvailability availability;
    private final CartItemRepository cartItemRepository;
    private final CartFoodRules cartFoodRules;

    public CartController(
            CartItemRepository cartItemRepository,
            DishRepository dishRepository,
            UserProfileRepository profiles,
            FoodPreferenceRules foodRules,
            RestaurantAvailability availability,
            CartFoodRules cartFoodRules) {

        this.cartItemRepository = cartItemRepository;
        this.dishRepository = dishRepository;
        this.profiles = profiles;
        this.foodRules = foodRules;
        this.availability = availability;
        this.cartFoodRules = cartFoodRules;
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

        availability.requireOpen(dish.getRestaurantId());
        var profile = profiles.findById(userId).orElse(null);
        if (!foodRules.allows(dish, profile)) {
            throw new FoodConstraintException("Dish conflicts with your food preferences. Choose a compatible dish.");
        }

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

        CartItem proposed = new CartItem();
        proposed.setUserId(userId);
        proposed.setDishId(dish.getId());
        proposed.setRestaurantId(dish.getRestaurantId());
        proposed.setQuantity(Math.addExact(item.getQuantity() == null ? 0 : item.getQuantity(), request.getQuantity()));
        proposed.setUnitPrice(dish.getPrice());
        var proposedCart = new java.util.ArrayList<>(cartItems);
        proposedCart.removeIf(line -> line.getDishId().equals(dish.getId()));
        proposedCart.add(proposed);
        cartFoodRules.validate(userId, proposedCart, request.getBudget());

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
