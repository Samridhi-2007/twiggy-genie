
package com.twiggy.commerce.menu.entity;

import java.math.BigDecimal;
import java.util.List;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "dishes")
public class Dish {

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getRestaurantId() {
        return restaurantId;
    }

    public void setRestaurantId(String restaurantId) {
        this.restaurantId = restaurantId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getVegType() {
        return vegType;
    }

    public void setVegType(String vegType) {
        this.vegType = vegType;
    }

    public Boolean getJainFriendly() {
        return jainFriendly;
    }

    public void setJainFriendly(Boolean jainFriendly) {
        this.jainFriendly = jainFriendly;
    }

    public Integer getSpiceLevel() {
        return spiceLevel;
    }

    public void setSpiceLevel(Integer spiceLevel) {
        this.spiceLevel = spiceLevel;
    }

    public List<String> getAllergens() {
        return allergens;
    }

    public void setAllergens(List<String> allergens) {
        this.allergens = allergens;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public void setPrice(BigDecimal price) {
        this.price = price;
    }

    public Integer getPrepMinutes() {
        return prepMinutes;
    }

    public void setPrepMinutes(Integer prepMinutes) {
        this.prepMinutes = prepMinutes;
    }

    public BigDecimal getRating() {
        return rating;
    }

    public void setRating(BigDecimal rating) {
        this.rating = rating;
    }

    @Id
    private String id;


    private String name;
    @JsonProperty("restaurant_id")
@Column(name = "restaurant_id", nullable = false)
private String restaurantId;

@JsonProperty("veg_type")
@Column(name = "veg_type")
private String vegType;

@JsonProperty("jain_friendly")
@Column(name = "jain_friendly")
private Boolean jainFriendly;

@JsonProperty("spice_level")
@Column(name = "spice_level")
private Integer spiceLevel;



    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<String> allergens;

    private BigDecimal price;

    @JsonProperty("prep_minutes")
@Column(name = "prep_minutes")
private Integer prepMinutes;

    private BigDecimal rating;

    public Dish() {
    }
}
