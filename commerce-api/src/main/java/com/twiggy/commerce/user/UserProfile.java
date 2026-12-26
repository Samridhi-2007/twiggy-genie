
package com.twiggy.commerce.user;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "user_profiles")
public class UserProfile {

    @Id
    private String id;

    @Column(nullable = false)
    private String diet;

    @Column(nullable = false)
    private String city;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal budget;

    @Column(columnDefinition = "TEXT")
    private String allergens;

    public UserProfile() {
    }

    // Existing constructor for evaluation profiles
    public UserProfile(
            String diet,
            String city,
            BigDecimal budget,
            String allergens
    ) {
        this.id = UUID.randomUUID().toString();
        this.diet = diet;
        this.city = city;
        this.budget = budget;
        this.allergens = allergens;
    }

    // New constructor for customer profiles using the customer account ID
    public UserProfile(
            String id,
            String diet,
            String city,
            BigDecimal budget,
            String allergens
    ) {
        this.id = id;
        this.diet = diet;
        this.city = city;
        this.budget = budget;
        this.allergens = allergens;
    }

    public String getId() {
        return id;
    }

    public String getDiet() {
        return diet;
    }

    public String getCity() {
        return city;
    }

    public BigDecimal getBudget() {
        return budget;
    }

    public String getAllergens() {
        return allergens;
    }
}
