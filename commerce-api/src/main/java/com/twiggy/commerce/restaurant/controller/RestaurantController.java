package com.twiggy.commerce.restaurant.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.twiggy.commerce.restaurant.entity.Restaurant;
import com.twiggy.commerce.restaurant.repository.RestaurantRepository;

@RestController
@RequestMapping("/api/restaurants")
public class RestaurantController {

    private final RestaurantRepository restaurantRepository;

    public RestaurantController(RestaurantRepository restaurantRepository) {
        this.restaurantRepository = restaurantRepository;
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