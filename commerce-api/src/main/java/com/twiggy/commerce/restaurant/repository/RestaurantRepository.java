
package com.twiggy.commerce.restaurant.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.twiggy.commerce.restaurant.entity.Restaurant;

public interface RestaurantRepository
        extends JpaRepository<Restaurant, String> {

    List<Restaurant> findByCityIgnoreCase(String city);

}
