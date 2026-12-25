package com.twiggy.commerce.user.dto;

import java.math.BigDecimal;
import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record EvalTokenRequest(

    @NotBlank
    String diet,

    @NotBlank
    String city,

    @NotNull
    @Positive
    BigDecimal budget,

    List<String> allergens

) {
}