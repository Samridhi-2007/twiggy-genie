package com.twiggy.commerce.menu.service;

import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.twiggy.commerce.menu.entity.Dish;
import com.twiggy.commerce.user.UserProfile;

@Service
public class FoodPreferenceRules {
    private static final Set<String> CATALOGUE_ALLERGENS = Set.of(
            "dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish");

    private String normalize(String value) {
        String normalized = value == null ? "" : value.trim().toLowerCase(Locale.ROOT)
                .replace(' ', '_').replace('-', '_');
        return switch (normalized) {
            case "peanuts" -> "peanut";
            case "tree_nuts" -> "tree_nut";
            case "eggs" -> "egg";
            case "milk" -> "dairy";
            case "soya" -> "soy";
            case "groundnut", "groundnuts" -> "peanut";
            default -> normalized;
        };
    }

    public boolean allows(Dish dish, UserProfile profile) {
        if (profile == null) return true;
        String diet = normalize(profile.getDiet());
        String type = normalize(dish.getVegType());
        boolean dietMatches = switch (diet) {
            case "any" -> type.equals("veg") || type.equals("egg") || type.equals("nonveg");
            case "veg", "vegetarian" -> type.equals("veg");
            case "jain" -> type.equals("veg") && Boolean.TRUE.equals(dish.getJainFriendly());
            case "eggetarian" -> type.equals("veg") || type.equals("egg");
            case "nonveg", "non_veg", "non_vegetarian" -> type.equals("veg") || type.equals("egg") || type.equals("nonveg");
            default -> false;
        };
        if (!dietMatches) return false;
        Set<String> excluded = Arrays.stream(profile.getAllergens() == null ? new String[0] : profile.getAllergens().split(","))
                .map(this::normalize).filter(value -> !value.isEmpty()).collect(Collectors.toSet());
        if (excluded.isEmpty()) return true;
        // An unrecognized restriction cannot be checked against this catalogue.
        if (!CATALOGUE_ALLERGENS.containsAll(excluded)) return false;
        if (dish.getAllergens() == null) return false;
        return dish.getAllergens().stream().map(this::normalize)
                .allMatch(value -> CATALOGUE_ALLERGENS.contains(value) && !excluded.contains(value));
    }
}
