package com.twiggy.commerce.restaurant.service;

import java.util.Locale;
import com.twiggy.commerce.menu.entity.Dish;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public enum DietaryFilter {
    VEGETARIAN, NONVEGETARIAN, JAIN;

    public static DietaryFilter resolve(String diet, Boolean vegetarian) {
        DietaryFilter selected = null;
        if (diet != null) {
            try {
                selected = valueOf(diet.trim().toUpperCase(Locale.ROOT).replace("-", "").replace("_", ""));
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Diet must be vegetarian, nonvegetarian or jain");
            }
        }
        if (selected != null && vegetarian != null &&
                (vegetarian == (selected == NONVEGETARIAN))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Conflicting dietary filters");
        }
        return selected != null ? selected : vegetarian == null ? null : vegetarian ? VEGETARIAN : NONVEGETARIAN;
    }

    public boolean matches(Dish dish) {
        String type = dish.getVegType();
        return switch (this) {
            case VEGETARIAN -> "veg".equalsIgnoreCase(type);
            case NONVEGETARIAN -> "nonveg".equalsIgnoreCase(type);
            case JAIN -> "veg".equalsIgnoreCase(type) && Boolean.TRUE.equals(dish.getJainFriendly());
        };
    }
}
