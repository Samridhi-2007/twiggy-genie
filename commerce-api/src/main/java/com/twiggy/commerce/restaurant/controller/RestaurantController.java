package com.twiggy.commerce.restaurant.controller;

import java.util.List;
import java.math.BigDecimal;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.twiggy.commerce.restaurant.entity.Restaurant;
import com.twiggy.commerce.restaurant.repository.RestaurantRepository;
import com.twiggy.commerce.restaurant.service.RestaurantSearchService;

@RestController
@RequestMapping("/api/restaurants")
public class RestaurantController {

    private final RestaurantRepository restaurantRepository;
    private final RestaurantSearchService searchService;

    public RestaurantController(RestaurantRepository restaurantRepository, RestaurantSearchService searchService) {
        this.restaurantRepository = restaurantRepository;
        this.searchService = searchService;
    }

    @GetMapping("/search")
    public List<RestaurantSearchService.Match> search(
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String cuisine,
            @RequestParam(required = false) Boolean vegetarian,
            @RequestParam(required = false) String diet,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Double minRating,
            @RequestParam(required = false) Integer maxEtaMinutes,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude) {
        return searchService.search(city, cuisine, vegetarian, diet, maxPrice, minRating, maxEtaMinutes, latitude, longitude);
    }

    @GetMapping
    public List<Restaurant> getRestaurants(
            @RequestParam(required = false) String city) {

        if (city != null && !city.isBlank()) {
            return restaurantRepository.findByCityIgnoreCase(city);
        }

        return restaurantRepository.findAll();
    }
}
