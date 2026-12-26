package com.twiggy.commerce.restaurant.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.util.List;

import com.twiggy.commerce.menu.entity.Dish;
import com.twiggy.commerce.menu.repository.DishRepository;
import com.twiggy.commerce.restaurant.entity.Restaurant;
import com.twiggy.commerce.restaurant.repository.RestaurantRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class RestaurantSearchServiceTest {
    private final RestaurantRepository restaurants = mock(RestaurantRepository.class);
    private final DishRepository dishes = mock(DishRepository.class);
    private final RestaurantSearchService search = new RestaurantSearchService(restaurants, dishes);

    private Dish dish(String restaurant, String type, boolean jain, int price, int prep) {
        Dish d = new Dish();
        d.setRestaurantId(restaurant); d.setVegType(type); d.setJainFriendly(jain);
        d.setPrice(BigDecimal.valueOf(price)); d.setPrepMinutes(prep);
        return d;
    }

    private Restaurant restaurant(String id, boolean open, String cuisine) {
        Restaurant r = new Restaurant();
        r.setId(id); r.setIsOpen(open); r.setCuisine(cuisine); r.setCity("Mumbai");
        r.setRating(new BigDecimal("4.5")); r.setLat(19.0); r.setLng(72.0);
        return r;
    }

    @BeforeEach void setup() {
        var veg = restaurant("veg", true, "Indian");
        var meat = restaurant("meat", true, "Indian");
        var closed = restaurant("closed", false, "Indian");
        when(restaurants.findByCityIgnoreCase("Mumbai")).thenReturn(List.of(veg, meat, closed));
        when(dishes.findByRestaurantIdIn(List.of("veg", "meat"))).thenReturn(List.of(
                dish("veg", "veg", true, 200, 15), dish("veg", "veg", false, 100, 10),
                dish("meat", "nonveg", false, 250, 20), dish("meat", "egg", false, 120, 10)));
    }

    @Test void dietaryFiltersMatchIndividualDishes() {
        assertEquals(2, search.search("Mumbai", null, null, null, null, null, null, null).size());
        assertEquals("veg", search.search("Mumbai", null, true, null, null, null, null, null).get(0).restaurant().getId());
        var meat = search.search("Mumbai", null, false, null, null, null, null, null);
        assertEquals(1, meat.size()); assertEquals(0, meat.get(0).lowestPrice().compareTo(new BigDecimal("250")));
        var jain = search.search("Mumbai", null, null, "jain", null, null, null, null, null);
        assertEquals(1, jain.size()); assertEquals(0, jain.get(0).lowestPrice().compareTo(new BigDecimal("200")));
    }

    @Test void combinesFiltersAndExcludesClosedRestaurants() {
        var matches = search.search("Mumbai", "Indian", null, "jain", new BigDecimal("210"), 4.0, 16, 19.0, 72.0);
        assertEquals(1, matches.size()); assertEquals("veg", matches.get(0).restaurant().getId());
        assertEquals(15, matches.get(0).estimatedDeliveryMinutes());
        assertTrue(search.search("Mumbai", "Indian", null, "jain", new BigDecimal("150"), null, null, null, null).isEmpty());
        assertTrue(search.search("Mumbai", "Italian", null, null, null, null, null, null).isEmpty());
    }

    @Test void rejectsInvalidOrConflictingFilters() {
        assertThrows(ResponseStatusException.class, () -> search.search("Mumbai", null, null, "unknown", null, null, null, null, null));
        assertThrows(ResponseStatusException.class, () -> search.search("Mumbai", null, false, "jain", null, null, null, null, null));
        assertThrows(ResponseStatusException.class, () -> search.search("Mumbai", null, null, null, null, null, 20, null, null));
    }
}
