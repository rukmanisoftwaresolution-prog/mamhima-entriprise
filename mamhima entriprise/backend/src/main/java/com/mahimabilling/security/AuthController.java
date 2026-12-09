package com.mahimabilling.security;

import java.time.Duration;
import java.time.Instant;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwtEncoder;
    private final LoginAttemptService attempts;
    private final AuditService audit;
    private final Duration ttl;
    private final String dummyHash;

    public AuthController(UserRepository users, PasswordEncoder passwords, JwtEncoder jwtEncoder, LoginAttemptService attempts,
                          AuditService audit, @Value("${app.jwt-ttl-minutes:60}") long ttlMinutes) {
        this.users = users; this.passwords = passwords; this.jwtEncoder = jwtEncoder; this.attempts = attempts;
        this.audit = audit; this.ttl = Duration.ofMinutes(ttlMinutes);
        this.dummyHash = passwords.encode("not-a-real-password");
    }

    public record LoginRequest(@NotBlank @Size(max = 100) String username, @NotBlank @Size(max = 200) String password) {}
    public record LoginResponse(String token, String username, String fullName, String role, Instant expiresAt) {}
    public record MeResponse(String username, String fullName, String role) {}
    public record ChangePasswordRequest(@NotBlank @Size(max = 200) String currentPassword,
                                        @NotBlank @Size(min = 12, max = 72, message = "must be 12-72 characters") String newPassword) {}
    public record ForgotPasswordRequest(@NotBlank @Size(max = 100) String username) {}

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        String username = request.username().trim();
        if (attempts.isLocked(username)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many failed attempts. Try again later.");
        }
        AppUser user = users.findByUsernameIgnoreCase(username).orElse(null);
        // A hash comparison always runs so response time does not reveal whether the account exists.
        boolean ok = passwords.matches(request.password(), user != null ? user.getPasswordHash() : dummyHash);
        if (user == null || !ok || !user.isEnabled()) {
            attempts.recordFailure(username);
            audit.logAs(username, "LOGIN_FAILED", "User", null, "Invalid credentials or disabled account");
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid username or password");
        }
        attempts.recordSuccess(username);
        Instant now = Instant.now();
        Instant expires = now.plus(ttl);
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(user.getUsername()).issuedAt(now).expiresAt(expires)
            .claim("ver", user.getTokenVersion()).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        audit.logAs(user.getUsername(), "LOGIN", "User", user.getId(), null);
        return new LoginResponse(token, user.getUsername(), user.getFullName(), user.getRole().getName().name(), expires);
    }

    @GetMapping("/me")
    public MeResponse me(Authentication auth) {
        AppUser user = current(auth);
        return new MeResponse(user.getUsername(), user.getFullName(), user.getRole().getName().name());
    }

    @PostMapping("/logout") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
    public void logout(Authentication auth) {
        AppUser user = current(auth);
        user.setTokenVersion(user.getTokenVersion() + 1);
        audit.log("LOGOUT", "User", user.getId(), null);
    }

    @PostMapping("/change-password") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
    public void changePassword(Authentication auth, @Valid @RequestBody ChangePasswordRequest request) {
        AppUser user = current(auth);
        if (!passwords.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        if (request.currentPassword().equals(request.newPassword())) {
            throw ApiException.badRequest("New password must differ from the current password");
        }
        user.setPasswordHash(passwords.encode(request.newPassword()));
        user.setTokenVersion(user.getTokenVersion() + 1);
        audit.log("PASSWORD_CHANGED", "User", user.getId(), null);
    }

    /** Always answers 202 so the endpoint cannot be used to discover which usernames exist. */
    @PostMapping("/forgot-password") @ResponseStatus(HttpStatus.ACCEPTED) @Transactional
    public void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        users.findByUsernameIgnoreCase(request.username().trim()).ifPresent(user -> {
            if (!user.isPasswordResetRequested()) {
                user.setPasswordResetRequested(true);
                audit.logAs(user.getUsername(), "PASSWORD_RESET_REQUESTED", "User", user.getId(), "Awaiting administrator reset");
            }
        });
    }

    private AppUser current(Authentication auth) {
        return users.findByUsernameIgnoreCase(auth.getName()).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
}
