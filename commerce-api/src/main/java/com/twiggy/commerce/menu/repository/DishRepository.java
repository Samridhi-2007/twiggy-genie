
package com.twiggy.commerce.menu.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.twiggy.commerce.menu.entity.Dish;

public interface DishRepository
        extends JpaRepository<Dish, String> {

    List<Dish> findByRestaurantId(String restaurantId);
    List<Dish> findByRestaurantIdIn(List<String> restaurantIds);

}
