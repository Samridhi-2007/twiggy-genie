
package com.twiggy.commerce.user;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.twiggy.commerce.common.exception.EmailAlreadyRegisteredException;
import com.twiggy.commerce.common.exception.InvalidCredentialsException;
import com.twiggy.commerce.security.JwtService;
import com.twiggy.commerce.user.dto.AuthResponse;
import com.twiggy.commerce.user.dto.LoginRequest;
import com.twiggy.commerce.user.dto.RegisterRequest;

@Service
public class CustomerAuthService {

    private final CustomerAccountRepository accountRepository;
    private final UserProfileRepository profileRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public CustomerAuthService(
            CustomerAccountRepository accountRepository,
            UserProfileRepository profileRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.accountRepository = accountRepository;
        this.profileRepository = profileRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {

        String displayName = request.displayName().trim();
        String email = request.email().trim();
        String normalizedEmail = email.toLowerCase(Locale.ROOT);
        String password = request.password();

        if (displayName.length() < 2 || displayName.length() > 100) {
            throw new IllegalArgumentException("Invalid display name.");
        }

        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException(
                    "Password must not exceed 72 UTF-8 bytes."
            );
        }

        if (accountRepository.existsByNormalizedEmail(normalizedEmail)) {
            throw new EmailAlreadyRegisteredException();
        }

        String passwordHash = passwordEncoder.encode(password);

        CustomerAccount account = new CustomerAccount(
                displayName,
                email,
                normalizedEmail,
                passwordHash
        );

        try {
            accountRepository.saveAndFlush(account);

            // Create a food profile with the same ID as the customer account.
            UserProfile profile = new UserProfile(
                    account.getId(),
                    "ANY",
                    "Bengaluru",
                    new BigDecimal("500.00"),
                    ""
            );

            profileRepository.saveAndFlush(profile);

        } catch (DataIntegrityViolationException exception) {
            throw new EmailAlreadyRegisteredException();
        }

        String token = jwtService.generateToken(
                account.getId(),
                JwtService.CUSTOMER
        );

        return new AuthResponse(
                account.getId(),
                account.getDisplayName(),
                account.getEmail(),
                token,
                "Bearer"
        );
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {

        String password = request.password();

        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new InvalidCredentialsException();
        }

        String normalizedEmail = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        CustomerAccount account = accountRepository
                .findByNormalizedEmail(normalizedEmail)
                .orElseThrow(InvalidCredentialsException::new);

        if (!passwordEncoder.matches(
                password,
                account.getPasswordHash()
        )) {
            throw new InvalidCredentialsException();
        }

        String token = jwtService.generateToken(
                account.getId(),
                JwtService.CUSTOMER
        );

        return new AuthResponse(
                account.getId(),
                account.getDisplayName(),
                account.getEmail(),
                token,
                "Bearer"
        );
    }
}
