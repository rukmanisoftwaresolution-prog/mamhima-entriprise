package com.mahimabilling.security;

import com.mahimabilling.common.AuditService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Seeds the roles table and, on an empty users table, an optional bootstrap administrator. */
@Component
@Order(1)
public class DataInitializer implements ApplicationRunner {
    private final RoleRepository roles;
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final AuditService audit;
    private final String adminUsername;
    private final String adminPassword;

    public DataInitializer(RoleRepository roles, UserRepository users, PasswordEncoder passwords, AuditService audit,
                           @Value("${app.bootstrap-admin-username:}") String adminUsername,
                           @Value("${app.bootstrap-admin-password:}") String adminPassword) {
        this.roles = roles; this.users = users; this.passwords = passwords; this.audit = audit;
        this.adminUsername = adminUsername; this.adminPassword = adminPassword;
    }

    @Override @Transactional
    public void run(ApplicationArguments args) {
        for (RoleName name : RoleName.values()) {
            if (roles.findByName(name).isEmpty()) roles.save(new Role(name));
        }
        if (adminUsername.isBlank() && adminPassword.isBlank()) return;
        if (adminUsername.isBlank() || adminPassword.length() < 12 || adminPassword.length() > 72) {
            throw new IllegalStateException("Bootstrap admin needs a username and a 12-72 character password");
        }
        if (users.count() == 0) {
            AppUser admin = new AppUser();
            admin.setUsername(adminUsername.trim());
            admin.setFullName("Administrator");
            admin.setPasswordHash(passwords.encode(adminPassword));
            admin.setRole(roles.findByName(RoleName.ADMIN).orElseThrow());
            users.save(admin);
            audit.logAs("system", "BOOTSTRAP_ADMIN_CREATED", "User", admin.getId(), admin.getUsername());
        }
    }
}
