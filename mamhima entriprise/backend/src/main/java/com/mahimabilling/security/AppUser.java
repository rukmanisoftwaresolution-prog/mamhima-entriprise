package com.mahimabilling.security;

import java.time.Instant;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter @Setter @NoArgsConstructor
public class AppUser {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, length = 100) private String username;
    @Column(nullable = false, length = 150) private String fullName;
    @Column(length = 254) private String email;
    @Column(nullable = false) private String passwordHash;
    @ManyToOne(optional = false, fetch = FetchType.EAGER) @JoinColumn(name = "role_id")
    private Role role;
    @Column(nullable = false) private boolean enabled = true;
    /** Incremented on logout / password change so previously issued tokens stop working. */
    @Column(nullable = false) private long tokenVersion;
    @Column(nullable = false) private boolean passwordResetRequested;
    @Column(nullable = false) private Instant createdAt = Instant.now();
}
