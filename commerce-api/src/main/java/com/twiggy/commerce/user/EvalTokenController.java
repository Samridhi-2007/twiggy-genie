package com.twiggy.commerce.user;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.twiggy.commerce.user.dto.EvalTokenRequest;
import com.twiggy.commerce.user.dto.EvalTokenResponse;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/eval")
public class EvalTokenController {

    private final EvalTokenService evalTokenService;

    public EvalTokenController(EvalTokenService evalTokenService) {
        this.evalTokenService = evalTokenService;
    }

    @PostMapping("/token")
    public ResponseEntity<EvalTokenResponse> createToken(
            @Valid @RequestBody EvalTokenRequest request
    ) {
        return ResponseEntity.ok(evalTokenService.createToken(request));
    }
}