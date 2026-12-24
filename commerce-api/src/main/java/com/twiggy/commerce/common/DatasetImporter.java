
package com.twiggy.commerce.common;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import com.twiggy.commerce.menu.entity.Dish;
import com.twiggy.commerce.menu.repository.DishRepository;
import com.twiggy.commerce.restaurant.entity.Restaurant;
import com.twiggy.commerce.restaurant.repository.RestaurantRepository;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class DatasetImporter implements CommandLineRunner {

    private final RestaurantRepository restaurantRepository;
    private final DishRepository dishRepository;
    private final ObjectMapper objectMapper;

    public DatasetImporter(
            RestaurantRepository restaurantRepository,
            DishRepository dishRepository,
            ObjectMapper objectMapper) {
        this.restaurantRepository = restaurantRepository;
        this.dishRepository = dishRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    public void run(String... args) throws Exception {

        if (restaurantRepository.count() == 0) {
            List<Restaurant> restaurants = objectMapper.readValue(
                    new ClassPathResource("data/restaurants.json").getInputStream(),
                    new TypeReference<List<Restaurant>>() {}
            );

            restaurantRepository.saveAll(restaurants);

            System.out.println("Imported restaurants: " + restaurants.size());
        }

        if (dishRepository.count() == 0) {
            List<Dish> dishes = objectMapper.readValue(
                    new ClassPathResource("data/dishes.json").getInputStream(),
                    new TypeReference<List<Dish>>() {}
            );

            dishRepository.saveAll(dishes);

            System.out.println("Imported dishes: " + dishes.size());
        }
    }
}
