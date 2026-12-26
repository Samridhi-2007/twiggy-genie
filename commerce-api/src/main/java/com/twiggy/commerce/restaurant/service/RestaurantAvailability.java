package com.twiggy.commerce.restaurant.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.twiggy.commerce.restaurant.repository.RestaurantRepository;

@Service
public class RestaurantAvailability {
    private final RestaurantRepository restaurants;

    public RestaurantAvailability(RestaurantRepository restaurants) {
        this.restaurants = restaurants;
    }

    public void requireOpen(String restaurantId) {
        var restaurant = restaurants.findById(restaurantId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));

        System.out.println(
            "DEBUG RESTAURANT: id=" + restaurantId
            + ", isOpen=" + restaurant.getIsOpen()
        );

        if (!Boolean.TRUE.equals(restaurant.getIsOpen())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Restaurant is closed");
        }
    }
}
