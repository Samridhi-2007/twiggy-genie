package com.twiggy.commerce.menu.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.twiggy.commerce.menu.entity.Dish;
import com.twiggy.commerce.menu.repository.DishRepository;

@RestController
@RequestMapping("/api/restaurants/{restaurantId}/menu")
public class MenuController {

    private final DishRepository dishRepository;

    public MenuController(DishRepository dishRepository) {
        this.dishRepository = dishRepository;
    }

    @GetMapping
    public List<Dish> getMenu(@PathVariable String restaurantId) {
        return dishRepository.findByRestaurantId(restaurantId);
    }
}