package com.twiggy.commerce.cart.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public class FoodConstraintException extends ResponseStatusException {
    public FoodConstraintException(String message) {
        super(HttpStatus.BAD_REQUEST, message);
    }
}
