package com.mahimabilling.security;

import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserController {
    private final UserRepository users;
    private final RoleRepository roles;
    private final PasswordEncoder passwords;
    private final AuditService audit;

    public UserController(UserRepository users, RoleRepository roles, PasswordEncoder passwords, AuditService audit) {
        this.users = users; this.roles = roles; this.passwords = passwords; this.audit = audit;
    }

    public record UserResponse(Long id, String username, String fullName, String email, String role, boolean enabled,
                               boolean passwordResetRequested) {
        static UserResponse of(AppUser u) {
            return new UserResponse(u.getId(), u.getUsername(), u.getFullName(), u.getEmail(), u.getRole().getName().name(),
                u.isEnabled(), u.isPasswordResetRequested());
        }
    }
    public record CreateUserRequest(
        @NotBlank @Size(min = 3, max = 100) @Pattern(regexp = "[A-Za-z0-9._@-]+", message = "letters, digits and . _ @ - only") String username,
        @NotBlank @Size(max = 150) String fullName, @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 12, max = 72, message = "must be 12-72 characters") String password, @NotNull RoleName role) {}
    public record UpdateUserRequest(@NotBlank @Size(max = 150) String fullName, @Email @Size(max = 254) String email,
                                    @NotNull RoleName role, boolean enabled) {}
    public record ResetPasswordRequest(@NotBlank @Size(min = 12, max = 72, message = "must be 12-72 characters") String newPassword) {}

    @GetMapping
    public List<UserResponse> list() {
        return users.findAll(Sort.by("username")).stream().map(UserResponse::of).toList();
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
    public UserResponse create(@Valid @RequestBody CreateUserRequest r) {
        if (users.existsByUsernameIgnoreCase(r.username())) throw ApiException.conflict("Username already exists");
        AppUser user = new AppUser();
        user.setUsername(r.username());
        user.setFullName(r.fullName().trim());
        user.setEmail(blankToNull(r.email()));
        user.setPasswordHash(passwords.encode(r.password()));
        user.setRole(roleOf(r.role()));
        users.save(user);
        audit.log("USER_CREATED", "User", user.getId(), user.getUsername() + " as " + r.role());
        return UserResponse.of(user);
    }

    @PutMapping("/{id}") @Transactional
    public UserResponse update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest r) {
        AppUser user = find(id);
        boolean wasActiveAdmin = user.isEnabled() && user.getRole().getName() == RoleName.ADMIN;
        boolean staysActiveAdmin = r.enabled() && r.role() == RoleName.ADMIN;
        if (wasActiveAdmin && !staysActiveAdmin && users.countByRole_NameAndEnabledTrue(RoleName.ADMIN) <= 1) {
            throw ApiException.badRequest("At least one enabled administrator is required");
        }
        boolean invalidate = !r.enabled() || user.getRole().getName() != r.role();
        user.setFullName(r.fullName().trim());
        user.setEmail(blankToNull(r.email()));
        user.setRole(roleOf(r.role()));
        user.setEnabled(r.enabled());
        if (invalidate) user.setTokenVersion(user.getTokenVersion() + 1);
        audit.log("USER_UPDATED", "User", id, user.getUsername() + " role=" + r.role() + " enabled=" + r.enabled());
        return UserResponse.of(user);
    }

    @PostMapping("/{id}/reset-password") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
    public void resetPassword(@PathVariable Long id, @Valid @RequestBody ResetPasswordRequest r) {
        AppUser user = find(id);
        user.setPasswordHash(passwords.encode(r.newPassword()));
        user.setTokenVersion(user.getTokenVersion() + 1);
        user.setPasswordResetRequested(false);
        audit.log("PASSWORD_RESET", "User", id, user.getUsername());
    }

    private AppUser find(Long id) { return users.findById(id).orElseThrow(() -> ApiException.notFound("User")); }
    private Role roleOf(RoleName name) { return roles.findByName(name).orElseThrow(() -> ApiException.badRequest("Unknown role")); }
    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
