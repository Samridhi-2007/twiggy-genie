package com.twiggy.commerce.cart.service;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.twiggy.commerce.cart.entity.CartItem;
import com.twiggy.commerce.menu.repository.DishRepository;
import com.twiggy.commerce.menu.service.FoodPreferenceRules;
import com.twiggy.commerce.restaurant.service.RestaurantAvailability;
import com.twiggy.commerce.user.UserProfileRepository;

@Service
public class CartFoodRules {
    private final DishRepository dishes;
    private final UserProfileRepository profiles;
    private final FoodPreferenceRules rules;
    private final RestaurantAvailability availability;

    public CartFoodRules(DishRepository dishes, UserProfileRepository profiles,
                         FoodPreferenceRules rules, RestaurantAvailability availability) {
        this.dishes = dishes;
        this.profiles = profiles;
        this.rules = rules;
        this.availability = availability;
    }

    public BigDecimal validate(String userId, List<CartItem> items) {
        return validate(userId, items, null);
    }

    public BigDecimal validate(String userId, List<CartItem> items, BigDecimal requestedBudget) {
        var profile = profiles.findById(userId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.BAD_REQUEST, "Food profile is required"));
        BigDecimal limit = requestedBudget == null ? profile.getBudget() : requestedBudget;
        if (limit == null || limit.signum() <= 0 || limit.stripTrailingZeros().scale() > 2
                || limit.compareTo(new BigDecimal("99999999.99")) > 0) {
            throw new FoodConstraintException("A valid positive budget is required");
        }
        BigDecimal total = BigDecimal.ZERO;
        for (CartItem item : items) {
            availability.requireOpen(item.getRestaurantId());
            var dish = dishes.findById(item.getDishId()).orElseThrow(() ->
                    new ResponseStatusException(HttpStatus.NOT_FOUND, "Dish not found"));
            if (!rules.allows(dish, profile)) {
                throw new FoodConstraintException("Dish conflicts with your food preferences. Choose a compatible dish.");
            }
            if (item.getQuantity() == null || item.getQuantity() < 1 || dish.getPrice() == null
                    || dish.getPrice().signum() < 0 || item.getUnitPrice() == null
                    || dish.getPrice().compareTo(item.getUnitPrice()) != 0
                    || !dish.getRestaurantId().equals(item.getRestaurantId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cart price or quantity changed. Please update the cart");
            }
            total = total.add(dish.getPrice().multiply(BigDecimal.valueOf(item.getQuantity())));
        }
        if (total.compareTo(limit) > 0) {
            throw new FoodConstraintException("Cart total ₹" + total.toPlainString()
                    + " exceeds budget ₹" + limit.toPlainString() + ". Choose lower-priced items or specify a higher budget.");
        }
        return total;
    }
}
