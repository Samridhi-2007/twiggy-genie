package com.twiggy.commerce.cart.controller;

import java.math.BigDecimal;

public class CartTotalResponse {

    private BigDecimal total;

    public CartTotalResponse(BigDecimal total) {
        this.total = total;
    }

    public BigDecimal getTotal() {
        return total;
    }
}