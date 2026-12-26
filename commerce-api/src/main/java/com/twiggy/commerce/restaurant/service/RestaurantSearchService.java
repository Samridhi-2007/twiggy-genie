package com.twiggy.commerce.restaurant.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.twiggy.commerce.menu.repository.DishRepository;
import com.twiggy.commerce.restaurant.entity.Restaurant;
import com.twiggy.commerce.restaurant.repository.RestaurantRepository;

@Service
public class RestaurantSearchService {
    private final RestaurantRepository restaurants;
    private final DishRepository dishes;

    public RestaurantSearchService(RestaurantRepository restaurants, DishRepository dishes) {
        this.restaurants = restaurants;
        this.dishes = dishes;
    }

    public record Match(Restaurant restaurant, BigDecimal lowestPrice, Integer estimatedDeliveryMinutes) {}

    public List<Match> search(String city, String cuisine, Boolean vegetarian, BigDecimal maxPrice,
                              Double minRating, Integer maxEtaMinutes, Double latitude, Double longitude) {
        return search(city, cuisine, vegetarian, null, maxPrice, minRating, maxEtaMinutes, latitude, longitude);
    }

    public List<Match> search(String city, String cuisine, Boolean vegetarian, String diet, BigDecimal maxPrice,
                              Double minRating, Integer maxEtaMinutes, Double latitude, Double longitude) {
        DietaryFilter dietaryFilter = DietaryFilter.resolve(diet, vegetarian);
        if ((latitude == null) != (longitude == null) ||
                (latitude != null && (!Double.isFinite(latitude) || Math.abs(latitude) > 90 ||
                        !Double.isFinite(longitude) || Math.abs(longitude) > 180)) ||
                (maxEtaMinutes != null && (maxEtaMinutes <= 0 || latitude == null)) ||
                (maxPrice != null && maxPrice.signum() <= 0) ||
                (minRating != null && (!Double.isFinite(minRating) || minRating < 0 || minRating > 5))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid search filters; ETA requires coordinates");
        }
        List<Restaurant> candidates = city == null || city.isBlank() ? restaurants.findAll()
                : restaurants.findByCityIgnoreCase(city.trim());
        candidates = candidates.stream().filter(r -> Boolean.TRUE.equals(r.getIsOpen()))
                .filter(r -> cuisine == null || cuisine.isBlank() || (r.getCuisine() != null &&
                        r.getCuisine().toLowerCase(Locale.ROOT).contains(cuisine.trim().toLowerCase(Locale.ROOT))))
                .filter(r -> minRating == null || (r.getRating() != null && r.getRating().doubleValue() >= minRating)).toList();
        if (candidates.isEmpty()) return List.of();
        var menus = dishes.findByRestaurantIdIn(candidates.stream().map(Restaurant::getId).toList());
        List<Match> matches = new ArrayList<>();
        for (Restaurant restaurant : candidates) {
            Integer travel = latitude == null || restaurant.getLat() == null || restaurant.getLng() == null ? null
                    : travelMinutes(latitude, longitude, restaurant.getLat(), restaurant.getLng());
            BigDecimal lowest = null;
            Integer fastest = null;
            for (var dish : menus) {
                if (!restaurant.getId().equals(dish.getRestaurantId()) || dish.getPrice() == null ||
                        (dietaryFilter != null && !dietaryFilter.matches(dish)) ||
                        (maxPrice != null && dish.getPrice().compareTo(maxPrice) > 0)) continue;
                Integer eta = travel == null || dish.getPrepMinutes() == null ? null : travel + dish.getPrepMinutes();
                if (maxEtaMinutes != null && (eta == null || eta > maxEtaMinutes)) continue;
                if (lowest == null || dish.getPrice().compareTo(lowest) < 0) lowest = dish.getPrice();
                if (eta != null && (fastest == null || eta < fastest)) fastest = eta;
            }
            if (lowest != null) matches.add(new Match(restaurant, lowest, fastest));
        }
        return matches;
    }

    // Great-circle distance, with a prototype travel speed of 20 km/h.
    static int travelMinutes(double lat1, double lng1, double lat2, double lng2) {
        double a = Math.pow(Math.sin(Math.toRadians(lat2 - lat1) / 2), 2) +
                Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) *
                Math.pow(Math.sin(Math.toRadians(lng2 - lng1) / 2), 2);
        double km = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
        return (int) Math.ceil(km / 20 * 60);
    }
}
