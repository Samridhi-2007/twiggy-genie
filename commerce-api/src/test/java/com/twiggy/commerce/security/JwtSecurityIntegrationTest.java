
package com.twiggy.commerce.security;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import java.util.List;

import com.twiggy.commerce.cart.repository.CartItemRepository;
import com.twiggy.commerce.cart.service.CartFoodRules;
import com.twiggy.commerce.config.SecurityConfig;
import com.twiggy.commerce.menu.repository.DishRepository;
import com.twiggy.commerce.menu.service.FoodPreferenceRules;
import com.twiggy.commerce.order.service.OrderService;
import com.twiggy.commerce.restaurant.service.RestaurantAvailability;
import com.twiggy.commerce.user.CustomerAuthController;
import com.twiggy.commerce.user.CustomerAuthService;
import com.twiggy.commerce.user.UserProfileRepository;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
    controllers = {
        com.twiggy.commerce.cart.controller.CartController.class,
        com.twiggy.commerce.order.controller.OrderController.class,
        CustomerAuthController.class
    },
    properties = {
        "app.jwt.secret=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
        "app.jwt.expiration-ms=3600000"
    }
)
@Import({
    SecurityConfig.class,
    JwtAuthenticationFilter.class,
    JwtService.class
})
class JwtSecurityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private CartItemRepository cartItemRepository;

    @MockitoBean
    private DishRepository dishRepository;

    @MockitoBean
    private OrderService orderService;

    @MockitoBean
    private CustomerAuthService customerAuthService;

    @MockitoBean
    private UserProfileRepository userProfileRepository;

    @MockitoBean
    private FoodPreferenceRules foodPreferenceRules;

    @MockitoBean
    private RestaurantAvailability restaurantAvailability;

    @MockitoBean
    private CartFoodRules cartFoodRules;

    @Test
    void shouldRejectRequestWithoutJwt() throws Exception {
        mockMvc.perform(get("/api/cart"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void shouldRejectInvalidJwt() throws Exception {
        mockMvc.perform(get("/api/cart")
                .header("Authorization", "Bearer invalid-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void shouldAllowValidCustomerJwt() throws Exception {
        when(cartItemRepository.findByUserId("customer-a"))
                .thenReturn(List.of());

        String token = jwtService.generateToken(
                "customer-a", JwtService.CUSTOMER
        );

        mockMvc.perform(get("/api/cart")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        verify(cartItemRepository).findByUserId("customer-a");
    }

    @Test
    void shouldAllowValidEvaluationJwt() throws Exception {
        when(cartItemRepository.findByUserId("evaluation-a"))
                .thenReturn(List.of());

        String token = jwtService.generateToken(
                "evaluation-a", JwtService.EVALUATION
        );

        mockMvc.perform(get("/api/cart")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        verify(cartItemRepository).findByUserId("evaluation-a");
    }

    @Test
    void shouldAllowCustomerToAccessOrderPreview() throws Exception {
        String token = jwtService.generateToken(
                "customer-a", JwtService.CUSTOMER
        );

        mockMvc.perform(post("/api/orders/preview")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        verify(orderService).previewOrder("customer-a", null);
    }

    @Test
    void shouldRejectEvaluationTokenForOrderPreview() throws Exception {
        String token = jwtService.generateToken(
                "evaluation-a", JwtService.EVALUATION
        );

        mockMvc.perform(post("/api/orders/preview")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        verifyNoInteractions(orderService);
    }

    @Test
    void shouldRejectEvaluationTokenForPlacingOrder() throws Exception {
        String token = jwtService.generateToken(
                "evaluation-a", JwtService.EVALUATION
        );

        mockMvc.perform(post("/api/orders")
                .header("Authorization", "Bearer " + token)
                .param("confirmationToken", "dummy-confirmation"))
                .andExpect(status().isForbidden());

        verifyNoInteractions(orderService);
    }

    @Test
    void shouldRejectEvaluationTokenForTrackingOrder() throws Exception {
        String token = jwtService.generateToken(
                "evaluation-a", JwtService.EVALUATION
        );

        mockMvc.perform(get("/api/orders/42/track")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        verifyNoInteractions(orderService);
    }

    @Test
    void shouldRejectEvaluationTokenForCancellingOrder() throws Exception {
        String token = jwtService.generateToken(
                "evaluation-a", JwtService.EVALUATION
        );

        mockMvc.perform(put("/api/orders/42/cancel")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        verifyNoInteractions(orderService);
    }

    @Test
    void shouldReturnCustomerIdentityFromMeEndpoint() throws Exception {
        String token = jwtService.generateToken(
                "customer-a", JwtService.CUSTOMER
        );

        mockMvc.perform(get("/api/auth/me")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value("customer-a"))
                .andExpect(jsonPath("$.identityType").value("CUSTOMER"));
    }

    @Test
    void shouldReturnEvaluationIdentityFromMeEndpoint() throws Exception {
        String token = jwtService.generateToken(
                "evaluation-a", JwtService.EVALUATION
        );

        mockMvc.perform(get("/api/auth/me")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value("evaluation-a"))
                .andExpect(jsonPath("$.identityType").value("EVALUATION"));
    }

    @Test
    void shouldRejectUnauthenticatedMeRequest() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());
    }
}
