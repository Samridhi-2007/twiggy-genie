package com.twiggy.commerce.user;

import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.twiggy.commerce.security.JwtService;
import com.twiggy.commerce.user.dto.EvalTokenRequest;
import com.twiggy.commerce.user.dto.EvalTokenResponse;

@Service
public class EvalTokenService {

    private final UserProfileRepository userProfileRepository;
    private final JwtService jwtService;

    public EvalTokenService(
            UserProfileRepository userProfileRepository,
            JwtService jwtService
    ) {
        this.userProfileRepository = userProfileRepository;
        this.jwtService = jwtService;
    }

    public EvalTokenResponse createToken(EvalTokenRequest request) {

        String allergens = request.allergens() == null
                ? ""
                : request.allergens().stream()
                    .map(String::trim)
                    .filter(value -> !value.isBlank())
                    .collect(Collectors.joining(","));

        UserProfile profile = new UserProfile(
                request.diet().trim().toUpperCase(),
                request.city().trim(),
                request.budget(),
                allergens
        );

        userProfileRepository.save(profile);

        String token = jwtService.generateToken(profile.getId());

        return new EvalTokenResponse(
                profile.getId(),
                token,
                "Bearer"
        );
    }
}