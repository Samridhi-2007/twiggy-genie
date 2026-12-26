package com.twiggy.commerce.cart.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import com.twiggy.commerce.cart.entity.CartItem;
import com.twiggy.commerce.cart.repository.CartItemRepository;
import com.twiggy.commerce.order.entity.OrderConfirmation;
import com.twiggy.commerce.order.repository.OrderConfirmationRepository;
import com.twiggy.commerce.order.repository.OrderItemRepository;
import com.twiggy.commerce.order.repository.OrderRepository;
import com.twiggy.commerce.order.service.OrderService;
import com.twiggy.commerce.menu.entity.Dish;
import com.twiggy.commerce.menu.repository.DishRepository;
import com.twiggy.commerce.menu.service.FoodPreferenceRules;
import com.twiggy.commerce.restaurant.service.RestaurantAvailability;
import com.twiggy.commerce.user.UserProfile;
import com.twiggy.commerce.user.UserProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class CartFoodRulesTest {
    private final DishRepository dishes = mock(DishRepository.class);
    private final UserProfileRepository profiles = mock(UserProfileRepository.class);
    private final RestaurantAvailability availability = mock(RestaurantAvailability.class);
    private final CartFoodRules rules = new CartFoodRules(dishes, profiles, new FoodPreferenceRules(), availability);
    private final Dish dish = new Dish();
    private final CartItem item = new CartItem();

    private void profile(String diet, String allergens, String budget) {
        when(profiles.findById("user")).thenReturn(Optional.of(
                new UserProfile(diet, "Mumbai", new BigDecimal(budget), allergens)));
    }

    @BeforeEach
    void setup() {
        profile("Vegetarian", "", "500");
        dish.setId("dish");
        dish.setRestaurantId("restaurant");
        dish.setPrice(new BigDecimal("250"));
        dish.setVegType("veg");
        dish.setJainFriendly(true);
        dish.setAllergens(List.of());
        when(dishes.findById("dish")).thenReturn(Optional.of(dish));
        item.setDishId("dish");
        item.setRestaurantId("restaurant");
        item.setUnitPrice(new BigDecimal("250"));
        item.setQuantity(2);
    }

    @Test void defaultBudgetAndQuantity() {
        assertEquals(0, rules.validate("user", List.of(item)).compareTo(new BigDecimal("500")));
        item.setQuantity(3);
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item)));
        assertEquals(0, rules.validate("user", List.of(item), new BigDecimal("800")).compareTo(new BigDecimal("750")));
    }

    @Test void checksCompleteCart() {
        CartItem second = new CartItem();
        second.setDishId("dish");
        second.setRestaurantId("restaurant");
        second.setUnitPrice(new BigDecimal("250"));
        second.setQuantity(1);
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item, second)));
    }

    @Test void rejectsDietAndMissingClassification() {
        dish.setVegType("nonveg");
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item)));
        dish.setVegType(null);
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item)));
        profile("Jain", "", "500");
        dish.setVegType("veg");
        dish.setJainFriendly(false);
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item)));
    }

    @Test void rejectsPeanutsAndMissingAllergenMetadata() {
        profile("Vegetarian", "peanut", "500");
        dish.setAllergens(List.of("peanuts"));
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item)));
        dish.setAllergens(null);
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item)));
        dish.setAllergens(List.of("unknown"));
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item)));
    }

    @Test void documentsEggAndNonVegetarianRules() {
        profile("Eggetarian", "", "500");
        dish.setVegType("egg");
        assertDoesNotThrow(() -> rules.validate("user", List.of(item)));
        dish.setVegType("nonveg");
        assertThrows(FoodConstraintException.class, () -> rules.validate("user", List.of(item)));
        profile("Non-vegetarian", "", "500");
        assertDoesNotThrow(() -> rules.validate("user", List.of(item)));
    }

    @Test void previewAndPlacementRecheckCurrentBudget() {
        CartItemRepository carts = mock(CartItemRepository.class);
        OrderConfirmationRepository confirmations = mock(OrderConfirmationRepository.class);
        OrderService orders = new OrderService(carts, mock(OrderRepository.class),
                mock(OrderItemRepository.class), confirmations, rules);
        when(carts.findByUserId("user")).thenReturn(List.of(item));
        orders.previewOrder("user");
        var saved = ArgumentCaptor.forClass(OrderConfirmation.class);
        verify(confirmations).save(saved.capture());
        OrderConfirmation confirmation = saved.getValue();
        when(confirmations.findByTokenForUpdate(confirmation.getConfirmationToken())).thenReturn(Optional.of(confirmation));
        profile("Vegetarian", "", "400");
        assertThrows(FoodConstraintException.class, () -> orders.previewOrder("user"));
        assertThrows(FoodConstraintException.class, () -> orders.placeOrder("user", confirmation.getConfirmationToken()));
    }

    @Test void explicitPreviewBudgetIsRetainedAndFoodRulesAreRechecked() {
        CartItemRepository carts = mock(CartItemRepository.class);
        OrderConfirmationRepository confirmations = mock(OrderConfirmationRepository.class);
        OrderService orders = new OrderService(carts, mock(OrderRepository.class),
                mock(OrderItemRepository.class), confirmations, rules);
        item.setQuantity(3);
        when(carts.findByUserId("user")).thenReturn(List.of(item));
        orders.previewOrder("user", new BigDecimal("800"));
        var saved = ArgumentCaptor.forClass(OrderConfirmation.class);
        verify(confirmations).save(saved.capture());
        OrderConfirmation confirmation = saved.getValue();
        assertEquals(new BigDecimal("800"), confirmation.getBudgetLimit());
        when(confirmations.findByTokenForUpdate(confirmation.getConfirmationToken())).thenReturn(Optional.of(confirmation));
        profile("Vegetarian", "peanut", "500");
        dish.setAllergens(List.of("peanut"));
        assertThrows(FoodConstraintException.class, () -> orders.placeOrder("user", confirmation.getConfirmationToken()));
    }
}
